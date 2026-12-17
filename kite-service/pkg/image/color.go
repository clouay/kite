package image

import (
	"context"
	"fmt"
	"image"
	"image/color"
	"math"
	"net/http"
	"regexp"
	"sort"
	"strconv"
	"strings"
)

func clampUnit(v float64) float64 {
	if v < 0 {
		return 0
	}
	if v > 1 {
		return 1
	}
	return v
}

func clampByteInt(v int) uint8 {
	if v < 0 {
		return 0
	}
	if v > 255 {
		return 255
	}
	return uint8(v)
}

func parseColor(s string, opacity float64) color.Color {
	opacity = clampUnit(opacity)
	s = strings.TrimSpace(s)
	if s == "" {
		return color.Transparent
	}
	lower := strings.ToLower(s)
	defaultFallback := color.NRGBA{R: 255, G: 255, B: 255, A: uint8(math.Round(opacity * 255))}

	if strings.HasPrefix(lower, "rgba(") && strings.HasSuffix(lower, ")") {
		parts := strings.Split(s[5:len(s)-1], ",")
		if len(parts) == 4 {
			r := clampByteInt(parseInt(parts[0], 0))
			g := clampByteInt(parseInt(parts[1], 0))
			b := clampByteInt(parseInt(parts[2], 0))
			a := clampUnit(parseFloat(parts[3], 1.0)) * opacity
			return color.NRGBA{R: r, G: g, B: b, A: uint8(math.Round(a * 255))}
		}
		return defaultFallback
	}

	if strings.HasPrefix(lower, "rgb(") && strings.HasSuffix(lower, ")") {
		parts := strings.Split(s[4:len(s)-1], ",")
		if len(parts) == 3 {
			r := clampByteInt(parseInt(parts[0], 0))
			g := clampByteInt(parseInt(parts[1], 0))
			b := clampByteInt(parseInt(parts[2], 0))
			return color.NRGBA{R: r, G: g, B: b, A: uint8(math.Round(opacity * 255))}
		}
		return defaultFallback
	}

	if strings.HasPrefix(s, "#") {
		hex := s[1:]
		switch len(hex) {
		case 3:
			r, err1 := strconv.ParseUint(string([]byte{hex[0], hex[0]}), 16, 8)
			g, err2 := strconv.ParseUint(string([]byte{hex[1], hex[1]}), 16, 8)
			b, err3 := strconv.ParseUint(string([]byte{hex[2], hex[2]}), 16, 8)
			if err1 == nil && err2 == nil && err3 == nil {
				return color.NRGBA{R: uint8(r), G: uint8(g), B: uint8(b), A: uint8(math.Round(opacity * 255))}
			}
			return defaultFallback
		case 6:
			r, err1 := strconv.ParseUint(hex[0:2], 16, 8)
			g, err2 := strconv.ParseUint(hex[2:4], 16, 8)
			b, err3 := strconv.ParseUint(hex[4:6], 16, 8)
			if err1 == nil && err2 == nil && err3 == nil {
				return color.NRGBA{R: uint8(r), G: uint8(g), B: uint8(b), A: uint8(math.Round(opacity * 255))}
			}
			return defaultFallback
		case 8:
			r, err1 := strconv.ParseUint(hex[0:2], 16, 8)
			g, err2 := strconv.ParseUint(hex[2:4], 16, 8)
			b, err3 := strconv.ParseUint(hex[4:6], 16, 8)
			a, err4 := strconv.ParseUint(hex[6:8], 16, 8)
			if err1 == nil && err2 == nil && err3 == nil && err4 == nil {
				return color.NRGBA{R: uint8(r), G: uint8(g), B: uint8(b), A: uint8(math.Round(float64(a) * opacity))}
			}
			return defaultFallback
		default:
			return defaultFallback
		}
	}

	switch lower {
	case "white":
		return color.NRGBA{R: 255, G: 255, B: 255, A: uint8(math.Round(opacity * 255))}
	case "black":
		return color.NRGBA{R: 0, G: 0, B: 0, A: uint8(math.Round(opacity * 255))}
	case "transparent":
		return color.Transparent
	}

	return defaultFallback
}

// hasExplicitAlpha reports whether s specifies an alpha channel (<100% or explicit rgba/#RRGGBBAA).
func hasExplicitAlpha(s string) bool {
	s = strings.ToLower(strings.TrimSpace(s))
	if strings.HasPrefix(s, "rgba(") || s == "transparent" {
		return true
	}
	return strings.HasPrefix(s, "#") && len(s) == 9
}

func parseInt(s string, fallback int) int {
	i, err := strconv.Atoi(strings.TrimSpace(s))
	if err != nil {
		return fallback
	}
	return i
}

var varRegex = regexp.MustCompile(`\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}`)

