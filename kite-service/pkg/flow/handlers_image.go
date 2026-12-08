package flow

import (
	"encoding/json"
	"fmt"
	"reflect"
	"regexp"
	"sort"
	"strings"

	"github.com/kitecloud/kite/kite-service/pkg/eval"
	"github.com/kitecloud/kite/kite-service/pkg/image"
	"github.com/kitecloud/kite/kite-service/pkg/thing"
)

var (
	reEmptyJSONComma   = regexp.MustCompile(`:\s*,`)
	reEmptyJSONBrace   = regexp.MustCompile(`:\s*}`)
	reEmptyJSONBracket = regexp.MustCompile(`:\s*\]`)

	// reImagePlaceholder finds the {{placeholders}} of an image template.
	reImagePlaceholder = regexp.MustCompile(`\{\{\s*([^{}]+?)\s*\}\}`)
)

// maxImagePlaceholders bounds how many placeholders of a template are filled
// in from the flow, like {{user.username}} or {{guild.name}}.
const maxImagePlaceholders = 50

// maxImageAttachmentBytes is the largest image the block sends, Discord
// refuses bigger files from most bots.
const maxImageAttachmentBytes = 8 * 1024 * 1024

func isPhotoColorKey(key string) bool {
	lower := strings.ToLower(strings.TrimSpace(key))
	if strings.HasPrefix(lower, "photo.") || strings.HasPrefix(lower, "avatar.") {
		return true
	}
	for _, suffix := range []string{".average", ".dominant", ".inverse", ".inverted", ".dominant_inverse", ".average_inverse", ".color"} {
		if strings.HasSuffix(lower, suffix) {
			return true
		}
	}
	return false
}

func sanitizeJSONVariables(s string) string {
	s = reEmptyJSONComma.ReplaceAllString(s, ": null,")
	s = reEmptyJSONBrace.ReplaceAllString(s, ": null}")
	s = reEmptyJSONBracket.ReplaceAllString(s, ": null]")
	return s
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

	vars := buildActionImageVars(n, ctx, &tmpl.Data)

	// Rendering doesn't change the layers, the slice is copied so it never
	// shares a backing array with the template if that ever changes.
	renderData := tmpl.Data
	renderData.Layers = append([]image.Layer(nil), tmpl.Data.Layers...)

	imgBytes, ext, err := image.RenderImageContext(ctx, tmpl.Width, tmpl.Height, tmpl.Format, &renderData, vars)
	if err != nil {
		return fmt.Errorf("failed to render image: %w", err)
	}
	if len(imgBytes) > maxImageAttachmentBytes {
		return &FlowError{
			Code:    FlowNodeErrorInvalidSetting,
			Message: fmt.Sprintf("the image is %.1f MB, which is too big to send, make the template smaller or use JPEG", float64(len(imgBytes))/1024/1024),
		}
	}

	// A block in a loop makes an image each time, each gets its own name so
	// they don't replace each other.
	filename := fmt.Sprintf("image_%s.%s", n.ID, ext)
	for i := 2; ; i++ {
		if _, exists := ctx.GetAttachment(filename); !exists {
			break
		}
		filename = fmt.Sprintf("image_%s_%d.%s", n.ID, i, ext)
	}
	attachmentURI := AttachmentURIPrefix + filename
	ctx.StoreAttachment(filename, imgBytes)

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

// buildActionImageVars resolves template auto-fill variables and block ImageVariables overrides.
func buildActionImageVars(n *CompiledFlowNode, ctx *FlowContext, tmplData *image.ImageData) map[string]any {
	// The template's sample data is only for previews in the editor, real
	// images only show what the flow gives them.
	vars := make(map[string]any)

	setVar := func(k string, val any) {
		if val == nil {
			return
		}
		cleanK := strings.Trim(k, "{} ")
		vars[k] = val
		vars[cleanK] = val

		// If val is a map (e.g. user or member object), unpack sub-properties under cleanK
		if m, ok := val.(map[string]any); ok {
			for subK, subV := range m {
				vars[cleanK+"."+subK] = subV
				vars[cleanK+"_"+subK] = subV
			}
		}

		// Paired alias syncing for shorthand image URLs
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

	// Placeholders of the template that are Kite placeholders, like
	// {{user.username}} or {{guild.name}}, are filled in from the flow. The
	// variables of the block are set after, so they take precedence.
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
				// Placeholders that aren't Kite's can come back as they are written.
				if s := val.String(); s != "" && !strings.Contains(s, "{{") {
					setVar(key, s)
					break
				}
			}
		}
	}

	if n.Data.ImageVariables != "" {
		var rawMap map[string]any
		if err := json.Unmarshal([]byte(n.Data.ImageVariables), &rawMap); err == nil {
			for _, k := range sortedImageVarKeys(rawMap) {
				v := rawMap[k]
				cleanK := strings.Trim(k, "{} ")
				strVal, isString := v.(string)
				if isString {
					if strings.TrimSpace(strVal) == "" {
						if existing, exists := vars[cleanK]; exists && existing != nil && fmt.Sprint(existing) != "" {
							continue
						}
					}
					if strings.Contains(strVal, "{") {
						evaluated, err := ctx.EvalTemplate(strVal)
						if err == nil {
							if evaluated.Type == thing.TypeArray || evaluated.Type == thing.TypeObject || evaluated.Type == thing.TypeAny {
								if raw, marshalErr := eval.ThingJSON(evaluated); marshalErr == nil {
									var decoded any
									if unmarshalErr := json.Unmarshal(raw, &decoded); unmarshalErr == nil {
										switch decoded.(type) {
										case []any, map[string]any:
											setVar(k, decoded)
											continue
										}
									}
								}
							}
							s := evaluated.String()
							if strings.TrimSpace(s) == "" {
								if existing, exists := vars[cleanK]; exists && existing != nil && fmt.Sprint(existing) != "" {
									continue
								}
							}
							setVar(k, s)
						} else {
							setVar(k, v)
						}
					} else {
						setVar(k, v)
					}
				} else {
					setVar(k, v)
				}
			}
		} else {
			evaluated, err := ctx.EvalTemplateRaw(n.Data.ImageVariables)
			if err == nil {
				val := evaluated.JSONValue()
				if m, ok := val.(map[string]any); ok {
					for _, k := range sortedImageVarKeys(m) {
						setVar(k, m[k])
					}
				} else {
					rawStr := evaluated.String()
					if rawStr != "" {
						sanitized := sanitizeJSONVariables(rawStr)
						var fallbackMap map[string]any
						if err := json.Unmarshal([]byte(sanitized), &fallbackMap); err == nil {
							for _, k := range sortedImageVarKeys(fallbackMap) {
								setVar(k, fallbackMap[k])
							}
						}
					}
				}
			}
		}
	}

	return vars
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
