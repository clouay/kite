package flow

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"reflect"
	"regexp"
	"sort"
	"strings"

	"github.com/kitecloud/kite/kite-service/pkg/image"
	"github.com/kitecloud/kite/kite-service/pkg/thing"
)

var (
	// reImagePlaceholder finds the {{placeholders}} of an image template.
	reImagePlaceholder = regexp.MustCompile(`\{\{\s*([^{}]+?)\s*\}\}`)
	reSafeAttachmentID = regexp.MustCompile(`[^a-zA-Z0-9_-]+`)
)

// maxImagePlaceholders bounds how many placeholders of a template are filled
// in from the flow, like {{user.username}} or {{guild.name}}.
const maxImagePlaceholders = 50

// maxImageAttachmentBytes is the largest image the block sends; Discord
// refuses bigger files from most bots.
const maxImageAttachmentBytes = 8 * 1024 * 1024

type imageHTTPClientProvider interface {
	HTTPClient() *http.Client
}

func isPhotoColorKey(key string) bool {
	lower := strings.ToLower(strings.TrimSpace(key))
	if strings.HasPrefix(lower, "photo.") || strings.HasPrefix(lower, "avatar.") {
		return true
	}
	for _, suffix := range []string{".average", ".dominant", ".inverse", ".inverted", ".dominant_inverse", ".average_inverse"} {
		if strings.HasSuffix(lower, suffix) {
			return true
		}
	}
	return false
}

func sanitizeAttachmentID(id string) string {
	clean := strings.Trim(reSafeAttachmentID.ReplaceAllString(id, "_"), "_")
	if clean == "" {
		return "image"
	}
	if len(clean) > 64 {
		clean = clean[:64]
	}
	return clean
}

func init() {
	registerHandlers(map[FlowNodeType]nodeHandler{
		FlowNodeTypeActionImageGenerate: executeActionImageGenerate,
	})
}

func executeActionImageGenerate(n *CompiledFlowNode, ctx *FlowContext) error {
	if n.Data.ImageTemplateID == "" {
		return &FlowError{Code: FlowNodeErrorInvalidSetting, Message: "image template ID is required"}
	}

	tmplID, err := ctx.EvalTemplate(n.Data.ImageTemplateID)
	if err != nil {
		return err
	}

	tmpl, err := ctx.ImageTemplate.ImageTemplate(ctx, tmplID.String())
	if err != nil {
		return fmt.Errorf("failed to load image template: %w", err)
	}
	if tmpl == nil {
		return &FlowError{
			Code:    FlowNodeErrorInvalidSetting,
			Message: fmt.Sprintf("image template %q doesn't exist, it may have been deleted", tmplID.String()),
		}
	}

	vars, err := buildActionImageVars(n, ctx, &tmpl.Data)
	if err != nil {
		return err
	}

	renderData := tmpl.Data
	renderData.Layers = append([]image.Layer(nil), tmpl.Data.Layers...)

	opts := image.RenderOptions{
		DisallowExternalFetch: ctx.Test != nil,
	}
	if hp, ok := ctx.ImageTemplate.(imageHTTPClientProvider); ok {
		opts.HTTPClient = hp.HTTPClient()
	}

	imgBytes, ext, err := image.RenderImageWithOptions(ctx, tmpl.Width, tmpl.Height, tmpl.Format, &renderData, vars, opts)
	if err != nil {
		return fmt.Errorf("failed to render image: %w", err)
	}
	if len(imgBytes) > maxImageAttachmentBytes {
		return &FlowError{
			Code:    FlowNodeErrorInvalidSetting,
			Message: fmt.Sprintf("the image is %.1f MB, which is too big to send; make the template smaller or use JPEG", float64(len(imgBytes))/1024/1024),
		}
	}

	safeID := sanitizeAttachmentID(n.ID)
	filename := fmt.Sprintf("image_%s.%s", safeID, ext)
	for i := 2; ; i++ {
		if _, exists := ctx.GetAttachment(filename); !exists {
			break
		}
		filename = fmt.Sprintf("image_%s_%d.%s", safeID, i, ext)
	}
	if err := ctx.StoreAttachmentChecked(filename, imgBytes); err != nil {
		return &FlowError{Code: FlowNodeErrorInvalidSetting, Message: err.Error()}
	}

	attachmentURI := AttachmentURIPrefix + filename
	resultMap := map[string]thing.Thing{
		"url":        thing.NewString(attachmentURI),
		"attachment": thing.NewString(attachmentURI),
		"filename":   thing.NewString(filename),
		"width":      thing.NewInt(tmpl.Width),
		"height":     thing.NewInt(tmpl.Height),
	}

	ctx.StoreNodeResult(n, thing.NewObject(resultMap))
	return n.ExecuteChildren(ctx)
}