func computeImageColors(img image.Image) (avgHex string, domHex string) {
	if img == nil {
		return "#f26522", "#f26522"
	}
	bounds := img.Bounds()
	w := bounds.Dx()
	h := bounds.Dy()
	if w <= 0 || h <= 0 {
		return "#f26522", "#f26522"
	}

	var rSum, gSum, bSum, count uint64
	bucketCounts := make(map[string]int)
	bucketColors := make(map[string][3]uint8)

	stepX := int(math.Max(1, float64(w)/64))
	stepY := int(math.Max(1, float64(h)/64))

	for y := bounds.Min.Y; y < bounds.Max.Y; y += stepY {
		for x := bounds.Min.X; x < bounds.Max.X; x += stepX {
			c := color.NRGBAModel.Convert(img.At(x, y)).(color.NRGBA)
			if c.A < 128 {
				continue
			}

			rSum += uint64(c.R)
			gSum += uint64(c.G)
			bSum += uint64(c.B)
			count++

			qr := (c.R/32)*32 + 16
			qg := (c.G/32)*32 + 16
			qb := (c.B/32)*32 + 16
			key := fmt.Sprintf("%03d,%03d,%03d", qr, qg, qb)
			bucketCounts[key]++
			bucketColors[key] = [3]uint8{qr, qg, qb}
		}
	}

	if count == 0 {
		return "#f26522", "#f26522"
	}

	avgR := uint8(rSum / count)
	avgG := uint8(gSum / count)
	avgB := uint8(bSum / count)
	avgHex = fmt.Sprintf("#%02x%02x%02x", avgR, avgG, avgB)

	keys := make([]string, 0, len(bucketCounts))
	for k := range bucketCounts {
		keys = append(keys, k)
	}
	sort.Strings(keys)

	maxScore := -1
	bestKey := ""
	for _, key := range keys {
		cnt := bucketCounts[key]
		rgb := bucketColors[key]
		maxC := math.Max(float64(rgb[0]), math.Max(float64(rgb[1]), float64(rgb[2])))
		minC := math.Min(float64(rgb[0]), math.Min(float64(rgb[1]), float64(rgb[2])))
		sat := maxC - minC
		score := cnt * int(sat+30)
		if score > maxScore {
			maxScore = score
			bestKey = key
		}
	}

	if bestKey != "" {
		rgb := bucketColors[bestKey]
		domHex = fmt.Sprintf("#%02x%02x%02x", rgb[0], rgb[1], rgb[2])
	} else {
		domHex = avgHex
	}

	return avgHex, domHex
}

func invertHexColor(hex string) string {
	hex = strings.TrimPrefix(strings.TrimSpace(hex), "#")
	if len(hex) != 6 {
		return "#ffffff"
	}
	r, err1 := strconv.ParseUint(hex[0:2], 16, 8)
	g, err2 := strconv.ParseUint(hex[2:4], 16, 8)
	b, err3 := strconv.ParseUint(hex[4:6], 16, 8)
	if err1 != nil || err2 != nil || err3 != nil {
		return "#ffffff"
	}
	return fmt.Sprintf("#%02x%02x%02x", 255-uint8(r), 255-uint8(g), 255-uint8(b))
}

var photoColorRegex = regexp.MustCompile(`\{[^{}]*\.(average|dominant|color|inverse|inverted|average_inverse|dominant_inverse)\s*\}`)

func gradientUsesPhotoColors(g *Gradient) bool {
	if g == nil {
		return false
	}
	for _, stop := range g.Stops {
		if photoColorRegex.MatchString(stop.Color) {
			return true
		}
	}
	return false
}

func usesPhotoColors(data *ImageData) bool {
	if data == nil {
		return false
	}
	for _, l := range data.Layers {
		for _, s := range []string{
			l.ShowIf, l.Color, l.OverlayColor, l.BorderColor,
			l.StrokeColor, l.ShadowColor, l.FillColor,
			l.BackgroundColor, l.TextColor, l.Content, l.Label,
			l.ImageURL, l.Value, l.MaxValue,
		} {
			if photoColorRegex.MatchString(s) {
				return true
			}
		}
		if gradientUsesPhotoColors(l.Gradient) || gradientUsesPhotoColors(l.FillGradient) {
			return true
		}
		if l.ItemTemplate != nil {
			for _, s := range []string{
				l.ItemTemplate.RankColor, l.ItemTemplate.NameColor,
				l.ItemTemplate.ScoreColor, l.ItemTemplate.RowBackgroundColor,
				l.ItemTemplate.AlternateRowColor,
			} {
				if photoColorRegex.MatchString(s) {
					return true
				}
			}
		}
		for _, st := range l.Strokes {
			if photoColorRegex.MatchString(st.Color) {
				return true
			}
		}
	}
	return false
}

func repeaterMaxItems(layer Layer) int {
	maxItems := layer.MaxItems
	if maxItems <= 0 {
		maxItems = 5
	}
	if maxItems > 25 {
		maxItems = 25
	}
	return maxItems
}

