package image

import (
	"encoding/json"
	"fmt"
	"regexp"
	"sort"
	"strconv"
	"strings"
)

func isValidVarExpr(s string) bool {
	if s == "" || len(s) > 120 {
		return false
	}
	for _, r := range s {
		if !((r >= 'a' && r <= 'z') || (r >= 'A' && r <= 'Z') || (r >= '0' && r <= '9') || r == '_' || r == '.' || r == '-' || r == ':' || r == '(' || r == ')' || r == '\'') {
			return false
		}
	}
	return true
}

func interpolateString(s string, vars map[string]any) string {
	if s == "" || len(vars) == 0 {
		return s
	}
	if !strings.Contains(s, "{") {
		return s
	}

	// One pass over the text for both {{expr}} and {expr}. Values put in are
	// never scanned again, so a value that contains a placeholder itself, like
	// a nickname of "{{username}}", can't loop forever or pull in other values.
	var sb strings.Builder
	sb.Grow(len(s))
	i := 0
	for i < len(s) {
		open := strings.IndexByte(s[i:], '{')
		if open == -1 {
			sb.WriteString(s[i:])
			break
		}
		open += i
		sb.WriteString(s[i:open])

		if strings.HasPrefix(s[open:], "{{") {
			closeIdx := strings.Index(s[open+2:], "}}")
			if closeIdx == -1 {
				sb.WriteString(s[open:])
				break
			}
			closeIdx += open + 2
			sb.WriteString(formatVar(resolveVar(strings.TrimSpace(s[open+2:closeIdx]), vars)))
			i = closeIdx + 2
			continue
		}

		closeIdx := strings.IndexByte(s[open+1:], '}')
		if closeIdx == -1 {
			sb.WriteString(s[open:])
			break
		}
		closeIdx += open + 1
		expr := strings.TrimSpace(s[open+1 : closeIdx])
		if isValidVarExpr(expr) {
			sb.WriteString(formatVar(resolveVar(expr, vars)))
		} else {
			sb.WriteString(s[open : closeIdx+1])
		}
		i = closeIdx + 1
	}
	return sb.String()
}

// orderedKeys returns the keys of vars shortest first, then alphabetically.
// Lookups that scan vars use it so they pick the same key on every render
// instead of following Go's random map order.
func orderedKeys(vars map[string]any) []string {
	keys := make([]string, 0, len(vars))
	for k := range vars {
		keys = append(keys, k)
	}
	sort.Slice(keys, func(i, j int) bool {
		if len(keys[i]) != len(keys[j]) {
			return len(keys[i]) < len(keys[j])
		}
		return keys[i] < keys[j]
	})
	return keys
}

func formatVar(val any) string {
	if val == nil {
		return ""
	}
	str := fmt.Sprint(val)
	if str == "<nil>" {
		return ""
	}
	return str
}

// resolveLayerValue searches vars for any key targeting this layer and field.
// Supports:
// 1. imagename.layerID.fieldName (e.g. "welcome_card.avatar.image_url" or "{{welcome_card.avatar.image_url}}")
// 2. layerID.fieldName (e.g. "avatar.image_url" or "avatar.url")
// 3. layerID (e.g. "avatar")
var slugRegex = regexp.MustCompile("[^a-z0-9]+")

func slugify(s string) string {
	s = strings.ToLower(s)
	s = slugRegex.ReplaceAllString(s, "_")
	return strings.Trim(s, "_")
}

