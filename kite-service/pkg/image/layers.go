package image

import (
	"fmt"
	"image"
	"image/color"
	"image/draw"
	"math"
	"strings"

	"github.com/fogleman/gg"
)

const (
	maxLayerSpan   = 4096.0
	maxBorderWidth = 100.0
	maxTextStroke  = 16.0
)

type renderContext struct {
	fetcher      *imageFetcher
	dc           *gg.Context
	layer        Layer
	vars         map[string]any
	x, y         float64
	opacity      float64
	canvasRadius float64
	index        int
}

func clampLayerSpan(v float64) float64 {
	if math.IsNaN(v) || math.IsInf(v, 0) || v <= 0 {
		return 0
	}
	if v > maxLayerSpan {
		return maxLayerSpan
	}
	return v
}

func clampBorderWidth(bw float64) float64 {
	if math.IsNaN(bw) || math.IsInf(bw, 0) || bw <= 0 {
		return 0
	}
	if bw > maxBorderWidth {
		return maxBorderWidth
	}
	return bw
}

func isTruthyConditionVal(val any) bool {
	switch v := val.(type) {
	case nil:
		return false
	case bool:
		return v
	case string:
		s := strings.TrimSpace(v)
		return s != "" && !strings.EqualFold(s, "false") && s != "0" && s != "<nil>" && !strings.EqualFold(s, "null") && !strings.EqualFold(s, "undefined")
	case int:
		return v != 0
	case int8:
		return v != 0
	case int16:
		return v != 0
	case int32:
		return v != 0
	case int64:
		return v != 0
	case uint:
		return v != 0
	case uint64:
		return v != 0
	case float32:
		return v != 0
	case float64:
		return v != 0
	default:
		return isTruthyConditionVal(fmt.Sprint(v))
	}
}

func evalShowIf(expr string, vars map[string]any) bool {
	expr = strings.TrimSpace(expr)
	if expr == "" {
		return true
	}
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
	if !strings.Contains(expr, "{{") && !strings.Contains(expr, "{") {
		if strings.EqualFold(expr, "true") {
			return true
		}
		if strings.EqualFold(expr, "false") {
			return false
		}
		return isTruthyConditionVal(resolveVar(expr, vars))
	}
	return isTruthyConditionVal(interpolateString(expr, vars))
}