func buildActionImageVars(n *CompiledFlowNode, ctx *FlowContext, tmplData *image.ImageData) (map[string]any, error) {
	vars := make(map[string]any)

	setVar := func(k string, val any) {
		if val == nil {
			return
		}
		cleanK := strings.Trim(k, "{} ")
		vars[k] = val
		vars[cleanK] = val

		if m, ok := val.(map[string]any); ok {
			for subK, subV := range m {
				vars[cleanK+"."+subK] = subV
				vars[cleanK+"_"+subK] = subV
			}
		}

		if cleanK == "user.avatar" {
			vars["user.avatar_url"] = val
		} else if cleanK == "user.avatar_url" {
			vars["user.avatar"] = val
		} else if cleanK == "guild.icon" {
			vars["guild.icon_url"] = val
		} else if cleanK == "guild.icon_url" {
			vars["guild.icon"] = val
		}
	}

	if tmplData != nil {
		for _, key := range templatePlaceholders(tmplData) {
			if isPhotoColorKey(key) {
				continue
			}
			candidates := []string{key}
			switch strings.TrimSpace(key) {
			case "user.avatar":
				candidates = []string{"user.avatar_url", "user.avatar"}
			case "guild.icon":
				candidates = []string{"guild.icon_url", "guild.icon"}
			}
			for _, cand := range candidates {
				val, err := ctx.EvalTemplate("{{" + cand + "}}")
				if err != nil || val.IsNil() {
					continue
				}
				if s := val.String(); s != "" && !strings.Contains(s, "{{") {
					setVar(key, s)
					break
				}
			}
		}
	}

	rawVars := strings.TrimSpace(n.Data.ImageVariables)
	if rawVars == "" {
		return vars, nil
	}

	overrides, err := evalImageVariablesMap(ctx, rawVars)
	if err != nil {
		return nil, &FlowError{
			Code:    FlowNodeErrorInvalidSetting,
			Message: err.Error(),
		}
	}

	for _, k := range sortedImageVarKeys(overrides) {
		v := overrides[k]
		cleanK := strings.Trim(k, "{} ")
		if strVal, ok := v.(string); ok && strings.TrimSpace(strVal) == "" {
			if existing, exists := vars[cleanK]; exists && existing != nil && fmt.Sprint(existing) != "" {
				continue
			}
		}
		setVar(k, v)
	}

	return vars, nil
}

func evalImageVariablesMap(ctx *FlowContext, rawVars string) (map[string]any, error) {
	if strings.HasPrefix(rawVars, "{{") && strings.HasSuffix(rawVars, "}}") {
		evaluated, err := ctx.EvalTemplateRaw(rawVars)
		if err != nil {
			return nil, fmt.Errorf("failed to evaluate image variables: %w", err)
		}
		if evaluated.IsNil() {
			return map[string]any{}, nil
		}
		if m, ok := thingToImageValue(evaluated).(map[string]any); ok {
			return m, nil
		}
		if s, ok := evaluated.JSONValue().(string); ok {
			return decodeJSONObject([]byte(s))
		}
		return nil, fmt.Errorf("image variables must evaluate to a JSON object")
	}

	evaluatedJSON, err := evalJSONTemplate(json.RawMessage(rawVars), false, func(template string) (any, error) {
		res, err := ctx.EvalTemplateKeepSpace(template)
		if err != nil {
			return nil, err
		}
		return thingToImageValue(res), nil
	})
	if err != nil {
		return nil, fmt.Errorf("invalid image variables: %w", err)
	}
	return decodeJSONObject(evaluatedJSON)
}