// imageLayerURLs returns URIs referenced by layers (including repeater avatars).
func imageLayerURLs(layers []Layer, vars map[string]any) []string {
	var urls []string
	for _, layer := range layers {
		switch layer.Type {
		case LayerTypeImage:
			imgURL := interpolateString(resolveLayerValue(layer, "image_url", layer.ImageURL, vars), vars)
			if imgURL == "" {
				imgURL = DefaultPlaceholderPhoto
			}
			urls = append(urls, imgURL)
		case LayerTypeRepeater:
			if layer.ItemTemplate != nil && !layer.ItemTemplate.ShowAvatar {
				continue
			}
			itemsExpr := resolveLayerValue(layer, "items", layer.ItemsExpression, vars)
			items := resolveArrayVar(itemsExpr, vars)
			maxItems := repeaterMaxItems(layer)
			if len(items) > maxItems {
				items = items[:maxItems]
			}
			avatarField := "avatar"
			if layer.ItemTemplate != nil && layer.ItemTemplate.AvatarField != "" {
				avatarField = layer.ItemTemplate.AvatarField
			}
			for _, item := range items {
				if itemMap, ok := item.(map[string]any); ok {
					if raw, exists := itemMap[avatarField]; exists && raw != nil {
						u := strings.TrimSpace(fmt.Sprint(raw))
						if u != "" && u != "<nil>" {
							urls = append(urls, u)
						}
					}
				}
			}
		}
	}
	return urls
}

func calculateAndInjectPhotoColors(f *imageFetcher, layers []Layer, vars map[string]any) {
	if len(layers) == 0 || vars == nil {
		return
	}

	imgIdx := 0
	usedSlugs := make(map[string]int)

	for _, layer := range layers {
		if layer.Type != LayerTypeImage {
			continue
		}

		imgSrc := resolveLayerValue(layer, "image_url", layer.ImageURL, vars)
		imgURL := interpolateString(imgSrc, vars)
		if imgURL == "" {
			imgURL = DefaultPlaceholderPhoto
		}

		img := f.get(imgURL)
		if img == nil {
			img = f.get(DefaultPlaceholderPhoto)
		}

		avgHex, domHex := computeImageColors(img)
		invHex := invertHexColor(avgHex)
		domInvHex := invertHexColor(domHex)

		inject := func(prefix string) {
			vars[prefix+".average"] = avgHex
			vars[prefix+".dominant"] = domHex
			vars[prefix+".color"] = avgHex
			vars[prefix+".inverse"] = invHex
			vars[prefix+".inverted"] = invHex
			vars[prefix+".average_inverse"] = invHex
			vars[prefix+".dominant_inverse"] = domInvHex
		}

		if strings.Contains(layer.ImageURL, "{{") {
			matches := varRegex.FindAllStringSubmatch(layer.ImageURL, -1)
			for _, m := range matches {
				inject(m[1])
			}
		}

		for _, k := range orderedKeys(vars) {
			v := vars[k]
			if s, ok := v.(string); ok && (s == imgURL || s == imgSrc) {
				cleanK := strings.Trim(k, "{} ")
				inject(cleanK)
			}
		}

		if layer.ID != "" {
			inject(layer.ID)
		}

		if layer.Name != "" {
			s := slugify(layer.Name)
			count := usedSlugs[s]
			usedSlugs[s]++
			if count == 0 {
				inject(s)
			} else {
				inject(fmt.Sprintf("%s_%d", s, count+1))
			}
		}

		inject(fmt.Sprintf("image_%d", imgIdx+1))
		inject(fmt.Sprintf("photo_%d", imgIdx+1))

		if imgIdx == 0 {
			inject("photo")
			inject("avatar")
			inject("image")
		}

		imgIdx++
	}
}

// ExtractImageColors extracts dominant, average, inverse, and dominantInverse hex colors for an image URI.
func ExtractImageColors(ctx context.Context, uri string) (dominant string, average string, inverse string, dominantInverse string) {
	dom, avg, inv, domInv, err := ExtractImageColorsWithClient(ctx, nil, uri)
	if err == nil {
		return dom, avg, inv, domInv
	}
	f := newImageFetcher(ctx)
	img := f.get(DefaultPlaceholderPhoto)
	avgHex, domHex := computeImageColors(img)
	return domHex, avgHex, invertHexColor(avgHex), invertHexColor(domHex)
}

// ExtractImageColorsWithClient extracts image colors using the supplied HTTP client and returns an error if loading fails.
func ExtractImageColorsWithClient(ctx context.Context, client *http.Client, rawURL string) (dominant, average, inverse, dominantInverse string, err error) {
	if ctx == nil {
		ctx = context.Background()
	}
	fetchCtx, cancel := context.WithTimeout(ctx, renderFetchTimeout)
	defer cancel()

	f := newImageFetcherWithOptions(fetchCtx, RenderOptions{HTTPClient: client})
	uri := strings.TrimSpace(rawURL)
	if uri == "" {
		return "", "", "", "", fmt.Errorf("image url is required")
	}
	img := f.get(uri)
	if img == nil {
		return "", "", "", "", fmt.Errorf("failed to fetch or decode image")
	}
	avgHex, domHex := computeImageColors(img)
	return domHex, avgHex, invertHexColor(avgHex), invertHexColor(domHex), nil
}