func renderLayerPNG(f *imageFetcher, dc *gg.Context, layer Layer, vars map[string]any, offsetX, offsetY, canvasRadius float64, idx int) {
	opacity := layer.EffectiveOpacity()
	if opacity <= 0 {
		return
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

	ctx := &renderContext{
		fetcher:      f,
		dc:           dc,
		layer:        layer,
		vars:         vars,
		x:            x,
		y:            y,
		opacity:      opacity,
		canvasRadius: canvasRadius,
		index:        idx,
	}

	switch layer.Type {
	case LayerTypeBackground, LayerTypeShape:
		renderShapeLayerPNG(ctx)
	case LayerTypeText:
		renderTextLayerPNG(ctx)
	case LayerTypeImage:
		renderImageLayerPNG(ctx)
	case LayerTypeProgressBar:
		renderProgressBarLayerPNG(ctx)
	case LayerTypeBadge:
		renderBadgeLayerPNG(ctx)
	case LayerTypeRepeater:
		renderRepeaterLayerPNG(ctx)
	case LayerTypeLine:
		renderLineLayerPNG(ctx)
	case LayerTypeDraw:
		renderDrawLayerPNG(ctx)
	}
}

func renderShapeLayerPNG(ctx *renderContext) {
	dc, layer, vars, x, y, opacity := ctx.dc, ctx.layer, ctx.vars, ctx.x, ctx.y, ctx.opacity
	w := clampLayerSpan(layer.Width)
	h := clampLayerSpan(layer.Height)
	if w <= 0 || h <= 0 {
		return
	}

	shapeKind := layer.ShapeType
	if layer.Type == LayerTypeBackground {
		shapeKind = "rectangle"
	}

	if layer.ShadowBlur > 0 || layer.ShadowColor != "" {
		sc := layer.ShadowColor
		if sc == "" {
			sc = "rgba(0,0,0,0.45)"
		}
		sc = interpolateString(sc, vars)
		const shPad = 4
		shW := int(math.Ceil(w)) + shPad*2
		shH := int(math.Ceil(h)) + shPad*2
		if shW > shPad*2 && shH > shPad*2 {
			shDC := gg.NewContext(shW, shH)
			shDC.SetColor(color.White)
			drawShapePath(shDC, float64(shPad), float64(shPad), w, h, layer.BorderRadius, shapeKind, layer.Freeform)
			shDC.Fill()
			shadowBlur := layer.ShadowBlur
			if shadowBlur <= 0 {
				shadowBlur = 10
			}
			shadowImg, blurPad := renderBlurredShadow(shDC.Image(), parseColor(sc, opacity*0.6), math.Max(1, shadowBlur/2.0))
			dc.Push()
			dc.Translate(x-float64(shPad+blurPad), y-float64(shPad+blurPad)+2)
			dc.DrawImage(shadowImg, 0, 0)
			dc.Pop()
		}
	}

	if layer.BackdropBlur > 0 {
		cx, cy := x+w/2, y+h/2
		rad := layer.Rotation * math.Pi / 180.0
		cosR, sinR := math.Cos(rad), math.Sin(rad)
		corners := [4][2]float64{{x, y}, {x + w, y}, {x + w, y + h}, {x, y + h}}
		minX, minY := math.Inf(1), math.Inf(1)
		maxX, maxY := math.Inf(-1), math.Inf(-1)
		for _, c := range corners {
			dx, dy := c[0]-cx, c[1]-cy
			rx := cx + dx*cosR - dy*sinR
			ry := cy + dx*sinR + dy*cosR
			if rx < minX {
				minX = rx
			}
			if ry < minY {
				minY = ry
			}
			if rx > maxX {
				maxX = rx
			}
			if ry > maxY {
				maxY = ry
			}
		}
		bx := int(math.Max(0, math.Floor(minX)))
		by := int(math.Max(0, math.Floor(minY)))
		rxEnd := int(math.Min(float64(dc.Width()), math.Ceil(maxX)))
		ryEnd := int(math.Min(float64(dc.Height()), math.Ceil(maxY)))
		bw, bh := rxEnd-bx, ryEnd-by
		if bw > 2 && bh > 2 {
			sub := image.NewNRGBA(image.Rect(0, 0, bw, bh))
			draw.Draw(sub, sub.Bounds(), dc.Image(), image.Point{X: bx, Y: by}, draw.Src)
			blurred := boxBlurImage(sub, int(math.Round(layer.BackdropBlur)))
			dc.Push()
			drawShapePath(dc, x, y, w, h, layer.BorderRadius, shapeKind, layer.Freeform)
			dc.Clip()
			dc.Identity()
			dc.DrawImage(blurred, bx, by)
			dc.Pop()
			dc.ResetClip()
			applyCanvasClip(dc, ctx.canvasRadius)
		}
	}

	paintShape := func(target *gg.Context, sx, sy float64) {
		hasGrad := (layer.FillType == "gradient" || layer.FillType == "linear-gradient" || (layer.FillType == "" && layer.Gradient != nil && len(layer.Gradient.Stops) > 0)) && layer.FillType != "solid"
		var pat gg.Pattern
		if hasGrad {
			pat = createLinearGradient(sx, sy, w, h, layer.Gradient, vars, opacity)
		}
		if pat != nil {
			target.SetFillStyle(pat)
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
			fillAlpha := glassBackdropAlpha(col, layer.BackdropBlur, opacity)
			target.SetColor(parseColor(col, fillAlpha))
		}

		drawShapePath(target, sx, sy, w, h, layer.BorderRadius, shapeKind, layer.Freeform)
		target.Fill()

		if bw := clampBorderWidth(layer.BorderWidth); bw > 0 {
			bc := layer.BorderColor
			if bc == "" {
				bc = "#3f4147"
			}
			bc = interpolateString(bc, vars)
			half := bw / 2.0
			target.SetColor(parseColor(bc, opacity))
			target.SetLineWidth(bw)
			drawShapePath(target, sx+half, sy+half, math.Max(0, w-bw), math.Max(0, h-bw), math.Max(0, layer.BorderRadius-half), shapeKind, layer.Freeform)
			target.Stroke()
		}
	}

	if layer.Blur > 0 {
		blurRad := int(math.Round(layer.Blur))
		if blurRad < 1 {
			blurRad = 1
		}
		if blurRad > 48 {
			blurRad = 48
		}
		pad := blurRad*2 + 4
		offW := int(math.Ceil(w)) + pad*2
		offH := int(math.Ceil(h)) + pad*2
		offDC := gg.NewContext(offW, offH)
		paintShape(offDC, float64(pad), float64(pad))
		blurred := boxBlurImage(offDC.Image(), blurRad)
		dc.Push()
		dc.Translate(x-float64(pad), y-float64(pad))
		dc.DrawImage(blurred, 0, 0)
		dc.Pop()
		return
	}

	paintShape(dc, x, y)
}

func renderTextLayerPNG(ctx *renderContext) {
	dc, layer, vars, x, y, opacity := ctx.dc, ctx.layer, ctx.vars, ctx.x, ctx.y, ctx.opacity

	content := resolveLayerValue(layer, "text", layer.Content, vars)
	text := truncateRunes(interpolateString(content, vars), maxTextContentRunes)
	if text == "" {
		return
	}
	switch strings.ToLower(layer.TextTransform) {
	case "uppercase":
		text = strings.ToUpper(text)
	case "lowercase":
		text = strings.ToLower(text)
	}

	w := clampLayerSpan(layer.Width)
	h := clampLayerSpan(layer.Height)
	fontSize := clampFontSize(layer.FontSize)
	lineSpacing := clampLineHeight(layer.LineHeight)
	letterSpacing := clampLetterSpacing(layer.LetterSpacing)
	isBold := isBoldWeight(layer.FontWeight, layer.FontFamily)
	isItalic := strings.EqualFold(layer.FontStyle, "italic")

	face := newFontFace(layer.FontFamily, isBold, isItalic, fontSize)
	defer func() {
		if face != nil {
			_ = face.Close()
		}
	}()
	dc.SetFontFace(face)

	if layer.AutoFit && w > 10 && fontSize > minAutoFitFontSize && !fitsTextBox(face, text, w, h, fontSize, lineSpacing, letterSpacing) {
		lo, hi := minAutoFitFontSize, math.Ceil(fontSize)-1
		best := lo
		for lo <= hi {
			mid := math.Floor((lo + hi) / 2)
			testFace := newFontFace(layer.FontFamily, isBold, isItalic, mid)
			fits := fitsTextBox(testFace, text, w, h, mid, lineSpacing, letterSpacing)
			_ = testFace.Close()
			if fits {
				best = mid
				lo = mid + 1
			} else {
				hi = mid - 1
			}
		}
		if best != fontSize {
			_ = face.Close()
			fontSize = best
			face = newFontFace(layer.FontFamily, isBold, isItalic, fontSize)
			dc.SetFontFace(face)
		}
	}

	var lines []string
	if layer.Truncate {
		rawLines := strings.Split(text, "\n")
		lines = make([]string, len(rawLines))
		for i, line := range rawLines {
			if w > 10 {
				lines[i] = truncateLineWithSpacing(face, line, w, letterSpacing)
			} else {
				lines[i] = line
			}
		}
	} else {
		lines = wrapTextCSSWithSpacing(face, text, w, letterSpacing)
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

	hasShadow := layer.ShadowBlur > 0 || layer.ShadowColor != ""
	hasOutline := layer.StrokeWidth > 0 && layer.StrokeColor != ""
	sw := 0.0
	if hasOutline {
		sw = math.Min(maxTextStroke, layer.StrokeWidth)
	}

	textColor := layer.Color
	if textColor == "" {
		textColor = "#ffffff"
	}
	textColor = interpolateString(textColor, vars)

	if !isItalic && !hasShadow {
		if hasOutline {
			strokeCol := parseColor(interpolateString(layer.StrokeColor, vars), opacity)
			drawSmoothTextOutline(dc, face, lines, x, y, w, h, fontSize, lineSpacing, letterSpacing, hAlign, vAlign, sw, strokeCol)
		}
		dc.SetColor(parseColor(textColor, opacity))
		drawCSSTextBlock(dc, face, lines, x, y, w, h, fontSize, lineSpacing, letterSpacing, hAlign, vAlign)
		return
	}

	pad := math.Ceil(sw + fontSize*0.75 + 16)
	boxX, boxY, bw, bh := computeTextRenderBounds(face, lines, x, y, w, h, fontSize, lineSpacing, letterSpacing, pad, vAlign)
	if bw <= 0 || bh <= 0 {
		return
	}

	fillMaskDC := gg.NewContext(bw, bh)
	fillMaskDC.SetFontFace(face)
	fillMaskDC.SetColor(color.White)
	drawCSSTextBlock(fillMaskDC, face, lines, x-float64(boxX), y-float64(boxY), w, h, fontSize, lineSpacing, letterSpacing, hAlign, vAlign)

	var fillSource image.Image = fillMaskDC.Image()
	shearPadX := 0
	const obliqueShear = 0.2125
	if isItalic {
		fillSource, shearPadX = shearImageHorizontal(fillSource.(*image.RGBA), obliqueShear)
	}

	if hasShadow {
		sc := layer.ShadowColor
		if sc == "" {
			sc = "rgba(0,0,0,0.6)"
		}
		shadowBlur := layer.ShadowBlur
		if shadowBlur <= 0 {
			shadowBlur = 4
		}
		shadowCol := parseColor(interpolateString(sc, vars), opacity*0.8)
		shadowImg, shPad := renderBlurredShadow(fillSource, shadowCol, math.Max(1, shadowBlur/2.0))
		dc.Push()
		dc.Translate(float64(boxX-shearPadX-shPad)+2, float64(boxY-shPad)+2)
		dc.DrawImage(shadowImg, 0, 0)
		dc.Pop()
	}

	if hasOutline {
		strokeCol := parseColor(interpolateString(layer.StrokeColor, vars), opacity)
		if isItalic {
			outlineDC := gg.NewContext(bw, bh)
			drawSmoothTextOutline(outlineDC, face, lines, x-float64(boxX), y-float64(boxY), w, h, fontSize, lineSpacing, letterSpacing, hAlign, vAlign, sw, strokeCol)
			shearedOutline, outlinePadX := shearImageHorizontal(outlineDC.Image().(*image.RGBA), obliqueShear)
			dc.Push()
			dc.Translate(float64(boxX-outlinePadX), float64(boxY))
			dc.DrawImage(shearedOutline, 0, 0)
			dc.Pop()
		} else {
			drawSmoothTextOutline(dc, face, lines, x, y, w, h, fontSize, lineSpacing, letterSpacing, hAlign, vAlign, sw, strokeCol)
		}
	}

	if isItalic {
		tinted := makeSilhouette(fillSource, parseColor(textColor, opacity))
		dc.Push()
		dc.Translate(float64(boxX-shearPadX), float64(boxY))
		dc.DrawImage(tinted, 0, 0)
		dc.Pop()
	} else {
		dc.SetColor(parseColor(textColor, opacity))
		drawCSSTextBlock(dc, face, lines, x, y, w, h, fontSize, lineSpacing, letterSpacing, hAlign, vAlign)
	}
}

func computeImageFitTransform(fitMode string, x, y, w, h, srcW, srcH float64) (transX, transY, scaleX, scaleY float64) {
	switch fitMode {
	case "fill", "stretch":
		return x, y, w / srcW, h / srcH
	case "contain":
		scale := math.Min(w/srcW, h/srcH)
		drawW := srcW * scale
		drawH := srcH * scale
		return x + (w-drawW)/2, y + (h-drawH)/2, scale, scale
	default: // "cover"
		scale := math.Max(w/srcW, h/srcH)
		drawW := srcW * scale
		drawH := srcH * scale
		return x + (w-drawW)/2, y + (h-drawH)/2, scale, scale
	}
}

func renderImageLayerPNG(ctx *renderContext) {
	f, dc, layer, vars, x, y, opacity := ctx.fetcher, ctx.dc, ctx.layer, ctx.vars, ctx.x, ctx.y, ctx.opacity
	w := clampLayerSpan(layer.Width)
	h := clampLayerSpan(layer.Height)
	if w <= 0 || h <= 0 {
		return
	}

	imgSrc := resolveLayerValue(layer, "image_url", layer.ImageURL, vars)
	imgURL := interpolateString(imgSrc, vars)
	var img image.Image
	if imgURL != "" {
		img = f.get(imgURL)
	}
	if img == nil {
		img = f.get(DefaultPlaceholderPhoto)
	}

	maskShape := strings.ToLower(layer.Mask)
	r := clampRadius(layer.BorderRadius, w, h)
	if maskShape == "circle" {
		r = math.Min(w, h) / 2
	}

	bw := clampBorderWidth(layer.BorderWidth)
	isSilhouetteBorder := (layer.BorderMode == "silhouette") || (layer.BorderMode != "box" && maskShape == "" && r == 0)
	isSilhouetteShadow := (layer.ShadowMode == "silhouette") || (layer.ShadowMode != "box" && maskShape == "" && r == 0)

	if img == nil {
		placeholderFace := newFontFace("", true, false, 12)
		defer placeholderFace.Close()
		dc.Push()
		drawShapePath(dc, x, y, w, h, r, maskShape, true)
		dc.Clip()
		dc.SetColor(parseColor("#2b2d31", opacity))
		dc.DrawRectangle(x, y, w, h)
		dc.Fill()
		dc.SetFontFace(placeholderFace)
		dc.SetColor(parseColor("#949ba4", opacity))
		dc.DrawStringAnchored("Image", x+w/2, y+h/2, 0.5, 0.5)
		dc.Pop()
		dc.ResetClip()
		applyCanvasClip(dc, ctx.canvasRadius)
		if bw > 0 {
			bc := layer.BorderColor
			if bc == "" {
				bc = "#ffffff"
			}
			half := bw / 2.0
			dc.SetColor(parseColor(interpolateString(bc, vars), opacity))
			dc.SetLineWidth(bw)
			drawShapePath(dc, x+half, y+half, math.Max(0, w-bw), math.Max(0, h-bw), math.Max(0, r-half), maskShape, true)
			dc.Stroke()
		}
		return
	}

	fitMode := strings.ToLower(layer.ObjectFit)
	if fitMode == "" {
		fitMode = "cover"
	}

	srcBounds := img.Bounds()
	srcW := float64(srcBounds.Dx())
	srcH := float64(srcBounds.Dy())
	if srcW <= 0 || srcH <= 0 {
		return
	}

	if layer.Blur > 0 {
		iw := int(math.Max(1, math.Ceil(w)))
		ih := int(math.Max(1, math.Ceil(h)))
		downImg := scaleDownToCover(img, float64(iw), float64(ih))
		db := downImg.Bounds()
		if db.Dx() > 0 && db.Dy() > 0 {
			fitTX, fitTY, fitSX, fitSY := computeImageFitTransform(fitMode, 0, 0, float64(iw), float64(ih), float64(db.Dx()), float64(db.Dy()))
			fitDC := gg.NewContext(iw, ih)
			fitDC.Push()
			fitDC.Translate(fitTX, fitTY)
			fitDC.Scale(fitSX, fitSY)
			fitDC.DrawImage(downImg, 0, 0)
			fitDC.Pop()
			img = boxBlurImage(fitDC.Image(), int(math.Round(layer.Blur)))
			srcBounds = img.Bounds()
			srcW = float64(srcBounds.Dx())
			srcH = float64(srcBounds.Dy())
		}
	}

	transX, transY, scaleX, scaleY := computeImageFitTransform(fitMode, x, y, w, h, srcW, srcH)

	// Scale source down to layer dimensions before computing silhouette shadow/outline effects.
	var silImg image.Image
	var silTX, silTY, silSX, silSY float64
	if ((layer.ShadowBlur > 0 || layer.ShadowColor != "") && isSilhouetteShadow) || (isSilhouetteBorder && bw > 0) {
		silImg = scaleDownToCover(img, w, h)
		sb := silImg.Bounds()
		if sb.Dx() > 0 && sb.Dy() > 0 {
			silTX, silTY, silSX, silSY = computeImageFitTransform(fitMode, x, y, w, h, float64(sb.Dx()), float64(sb.Dy()))
		}
	}

	if layer.ShadowBlur > 0 || layer.ShadowColor != "" {
		sc := layer.ShadowColor
		if sc == "" {
			sc = "rgba(0,0,0,0.45)"
		}
		sc = interpolateString(sc, vars)
		shadowBlur := layer.ShadowBlur
		if shadowBlur <= 0 {
			shadowBlur = 10
		}
		blurRad := math.Max(1, shadowBlur/2.0)
		if isSilhouetteShadow && silImg != nil {
			iw := int(math.Max(1, math.Ceil(w)))
			ih := int(math.Max(1, math.Ceil(h)))
			fitMaskDC := gg.NewContext(iw, ih)
			fitMaskDC.Push()
			fitMaskDC.Translate(silTX-x, silTY-y)
			fitMaskDC.Scale(silSX, silSY)
			fitMaskDC.DrawImage(silImg, 0, 0)
			fitMaskDC.Pop()
			shadowImg, shPad := renderBlurredShadow(fitMaskDC.Image(), parseColor(sc, opacity*0.65), blurRad)
			dc.Push()
			dc.Translate(x-float64(shPad), y-float64(shPad)+2)
			dc.DrawImage(shadowImg, 0, 0)
			dc.Pop()
		} else {
			const shPad = 4
			shW := int(math.Ceil(w)) + shPad*2
			shH := int(math.Ceil(h)) + shPad*2
			shDC := gg.NewContext(shW, shH)
			shDC.SetColor(color.White)
			drawShapePath(shDC, float64(shPad), float64(shPad), w, h, r, maskShape, true)
			shDC.Fill()
			shadowImg, shPadOut := renderBlurredShadow(shDC.Image(), parseColor(sc, opacity*0.6), blurRad)
			dc.Push()
			dc.Translate(x-float64(shPad+shPadOut), y-float64(shPad+shPadOut)+2)
			dc.DrawImage(shadowImg, 0, 0)
			dc.Pop()
		}
	}

	if isSilhouetteBorder && bw > 0 && silImg != nil {
		bc := layer.BorderColor
		if bc == "" {
			bc = "#ffffff"
		}
		bc = interpolateString(bc, vars)
		borderCol := parseColor(bc, opacity)
		borderSil := makeSilhouette(silImg, borderCol)

		steps := int(math.Max(16, math.Min(64, math.Ceil(bw*4))))
		for i := 0; i < steps; i++ {
			ang := float64(i) * 2.0 * math.Pi / float64(steps)
			ox := math.Cos(ang) * bw
			oy := math.Sin(ang) * bw
			dc.Push()
			dc.Translate(silTX+ox, silTY+oy)
			dc.Scale(silSX, silSY)
			dc.DrawImage(borderSil, 0, 0)
			dc.Pop()
		}
	}

	drawImg := applyImageOpacity(img, opacity)
	dc.Push()
	if maskShape != "" || r > 0 {
		drawShapePath(dc, x, y, w, h, r, maskShape, true)
		dc.Clip()
	}
	dc.Translate(transX, transY)
	dc.Scale(scaleX, scaleY)
	dc.DrawImage(drawImg, 0, 0)
	dc.Pop()
	dc.ResetClip()
	applyCanvasClip(dc, ctx.canvasRadius)

	if layer.OverlayColor != "" {
		dc.Push()
		if maskShape != "" || r > 0 {
			drawShapePath(dc, x, y, w, h, r, maskShape, true)
			dc.Clip()
		}
		dc.SetColor(parseColor(interpolateString(layer.OverlayColor, vars), opacity))
		dc.DrawRectangle(x, y, w, h)
		dc.Fill()
		dc.Pop()
		dc.ResetClip()
		applyCanvasClip(dc, ctx.canvasRadius)
	}

	if !isSilhouetteBorder && bw > 0 {
		bc := layer.BorderColor
		if bc == "" {
			bc = "#ffffff"
		}
		bc = interpolateString(bc, vars)
		half := bw / 2.0
		dc.Push()
		dc.SetColor(parseColor(bc, opacity))
		dc.SetLineWidth(bw)
		drawShapePath(dc, x+half, y+half, math.Max(0, w-bw), math.Max(0, h-bw), math.Max(0, r-half), maskShape, true)
		dc.Stroke()
		dc.Pop()
	}
}

func renderProgressBarLayerPNG(ctx *renderContext) {
	dc, layer, vars, x, y, opacity := ctx.dc, ctx.layer, ctx.vars, ctx.x, ctx.y, ctx.opacity
	w := clampLayerSpan(layer.Width)
	h := clampLayerSpan(layer.Height)
	if w <= 0 || h <= 0 {
		return
	}

	valRaw := resolveLayerValue(layer, "value", layer.Value, vars)
	maxRaw := resolveLayerValue(layer, "max_value", layer.MaxValue, vars)
	valStr := interpolateString(valRaw, vars)
	maxStr := interpolateString(maxRaw, vars)
	val := parseFloat(valStr, 0)
	maxVal := parseFloat(maxStr, 100)
	if maxVal <= 0 {
		maxVal = 100
	}
	ratio := clampUnit(val / maxVal)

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

	isRing := layer.ProgressStyle == "ring" || layer.ProgressStyle == "circle"
	if isRing {
		cx := x + w/2
		cy := y + h/2
		thickness := math.Max(6, math.Min(w, h)*0.12)
		radius := math.Min(w, h)/2 - thickness/2 - 2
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
		const segments = 10
		const segGap = 6.0
		segW := (w - float64(segments-1)*segGap) / float64(segments)
		if segW < 2 {
			segW = 2
		}
		activeSegs := int(math.Floor(ratio*float64(segments) + 0.5))
		segR := clampRadius(math.Min(4, layer.BorderRadius), segW, h)
		for s := 0; s < segments; s++ {
			sx := x + float64(s)*(segW+segGap)
			if s < activeSegs {
				dc.SetColor(parseColor(col, opacity))
			} else {
				dc.SetColor(parseColor(bgCol, opacity))
			}
			if segR > 0 {
				dc.DrawRoundedRectangle(sx, y, segW, h, segR)
			} else {
				dc.DrawRectangle(sx, y, segW, h)
			}
			dc.Fill()
		}
	} else {
		fillW := w * ratio
		r := clampRadius(layer.BorderRadius, w, h)

		dc.SetColor(parseColor(bgCol, opacity))
		if r > 0 {
			dc.DrawRoundedRectangle(x, y, w, h, r)
		} else {
			dc.DrawRectangle(x, y, w, h)
		}
		dc.Fill()

		if fillW > 0 {
			fillR := clampRadius(layer.BorderRadius, fillW, h)
			useGradient := (layer.FillType == "gradient" || layer.FillType == "linear-gradient" || (layer.FillType == "" && layer.FillGradient != nil && len(layer.FillGradient.Stops) >= 2)) && layer.FillType != "solid"
			if useGradient {
				if pat := createLinearGradient(x, y, fillW, h, layer.FillGradient, vars, opacity); pat != nil {
					dc.SetFillStyle(pat)
				} else {
					dc.SetColor(parseColor(col, opacity))
				}
			} else {
				dc.SetColor(parseColor(col, opacity))
			}
			if fillR > 0 {
				dc.DrawRoundedRectangle(x, y, fillW, h, fillR)
			} else {
				dc.DrawRectangle(x, y, fillW, h)
			}
			dc.Fill()
		}
	}

	if layer.ShowText {
		pbFontSize := layer.FontSize
		if pbFontSize <= 0 {
			if isRing {
				pbFontSize = 14
			} else {
				pbFontSize = 12
			}
		} else {
			pbFontSize = clampFontSize(pbFontSize)
		}
		pbBold := layer.FontWeight == "" || isBoldWeight(layer.FontWeight, layer.FontFamily)
		pbFace := newFontFace(layer.FontFamily, pbBold, false, pbFontSize)
		defer pbFace.Close()
		dc.SetFontFace(pbFace)

		pbTextColor := layer.TextColor
		if pbTextColor == "" {
			pbTextColor = "#ffffff"
		}
		pbTextColor = interpolateString(pbTextColor, vars)
		dc.SetColor(parseColor(pbTextColor, opacity))

		pctStr := fmt.Sprintf("%d%%", int(math.Floor(ratio*100+0.5)))
		drawCSSSingleLine(dc, pbFace, pctStr, x+w/2, y+h/2, 0.5)
	}
}

func renderBadgeLayerPNG(ctx *renderContext) {
	dc, layer, vars, x, y, opacity := ctx.dc, ctx.layer, ctx.vars, ctx.x, ctx.y, ctx.opacity
	w := clampLayerSpan(layer.Width)
	h := clampLayerSpan(layer.Height)
	if w <= 0 || h <= 0 {
		return
	}

	lblRaw := resolveLayerValue(layer, "label", layer.Label, vars)
	label := truncateRunes(interpolateString(lblRaw, vars), maxTextContentRunes)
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
	} else {
		badgeFontSize = clampFontSize(badgeFontSize)
	}
	isBold := layer.FontWeight == "" || isBoldWeight(layer.FontWeight, layer.FontFamily)
	badgeFace := newFontFace(layer.FontFamily, isBold, false, badgeFontSize)
	defer badgeFace.Close()
	dc.SetFontFace(badgeFace)

	r := clampRadius(layer.BorderRadius, w, h)

	hasGrad := (layer.FillType == "gradient" || layer.FillType == "linear-gradient" || (layer.FillType == "" && layer.Gradient != nil && len(layer.Gradient.Stops) > 0)) && layer.FillType != "solid"
	var pat gg.Pattern
	if hasGrad {
		pat = createLinearGradient(x, y, w, h, layer.Gradient, vars, opacity)
	}
	if pat != nil {
		dc.SetFillStyle(pat)
	} else {
		dc.SetColor(parseColor(badgeBg, opacity))
	}
	if r > 0 {
		dc.DrawRoundedRectangle(x, y, w, h, r)
	} else {
		dc.DrawRectangle(x, y, w, h)
	}
	dc.Fill()

	if bw := clampBorderWidth(layer.BorderWidth); bw > 0 {
		bc := layer.BorderColor
		if bc == "" {
			bc = "#ffffff"
		}
		half := bw / 2.0
		dc.SetColor(parseColor(interpolateString(bc, vars), opacity))
		dc.SetLineWidth(bw)
		bwW := math.Max(0, w-bw)
		bwH := math.Max(0, h-bw)
		innerR := math.Max(0, r-half)
		if innerR > 0 {
			dc.DrawRoundedRectangle(x+half, y+half, bwW, bwH, innerR)
		} else {
			dc.DrawRectangle(x+half, y+half, bwW, bwH)
		}
		dc.Stroke()
	}

	dc.SetColor(parseColor(badgeColor, opacity))
	drawCSSSingleLine(dc, badgeFace, label, x+w/2, y+h/2, 0.5)
}

func renderRepeaterLayerPNG(ctx *renderContext) {
	f, dc, layer, vars, x, y, opacity := ctx.fetcher, ctx.dc, ctx.layer, ctx.vars, ctx.x, ctx.y, ctx.opacity
	w := clampLayerSpan(layer.Width)
	if w <= 0 {
		return
	}

	itemsExpr := resolveLayerValue(layer, "items", layer.ItemsExpression, vars)
	items := resolveArrayVar(itemsExpr, vars)
	if len(items) == 0 {
		return
	}
	maxItems := repeaterMaxItems(layer)
	if len(items) > maxItems {
		items = items[:maxItems]
	}

	gap := layer.Gap
	if gap <= 0 {
		gap = 8
	}
	itemH := layer.ItemHeight
	if itemH <= 0 {
		itemH = 40
	}
	rowFontSize := layer.FontSize
	if rowFontSize <= 0 {
		rowFontSize = 12
	} else {
		rowFontSize = clampFontSize(rowFontSize)
	}
	isBold := layer.FontWeight == "" || isBoldWeight(layer.FontWeight, layer.FontFamily)
	rowFace := newFontFace(layer.FontFamily, isBold, false, rowFontSize)
	defer rowFace.Close()

	itemW := w
	if layer.Direction == "horizontal" && len(items) > 1 {
		itemW = math.Max(24, (w-gap*float64(len(items)-1))/float64(len(items)))
	}

	curX := x
	curY := y

	for rIdx, item := range items {
		itemVars := make(map[string]any, len(vars)+3)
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
			if rowBg == "" {
				rowBg = "#2b2d31"
			}
			if rIdx%2 == 1 && tpl.AlternateRowColor != "" {
				rowBg = tpl.AlternateRowColor
			}
			rowBg = interpolateString(rowBg, itemVars)
			if rowBg != "" {
				dc.SetColor(parseColor(rowBg, opacity))
				rowR := clampRadius(float64(tpl.BorderRadius), itemW, itemH)
				if rowR > 0 {
					dc.DrawRoundedRectangle(curX, curY, itemW, itemH, rowR)
				} else {
					dc.DrawRectangle(curX, curY, itemW, itemH)
				}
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
				dc.SetFontFace(rowFace)
				dc.SetColor(parseColor(rCol, opacity))
				drawCSSSingleLine(dc, rowFace, fmt.Sprintf("#%d", rIdx+1), innerX, centerY, 0)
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
					sb := avImg.Bounds()
					if sb.Dx() > 0 && sb.Dy() > 0 {
						avY := curY + (itemH-avSize)/2
						drawAv := applyImageOpacity(avImg, opacity)
						tx, ty, sx, sy := computeImageFitTransform("cover", innerX, avY, avSize, avSize, float64(sb.Dx()), float64(sb.Dy()))
						dc.Push()
						dc.DrawRoundedRectangle(innerX, avY, avSize, avSize, avSize/2)
						dc.Clip()
						dc.Translate(tx, ty)
						dc.Scale(sx, sy)
						dc.DrawImage(drawAv, 0, 0)
						dc.Pop()
						dc.ResetClip()
						applyCanvasClip(dc, ctx.canvasRadius)
					}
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
			if scoreVal != "" {
				scoreW = measureTextWidth(rowFace, scoreVal)
				sCol := tpl.ScoreColor
				if sCol == "" {
					sCol = "#5865F2"
				}
				sCol = interpolateString(sCol, itemVars)
				dc.SetFontFace(rowFace)
				dc.SetColor(parseColor(sCol, opacity))
				drawCSSSingleLine(dc, rowFace, scoreVal, curX+itemW-12, centerY, 1.0)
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
				maxNameW := (curX + itemW - 12) - innerX
				if scoreW > 0 {
					maxNameW -= scoreW + 12
				}
				nameVal = truncateSingleLine(rowFace, nameVal, maxNameW)
				dc.SetFontFace(rowFace)
				dc.SetColor(parseColor(nCol, opacity))
				drawCSSSingleLine(dc, rowFace, nameVal, innerX, centerY, 0)
			}
		}

		if layer.Direction == "horizontal" {
			curX += itemW + gap
		} else {
			curY += itemH + gap
		}
	}
}
