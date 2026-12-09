package image

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"image"
	"image/color"
	"image/draw"
	_ "image/gif"
	"image/jpeg"
	_ "image/png"
	"io"
	"math"
	"net"
	"net/http"
	"os"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"time"
	"unicode/utf8"

	xdraw "golang.org/x/image/draw"
	_ "golang.org/x/image/webp"

	"github.com/fogleman/gg"
	"golang.org/x/image/font"
)

const (
	maxImageDownloadBytes = 8 * 1024 * 1024 // 8 MB max remote image size
	maxDecodedDimension   = 4096            // Max 4096x4096 decoded image
	maxImageCacheEntries  = 40
	// maxFetchesPerRender bounds the images one render downloads, a repeater
	// with avatars counts one for each row.
	maxFetchesPerRender = 40
	maxParallelFetches  = 6
	// renderFetchTimeout is how long one render may spend downloading images,
	// it renders with what it has after that.
	renderFetchTimeout = 10 * time.Second
	// maxFontSize bounds text sizes, newFontFace caps them at the same size.
	maxFontSize        = 400
	maxDrawStrokes     = 200
	maxPointsPerStroke = 1000
	maxOutlinePoints   = 1600
	maxLineStrokeWidth = 40.0
)

var (
	httpClient = newSafeHTTPClient()

	imgCacheLock sync.RWMutex
	imgCache     = make(map[string]image.Image)
)

func isPrivateOrReservedIP(ip net.IP) bool {
	if ip == nil {
		return true
	}
	if ip.IsLoopback() || ip.IsLinkLocalUnicast() || ip.IsLinkLocalMulticast() || ip.IsPrivate() || ip.IsUnspecified() {
		return true
	}
	// Block CGNAT 100.64.0.0/10 and cloud metadata 169.254.0.0/16 explicitly
	if ip4 := ip.To4(); ip4 != nil {
		if ip4[0] == 127 || ip4[0] == 10 || ip4[0] == 0 {
			return true
		}
		if ip4[0] == 172 && ip4[1] >= 16 && ip4[1] <= 31 {
			return true
		}
		if ip4[0] == 192 && ip4[1] == 168 {
			return true
		}
		if ip4[0] == 169 && ip4[1] == 254 {
			return true
		}
		if ip4[0] == 100 && ip4[1] >= 64 && ip4[1] <= 127 {
			return true
		}
	}
	return false
}

func newSafeHTTPClient() *http.Client {
	dialer := &net.Dialer{
		Timeout:   3 * time.Second,
		KeepAlive: 15 * time.Second,
	}
	transport := &http.Transport{
		MaxIdleConns:        32,
		IdleConnTimeout:     30 * time.Second,
		TLSHandshakeTimeout: 3 * time.Second,
		DialContext: func(ctx context.Context, network, addr string) (net.Conn, error) {
			host, port, err := net.SplitHostPort(addr)
			if err != nil {
				return nil, err
			}
			ips, err := net.DefaultResolver.LookupIPAddr(ctx, host)
			if err != nil || len(ips) == 0 {
				return nil, fmt.Errorf("failed to resolve host %s", host)
			}
			allowLocal := os.Getenv("KITE_ALLOW_LOCAL_IMAGE_FETCH") == "1"
			var targetIP net.IP
			for _, ipAddr := range ips {
				if !allowLocal && isPrivateOrReservedIP(ipAddr.IP) {
					return nil, fmt.Errorf("blocked private or reserved IP address for host %s", host)
				}
				if targetIP == nil {
					targetIP = ipAddr.IP
				}
			}
			return dialer.DialContext(ctx, network, net.JoinHostPort(targetIP.String(), port))
		},
	}
	return &http.Client{
		Timeout:   4 * time.Second,
		Transport: transport,
	}
}

func measureTextWidth(face font.Face, s string) float64 {
	return float64(font.MeasureString(face, s)) / 64.0
}

func measureTextWidthWithSpacing(face font.Face, s string, letterSpacing float64) float64 {
	if s == "" {
		return 0
	}
	w := measureTextWidth(face, s)
	if letterSpacing != 0 {
		runeCount := utf8.RuneCountInString(s)
		if runeCount > 1 {
			w += float64(runeCount-1) * letterSpacing
		}
	}
	if w < 0 {
		return 0
	}
	return w
}

func drawStringWithSpacing(dc *gg.Context, face font.Face, text string, x, y, letterSpacing float64) {
	if text == "" {
		return
	}
	if letterSpacing == 0 {
		dc.DrawString(text, x, y)
		return
	}
	curX := x
	for _, r := range text {
		dc.DrawString(string(r), curX, y)
		if adv, ok := face.GlyphAdvance(r); ok {
			curX += float64(adv)/64.0 + letterSpacing
		}
	}
}

func wrapTextCSS(face font.Face, text string, maxWidth float64) []string {
	return wrapTextCSSWithSpacing(face, text, maxWidth, 0)
}

func wrapTextCSSWithSpacing(face font.Face, text string, maxWidth float64, letterSpacing float64) []string {
	paragraphs := strings.Split(text, "\n")
	if maxWidth <= 10 {
		return paragraphs
	}
	var lines []string
	for _, para := range paragraphs {
		words := strings.Fields(para)
		if len(words) == 0 {
			lines = append(lines, "")
			continue
		}
		current := words[0]
		for _, word := range words[1:] {
			candidate := current + " " + word
			if measureTextWidthWithSpacing(face, candidate, letterSpacing) <= maxWidth {
				current = candidate
			} else {
				lines = append(lines, current)
				current = word
			}
		}
		lines = append(lines, current)
	}
	if len(lines) == 0 {
		return []string{text}
	}
	return lines
}

func drawCSSTextBlock(dc *gg.Context, face font.Face, lines []string, x, y, w, h, fontSize, lineHeight, letterSpacing float64, align, vAlign string) {
	if len(lines) == 0 {
		return
	}
	metrics := face.Metrics()
	ascent := float64(metrics.Ascent) / 64.0
	descent := float64(metrics.Descent) / 64.0
	lineH := fontSize * lineHeight
	blockH := float64(len(lines)) * lineH
	topY := y + (h-blockH)/2.0
	switch strings.ToLower(strings.TrimSpace(vAlign)) {
	case "top":
		topY = y
	case "bottom":
		topY = y + h - blockH
	}
	if h <= 0 {
		topY = y
	}
	for i, line := range lines {
		lw := measureTextWidthWithSpacing(face, line, letterSpacing)
		lx := x
		switch align {
		case "center":
			lx = x + (w-lw)/2.0
		case "right":
			lx = x + w - lw
		}
		lineCenterY := topY + (float64(i)+0.5)*lineH
		baselineY := lineCenterY + (ascent-descent)/2.0
		drawStringWithSpacing(dc, face, line, lx, baselineY, letterSpacing)
	}
}

func drawSmoothTextOutline(dc *gg.Context, face font.Face, lines []string, x, y, w, h, fontSize, lineSpacing, letterSpacing float64, hAlign, vAlign string, sw float64, strokeCol color.Color) {
	if len(lines) == 0 || sw <= 0 {
		return
	}
	strokeNRGBA := color.NRGBAModel.Convert(strokeCol).(color.NRGBA)
	if strokeNRGBA.A == 0 {
		return
	}

	maxLineW := w
	for _, line := range lines {
		if lw := measureTextWidthWithSpacing(face, line, letterSpacing); lw > maxLineW {
			maxLineW = lw
		}
	}

	minTextX := math.Min(x, math.Min(x+(w-maxLineW)/2.0, x+w-maxLineW))
	maxTextX := math.Max(x+w, math.Max(x+(w+maxLineW)/2.0, x+maxLineW))

	lineH := fontSize * lineSpacing
	blockH := float64(len(lines)) * lineH
	topY := y + (h-blockH)/2.0
	switch strings.ToLower(strings.TrimSpace(vAlign)) {
	case "top":
		topY = y
	case "bottom":
		topY = y + h - blockH
	}
	if h <= 0 {
		topY = y
	}

	pad := math.Ceil(sw + fontSize*0.75 + 12)
	boxX := int(math.Floor(minTextX - pad))
	boxY := int(math.Floor(math.Min(y, topY) - pad))
	boxRight := int(math.Ceil(maxTextX + pad))
	boxBottom := int(math.Ceil(math.Max(y+h, topY+blockH) + pad))

	bw := boxRight - boxX
	bh := boxBottom - boxY
	if bw <= 0 || bh <= 0 {
		return
	}
	if bw > maxDecodedDimension {
		bw = maxDecodedDimension
	}
	if bh > maxDecodedDimension {
		bh = maxDecodedDimension
	}

	maskDC := gg.NewContext(bw, bh)
	maskDC.SetFontFace(face)
	maskDC.SetColor(color.White)
	drawCSSTextBlock(maskDC, face, lines, x-float64(boxX), y-float64(boxY), w, h, fontSize, lineSpacing, letterSpacing, hAlign, vAlign)

	srcImg, ok := maskDC.Image().(*image.RGBA)
	if !ok {
		return
	}

	maxR := int(math.Ceil(sw + 0.5))
	type dilateOffset struct {
		dx, dy      int
		weightFixed uint32
	}
	kernel := make([]dilateOffset, 0, (2*maxR+1)*(2*maxR+1))
	for dy := -maxR; dy <= maxR; dy++ {
		for dx := -maxR; dx <= maxR; dx++ {
			dist := math.Hypot(float64(dx), float64(dy))
			if dist > sw+0.5 {
				continue
			}
			wt := sw + 0.5 - dist
			if wt > 1.0 {
				wt = 1.0
			}
			wf := uint32(math.Round(wt * 256.0))
			if wf > 0 {
				kernel = append(kernel, dilateOffset{dx: dx, dy: dy, weightFixed: wf})
			}
		}
	}

	outAlpha := make([]uint8, bw*bh)
	for py := 0; py < bh; py++ {
		rowOff := py * srcImg.Stride
		for px := 0; px < bw; px++ {
			srcA := srcImg.Pix[rowOff+px*4+3]
			if srcA == 0 {
				continue
			}
			a32 := uint32(srcA)
			for _, k := range kernel {
				nx := px + k.dx
				ny := py + k.dy
				if nx < 0 || nx >= bw || ny < 0 || ny >= bh {
					continue
				}
				val := uint8((a32*k.weightFixed + 128) >> 8)
				outIdx := ny*bw + nx
				if val > outAlpha[outIdx] {
					outAlpha[outIdx] = val
				}
			}
		}
	}

	outlineImg := image.NewNRGBA(image.Rect(0, 0, bw, bh))
	aScale := uint32(strokeNRGBA.A)
	for py := 0; py < bh; py++ {
		outRow := py * bw
		pixRow := py * outlineImg.Stride
		for px := 0; px < bw; px++ {
			oa := outAlpha[outRow+px]
			if oa == 0 {
				continue
			}
			pOff := pixRow + px*4
			outlineImg.Pix[pOff] = strokeNRGBA.R
			outlineImg.Pix[pOff+1] = strokeNRGBA.G
			outlineImg.Pix[pOff+2] = strokeNRGBA.B
			if aScale == 255 {
				outlineImg.Pix[pOff+3] = oa
			} else {
				outlineImg.Pix[pOff+3] = uint8((uint32(oa)*aScale + 127) / 255)
			}
		}
	}

	dc.DrawImage(outlineImg, boxX, boxY)
}