func resolveLayerValue(layer Layer, fieldName string, defaultValue string, vars map[string]any) string {
	if len(vars) == 0 {
		return defaultValue
	}

	aliases := []string{fieldName}
	if fieldName == "content" || fieldName == "text" {
		aliases = []string{"text", "content"}
	} else if fieldName == "image_url" || fieldName == "url" || fieldName == "avatar" {
		aliases = []string{"image_url", "url", "avatar", "image"}
	} else if fieldName == "label" {
		aliases = []string{"label", "text"}
	} else if fieldName == "items" || fieldName == "items_expression" {
		aliases = []string{"items", "items_expression"}
	} else if fieldName == "value" {
		aliases = []string{"value"}
	} else if fieldName == "max_value" {
		aliases = []string{"max_value"}
	}

	// Build key candidates for this layer (ID, friendly Name, slugified name)
	candidates := make([]string, 0, 6)
	if layer.ID != "" {
		candidates = append(candidates, layer.ID)
	}
	if layer.Name != "" {
		candidates = append(candidates, layer.Name)
		slug := slugify(layer.Name)
		if slug != "" && slug != strings.ToLower(layer.ID) {
			candidates = append(candidates, slug)
		}
	}

	// 1. Check candidate + alias combinations (e.g. "player_name.text", "xp_value", "avatar_url")
	for _, cand := range candidates {
		for _, alias := range aliases {
			keyDot := cand + "." + alias
			keyUnder := cand + "_" + alias

			for _, k := range []string{keyDot, keyUnder} {
				if val, ok := vars[k]; ok && val != nil && fmt.Sprint(val) != "" {
					return fmt.Sprint(val)
				}
				if val, ok := vars["{{"+k+"}}"]; ok && val != nil && fmt.Sprint(val) != "" {
					return fmt.Sprint(val)
				}
			}
		}
	}

	// 2. Direct layer ID check (e.g. vars["player_name"] or vars["badge-1"])
	if layer.ID != "" {
		if val, ok := vars[layer.ID]; ok && val != nil && fmt.Sprint(val) != "" {
			return fmt.Sprint(val)
		}
		if val, ok := vars["{{"+layer.ID+"}}"]; ok && val != nil && fmt.Sprint(val) != "" {
			return fmt.Sprint(val)
		}
	}

	isExplicitImageURL := (fieldName == "image_url" || fieldName == "url" || fieldName == "avatar") &&
		(strings.HasPrefix(defaultValue, "http://") || strings.HasPrefix(defaultValue, "https://") || strings.HasPrefix(defaultValue, "data:") || strings.HasPrefix(defaultValue, "/")) &&
		defaultValue != DefaultPlaceholderPhoto

	// 3. Candidate name check alone, provided defaultValue doesn't contain an inline template placeholder
	// (If defaultValue has "{{ ... }}", the variable is likely for interpolation inside that template)
	if !strings.Contains(defaultValue, "{{") && !isExplicitImageURL {
		for _, cand := range candidates {
			if val, ok := vars[cand]; ok && val != nil && fmt.Sprint(val) != "" {
				return fmt.Sprint(val)
			}
			if val, ok := vars["{{"+cand+"}}"]; ok && val != nil && fmt.Sprint(val) != "" {
				return fmt.Sprint(val)
			}
		}
	}

	// 4. Iterate vars to find any matching suffix like "rank_card.username.text" or "{{rank_card.username.text}}"
	for _, cand := range candidates {
		for _, alias := range aliases {
			targetSuffix := "." + cand + "." + alias
			targetUnderSuffix := "." + cand + "_" + alias
			for _, k := range orderedKeys(vars) {
				v := vars[k]
				if v == nil || fmt.Sprint(v) == "" {
					continue
				}
				cleanK := strings.Trim(k, "{} ")
				if strings.HasSuffix(cleanK, targetSuffix) || strings.HasSuffix(cleanK, targetUnderSuffix) {
					return fmt.Sprint(v)
				}
			}
		}

		if !isExplicitImageURL {
			// Suffix match on candidate alone (e.g. ".username")
			candSuffix := "." + cand
			for _, k := range orderedKeys(vars) {
				v := vars[k]
				if v == nil || fmt.Sprint(v) == "" {
					continue
				}
				cleanK := strings.Trim(k, "{} ")
				if strings.HasSuffix(cleanK, candSuffix) {
					return fmt.Sprint(v)
				}
			}
		}
	}

	return defaultValue
}

func isSampleVal(v any) bool {
	if v == nil {
		return true
	}
	s := strings.TrimSpace(fmt.Sprint(v))
	return strings.HasPrefix(s, "Sample ") || strings.HasPrefix(s, "sample_")
}