func thingToImageValue(t thing.Thing) any {
	switch t.Type {
	case thing.TypeDiscordUser:
		u := t.DiscordUser()
		displayName := u.DisplayName
		if displayName == "" {
			displayName = u.Username
		}
		avatar := u.AvatarURL()
		return map[string]any{
			"id":           u.ID.String(),
			"username":     u.Username,
			"display_name": displayName,
			"name":         displayName,
			"avatar":       avatar,
			"avatar_url":   avatar,
			"mention":      u.Mention(),
		}
	case thing.TypeDiscordMember:
		m := t.DiscordMember()
		displayName := m.Nick
		if displayName == "" {
			displayName = m.User.DisplayName
		}
		if displayName == "" {
			displayName = m.User.Username
		}
		avatar := m.User.AvatarURL()
		return map[string]any{
			"id":           m.User.ID.String(),
			"username":     m.User.Username,
			"display_name": displayName,
			"name":         displayName,
			"avatar":       avatar,
			"avatar_url":   avatar,
			"mention":      m.Mention(),
		}
	case thing.TypeArray:
		if items, ok := t.Value.([]thing.Thing); ok {
			out := make([]any, len(items))
			for i, item := range items {
				out[i] = thingToImageValue(item)
			}
			return out
		}
	case thing.TypeObject:
		if m, ok := t.Value.(map[string]thing.Thing); ok {
			out := make(map[string]any, len(m))
			for k, v := range m {
				out[k] = thingToImageValue(v)
			}
			return out
		}
	}

	if t.Value == nil {
		return nil
	}
	rv := reflect.ValueOf(t.Value)
	switch rv.Kind() {
	case reflect.Slice, reflect.Array:
		if rv.Type().Elem().Kind() == reflect.Uint8 {
			return t.JSONValue()
		}
		out := make([]any, rv.Len())
		for i := range out {
			out[i] = thingToImageValue(thing.NewGuessTypeWithFallback(rv.Index(i).Interface()))
		}
		return out
	case reflect.Map:
		if rv.Type().Key().Kind() == reflect.String {
			out := make(map[string]any, rv.Len())
			iter := rv.MapRange()
			for iter.Next() {
				out[iter.Key().String()] = thingToImageValue(thing.NewGuessTypeWithFallback(iter.Value().Interface()))
			}
			return out
		}
	}
	return t.JSONValue()
}

func decodeJSONObject(raw []byte) (map[string]any, error) {
	dec := json.NewDecoder(bytes.NewReader(raw))
	dec.UseNumber()
	var decoded any
	if err := dec.Decode(&decoded); err != nil {
		return nil, fmt.Errorf("invalid image variables JSON: %w", err)
	}
	if decoded == nil {
		return map[string]any{}, nil
	}
	m, ok := decoded.(map[string]any)
	if !ok {
		return nil, fmt.Errorf("image variables must be a JSON object")
	}
	return convertJSONNumbers(m).(map[string]any), nil
}

func convertJSONNumbers(v any) any {
	switch val := v.(type) {
	case json.Number:
		if i, err := val.Int64(); err == nil {
			return float64(i)
		}
		if f, err := val.Float64(); err == nil {
			return f
		}
		return val.String()
	case map[string]any:
		out := make(map[string]any, len(val))
		for k, item := range val {
			out[k] = convertJSONNumbers(item)
		}
		return out
	case []any:
		out := make([]any, len(val))
		for i, item := range val {
			out[i] = convertJSONNumbers(item)
		}
		return out
	default:
		return v
	}
}

// templatePlaceholders returns the {{placeholders}} the layers of a template
// use, in a stable order.
func templatePlaceholders(data *image.ImageData) []string {
	seen := make(map[string]bool)
	var keys []string
	for _, layer := range data.Layers {
		collectStrings(reflect.ValueOf(layer), func(s string) {
			for _, m := range reImagePlaceholder.FindAllStringSubmatch(s, -1) {
				key := strings.TrimSpace(m[1])
				if key == "" || seen[key] || len(keys) >= maxImagePlaceholders {
					continue
				}
				seen[key] = true
				keys = append(keys, key)
			}
		})
	}
	return keys
}

// collectStrings calls fn with every string in v, following structs,
// pointers and slices.
func collectStrings(v reflect.Value, fn func(string)) {
	switch v.Kind() {
	case reflect.String:
		fn(v.String())
	case reflect.Pointer, reflect.Interface:
		if !v.IsNil() {
			collectStrings(v.Elem(), fn)
		}
	case reflect.Struct:
		for i := 0; i < v.NumField(); i++ {
			if v.Type().Field(i).IsExported() {
				collectStrings(v.Field(i), fn)
			}
		}
	case reflect.Slice, reflect.Array:
		for i := 0; i < v.Len(); i++ {
			collectStrings(v.Index(i), fn)
		}
	}
}

func sortedImageVarKeys(m map[string]any) []string {
	keys := make([]string, 0, len(m))
	for k := range m {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	return keys
}