func drawCSSSingleLine(dc *gg.Context, face font.Face, text string, x, centerY, ax float64) {
	metrics := face.Metrics()
	ascent := float64(metrics.Ascent) / 64.0
	descent := float64(metrics.Descent) / 64.0
	lw := measureTextWidth(face, text)
	lx := x - ax*lw
	baselineY := centerY + (ascent-descent)/2.0
	dc.DrawString(text, lx, baselineY)
}

func getFontFace(family string, bold bool, size float64) font.Face {
	return newFontFace(family, bold, false, size)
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
			c := img.At(x, y)
			r, g, b, a := c.RGBA()
			if a < 32768 {
				continue
			}
			r8 := uint8(r >> 8)
			g8 := uint8(g >> 8)
			b8 := uint8(b >> 8)

			rSum += uint64(r8)
			gSum += uint64(g8)
			bSum += uint64(b8)
			count++

			qr := (r8/32)*32 + 16
			qg := (g8/32)*32 + 16
			qb := (b8/32)*32 + 16
			key := fmt.Sprintf("%d,%d,%d", qr, qg, qb)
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

	maxScore := -1
	bestKey := ""
	for key, cnt := range bucketCounts {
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
	hex = strings.TrimPrefix(hex, "#")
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

// photoColorRegex finds placeholders for the colors of an image layer, like
// {{avatar.dominant}}, the colors are only worked out when a template has one.
var photoColorRegex = regexp.MustCompile(`\{[^{}]*\.(average|dominant|color|inverse|inverted|average_inverse|dominant_inverse)\s*\}`)

func usesPhotoColors(data *ImageData) bool {
	raw, err := json.Marshal(data.Layers)
	if err != nil {
		return true
	}
	return photoColorRegex.Match(raw)
}

// imageLayerURLs returns the URL each image layer shows, including repeater row avatars.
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
			maxItems := layer.MaxItems
			if maxItems <= 0 {
				maxItems = 10
			}
			if maxItems > 25 {
				maxItems = 25
			}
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

		// 1. Inject by placeholder key from ImageURL
		if strings.Contains(layer.ImageURL, "{{") {
			matches := varRegex.FindAllStringSubmatch(layer.ImageURL, -1)
			for _, m := range matches {
				inject(m[1])
			}
		}

		// 2. Also inject for any key in vars that matches the resolved URL
		for _, k := range orderedKeys(vars) {
			v := vars[k]
			if s, ok := v.(string); ok && (s == imgURL || s == imgSrc) {
				cleanK := strings.Trim(k, "{} ")
				inject(cleanK)
			}
		}

		// 3. Inject by layer ID
		if layer.ID != "" {
			inject(layer.ID)
		}

		// 4. Inject by slugified layer name (with sequential disambiguation)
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

		// 5. Index-based aliases
		inject(fmt.Sprintf("image_%d", imgIdx+1))
		inject(fmt.Sprintf("photo_%d", imgIdx+1))

		// 6. Generic aliases (first image layer only)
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
	ctx, cancel := context.WithTimeout(ctx, renderFetchTimeout)
	defer cancel()
	f := newImageFetcher(ctx)

	uri = strings.TrimSpace(uri)
	if uri == "" {
		uri = DefaultPlaceholderPhoto
	}
	img := f.get(uri)
	if img == nil {
		img = f.get(DefaultPlaceholderPhoto)
	}
	avgHex, domHex := computeImageColors(img)
	return domHex, avgHex, invertHexColor(avgHex), invertHexColor(domHex)
}

// RenderImage renders the given ImageData to the requested format ("png" or "jpeg").
func RenderImage(w, h int, format string, data *ImageData, vars map[string]any) ([]byte, string, error) {
	return RenderImageContext(context.Background(), w, h, format, data, vars)
}

// RenderImageContext renders like RenderImage. Image downloads stop when ctx
// ends or after renderFetchTimeout, the render goes on without those images.
func RenderImageContext(ctx context.Context, w, h int, format string, data *ImageData, vars map[string]any) ([]byte, string, error) {
	w, h = ClampDimensions(w, h)
	if vars == nil {
		vars = make(map[string]any)
	}

	fetchCtx, cancel := context.WithTimeout(ctx, renderFetchTimeout)
	defer cancel()
	f := newImageFetcher(fetchCtx)

	if data != nil {
		f.prefetch(imageLayerURLs(data.Layers, vars))
		if usesPhotoColors(data) {
			calculateAndInjectPhotoColors(f, data.Layers, vars)
		}
	}

	dc := gg.NewContext(w, h)

	if data != nil {
		canvasRadius := data.BorderRadius
		if canvasRadius <= 0 {
			for _, l := range data.Layers {
				if l.Type == LayerTypeBackground && l.BorderRadius > 0 {
					canvasRadius = l.BorderRadius
					break
				}
			}
		}
		if canvasRadius > 0 {
			r := clampRadius(canvasRadius, float64(w), float64(h))
			dc.DrawRoundedRectangle(0, 0, float64(w), float64(h), r)
			dc.Clip()
		}

		layers := data.Layers
		if len(layers) > MaxLayers {
			layers = layers[:MaxLayers]
		}
		for i, layer := range layers {
			if !layer.Visible {
				continue
			}
			if !evalShowIf(layer.ShowIf, vars) {
				continue
			}
			renderLayerPNG(f, dc, layer, vars, 0, 0, i)
		}
	}

	var buf bytes.Buffer
	fmtLower := strings.ToLower(strings.TrimSpace(format))
	if fmtLower == "jpeg" || fmtLower == "jpg" {
		if err := jpeg.Encode(&buf, dc.Image(), &jpeg.Options{Quality: 92}); err != nil {
			return nil, "", fmt.Errorf("failed to encode JPEG: %w", err)
		}
		return buf.Bytes(), "jpg", nil
	}

	if err := dc.EncodePNG(&buf); err != nil {
		return nil, "", fmt.Errorf("failed to encode PNG: %w", err)
	}
	return buf.Bytes(), "png", nil
}

// RenderPNG renders the given ImageData to a PNG byte slice.
func RenderPNG(w, h int, data *ImageData, vars map[string]any) ([]byte, error) {
	b, _, err := RenderImage(w, h, "png", data, vars)
	return b, err
}

func evalShowIf(expr string, vars map[string]any) bool {
	expr = strings.TrimSpace(expr)
	if expr == "" {
		return true
	}
	resolved := strings.TrimSpace(interpolateString(expr, vars))
	if strings.Contains(expr, "!=") {
		parts := strings.SplitN(expr, "!=", 2)
		lhs := strings.Trim(strings.TrimSpace(interpolateString(parts[0], vars)), `"'`)
		rhs := strings.Trim(strings.TrimSpace(interpolateString(parts[1], vars)), `"'`)
		return lhs != rhs
	}
	if strings.Contains(expr, "==") {
		parts := strings.SplitN(expr, "==", 2)
		lhs := strings.Trim(strings.TrimSpace(interpolateString(parts[0], vars)), `"'`)
		rhs := strings.Trim(strings.TrimSpace(interpolateString(parts[1], vars)), `"'`)
		return lhs == rhs
	}
	if resolved == "" || strings.EqualFold(resolved, "false") || resolved == "0" || resolved == "<nil>" || resolved == "null" || resolved == "undefined" {
		return false
	}
	if !strings.Contains(expr, "{{") {
		if val := resolveVar(expr, vars); val == nil || val == false || val == "" || val == 0 {
			return false
		}
	}
	return true
}

func clampRadius(r, w, h float64) float64 {
	if r <= 0 {
		return 0
	}
	maxR := h / 2
	if w > 0 && w/2 < maxR {
		maxR = w / 2
	}
	if r > maxR {
		return maxR
	}
	return r
}

func createLinearGradient(x, y, w, h float64, grad *Gradient, vars map[string]any, opacity float64) gg.Pattern {
	if grad == nil || len(grad.Stops) < 2 {
		return nil
	}
	angle := float64(grad.Angle)
	rad := angle * math.Pi / 180.0
	dx := math.Sin(rad)
	dy := -math.Cos(rad)
	cx := x + w/2
	cy := y + h/2
	halfLen := (math.Abs(w*dx) + math.Abs(h*dy)) / 2
	x0 := cx - dx*halfLen
	y0 := cy - dy*halfLen
	x1 := cx + dx*halfLen
	y1 := cy + dy*halfLen

	p := gg.NewLinearGradient(x0, y0, x1, y1)
	for _, stop := range grad.Stops {
		stopColor := stop.Color
		if vars != nil {
			stopColor = interpolateString(stopColor, vars)
		}
		c := parseColor(stopColor, opacity)
		offset := stop.Offset
		if offset > 1.0 {
			offset = offset / 100.0
		}
		if offset < 0 {
			offset = 0
		}
		if offset > 1 {
			offset = 1
		}
		p.AddColorStop(offset, c)
	}
	return p
}

func drawStar(dc *gg.Context, cx, cy, rOuter, rInner float64) {
	for i := 0; i < 10; i++ {
		angle := -math.Pi/2 + float64(i)*math.Pi/5
		r := rOuter
		if i%2 == 1 {
			r = rInner
		}
		px := cx + r*math.Cos(angle)
		py := cy + r*math.Sin(angle)
		if i == 0 {
			dc.MoveTo(px, py)
		} else {
			dc.LineTo(px, py)
		}
	}
	dc.ClosePath()
}

func drawPolygon(dc *gg.Context, cx, cy, radius float64, sides int, rotationOffset float64) {
	if sides < 3 {
		sides = 6
	}
	for i := 0; i < sides; i++ {
		angle := rotationOffset + float64(i)*2*math.Pi/float64(sides)
		px := cx + radius*math.Cos(angle)
		py := cy + radius*math.Sin(angle)
		if i == 0 {
			dc.MoveTo(px, py)
		} else {
			dc.LineTo(px, py)
		}
	}
	dc.ClosePath()
}

func drawShapePath(dc *gg.Context, x, y, w, h, borderRadius float64, shapeType string) {
	cx := x + w/2
	cy := y + h/2
	switch shapeType {
	case "circle":
		dc.DrawEllipse(cx, cy, w/2, h/2)
	case "star":
		rOuter := math.Min(w, h) / 2
		rInner := rOuter * 0.382
		drawStar(dc, cx, cy, rOuter, rInner)
	case "hexagon":
		r := math.Min(w, h) / 2
		drawPolygon(dc, cx, cy, r, 6, -math.Pi/2)
	case "diamond":
		r := math.Min(w, h) / 2
		drawPolygon(dc, cx, cy, r, 4, -math.Pi/2)
	default:
		r := clampRadius(borderRadius, w, h)
		if r > 0 {
			dc.DrawRoundedRectangle(x, y, w, h, r)
		} else {
			dc.DrawRectangle(x, y, w, h)
		}
	}
}

// scaleDownToCover shrinks img to the smallest size that still covers w x h,
// images that are already small enough are returned as they are.
func scaleDownToCover(img image.Image, w, h float64) image.Image {
	b := img.Bounds()
	srcW, srcH := float64(b.Dx()), float64(b.Dy())
	if srcW <= 0 || srcH <= 0 || w <= 0 || h <= 0 {
		return img
	}
	scale := math.Max(w/srcW, h/srcH)
	if scale >= 0.8 {
		return img
	}
	dstW := int(math.Ceil(srcW * scale))
	dstH := int(math.Ceil(srcH * scale))
	dst := image.NewNRGBA(image.Rect(0, 0, dstW, dstH))
	xdraw.ApproxBiLinear.Scale(dst, dst.Bounds(), img, b, xdraw.Src, nil)
	return dst
}

// boxBlurImage applies a 2-pass separable box blur to an image. Each pass keeps
// a running sum over the window, so the cost doesn't grow with the radius.
func boxBlurImage(src image.Image, radius int) *image.NRGBA {
	b := src.Bounds()
	w, h := b.Dx(), b.Dy()
	dst := image.NewNRGBA(image.Rect(0, 0, w, h))
	draw.Draw(dst, dst.Bounds(), src, b.Min, draw.Src)
	if radius <= 0 || w <= 1 || h <= 1 {
		return dst
	}
	if radius > 24 {
		radius = 24
	}
	tmp := image.NewNRGBA(image.Rect(0, 0, w, h))
	for pass := 0; pass < 2; pass++ {
		boxBlurLine(dst.Pix, tmp.Pix, h, w, dst.Stride, 4, radius)
		boxBlurLine(tmp.Pix, dst.Pix, w, h, 4, dst.Stride, radius)
	}
	return dst
}

// boxBlurLine blurs lines lines of n pixels each from src into dst. lineStep
// is the byte offset between lines and pixelStep between pixels in a line, so
// the same code does rows and columns. Pixels past the edge repeat the edge.
func boxBlurLine(src, dst []uint8, lines, n, lineStep, pixelStep, radius int) {
	count := 2*radius + 1
	for l := 0; l < lines; l++ {
		base := l * lineStep
		at := func(i int) int {
			if i < 0 {
				i = 0
			} else if i >= n {
				i = n - 1
			}
			return base + i*pixelStep
		}
		var sum [4]int
		for k := -radius; k <= radius; k++ {
			idx := at(k)
			for c := 0; c < 4; c++ {
				sum[c] += int(src[idx+c])
			}
		}
		for i := 0; i < n; i++ {
			out := base + i*pixelStep
			for c := 0; c < 4; c++ {
				dst[out+c] = uint8(sum[c] / count)
			}
			add, remove := at(i+radius+1), at(i-radius)
			for c := 0; c < 4; c++ {
				sum[c] += int(src[add+c]) - int(src[remove+c])
			}
		}
	}
}

// makeSilhouette extracts the alpha mask of an image and tints all non-transparent pixels with the given color.
func makeSilhouette(src image.Image, tint color.Color) *image.NRGBA {
	b := src.Bounds()
	w, h := b.Dx(), b.Dy()
	dst := image.NewNRGBA(image.Rect(0, 0, w, h))
	tr, tg, tb, ta := tint.RGBA()
	if ta == 0 {
		return dst
	}
	tr8 := uint8(tr >> 8)
	tg8 := uint8(tg >> 8)
	tb8 := uint8(tb >> 8)
	tintAlphaRatio := float64(ta) / 65535.0

	for y := 0; y < h; y++ {
		for x := 0; x < w; x++ {
			_, _, _, a := src.At(b.Min.X+x, b.Min.Y+y).RGBA()
			if a > 0 {
				finalA := uint8(math.Round(float64(a>>8) * tintAlphaRatio))
				if finalA > 0 {
					outIdx := y*dst.Stride + x*4
					dst.Pix[outIdx] = tr8
					dst.Pix[outIdx+1] = tg8
					dst.Pix[outIdx+2] = tb8
					dst.Pix[outIdx+3] = finalA
				}
			}
		}
	}
	return dst
}

// LayerRenderContext carries the state needed to render a single layer onto a PNG canvas.
type LayerRenderContext struct {
	Fetcher *imageFetcher
	DC      *gg.Context
	Layer   Layer
	Vars    map[string]any
	X, Y    float64
	Opacity float64
	Index   int
}

// LayerRendererFunc renders a single layer type onto the PNG context.
type LayerRendererFunc func(ctx *LayerRenderContext)

var layerRenderers = map[string]LayerRendererFunc{}

// RegisterLayerRenderer registers a PNG renderer for a layer type.
func RegisterLayerRenderer(layerType string, fn LayerRendererFunc) {
	if layerType == "" || fn == nil {
		return
	}
	layerRenderers[layerType] = fn
}

func init() {
	RegisterLayerRenderer(string(LayerTypeBackground), renderShapeLayerPNG)
	RegisterLayerRenderer(string(LayerTypeShape), renderShapeLayerPNG)
	RegisterLayerRenderer(string(LayerTypeText), renderTextLayerPNG)
	RegisterLayerRenderer(string(LayerTypeImage), renderImageLayerPNG)
	RegisterLayerRenderer(string(LayerTypeProgressBar), renderProgressBarLayerPNG)
	RegisterLayerRenderer(string(LayerTypeBadge), renderBadgeLayerPNG)
	RegisterLayerRenderer(string(LayerTypeRepeater), renderRepeaterLayerPNG)
	RegisterLayerRenderer(string(LayerTypeLine), renderLineLayerPNG)
	RegisterLayerRenderer(string(LayerTypeDraw), renderDrawLayerPNG)
}

func renderLayerPNG(f *imageFetcher, dc *gg.Context, layer Layer, vars map[string]any, offsetX, offsetY float64, idx int) {
	opacity := layer.Opacity
	if opacity <= 0 {
		opacity = 1.0
	}
	if opacity > 1.0 {
		opacity = 1.0
	}

	x := layer.X + offsetX
	y := layer.Y + offsetY

	dc.Push()
	defer dc.Pop()

	if layer.Rotation != 0 {
		cx := x + layer.Width/2
		cy := y + layer.Height/2
		dc.RotateAbout(gg.Radians(layer.Rotation), cx, cy)
	}

	if fn := layerRenderers[string(layer.Type)]; fn != nil {
		fn(&LayerRenderContext{
			Fetcher: f,
			DC:      dc,
			Layer:   layer,
			Vars:    vars,
			X:       x,
			Y:       y,
			Opacity: opacity,
			Index:   idx,
		})
	}
}

func renderShapeLayerPNG(ctx *LayerRenderContext) {
	dc, layer, vars, x, y, opacity := ctx.DC, ctx.Layer, ctx.Vars, ctx.X, ctx.Y, ctx.Opacity

	shapeKind := layer.ShapeType
	if layer.Type == LayerTypeBackground {
		shapeKind = "rectangle"
	}

	// Draw soft drop shadow if requested
	if layer.ShadowBlur > 0 || layer.ShadowColor != "" {
		sc := layer.ShadowColor
		if sc == "" {
			sc = "rgba(0,0,0,0.45)"
		}
		sc = interpolateString(sc, vars)
		blurSteps := 3
		maxSpread := math.Min(16, math.Max(2, layer.ShadowBlur*0.5))
		for s := blurSteps; s >= 1; s-- {
			spread := maxSpread * (float64(s) / float64(blurSteps))
			stepAlpha := (opacity * 0.35) / float64(blurSteps)
			dc.SetColor(parseColor(sc, stepAlpha))
			drawShapePath(dc, x-spread/2, y-spread/2+2, layer.Width+spread, layer.Height+spread, layer.BorderRadius+spread/2, shapeKind)
			dc.Fill()
		}
	}

	// Apply glassmorphism backdrop blur if configured
	if layer.BackdropBlur > 0 && layer.Rotation == 0 {
		bx := int(math.Max(0, x))
		by := int(math.Max(0, y))
		bw := int(math.Min(float64(dc.Width()-bx), layer.Width))
		bh := int(math.Min(float64(dc.Height()-by), layer.Height))
		if bw > 2 && bh > 2 {
			sub := image.NewNRGBA(image.Rect(0, 0, bw, bh))
			draw.Draw(sub, sub.Bounds(), dc.Image(), image.Point{X: bx, Y: by}, draw.Src)
			blurred := boxBlurImage(sub, int(math.Round(layer.BackdropBlur/2)))
			dc.Push()
			drawShapePath(dc, x, y, layer.Width, layer.Height, layer.BorderRadius, shapeKind)
			dc.Clip()
			dc.DrawImage(blurred, bx, by)
			dc.Pop()
			dc.ResetClip()
		}
	}

	hasGrad := (layer.FillType == "gradient" || layer.FillType == "linear-gradient" || (layer.FillType == "" && layer.Gradient != nil && len(layer.Gradient.Stops) > 0)) && layer.FillType != "solid"
	var pat gg.Pattern
	if hasGrad {
		pat = createLinearGradient(x, y, layer.Width, layer.Height, layer.Gradient, vars, opacity)
	}
	if pat != nil {
		dc.SetFillStyle(pat)
	} else {
		col := layer.Color
		if col == "" {
			if layer.Type == LayerTypeBackground {
				col = "#1e1f22"
			} else {
				col = "#2b2d31"
			}
		}
		col = interpolateString(col, vars)
		dc.SetColor(parseColor(col, opacity))
	}

	drawShapePath(dc, x, y, layer.Width, layer.Height, layer.BorderRadius, shapeKind)
	dc.Fill()

	if layer.BorderWidth > 0 {
		bc := layer.BorderColor
		if bc == "" {
			bc = "#3f4147"
		}
		bc = interpolateString(bc, vars)
		bw := layer.BorderWidth
		half := bw / 2.0
		dc.SetColor(parseColor(bc, opacity))
		dc.SetLineWidth(bw)
		drawShapePath(dc, x+half, y+half, math.Max(0, layer.Width-bw), math.Max(0, layer.Height-bw), math.Max(0, layer.BorderRadius-half), shapeKind)
		dc.Stroke()
	}
}

func renderTextLayerPNG(ctx *LayerRenderContext) {
	dc, layer, vars, x, y, opacity := ctx.DC, ctx.Layer, ctx.Vars, ctx.X, ctx.Y, ctx.Opacity

	content := resolveLayerValue(layer, "text", layer.Content, vars)
	text := interpolateString(content, vars)
	if text == "" {
		return
	}
	switch strings.ToLower(layer.TextTransform) {
	case "uppercase":
		text = strings.ToUpper(text)
	case "lowercase":
		text = strings.ToLower(text)
	}

	fontSize := layer.FontSize
	if fontSize <= 0 {
		fontSize = 16
	}
	if fontSize > maxFontSize {
		fontSize = maxFontSize
	}
	isBold := strings.EqualFold(layer.FontWeight, "bold") || layer.FontWeight == "600" || layer.FontWeight == "700" || layer.FontWeight == "800" || layer.FontWeight == "900" || strings.Contains(strings.ToLower(layer.FontFamily), "impact")
	isItalic := strings.EqualFold(layer.FontStyle, "italic")
	face := newFontFace(layer.FontFamily, isBold, isItalic, fontSize)
	dc.SetFontFace(face)

	// Dynamic Auto-Fit: the largest size from 8 up that fits layer.Width,
	// found by halving the range instead of trying every size.
	if layer.AutoFit && layer.Width > 10 && fontSize > 8 && measureTextWidthWithSpacing(face, text, layer.LetterSpacing) > layer.Width {
		lo, hi := 8.0, math.Ceil(fontSize)-1
		best := lo
		for lo <= hi {
			mid := math.Floor((lo + hi) / 2)
			if measureTextWidthWithSpacing(newFontFace(layer.FontFamily, isBold, isItalic, mid), text, layer.LetterSpacing) <= layer.Width {
				best = mid
				lo = mid + 1
			} else {
				hi = mid - 1
			}
		}
		fontSize = best
		face = newFontFace(layer.FontFamily, isBold, isItalic, fontSize)
		dc.SetFontFace(face)
	}

	// Truncate with ellipsis if enabled
	if layer.Truncate && layer.Width > 10 {
		tw := measureTextWidthWithSpacing(face, text, layer.LetterSpacing)
		if tw > layer.Width {
			runes := []rune(text)
			lo, hi := 1, len(runes)-1
			best := ""
			for lo <= hi {
				mid := (lo + hi) / 2
				candidate := string(runes[:mid]) + "…"
				if measureTextWidthWithSpacing(face, candidate, layer.LetterSpacing) <= layer.Width {
					best = candidate
					lo = mid + 1
				} else {
					hi = mid - 1
				}
			}
			if best != "" {
				text = best
			}
		}
	}

	lineSpacing := layer.LineHeight
	if lineSpacing <= 0 {
		lineSpacing = 1.25
	}

	var lines []string
	if layer.Truncate {
		lines = strings.Split(text, "\n")
	} else {
		lines = wrapTextCSSWithSpacing(face, text, layer.Width, layer.LetterSpacing)
	}

	hAlign := "left"
	vAlign := "middle"
	if layer.VerticalAlign != "" {
		vAlign = strings.ToLower(strings.TrimSpace(layer.VerticalAlign))
	}

	rawAlign := strings.ToLower(strings.TrimSpace(layer.TextAlign))
	if strings.Contains(rawAlign, "top") {
		vAlign = "top"
	} else if strings.Contains(rawAlign, "bottom") {
		vAlign = "bottom"
	}

	if strings.Contains(rawAlign, "right") {
		hAlign = "right"
	} else if strings.Contains(rawAlign, "center") || rawAlign == "middle" {
		hAlign = "center"
	}

	// Draw text shadow if specified
	if layer.ShadowBlur > 0 || layer.ShadowColor != "" {
		sc := layer.ShadowColor
		if sc == "" {
			sc = "rgba(0,0,0,0.6)"
		}
		dc.SetColor(parseColor(interpolateString(sc, vars), opacity*0.75))
		drawCSSTextBlock(dc, face, lines, x+2, y+2, layer.Width, layer.Height, fontSize, lineSpacing, layer.LetterSpacing, hAlign, vAlign)
	}

	// Draw text outline/stroke if specified
	if layer.StrokeWidth > 0 && layer.StrokeColor != "" {
		strokeCol := parseColor(interpolateString(layer.StrokeColor, vars), opacity)
		sw := math.Min(8, layer.StrokeWidth)
		drawSmoothTextOutline(dc, face, lines, x, y, layer.Width, layer.Height, fontSize, lineSpacing, layer.LetterSpacing, hAlign, vAlign, sw, strokeCol)
	}

	textColor := layer.Color
	if textColor == "" {
		textColor = "#ffffff"
	}
	textColor = interpolateString(textColor, vars)
	dc.SetColor(parseColor(textColor, opacity))
	drawCSSTextBlock(dc, face, lines, x, y, layer.Width, layer.Height, fontSize, lineSpacing, layer.LetterSpacing, hAlign, vAlign)
}

func renderImageLayerPNG(ctx *LayerRenderContext) {
	f, dc, layer, vars, x, y, opacity := ctx.Fetcher, ctx.DC, ctx.Layer, ctx.Vars, ctx.X, ctx.Y, ctx.Opacity

	imgSrc := resolveLayerValue(layer, "image_url", layer.ImageURL, vars)
	imgURL := interpolateString(imgSrc, vars)
	var img image.Image
	if imgURL != "" {
		img = f.get(imgURL)
	}
	if img == nil {
		img = f.get(DefaultPlaceholderPhoto)
	}

	if img != nil && layer.Blur > 0 {
		// Blur at the size the image is drawn at, which is cheaper for big
		// images and matches the editor, where the blur is in canvas pixels.
		img = boxBlurImage(scaleDownToCover(img, layer.Width, layer.Height), int(math.Round(layer.Blur)))
	}

	maskShape := strings.ToLower(layer.Mask)
	r := clampRadius(layer.BorderRadius, layer.Width, layer.Height)
	if maskShape == "circle" {
		r = math.Min(layer.Width, layer.Height) / 2
	}

	isSilhouetteBorder := (layer.BorderMode == "silhouette") || (layer.BorderMode != "box" && maskShape == "" && r == 0)
	isSilhouetteShadow := (layer.ShadowMode == "silhouette") || (layer.ShadowMode != "box" && maskShape == "" && r == 0)

	if img == nil {
		dc.Push()
		drawShapePath(dc, x, y, layer.Width, layer.Height, r, maskShape)
		dc.Clip()
		dc.SetColor(parseColor("#2b2d31", opacity))
		dc.DrawRectangle(x, y, layer.Width, layer.Height)
		dc.Fill()
		dc.SetFontFace(newFontFace("", true, false, 12))
		dc.SetColor(parseColor("#949ba4", opacity))
		dc.DrawStringAnchored("Image", x+layer.Width/2, y+layer.Height/2, 0.5, 0.5)
		dc.Pop()
		dc.ResetClip()
		return
	}

	// Compute placement & scale for ObjectFit
	srcBounds := img.Bounds()
	srcW := float64(srcBounds.Dx())
	srcH := float64(srcBounds.Dy())
	fitMode := strings.ToLower(layer.ObjectFit)
	if fitMode == "" {
		fitMode = "cover"
	}

	var transX, transY, scaleX, scaleY float64
	switch fitMode {
	case "fill", "stretch":
		scaleX = layer.Width / srcW
		scaleY = layer.Height / srcH
		transX = x
		transY = y
	case "contain":
		scale := math.Min(layer.Width/srcW, layer.Height/srcH)
		scaleX = scale
		scaleY = scale
		drawW := srcW * scale
		drawH := srcH * scale
		transX = x + (layer.Width-drawW)/2
		transY = y + (layer.Height-drawH)/2
	default: // "cover"
		scale := math.Max(layer.Width/srcW, layer.Height/srcH)
		scaleX = scale
		scaleY = scale
		drawW := srcW * scale
		drawH := srcH * scale
		transX = x + (layer.Width-drawW)/2
		transY = y + (layer.Height-drawH)/2
	}

	// 1. Draw Drop Shadow
	if layer.ShadowBlur > 0 || layer.ShadowColor != "" {
		sc := layer.ShadowColor
		if sc == "" {
			sc = "rgba(0,0,0,0.45)"
		}
		sc = interpolateString(sc, vars)
		if isSilhouetteShadow {
			shadowCol := parseColor(sc, opacity*0.6)
			shadowSil := makeSilhouette(img, shadowCol)
			blurRad := int(math.Round(layer.ShadowBlur / 2))
			if blurRad < 2 {
				blurRad = 2
			}
			blurred := boxBlurImage(shadowSil, blurRad)
			dc.Push()
			dc.Translate(transX, transY+2)
			dc.Scale(scaleX, scaleY)
			dc.DrawImage(blurred, 0, 0)
			dc.Pop()
		} else {
			dc.Push()
			dc.SetColor(parseColor(sc, opacity*0.55))
			spread := 3.0
			drawShapePath(dc, x-spread, y-spread+2, layer.Width+spread*2, layer.Height+spread*2, r+spread, maskShape)
			dc.Fill()
			dc.Pop()
		}
	}

	// 2. Draw Silhouette Outline (Sticker Border)
	if isSilhouetteBorder && layer.BorderWidth > 0 {
		bc := layer.BorderColor
		if bc == "" {
			bc = "#ffffff"
		}
		bc = interpolateString(bc, vars)
		borderCol := parseColor(bc, opacity)
		borderSil := makeSilhouette(img, borderCol)

		bw := layer.BorderWidth
		steps := 16
		for i := 0; i < steps; i++ {
			ang := float64(i) * 2.0 * math.Pi / float64(steps)
			ox := math.Cos(ang) * bw
			oy := math.Sin(ang) * bw
			dc.Push()
			dc.Translate(transX+ox, transY+oy)
			dc.Scale(scaleX, scaleY)
			dc.DrawImage(borderSil, 0, 0)
			dc.Pop()
		}
	}

	// 3. Draw Image
	dc.Push()
	if maskShape != "" || r > 0 {
		drawShapePath(dc, x, y, layer.Width, layer.Height, r, maskShape)
		dc.Clip()
	}
	dc.Translate(transX, transY)
	dc.Scale(scaleX, scaleY)
	dc.DrawImage(img, 0, 0)
	dc.Pop()
	dc.ResetClip()

	// 4. Draw Overlay Tint
	if layer.OverlayColor != "" {
		dc.Push()
		if maskShape != "" || r > 0 {
			drawShapePath(dc, x, y, layer.Width, layer.Height, r, maskShape)
			dc.Clip()
		}
		dc.SetColor(parseColor(interpolateString(layer.OverlayColor, vars), opacity))
		dc.DrawRectangle(x, y, layer.Width, layer.Height)
		dc.Fill()
		dc.Pop()
		dc.ResetClip()
	}

	// 5. Draw Bounding Box Border (if not silhouette mode), inset half-stroke to match CSS border-box
	if !isSilhouetteBorder && layer.BorderWidth > 0 {
		bc := layer.BorderColor
		if bc == "" {
			bc = "#ffffff"
		}
		bc = interpolateString(bc, vars)
		bw := layer.BorderWidth
		half := bw / 2.0
		dc.Push()
		dc.SetColor(parseColor(bc, opacity))
		dc.SetLineWidth(bw)
		drawShapePath(dc, x+half, y+half, math.Max(0, layer.Width-bw), math.Max(0, layer.Height-bw), math.Max(0, r-half), maskShape)
		dc.Stroke()
		dc.Pop()
	}
}

func renderProgressBarLayerPNG(ctx *LayerRenderContext) {
	dc, layer, vars, x, y, opacity := ctx.DC, ctx.Layer, ctx.Vars, ctx.X, ctx.Y, ctx.Opacity

	valRaw := resolveLayerValue(layer, "value", layer.Value, vars)
	maxRaw := resolveLayerValue(layer, "max_value", layer.MaxValue, vars)
	valStr := interpolateString(valRaw, vars)
	maxStr := interpolateString(maxRaw, vars)
	val := parseFloat(valStr, 0)
	maxVal := parseFloat(maxStr, 100)
	if maxVal <= 0 {
		maxVal = 100
	}
	ratio := val / maxVal
	if ratio < 0 {
		ratio = 0
	}
	if ratio > 1 {
		ratio = 1
	}

	bgCol := layer.BackgroundColor
	if bgCol == "" {
		bgCol = "rgba(255, 255, 255, 0.15)"
	}
	bgCol = interpolateString(bgCol, vars)
	col := layer.FillColor
	if col == "" {
		col = "#5865F2"
	}
	col = interpolateString(col, vars)

	if layer.ProgressStyle == "ring" || layer.ProgressStyle == "circle" {
		cx := x + layer.Width/2
		cy := y + layer.Height/2
		thickness := math.Max(6, math.Min(layer.Width, layer.Height)*0.12)
		radius := math.Min(layer.Width, layer.Height)/2 - thickness/2 - 2
		if radius > 2 {
			dc.SetLineWidth(thickness)
			dc.SetLineCapRound()
			dc.SetColor(parseColor(bgCol, opacity))
			dc.DrawCircle(cx, cy, radius)
			dc.Stroke()

			if ratio > 0 {
				dc.SetColor(parseColor(col, opacity))
				startAngle := -math.Pi / 2
				endAngle := startAngle + ratio*2*math.Pi
				dc.DrawArc(cx, cy, radius, startAngle, endAngle)
				dc.Stroke()
			}
		}
	} else if layer.ProgressStyle == "segmented" {
		segments := 10
		segGap := 6.0
		segW := (layer.Width - float64(segments-1)*segGap) / float64(segments)
		if segW < 2 {
			segW = 2
		}
		activeSegs := int(math.Floor(ratio*float64(segments) + 0.5))
		segR := clampRadius(math.Min(4, layer.BorderRadius), segW, layer.Height)
		for s := 0; s < segments; s++ {
			sx := x + float64(s)*(segW+segGap)
			if s < activeSegs {
				dc.SetColor(parseColor(col, opacity))
			} else {
				dc.SetColor(parseColor(bgCol, opacity))
			}
			if segR > 0 {
				dc.DrawRoundedRectangle(sx, y, segW, layer.Height, segR)
			} else {
				dc.DrawRectangle(sx, y, segW, layer.Height)
			}
			dc.Fill()
		}
	} else {
		fillW := layer.Width * ratio
		r := clampRadius(layer.BorderRadius, layer.Width, layer.Height)

		// Draw track
		dc.SetColor(parseColor(bgCol, opacity))
		if r > 0 {
			dc.DrawRoundedRectangle(x, y, layer.Width, layer.Height, r)
		} else {
			dc.DrawRectangle(x, y, layer.Width, layer.Height)
		}
		dc.Fill()

		// Draw fill
		if fillW > 0 {
			fillR := clampRadius(layer.BorderRadius, fillW, layer.Height)
			useGradient := (layer.FillType == "gradient" || layer.FillType == "linear-gradient" || (layer.FillType == "" && layer.FillGradient != nil && len(layer.FillGradient.Stops) >= 2)) && layer.FillType != "solid"
			if useGradient {
				if pat := createLinearGradient(x, y, fillW, layer.Height, layer.FillGradient, vars, opacity); pat != nil {
					dc.SetFillStyle(pat)
				} else {
					dc.SetColor(parseColor(col, opacity))
				}
			} else {
				dc.SetColor(parseColor(col, opacity))
			}
			if fillR > 0 {
				dc.DrawRoundedRectangle(x, y, fillW, layer.Height, fillR)
			} else {
				dc.DrawRectangle(x, y, fillW, layer.Height)
			}
			dc.Fill()
		}
	}

	if layer.ShowText {
		pbFontSize := layer.FontSize
		if pbFontSize <= 0 {
			pbFontSize = 12
		}
		pbFontWeight := layer.FontWeight == "" || strings.EqualFold(layer.FontWeight, "bold") || layer.FontWeight == "600" || layer.FontWeight == "700" || layer.FontWeight == "800" || layer.FontWeight == "900"
		pbFace := newFontFace(layer.FontFamily, pbFontWeight, false, pbFontSize)
		dc.SetFontFace(pbFace)

		pbTextColor := layer.TextColor
		if pbTextColor == "" {
			pbTextColor = "#ffffff"
		}
		pbTextColor = interpolateString(pbTextColor, vars)
		dc.SetColor(parseColor(pbTextColor, opacity))

		pctStr := fmt.Sprintf("%d%%", int(math.Floor(ratio*100+0.5)))
		drawCSSSingleLine(dc, pbFace, pctStr, x+layer.Width/2, y+layer.Height/2, 0.5)
	}
}

func renderBadgeLayerPNG(ctx *LayerRenderContext) {
	dc, layer, vars, x, y, opacity := ctx.DC, ctx.Layer, ctx.Vars, ctx.X, ctx.Y, ctx.Opacity

	lblRaw := resolveLayerValue(layer, "label", layer.Label, vars)
	label := interpolateString(lblRaw, vars)
	badgeBg := layer.Color
	if badgeBg == "" {
		badgeBg = "#5865F2"
	}
	badgeBg = interpolateString(badgeBg, vars)

	badgeColor := layer.TextColor
	if badgeColor == "" {
		badgeColor = "#ffffff"
	}
	badgeColor = interpolateString(badgeColor, vars)

	badgeFontSize := layer.FontSize
	if badgeFontSize <= 0 {
		badgeFontSize = 12
	}
	isBold := layer.FontWeight == "" || strings.EqualFold(layer.FontWeight, "bold") || layer.FontWeight == "600" || layer.FontWeight == "700" || layer.FontWeight == "800" || layer.FontWeight == "900"
	badgeFace := newFontFace(layer.FontFamily, isBold, false, badgeFontSize)
	dc.SetFontFace(badgeFace)

	r := layer.BorderRadius
	if r <= 0 {
		r = layer.Height / 2
	}
	r = clampRadius(r, layer.Width, layer.Height)

	hasGrad := (layer.FillType == "gradient" || layer.FillType == "linear-gradient" || (layer.FillType == "" && layer.Gradient != nil && len(layer.Gradient.Stops) > 0)) && layer.FillType != "solid"
	var pat gg.Pattern
	if hasGrad {
		pat = createLinearGradient(x, y, layer.Width, layer.Height, layer.Gradient, vars, opacity)
	}
	if pat != nil {
		dc.SetFillStyle(pat)
	} else {
		dc.SetColor(parseColor(badgeBg, opacity))
	}
	dc.DrawRoundedRectangle(x, y, layer.Width, layer.Height, r)
	dc.Fill()

	if layer.BorderWidth > 0 {
		bc := layer.BorderColor
		if bc == "" {
			bc = "#ffffff"
		}
		bw := layer.BorderWidth
		half := bw / 2.0
		dc.SetColor(parseColor(interpolateString(bc, vars), opacity))
		dc.SetLineWidth(bw)
		dc.DrawRoundedRectangle(x+half, y+half, math.Max(0, layer.Width-bw), math.Max(0, layer.Height-bw), math.Max(0, r-half))
		dc.Stroke()
	}

	dc.SetColor(parseColor(badgeColor, opacity))
	drawCSSSingleLine(dc, badgeFace, label, x+layer.Width/2, y+layer.Height/2, 0.5)
}

func truncateSingleLine(face font.Face, text string, maxWidth float64) string {
	if text == "" || maxWidth <= 10 || measureTextWidth(face, text) <= maxWidth {
		return text
	}
	runes := []rune(text)
	lo, hi := 1, len(runes)-1
	best := "…"
	for lo <= hi {
		mid := (lo + hi) / 2
		candidate := string(runes[:mid]) + "…"
		if measureTextWidth(face, candidate) <= maxWidth {
			best = candidate
			lo = mid + 1
		} else {
			hi = mid - 1
		}
	}
	return best
}

func renderRepeaterLayerPNG(ctx *LayerRenderContext) {
	f, dc, layer, vars, x, y, opacity := ctx.Fetcher, ctx.DC, ctx.Layer, ctx.Vars, ctx.X, ctx.Y, ctx.Opacity

	itemsExpr := resolveLayerValue(layer, "items", layer.ItemsExpression, vars)
	items := resolveArrayVar(itemsExpr, vars)
	if len(items) == 0 {
		return
	}
	maxItems := layer.MaxItems
	if maxItems <= 0 {
		maxItems = 10
	}
	if maxItems > 25 {
		maxItems = 25
	}
	if len(items) > maxItems {
		items = items[:maxItems]
	}
	gap := layer.Gap
	if gap < 0 {
		gap = 8
	}
	itemH := layer.ItemHeight
	if itemH <= 0 {
		itemH = 40
	}
	rowFontSize := layer.FontSize
	if rowFontSize <= 0 {
		rowFontSize = 12
	}
	curX := x
	curY := y

	for rIdx, item := range items {
		itemVars := make(map[string]any)
		for k, v := range vars {
			itemVars[k] = v
		}
		itemVars["index"] = rIdx + 1
		itemVars["rank"] = rIdx + 1
		itemVars["item"] = item
		if itemMap, ok := item.(map[string]any); ok {
			for mk, mv := range itemMap {
				itemVars[mk] = mv
			}
		}

		if layer.ItemTemplate != nil {
			tpl := layer.ItemTemplate
			nameField := tpl.NameField
			if nameField == "" {
				nameField = "name"
			}
			scoreField := tpl.ScoreField
			if scoreField == "" {
				scoreField = "score"
			}
			avatarField := tpl.AvatarField
			if avatarField == "" {
				avatarField = "avatar"
			}

			rowBg := tpl.RowBackgroundColor
			if rIdx%2 == 1 && tpl.AlternateRowColor != "" {
				rowBg = tpl.AlternateRowColor
			}
			rowBg = interpolateString(rowBg, itemVars)
			if rowBg != "" {
				dc.SetColor(parseColor(rowBg, opacity))
				dc.DrawRoundedRectangle(curX, curY, layer.Width, itemH, float64(tpl.BorderRadius))
				dc.Fill()
			}

			innerX := curX + 12
			centerY := curY + itemH/2

			if tpl.ShowRank {
				rCol := tpl.RankColor
				if rCol == "" {
					rCol = "#949ba4"
				}
				rCol = interpolateString(rCol, itemVars)
				rankFace := newFontFace(layer.FontFamily, true, false, rowFontSize)
				dc.SetFontFace(rankFace)
				dc.SetColor(parseColor(rCol, opacity))
				drawCSSSingleLine(dc, rankFace, fmt.Sprintf("#%d", rIdx+1), innerX, centerY, 0)
				innerX += math.Max(32, rowFontSize*2.4)
			}

			if tpl.ShowAvatar {
				avSize := math.Min(28.0, math.Max(16.0, itemH-10))
				avatarURL := ""
				if v, ok := itemVars[avatarField]; ok && v != nil {
					avatarURL = strings.TrimSpace(fmt.Sprint(v))
				}
				var avImg image.Image
				if avatarURL != "" && avatarURL != "<nil>" {
					avImg = f.get(avatarURL)
				}
				if avImg == nil {
					avImg = f.get(DefaultPlaceholderPhoto)
				}
				if avImg != nil {
					avY := curY + (itemH-avSize)/2
					dc.Push()
					dc.DrawRoundedRectangle(innerX, avY, avSize, avSize, avSize/2)
					dc.Clip()
					sb := avImg.Bounds()
					if sb.Dx() > 0 && sb.Dy() > 0 {
						dc.Translate(innerX, avY)
						dc.Scale(avSize/float64(sb.Dx()), avSize/float64(sb.Dy()))
						dc.DrawImage(avImg, 0, 0)
					}
					dc.Pop()
					dc.ResetClip()
				}
				innerX += avSize + 10
			}

			scoreVal := ""
			if v, ok := itemVars[scoreField]; ok && v != nil {
				s := fmt.Sprint(v)
				if s != "" && s != "<nil>" {
					scoreVal = s
				}
			}
			var scoreW float64
			scoreFace := newFontFace(layer.FontFamily, true, false, rowFontSize)
			if scoreVal != "" {
				scoreW = measureTextWidth(scoreFace, scoreVal)
				sCol := tpl.ScoreColor
				if sCol == "" {
					sCol = "#5865F2"
				}
				sCol = interpolateString(sCol, itemVars)
				dc.SetFontFace(scoreFace)
				dc.SetColor(parseColor(sCol, opacity))
				drawCSSSingleLine(dc, scoreFace, scoreVal, curX+layer.Width-12, centerY, 1.0)
			}

			nameVal := ""
			if v, ok := itemVars[nameField]; ok && v != nil {
				s := fmt.Sprint(v)
				if s != "" && s != "<nil>" {
					nameVal = s
				}
			}
			if nameVal != "" {
				nCol := tpl.NameColor
				if nCol == "" {
					nCol = "#ffffff"
				}
				nCol = interpolateString(nCol, itemVars)
				nameFace := newFontFace(layer.FontFamily, true, false, rowFontSize)
				maxNameW := (curX + layer.Width - 12) - innerX
				if scoreW > 0 {
					maxNameW -= scoreW + 12
				}
				nameVal = truncateSingleLine(nameFace, nameVal, maxNameW)
				dc.SetFontFace(nameFace)
				dc.SetColor(parseColor(nCol, opacity))
				drawCSSSingleLine(dc, nameFace, nameVal, innerX, centerY, 0)
			}
		}

		if layer.Direction == "horizontal" {
			curX += layer.Width + gap
		} else {
			curY += itemH + gap
		}
	}
}

func decodeSafeImage(data []byte) image.Image {
	if len(data) == 0 || len(data) > maxImageDownloadBytes {
		return nil
	}
	cfg, _, err := image.DecodeConfig(bytes.NewReader(data))
	if err != nil {
		return nil
	}
	if cfg.Width <= 0 || cfg.Height <= 0 || cfg.Width > maxDecodedDimension || cfg.Height > maxDecodedDimension {
		return nil
	}
	img, _, err := image.Decode(bytes.NewReader(data))
	if err != nil {
		return nil
	}
	return img
}

// imageFetcher loads the images of one render. It remembers every image it
// loaded, failed ones too, so a URL is fetched at most once per render, and it
// stops fetching when the render's context ends or it used up its fetches.
type imageFetcher struct {
	ctx       context.Context
	mu        sync.Mutex
	loaded    map[string]image.Image
	remaining int
}

func newImageFetcher(ctx context.Context) *imageFetcher {
	return &imageFetcher{
		ctx:       ctx,
		loaded:    make(map[string]image.Image),
		remaining: maxFetchesPerRender,
	}
}

// fetchOrDecodeImage loads one image outside of a render.
func fetchOrDecodeImage(uri string) image.Image {
	return newImageFetcher(context.Background()).get(uri)
}

// prefetch loads the images in parallel, so a render with several images
// waits for the slowest one instead of all of them one after another.
func (f *imageFetcher) prefetch(uris []string) {
	sem := make(chan struct{}, maxParallelFetches)
	var wg sync.WaitGroup
	seen := make(map[string]bool, len(uris))
	for _, uri := range uris {
		uri = strings.TrimSpace(uri)
		if uri == "" || seen[uri] {
			continue
		}
		seen[uri] = true
		wg.Add(1)
		sem <- struct{}{}
		go func() {
			defer wg.Done()
			defer func() { <-sem }()
			f.get(uri)
		}()
	}
	wg.Wait()
}

func (f *imageFetcher) get(uri string) image.Image {
	uri = strings.TrimSpace(uri)
	if uri == "" {
		return nil
	}

	f.mu.Lock()
	if img, ok := f.loaded[uri]; ok {
		f.mu.Unlock()
		return img
	}
	f.mu.Unlock()

	img := f.load(uri)

	f.mu.Lock()
	f.loaded[uri] = img
	f.mu.Unlock()
	return img
}

func (f *imageFetcher) load(uri string) image.Image {
	if img := loadBundledAsset(uri); img != nil {
		return img
	}

	if strings.HasPrefix(uri, "data:image/") {
		commaIdx := strings.Index(uri, ",")
		if commaIdx == -1 || commaIdx+1+base64.StdEncoding.EncodedLen(maxImageDownloadBytes) < len(uri) {
			return nil
		}
		raw, err := base64.StdEncoding.DecodeString(uri[commaIdx+1:])
		if err != nil {
			return nil
		}
		return decodeSafeImage(raw)
	}

	if !strings.HasPrefix(uri, "http://") && !strings.HasPrefix(uri, "https://") {
		return nil
	}

	imgCacheLock.RLock()
	cached, ok := imgCache[uri]
	imgCacheLock.RUnlock()
	if ok {
		return cached
	}

	if f.ctx.Err() != nil {
		return nil
	}
	f.mu.Lock()
	if f.remaining <= 0 {
		f.mu.Unlock()
		return nil
	}
	f.remaining--
	f.mu.Unlock()

	req, err := http.NewRequestWithContext(f.ctx, "GET", uri, nil)
	if err != nil {
		return nil
	}
	req.Header.Set("User-Agent", "KiteImageRenderer/1.0")
	req.Header.Set("Accept", "image/webp,image/png,image/jpeg,image/gif,image/*;q=0.8")

	resp, err := httpClient.Do(req)
	if err != nil {
		return nil
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return nil
	}
	bodyBytes, err := io.ReadAll(io.LimitReader(resp.Body, maxImageDownloadBytes+1))
	if err != nil || len(bodyBytes) > maxImageDownloadBytes {
		return nil
	}
	img := decodeSafeImage(bodyBytes)
	if img == nil {
		return nil
	}

	b := img.Bounds()
	if b.Dx() <= 1024 && b.Dy() <= 1024 {
		imgCacheLock.Lock()
		if len(imgCache) >= maxImageCacheEntries {
			imgCache = make(map[string]image.Image)
		}
		imgCache[uri] = img
		imgCacheLock.Unlock()
	}

	return img
}

func parseColor(s string, opacity float64) color.Color {
	s = strings.TrimSpace(s)
	if s == "" {
		return color.Transparent
	}

	// rgba(r, g, b, a)
	if strings.HasPrefix(s, "rgba(") && strings.HasSuffix(s, ")") {
		parts := strings.Split(s[5:len(s)-1], ",")
		if len(parts) == 4 {
			r := parseInt(parts[0], 0)
			g := parseInt(parts[1], 0)
			b := parseInt(parts[2], 0)
			a := parseFloat(parts[3], 1.0) * opacity
			return color.NRGBA{R: uint8(r), G: uint8(g), B: uint8(b), A: uint8(a * 255)}
		}
	}

	// rgb(r, g, b)
	if strings.HasPrefix(s, "rgb(") && strings.HasSuffix(s, ")") {
		parts := strings.Split(s[4:len(s)-1], ",")
		if len(parts) == 3 {
			r := parseInt(parts[0], 0)
			g := parseInt(parts[1], 0)
			b := parseInt(parts[2], 0)
			return color.NRGBA{R: uint8(r), G: uint8(g), B: uint8(b), A: uint8(opacity * 255)}
		}
	}

	// Hex #RRGGBB or #RGB
	if strings.HasPrefix(s, "#") {
		hex := s[1:]
		if len(hex) == 3 {
			r, _ := strconv.ParseUint(string([]byte{hex[0], hex[0]}), 16, 8)
			g, _ := strconv.ParseUint(string([]byte{hex[1], hex[1]}), 16, 8)
			b, _ := strconv.ParseUint(string([]byte{hex[2], hex[2]}), 16, 8)
			return color.NRGBA{R: uint8(r), G: uint8(g), B: uint8(b), A: uint8(opacity * 255)}
		}
		if len(hex) == 6 {
			r, _ := strconv.ParseUint(hex[0:2], 16, 8)
			g, _ := strconv.ParseUint(hex[2:4], 16, 8)
			b, _ := strconv.ParseUint(hex[4:6], 16, 8)
			return color.NRGBA{R: uint8(r), G: uint8(g), B: uint8(b), A: uint8(opacity * 255)}
		}
		if len(hex) == 8 {
			r, _ := strconv.ParseUint(hex[0:2], 16, 8)
			g, _ := strconv.ParseUint(hex[2:4], 16, 8)
			b, _ := strconv.ParseUint(hex[4:6], 16, 8)
			a, _ := strconv.ParseUint(hex[6:8], 16, 8)
			return color.NRGBA{R: uint8(r), G: uint8(g), B: uint8(b), A: uint8(float64(a) * opacity)}
		}
	}

	switch strings.ToLower(s) {
	case "white":
		return color.NRGBA{R: 255, G: 255, B: 255, A: uint8(opacity * 255)}
	case "black":
		return color.NRGBA{R: 0, G: 0, B: 0, A: uint8(opacity * 255)}
	case "transparent":
		return color.Transparent
	}

	return color.NRGBA{R: 255, G: 255, B: 255, A: uint8(opacity * 255)}
}

func parseInt(s string, fallback int) int {
	i, err := strconv.Atoi(strings.TrimSpace(s))
	if err != nil {
		return fallback
	}
	return i
}

func applyLineCapAndDash(dc *gg.Context, lineCap, dashStyle string, strokeWidth float64) {
	dc.SetLineJoinRound()
	switch strings.ToLower(strings.TrimSpace(lineCap)) {
	case "butt":
		dc.SetLineCapButt()
	case "square":
		dc.SetLineCapSquare()
	default:
		dc.SetLineCapRound()
	}

	switch strings.ToLower(strings.TrimSpace(dashStyle)) {
	case "dashed":
		dc.SetDash(strokeWidth*3, strokeWidth*2)
	case "dotted":
		if strings.EqualFold(strings.TrimSpace(lineCap), "butt") || strings.EqualFold(strings.TrimSpace(lineCap), "square") {
			dc.SetDash(strokeWidth, strokeWidth*1.5)
		} else {
			dc.SetDash(math.Max(1, strokeWidth*0.2), strokeWidth*2)
		}
	default:
		dc.SetDash()
	}
}

func tracePolylinePath(dc *gg.Context, pts []Point, smooth bool) {
	if len(pts) < 2 {
		return
	}
	dc.MoveTo(pts[0].X, pts[0].Y)
	if !smooth || len(pts) == 2 {
		for i := 1; i < len(pts); i++ {
			dc.LineTo(pts[i].X, pts[i].Y)
		}
		return
	}
	for i := 1; i < len(pts)-1; i++ {
		midX := (pts[i].X + pts[i+1].X) / 2
		midY := (pts[i].Y + pts[i+1].Y) / 2
		dc.QuadraticTo(pts[i].X, pts[i].Y, midX, midY)
	}
	last := pts[len(pts)-1]
	dc.LineTo(last.X, last.Y)
}

func drawLineMarker(dc *gg.Context, tip Point, angle float64, marker string, strokeWidth float64) {
	m := strings.ToLower(strings.TrimSpace(marker))
	if m == "" || m == "none" {
		return
	}
	size := math.Max(8, strokeWidth*2.8)
	switch m {
	case "arrow":
		const wingAngle = 2.61799387799 // 150 deg
		dc.MoveTo(tip.X, tip.Y)
		dc.LineTo(tip.X+size*math.Cos(angle+wingAngle), tip.Y+size*math.Sin(angle+wingAngle))
		dc.LineTo(tip.X+size*math.Cos(angle-wingAngle), tip.Y+size*math.Sin(angle-wingAngle))
		dc.ClosePath()
		dc.Fill()
	case "circle":
		dc.DrawCircle(tip.X, tip.Y, size*0.4)
		dc.Fill()
	case "diamond":
		halfLen := size * 0.55
		halfW := size * 0.35
		cosA, sinA := math.Cos(angle), math.Sin(angle)
		nx, ny := -sinA, cosA
		front := Point{X: tip.X + halfLen*cosA, Y: tip.Y + halfLen*sinA}
		back := Point{X: tip.X - halfLen*cosA, Y: tip.Y - halfLen*sinA}
		top := Point{X: tip.X + halfW*nx, Y: tip.Y + halfW*ny}
		bottom := Point{X: tip.X - halfW*nx, Y: tip.Y - halfW*ny}
		dc.MoveTo(front.X, front.Y)
		dc.LineTo(top.X, top.Y)
		dc.LineTo(back.X, back.Y)
		dc.LineTo(bottom.X, bottom.Y)
		dc.ClosePath()
		dc.Fill()
	}
}

func shortenLineSegment(p0, p1 Point, trimStart, trimEnd float64) (Point, Point) {
	dx := p1.X - p0.X
	dy := p1.Y - p0.Y
	dist := math.Hypot(dx, dy)
	if dist <= 1e-6 || dist <= trimStart+trimEnd {
		return p0, p1
	}
	ux, uy := dx/dist, dy/dist
	return Point{X: p0.X + ux*trimStart, Y: p0.Y + uy*trimStart},
		Point{X: p1.X - ux*trimEnd, Y: p1.Y - uy*trimEnd}
}

func renderLineLayerPNG(ctx *LayerRenderContext) {
	dc, layer, vars, x, y, opacity := ctx.DC, ctx.Layer, ctx.Vars, ctx.X, ctx.Y, ctx.Opacity
	w, h := layer.Width, layer.Height
	if w <= 0 {
		w = 1
	}
	if h <= 0 {
		h = 1
	}

	colStr := interpolateString(layer.Color, vars)
	if strings.TrimSpace(colStr) == "" || strings.HasPrefix(colStr, "{{") {
		colStr = "#ffffff"
	}

	sw := layer.StrokeWidth
	if sw <= 0 {
		sw = 4
	}
	if sw > maxLineStrokeWidth {
		sw = maxLineStrokeWidth
	}

	lineType := strings.ToLower(strings.TrimSpace(layer.LineType))
	if lineType == "" {
		lineType = "straight"
	}
	smooth := layer.Smooth == nil || *layer.Smooth

	pts := make([]Point, 0, len(layer.Points))
	for i, p := range layer.Points {
		if i >= maxPointsPerStroke {
			break
		}
		pts = append(pts, Point{X: x + p.X*w, Y: y + p.Y*h})
	}
	if len(pts) < 2 {
		pts = []Point{
			{X: x, Y: y + h/2},
			{X: x + w, Y: y + h/2},
		}
	}

	p0 := pts[0]
	p1 := pts[len(pts)-1]
	markerSize := math.Max(8, sw*2.8)
	trimStart := 0.0
	if strings.EqualFold(strings.TrimSpace(layer.StartCap), "arrow") {
		trimStart = markerSize * 0.5
	}
	trimEnd := 0.0
	if strings.EqualFold(strings.TrimSpace(layer.EndCap), "arrow") {
		trimEnd = markerSize * 0.5
	}

	var startTip, endTip Point
	var startAngle, endAngle float64
	var ctrl Point
	var elbowPts []Point

	switch lineType {
	case "curved":
		curve := layer.Curve
		if curve == 0 {
			curve = 35
		}
		if curve < -100 {
			curve = -100
		}
		if curve > 100 {
			curve = 100
		}
		dx, dy := p1.X-p0.X, p1.Y-p0.Y
		dist := math.Hypot(dx, dy)
		mid := Point{X: (p0.X + p1.X) / 2, Y: (p0.Y + p1.Y) / 2}
		if dist > 1e-6 {
			nx, ny := -dy/dist, dx/dist
			bend := (curve / 100.0) * (dist * 0.4)
			ctrl = Point{X: mid.X + nx*bend, Y: mid.Y + ny*bend}
		} else {
			ctrl = mid
		}
		startTip = p0
		endTip = p1
		startAngle = math.Atan2(p0.Y-ctrl.Y, p0.X-ctrl.X)
		endAngle = math.Atan2(p1.Y-ctrl.Y, p1.X-ctrl.X)
	case "elbow":
		midX := (p0.X + p1.X) / 2
		elbowPts = []Point{p0, {X: midX, Y: p0.Y}, {X: midX, Y: p1.Y}, p1}
		startTip = p0
		endTip = p1
		startAngle = math.Atan2(p0.Y-p0.Y, p0.X-midX)
		if math.Abs(p0.X-midX) < 1e-6 {
			startAngle = math.Atan2(p0.Y-p1.Y, 0)
		}
		endAngle = math.Atan2(p1.Y-p1.Y, p1.X-midX)
		if math.Abs(p1.X-midX) < 1e-6 {
			endAngle = math.Atan2(p1.Y-p0.Y, 0)
		}
	case "freeform":
		startTip = pts[0]
		endTip = pts[len(pts)-1]
		startAngle = math.Atan2(pts[0].Y-pts[1].Y, pts[0].X-pts[1].X)
		endAngle = math.Atan2(pts[len(pts)-1].Y-pts[len(pts)-2].Y, pts[len(pts)-1].X-pts[len(pts)-2].X)
	default: // "straight"
		startTip = p0
		endTip = p1
		startAngle = math.Atan2(p0.Y-p1.Y, p0.X-p1.X)
		endAngle = math.Atan2(p1.Y-p0.Y, p1.X-p0.X)
	}

	tracePath := func() {
		switch lineType {
		case "curved":
			sp0, sp1 := shortenLineSegment(p0, ctrl, trimStart, 0)
			_, ep1 := shortenLineSegment(ctrl, p1, 0, trimEnd)
			dc.MoveTo(sp0.X, sp0.Y)
			dc.QuadraticTo(ctrl.X, ctrl.Y, ep1.X, ep1.Y)
			_ = sp1
		case "elbow":
			trimmed := make([]Point, len(elbowPts))
			copy(trimmed, elbowPts)
			if len(trimmed) >= 2 {
				trimmed[0], _ = shortenLineSegment(trimmed[0], trimmed[1], trimStart, 0)
				_, trimmed[len(trimmed)-1] = shortenLineSegment(trimmed[len(trimmed)-2], trimmed[len(trimmed)-1], 0, trimEnd)
			}
			tracePolylinePath(dc, trimmed, false)
		case "freeform":
			trimmed := make([]Point, len(pts))
			copy(trimmed, pts)
			if len(trimmed) >= 2 {
				trimmed[0], _ = shortenLineSegment(trimmed[0], trimmed[1], trimStart, 0)
				_, trimmed[len(trimmed)-1] = shortenLineSegment(trimmed[len(trimmed)-2], trimmed[len(trimmed)-1], 0, trimEnd)
			}
			tracePolylinePath(dc, trimmed, smooth)
		default:
			sp0, sp1 := shortenLineSegment(p0, p1, trimStart, trimEnd)
			dc.MoveTo(sp0.X, sp0.Y)
			dc.LineTo(sp1.X, sp1.Y)
		}
	}

	if layer.ShadowBlur > 0 || layer.ShadowColor != "" {
		sc := layer.ShadowColor
		if sc == "" {
			sc = "rgba(0,0,0,0.5)"
		}
		sc = interpolateString(sc, vars)
		dc.Push()
		dc.Translate(0, 2)
		applyLineCapAndDash(dc, layer.LineCap, layer.DashStyle, sw)
		for s := 3; s >= 1; s-- {
			dc.SetLineWidth(sw + float64(s)*2)
			dc.SetColor(parseColor(sc, (opacity*0.3)/3))
			tracePath()
			dc.Stroke()
		}
		dc.SetDash()
		dc.Pop()
	}

	dc.SetColor(parseColor(colStr, opacity))
	dc.SetLineWidth(sw)
	applyLineCapAndDash(dc, layer.LineCap, layer.DashStyle, sw)
	tracePath()
	dc.Stroke()
	dc.SetDash()

	drawLineMarker(dc, startTip, startAngle, layer.StartCap, sw)
	drawLineMarker(dc, endTip, endAngle, layer.EndCap, sw)
}

func nextBrushRand(seed uint32) (float64, uint32) {
	if seed == 0 {
		seed = 1
	}
	seed ^= seed << 13
	seed ^= seed >> 17
	seed ^= seed << 5
	return float64(seed%10000) / 10000.0, seed
}

func resamplePolylinePoints(pts []Point, spacing float64, maxSamples int) []Point {
	if len(pts) == 0 {
		return nil
	}
	if len(pts) == 1 {
		return []Point{pts[0]}
	}
	if spacing < 2 {
		spacing = 2
	}
	out := []Point{pts[0]}
	accum := 0.0
	for i := 1; i < len(pts); i++ {
		a, b := pts[i-1], pts[i]
		dx, dy := b.X-a.X, b.Y-a.Y
		segLen := math.Hypot(dx, dy)
		if segLen < 0.001 {
			continue
		}
		dist := spacing - accum
		for dist <= segLen && len(out) < maxSamples {
			t := dist / segLen
			out = append(out, Point{
				X: a.X + dx*t,
				Y: a.Y + dy*t,
			})
			dist += spacing
		}
		accum = segLen - (dist - spacing)
		if len(out) >= maxSamples {
			break
		}
	}
	last := pts[len(pts)-1]
	if len(out) < maxSamples && math.Hypot(last.X-out[len(out)-1].X, last.Y-out[len(out)-1].Y) > 1 {
		out = append(out, last)
	}
	return out
}

func traceClosedSmoothOutline(dc *gg.Context, pts []Point) {
	n := len(pts)
	if n < 3 {
		return
	}
	first := pts[0]
	last := pts[n-1]
	dc.MoveTo((last.X+first.X)/2.0, (last.Y+first.Y)/2.0)
	for i := 0; i < n; i++ {
		a := pts[i]
		b := pts[(i+1)%n]
		dc.QuadraticTo(a.X, a.Y, (a.X+b.X)/2.0, (a.Y+b.Y)/2.0)
	}
	dc.ClosePath()
}

func traceDrawStrokePath(dc *gg.Context, layer Layer, stroke DrawStroke, pts []Point, outlinePts []Point, colStr string, sw, alpha float64, brush, dash string, smooth bool) {
	if len(pts) == 1 {
		if brush == "spray" {
			s := int(math.Round(pts[0].X*31 + pts[0].Y*17))
			if s == 0 {
				s = 42
			}
			seed := uint32(s)
			radius := sw * 1.05
			for i := 0; i < 28; i++ {
				var u1, u2, u3, u4 float64
				u1, seed = nextBrushRand(seed)
				u2, seed = nextBrushRand(seed)
				u3, seed = nextBrushRand(seed)
				u4, seed = nextBrushRand(seed)
				angle := u1 * math.Pi * 2
				dist := (u2 + u3) * 0.5 * radius
				dotR := math.Max(0.45, math.Min(1.3, 0.45+u4*0.75))
				dc.SetColor(parseColor(colStr, alpha*(0.14+(1-dist/radius)*0.42)))
				dc.DrawCircle(pts[0].X+math.Cos(angle)*dist, pts[0].Y+math.Sin(angle)*dist, dotR)
				dc.Fill()
			}
			return
		}
		dc.SetColor(parseColor(colStr, alpha))
		dc.DrawCircle(pts[0].X, pts[0].Y, sw/2)
		dc.Fill()
		return
	}

	if brush == "spray" {
		samples := resamplePolylinePoints(pts, math.Max(2, sw*0.22), 260)
		s := int(math.Round(pts[0].X*53 + pts[0].Y*37))
		if s == 0 {
			s = 97
		}
		seed := uint32(s)
		radius := sw * 1.05
		perStep := int(math.Round(sw * 0.9))
		if perStep < 8 {
			perStep = 8
		}
		if perStep > 18 {
			perStep = 18
		}
		for _, p := range samples {
			for k := 0; k < perStep; k++ {
				var u1, u2, u3, u4 float64
				u1, seed = nextBrushRand(seed)
				u2, seed = nextBrushRand(seed)
				u3, seed = nextBrushRand(seed)
				u4, seed = nextBrushRand(seed)
				angle := u1 * math.Pi * 2
				dist := (u2 + u3) * 0.5 * radius
				dotR := math.Max(0.45, math.Min(1.3, 0.45+u4*0.75))
				dc.SetColor(parseColor(colStr, alpha*(0.14+(1-dist/radius)*0.42)))
				dc.DrawCircle(p.X+math.Cos(angle)*dist, p.Y+math.Sin(angle)*dist, dotR)
				dc.Fill()
			}
		}
		return
	}

	isDashed := dash != "" && !strings.EqualFold(dash, "solid")
	hasOutline := len(outlinePts) >= 3 && !isDashed

	if hasOutline {
		dc.SetFillRuleWinding()
		switch brush {
		case "brush":
			dc.SetLineCapRound()
			dc.SetLineJoinRound()
			dc.SetDash()
			dc.SetColor(parseColor(colStr, alpha*0.22))
			traceClosedSmoothOutline(dc, outlinePts)
			dc.FillPreserve()
			dc.SetLineWidth(math.Max(1, sw*0.22))
			dc.Stroke()
			dc.SetColor(parseColor(colStr, alpha*0.92))
			traceClosedSmoothOutline(dc, outlinePts)
			dc.Fill()
		case "pencil":
			dc.SetColor(parseColor(colStr, alpha*0.82))
			traceClosedSmoothOutline(dc, outlinePts)
			dc.Fill()

			samples := resamplePolylinePoints(pts, math.Max(2, sw*0.45), 220)
			s := int(math.Round(pts[0].X*13 + pts[0].Y*29))
			if s == 0 {
				s = 19
			}
			seed := uint32(s)
			spread := sw * 0.38
			for _, p := range samples {
				for g := 0; g < 2; g++ {
					var u1, u2, u3 float64
					u1, seed = nextBrushRand(seed)
					u2, seed = nextBrushRand(seed)
					u3, seed = nextBrushRand(seed)
					ox := (u1 - 0.5) * spread * 2
					oy := (u2 - 0.5) * spread * 2
					dotR := math.Max(0.4, math.Min(0.95, 0.4+u3*0.5))
					dc.SetColor(parseColor(colStr, alpha*(0.25+u3*0.35)))
					dc.DrawCircle(p.X+ox, p.Y+oy, dotR)
					dc.Fill()
				}
			}
		case "crayon":
			dc.SetColor(parseColor(colStr, alpha*0.52))
			traceClosedSmoothOutline(dc, outlinePts)
			dc.Fill()

			samples := resamplePolylinePoints(pts, math.Max(2, sw*0.2), 260)
			s := int(math.Round(pts[0].X*41 + pts[0].Y*23))
			if s == 0 {
				s = 73
			}
			seed := uint32(s)
			spread := sw * 0.42
			perStep := int(math.Round(sw * 0.7))
			if perStep < 6 {
				perStep = 6
			}
			if perStep > 14 {
				perStep = 14
			}
			for _, p := range samples {
				for k := 0; k < perStep; k++ {
					var u1, u2, u3 float64
					u1, seed = nextBrushRand(seed)
					u2, seed = nextBrushRand(seed)
					u3, seed = nextBrushRand(seed)
					angle := u1 * math.Pi * 2
					dist := math.Sqrt(u2) * spread
					dotR := math.Max(0.45, math.Min(1.25, 0.45+u3*0.75))
					dc.SetColor(parseColor(colStr, alpha*(0.32+u3*0.5)))
					dc.DrawCircle(p.X+math.Cos(angle)*dist, p.Y+math.Sin(angle)*dist, dotR)
					dc.Fill()
				}
			}
		default:
			// "pen", "marker", "highlighter"
			dc.SetColor(parseColor(colStr, alpha))
			traceClosedSmoothOutline(dc, outlinePts)
			dc.Fill()
		}
		return
	}

	switch brush {
	case "highlighter":
		dc.SetColor(parseColor(colStr, alpha))
		dc.SetLineWidth(sw)
		dc.SetLineCapButt()
		dc.SetLineJoinRound()
		dc.SetDash()
		tracePolylinePath(dc, pts, smooth)
		dc.Stroke()
	case "marker":
		dc.SetColor(parseColor(colStr, alpha))
		dc.SetLineWidth(sw)
		applyLineCapAndDash(dc, "square", dash, sw)
		dc.SetLineJoinBevel()
		tracePolylinePath(dc, pts, smooth)
		dc.Stroke()
		dc.SetDash()
	case "brush":
		dc.SetLineCapRound()
		dc.SetLineJoinRound()
		dc.SetDash()
		passes := []struct {
			widthScale float64
			alphaScale float64
		}{
			{1.45, 0.18},
			{1.15, 0.38},
			{0.85, 0.88},
		}
		for _, p := range passes {
			dc.SetColor(parseColor(colStr, alpha*p.alphaScale))
			dc.SetLineWidth(math.Max(1, sw*p.widthScale))
			tracePolylinePath(dc, pts, smooth)
			dc.Stroke()
		}
	case "pencil":
		dc.SetColor(parseColor(colStr, alpha*0.78))
		dc.SetLineWidth(math.Max(1, sw*0.78))
		applyLineCapAndDash(dc, "round", dash, sw)
		tracePolylinePath(dc, pts, false)
		dc.Stroke()
		dc.SetDash()

		samples := resamplePolylinePoints(pts, math.Max(2, sw*0.45), 220)
		s := int(math.Round(pts[0].X*13 + pts[0].Y*29))
		if s == 0 {
			s = 19
		}
		seed := uint32(s)
		spread := sw * 0.38
		for _, p := range samples {
			for g := 0; g < 2; g++ {
				var u1, u2, u3 float64
				u1, seed = nextBrushRand(seed)
				u2, seed = nextBrushRand(seed)
				u3, seed = nextBrushRand(seed)
				ox := (u1 - 0.5) * spread * 2
				oy := (u2 - 0.5) * spread * 2
				dotR := math.Max(0.4, math.Min(0.95, 0.4+u3*0.5))
				dc.SetColor(parseColor(colStr, alpha*(0.25+u3*0.35)))
				dc.DrawCircle(p.X+ox, p.Y+oy, dotR)
				dc.Fill()
			}
		}
	case "crayon":
		dc.SetColor(parseColor(colStr, alpha*0.45))
		dc.SetLineWidth(math.Max(1, sw*0.7))
		dc.SetLineCapRound()
		dc.SetLineJoinRound()
		dc.SetDash()
		tracePolylinePath(dc, pts, false)
		dc.Stroke()

		samples := resamplePolylinePoints(pts, math.Max(2, sw*0.2), 260)
		s := int(math.Round(pts[0].X*41 + pts[0].Y*23))
		if s == 0 {
			s = 73
		}
		seed := uint32(s)
		spread := sw * 0.42
		perStep := int(math.Round(sw * 0.7))
		if perStep < 6 {
			perStep = 6
		}
		if perStep > 14 {
			perStep = 14
		}
		for _, p := range samples {
			for k := 0; k < perStep; k++ {
				var u1, u2, u3 float64
				u1, seed = nextBrushRand(seed)
				u2, seed = nextBrushRand(seed)
				u3, seed = nextBrushRand(seed)
				angle := u1 * math.Pi * 2
				dist := math.Sqrt(u2) * spread
				dotR := math.Max(0.45, math.Min(1.25, 0.45+u3*0.75))
				dc.SetColor(parseColor(colStr, alpha*(0.32+u3*0.5)))
				dc.DrawCircle(p.X+math.Cos(angle)*dist, p.Y+math.Sin(angle)*dist, dotR)
				dc.Fill()
			}
		}
	default:
		dc.SetColor(parseColor(colStr, alpha))
		dc.SetLineWidth(sw)
		cap := layer.LineCap
		if strings.TrimSpace(cap) == "" {
			cap = "round"
		}
		applyLineCapAndDash(dc, cap, dash, sw)
		tracePolylinePath(dc, pts, smooth)
		dc.Stroke()
		dc.SetDash()
	}
}

func renderDrawLayerPNG(ctx *LayerRenderContext) {
	dc, layer, vars, x, y, opacity := ctx.DC, ctx.Layer, ctx.Vars, ctx.X, ctx.Y, ctx.Opacity
	w, h := layer.Width, layer.Height
	if w <= 0 {
		w = 1
	}
	if h <= 0 {
		h = 1
	}
	if len(layer.Strokes) == 0 {
		return
	}

	smooth := layer.Smooth == nil || *layer.Smooth
	hasShadow := layer.ShadowBlur > 0 || layer.ShadowColor != ""
	shadowCol := layer.ShadowColor
	if shadowCol == "" {
		shadowCol = "rgba(0,0,0,0.5)"
	}
	shadowCol = interpolateString(shadowCol, vars)

	for i, stroke := range layer.Strokes {
		if i >= maxDrawStrokes || len(stroke.Points) == 0 {
			break
		}

		pts := make([]Point, 0, len(stroke.Points))
		for j, p := range stroke.Points {
			if j >= maxPointsPerStroke {
				break
			}
			pts = append(pts, Point{X: x + p.X*w, Y: y + p.Y*h})
		}

		var outlinePts []Point
		if len(stroke.Outline) >= 3 {
			outlinePts = make([]Point, 0, len(stroke.Outline))
			for j, p := range stroke.Outline {
				if j >= maxOutlinePoints {
					break
				}
				outlinePts = append(outlinePts, Point{X: x + p.X*w, Y: y + p.Y*h})
			}
		}

		colRaw := stroke.Color
		if strings.TrimSpace(colRaw) == "" {
			colRaw = layer.Color
		}
		colStr := interpolateString(colRaw, vars)
		if strings.TrimSpace(colStr) == "" || strings.HasPrefix(colStr, "{{") {
			colStr = "#ffffff"
		}

		sw := stroke.StrokeWidth
		if sw <= 0 {
			sw = layer.StrokeWidth
		}
		if sw <= 0 {
			sw = 4
		}
		if sw > maxLineStrokeWidth {
			sw = maxLineStrokeWidth
		}

		dash := stroke.DashStyle
		if strings.TrimSpace(dash) == "" {
			dash = layer.DashStyle
		}

		brush := strings.ToLower(strings.TrimSpace(stroke.BrushType))
		if brush == "" {
			brush = strings.ToLower(strings.TrimSpace(layer.BrushType))
		}
		if brush == "" {
			brush = "pen"
		}

		strokeAlpha := opacity
		if stroke.Opacity > 0 && stroke.Opacity <= 1 {
			strokeAlpha = opacity * stroke.Opacity
		} else if brush == "highlighter" && stroke.Opacity <= 0 {
			strokeAlpha = opacity * 0.35
		}

		if hasShadow && len(pts) > 1 && brush != "spray" && brush != "highlighter" {
			dc.Push()
			dc.Translate(0, 2)
			applyLineCapAndDash(dc, layer.LineCap, dash, sw)
			for s := 2; s >= 1; s-- {
				dc.SetLineWidth(sw + float64(s)*2)
				dc.SetColor(parseColor(shadowCol, (strokeAlpha*0.3)/2))
				tracePolylinePath(dc, pts, smooth)
				dc.Stroke()
			}
			dc.SetDash()
			dc.Pop()
		}

		traceDrawStrokePath(dc, layer, stroke, pts, outlinePts, colStr, sw, strokeAlpha, brush, dash, smooth)
	}
}