func resolveVar(path string, vars map[string]any) any {
	if len(vars) == 0 {
		return ""
	}
	clean := strings.Trim(path, "{} ")

	// Prefer exact match if not sample
	if v, ok := vars[clean]; ok && v != nil && fmt.Sprint(v) != "" && !isSampleVal(v) {
		return v
	}
	if v, ok := vars[path]; ok && v != nil && fmt.Sprint(v) != "" && !isSampleVal(v) {
		return v
	}
	if v, ok := vars["{{"+clean+"}}"]; ok && v != nil && fmt.Sprint(v) != "" && !isSampleVal(v) {
		return v
	}

	// 0. High priority avatar and user lookups
	if clean == "avatar" || clean == "avatar_url" || clean == "image_avatar" {
		for _, ak := range []string{"avatar_url", "avatar", "image_avatar", "user.avatar_url", "user.avatar", "user_avatar_url"} {
			if v, ok := vars[ak]; ok && v != nil && !isSampleVal(v) {
				return v
			}
		}
	}
	if clean == "username" {
		for _, uk := range []string{"username", "user.username", "user_username"} {
			if v, ok := vars[uk]; ok && v != nil && !isSampleVal(v) {
				return v
			}
		}
	}

	// 1. Try url / value / image suffix aliases
	if !strings.HasSuffix(clean, "_url") {
		if v, ok := vars[clean+"_url"]; ok && v != nil && fmt.Sprint(v) != "" && !isSampleVal(v) {
			return v
		}
	}
	if strings.HasSuffix(clean, "_url") {
		if v, ok := vars[strings.TrimSuffix(clean, "_url")]; ok && v != nil && fmt.Sprint(v) != "" && !isSampleVal(v) {
			return v
		}
	}
	if !strings.HasSuffix(clean, "_value") {
		if v, ok := vars[clean+"_value"]; ok && v != nil && fmt.Sprint(v) != "" && !isSampleVal(v) {
			return v
		}
	}
	if strings.HasSuffix(clean, "_value") {
		if v, ok := vars[strings.TrimSuffix(clean, "_value")]; ok && v != nil && fmt.Sprint(v) != "" && !isSampleVal(v) {
			return v
		}
	}

	// 2. Case-insensitive lookup (non-sample)
	for _, k := range orderedKeys(vars) {
		v := vars[k]
		kClean := strings.Trim(k, "{} ")
		if strings.EqualFold(kClean, clean) && v != nil && fmt.Sprint(v) != "" && !isSampleVal(v) {
			return v
		}
		if !strings.HasSuffix(clean, "_url") && strings.EqualFold(kClean, clean+"_url") && v != nil && fmt.Sprint(v) != "" && !isSampleVal(v) {
			return v
		}
		if strings.HasSuffix(clean, "_url") && strings.EqualFold(kClean, strings.TrimSuffix(clean, "_url")) && v != nil && fmt.Sprint(v) != "" && !isSampleVal(v) {
			return v
		}
	}

	// 3. Dot path or prefix matching
	cleanSuffix := "." + clean
	for _, k := range orderedKeys(vars) {
		v := vars[k]
		kClean := strings.Trim(k, "{} ")
		if strings.HasSuffix(kClean, cleanSuffix) && v != nil && fmt.Sprint(v) != "" && !isSampleVal(v) {
			return v
		}
	}

	parts := strings.Split(clean, ".")
	if len(parts) > 1 {
		last := parts[len(parts)-1]
		if v, ok := vars[last]; ok && v != nil && !isSampleVal(v) {
			return v
		}
		if v, ok := vars[last+"_url"]; ok && v != nil && !isSampleVal(v) {
			return v
		}
		if v, ok := vars[last+"_value"]; ok && v != nil && !isSampleVal(v) {
			return v
		}
		flat := strings.ReplaceAll(clean, ".", "_")
		if v, ok := vars[flat]; ok && v != nil && !isSampleVal(v) {
			return v
		}
	}

	var cur any = vars
	for _, part := range parts {
		if m, ok := cur.(map[string]any); ok {
			cur = m[part]
		} else {
			cur = nil
			break
		}
	}
	if cur != nil && !isSampleVal(cur) {
		return cur
	}

	// Fallback to sample values if present
	if v, ok := vars[clean]; ok && v != nil && fmt.Sprint(v) != "" {
		return v
	}
	if !strings.HasSuffix(clean, "_url") {
		if v, ok := vars[clean+"_url"]; ok && v != nil && fmt.Sprint(v) != "" {
			return v
		}
	}
	if cur != nil {
		return cur
	}
	return ""
}

func resolveArrayVar(key string, vars map[string]any) []any {
	if key == "" {
		return nil
	}
	val := resolveVar(key, vars)
	if val == nil || val == "" {
		return nil
	}
	if arr, ok := val.([]any); ok {
		return arr
	}
	if arr, ok := val.([]map[string]any); ok {
		res := make([]any, len(arr))
		for i, v := range arr {
			res[i] = v
		}
		return res
	}
	if str, ok := val.(string); ok && strings.HasPrefix(strings.TrimSpace(str), "[") {
		var parsed []any
		if err := json.Unmarshal([]byte(str), &parsed); err == nil {
			return parsed
		}
	}
	return nil
}

func parseFloat(s string, fallback float64) float64 {
	f, err := strconv.ParseFloat(strings.TrimSpace(s), 64)
	if err != nil {
		return fallback
	}
	return f
}
