package image

import (
	"image"
	"image/color"
	"math"
	"strings"
	"unicode/utf8"

	"github.com/fogleman/gg"
	"golang.org/x/image/font"
)

const (
	maxFontSize         = 400.0
	maxTextContentRunes = 4000
	minLineHeight       = 0.5
	maxLineHeight       = 5.0
	minLetterSpacing    = -50.0
	maxLetterSpacing    = 100.0
	minAutoFitFontSize  = 8.0
)

func clampFontSize(size float64) float64 {
	if size <= 0 {
		return 16
	}
	if size > maxFontSize {
		return maxFontSize
	}
	return size
}

func clampLineHeight(lh float64) float64 {
	if lh <= 0 {
		return 1.25
	}
	if lh < minLineHeight {
		return minLineHeight
	}
	if lh > maxLineHeight {
		return maxLineHeight
	}
	return lh
}

func clampLetterSpacing(ls float64) float64 {
	if ls < minLetterSpacing {
		return minLetterSpacing
	}
	if ls > maxLetterSpacing {
		return maxLetterSpacing
	}
	return ls
}

func truncateRunes(s string, maxRunes int) string {
	if maxRunes <= 0 || utf8.RuneCountInString(s) <= maxRunes {
		return s
	}
	i := 0
	for count := 0; i < len(s) && count < maxRunes; count++ {
		_, size := utf8.DecodeRuneInString(s[i:])
		i += size
	}
	return s[:i]
}

func isBoldWeight(weight, family string) bool {
	return strings.EqualFold(weight, "bold") ||
		weight == "600" ||
		weight == "700" ||
		weight == "800" ||
		weight == "900" ||
		strings.Contains(strings.ToLower(family), "impact")
}

func measureTextWidth(face font.Face, s string) float64 {
	return float64(font.MeasureString(face, s)) / 64.0
}

func measureTextWidthWithSpacing(face font.Face, s string, letterSpacing float64) float64 {
	if s == "" {
		return 0
	}
	if letterSpacing == 0 {
		w := measureTextWidth(face, s)
		if w < 0 {
			return 0
		}
		return w
	}

	var total float64
	var prev rune
	first := true
	for _, r := range s {
		if !first {
			total += float64(face.Kern(prev, r))/64.0 + letterSpacing
		}
		if adv, ok := face.GlyphAdvance(r); ok {
			total += float64(adv) / 64.0
		}
		prev = r
		first = false
	}
	if total < 0 {
		return 0
	}
	return total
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
	var prev rune
	first := true
	for _, r := range text {
		if !first {
			curX += float64(face.Kern(prev, r))/64.0 + letterSpacing
		}
		dc.DrawString(string(r), curX, y)
		if adv, ok := face.GlyphAdvance(r); ok {
			curX += float64(adv) / 64.0
		}
		prev = r
		first = false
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

func truncateLineWithSpacing(face font.Face, text string, maxWidth, letterSpacing float64) string {
	if text == "" || maxWidth <= 10 || measureTextWidthWithSpacing(face, text, letterSpacing) <= maxWidth {
		return text
	}
	runes := []rune(text)
	lo, hi := 1, len(runes)-1
	best := "…"
	for lo <= hi {
		mid := (lo + hi) / 2
		candidate := string(runes[:mid]) + "…"
		if measureTextWidthWithSpacing(face, candidate, letterSpacing) <= maxWidth {
			best = candidate
			lo = mid + 1
		} else {
			hi = mid - 1
		}
	}
	return best
}

func truncateSingleLine(face font.Face, text string, maxWidth float64) string {
	return truncateLineWithSpacing(face, text, maxWidth, 0)
}

func fitsTextBox(face font.Face, text string, maxW, maxH, fontSize, lineSpacing, letterSpacing float64) bool {
	if maxW > 10 && strings.Contains(text, "\n") {
		lines := wrapTextCSSWithSpacing(face, text, maxW, letterSpacing)
		for _, line := range lines {
			if measureTextWidthWithSpacing(face, line, letterSpacing) > maxW {
				return false
			}
		}
		if maxH > 10 && float64(len(lines))*fontSize*lineSpacing > maxH {
			return false
		}
		return true
	}

	if maxW > 10 && measureTextWidthWithSpacing(face, text, letterSpacing) > maxW {
		lines := wrapTextCSSWithSpacing(face, text, maxW, letterSpacing)
		for _, line := range lines {
			if measureTextWidthWithSpacing(face, line, letterSpacing) > maxW {
				return false
			}
		}
		if maxH <= 10 {
			return false
		}
		return float64(len(lines))*fontSize*lineSpacing <= maxH
	}

	if maxH > 10 && fontSize*lineSpacing > maxH {
		return false
	}
	return true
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

func computeTextRenderBounds(face font.Face, lines []string, x, y, w, h, fontSize, lineSpacing, letterSpacing, pad float64, vAlign string) (boxX, boxY, bw, bh int) {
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

	boxX = int(math.Floor(minTextX - pad))
	boxY = int(math.Floor(math.Min(y, topY) - pad))
	boxRight := int(math.Ceil(maxTextX + pad))
	boxBottom := int(math.Ceil(math.Max(y+h, topY+blockH) + pad))

	bw = boxRight - boxX
	bh = boxBottom - boxY
	if bw > MaxCanvasDimension {
		bw = MaxCanvasDimension
	}
	if bh > MaxCanvasDimension {
		bh = MaxCanvasDimension
	}
	return boxX, boxY, bw, bh
}

func drawSmoothTextOutline(dc *gg.Context, face font.Face, lines []string, x, y, w, h, fontSize, lineSpacing, letterSpacing float64, hAlign, vAlign string, sw float64, strokeCol color.Color) {
	if len(lines) == 0 || sw <= 0 {
		return
	}
	strokeNRGBA := color.NRGBAModel.Convert(strokeCol).(color.NRGBA)
	if strokeNRGBA.A == 0 {
		return
	}

	pad := math.Ceil(sw + fontSize*0.75 + 12)
	boxX, boxY, bw, bh := computeTextRenderBounds(face, lines, x, y, w, h, fontSize, lineSpacing, letterSpacing, pad, vAlign)
	if bw <= 0 || bh <= 0 {
		return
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
