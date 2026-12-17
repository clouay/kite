package image

import (
	"math"
	"strings"

	"github.com/fogleman/gg"
)

const (
	maxDrawStrokes     = 200
	maxPointsPerStroke = 1000
	maxOutlinePoints   = 1600
	maxLineStrokeWidth = 40.0
	maxDotsPerStroke   = 3000
	maxDotsPerLayer    = 12000
	minCoordBound      = -4096.0
	maxCoordBound      = 8192.0
)

func clampCoord(v float64) float64 {
	if math.IsNaN(v) || math.IsInf(v, 0) {
		return 0
	}
	if v < minCoordBound {
		return minCoordBound
	}
	if v > maxCoordBound {
		return maxCoordBound
	}
	return v
}

func clampPositiveSpan(v, fallback, maxVal float64) float64 {
	if math.IsNaN(v) || math.IsInf(v, 0) || v <= 0 {
		return fallback
	}
	if v > maxVal {
		return maxVal
	}
	return v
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

func renderLineLayerPNG(ctx *renderContext) {
	dc, layer, vars, x, y, opacity := ctx.dc, ctx.layer, ctx.vars, ctx.x, ctx.y, ctx.opacity
	w := clampPositiveSpan(layer.Width, 1, 4096)
	h := clampPositiveSpan(layer.Height, 1, 4096)

	colStr := interpolateString(layer.Color, vars)
	if strings.TrimSpace(colStr) == "" || strings.HasPrefix(colStr, "{{") {
		colStr = "#ffffff"
	}

	sw := clampPositiveSpan(layer.StrokeWidth, 4, maxLineStrokeWidth)
	lineType := strings.ToLower(strings.TrimSpace(layer.LineType))
	if lineType == "" {
		lineType = "straight"
	}
	smooth := layer.Smooth == nil || *layer.Smooth

	pts := make([]Point, 0, min(len(layer.Points), maxPointsPerStroke))
	for i, p := range layer.Points {
		if i >= maxPointsPerStroke {
			break
		}
		pts = append(pts, Point{X: clampCoord(x + p.X*w), Y: clampCoord(y + p.Y*h)})
	}
	if len(pts) < 2 {
		pts = []Point{
			{X: clampCoord(x), Y: clampCoord(y + h/2)},
			{X: clampCoord(x + w), Y: clampCoord(y + h/2)},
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
		curve := 35.0
		if layer.Curve != nil {
			curve = *layer.Curve
		}
		curve = math.Max(-100, math.Min(100, curve))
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
		startTip, endTip = p0, p1
		startAngle = math.Atan2(p0.Y-ctrl.Y, p0.X-ctrl.X)
		endAngle = math.Atan2(p1.Y-ctrl.Y, p1.X-ctrl.X)
	case "elbow":
		elbowOffset := 0.0
		if layer.Curve != nil {
			elbowOffset = math.Max(-100, math.Min(100, *layer.Curve))
		}
		t := clampUnit(0.5 + elbowOffset/200.0)
		midX := p0.X + (p1.X-p0.X)*t
		elbowPts = []Point{p0, {X: midX, Y: p0.Y}, {X: midX, Y: p1.Y}, p1}
		startTip, endTip = p0, p1
		if math.Abs(p0.X-midX) < 1e-6 {
			startAngle = math.Atan2(p0.Y-p1.Y, 0)
		} else {
			startAngle = math.Atan2(0, p0.X-midX)
		}
		if math.Abs(p1.X-midX) < 1e-6 {
			endAngle = math.Atan2(p1.Y-p0.Y, 0)
		} else {
			endAngle = math.Atan2(0, p1.X-midX)
		}
	case "freeform":
		startTip, endTip = pts[0], pts[len(pts)-1]
		startAngle = math.Atan2(pts[0].Y-pts[1].Y, pts[0].X-pts[1].X)
		endAngle = math.Atan2(pts[len(pts)-1].Y-pts[len(pts)-2].Y, pts[len(pts)-1].X-pts[len(pts)-2].X)
	default:
		startTip, endTip = p0, p1
		startAngle = math.Atan2(p0.Y-p1.Y, p0.X-p1.X)
		endAngle = math.Atan2(p1.Y-p0.Y, p1.X-p0.X)
	}

	tracePath := func(target *gg.Context) {
		switch lineType {
		case "curved":
			sp0, _ := shortenLineSegment(p0, ctrl, trimStart, 0)
			_, ep1 := shortenLineSegment(ctrl, p1, 0, trimEnd)
			target.MoveTo(sp0.X, sp0.Y)
			target.QuadraticTo(ctrl.X, ctrl.Y, ep1.X, ep1.Y)
		case "elbow":
			trimmed := make([]Point, len(elbowPts))
			copy(trimmed, elbowPts)
			if len(trimmed) >= 2 {
				trimmed[0], _ = shortenLineSegment(trimmed[0], trimmed[1], trimStart, 0)
				_, trimmed[len(trimmed)-1] = shortenLineSegment(trimmed[len(trimmed)-2], trimmed[len(trimmed)-1], 0, trimEnd)
			}
			tracePolylinePath(target, trimmed, false)
		case "freeform":
			trimmed := make([]Point, len(pts))
			copy(trimmed, pts)
			if len(trimmed) >= 2 {
				trimmed[0], _ = shortenLineSegment(trimmed[0], trimmed[1], trimStart, 0)
				_, trimmed[len(trimmed)-1] = shortenLineSegment(trimmed[len(trimmed)-2], trimmed[len(trimmed)-1], 0, trimEnd)
			}
			tracePolylinePath(target, trimmed, smooth)
		default:
			sp0, sp1 := shortenLineSegment(p0, p1, trimStart, trimEnd)
			target.MoveTo(sp0.X, sp0.Y)
			target.LineTo(sp1.X, sp1.Y)
		}
	}

	if layer.ShadowBlur > 0 || layer.ShadowColor != "" {
		sc := layer.ShadowColor
		if sc == "" {
			sc = "rgba(0,0,0,0.5)"
		}
		sc = interpolateString(sc, vars)
		minX, minY := x, y
		maxX, maxY := x+w, y+h
		for _, pt := range append(append([]Point{}, pts...), elbowPts...) {
			if pt.X < minX {
				minX = pt.X
			}
			if pt.Y < minY {
				minY = pt.Y
			}
			if pt.X > maxX {
				maxX = pt.X
			}
			if pt.Y > maxY {
				maxY = pt.Y
			}
		}
		if lineType == "curved" {
			if ctrl.X < minX {
				minX = ctrl.X
			}
			if ctrl.Y < minY {
				minY = ctrl.Y
			}
			if ctrl.X > maxX {
				maxX = ctrl.X
			}
			if ctrl.Y > maxY {
				maxY = ctrl.Y
			}
		}
		offPad := math.Ceil(markerSize + sw + 8)
		boxX := math.Floor(minX - offPad)
		boxY := math.Floor(minY - offPad)
		bw := int(math.Min(maxLayerSpan, math.Ceil(maxX+offPad)-boxX))
		bh := int(math.Min(maxLayerSpan, math.Ceil(maxY+offPad)-boxY))
		if bw > 0 && bh > 0 {
			offDC := gg.NewContext(bw, bh)
			offDC.Translate(-boxX, -boxY)
			offDC.SetColor(parseColor(colStr, opacity))
			offDC.SetLineWidth(sw)
			applyLineCapAndDash(offDC, layer.LineCap, layer.DashStyle, sw)
			tracePath(offDC)
			offDC.Stroke()
			offDC.SetDash()
			drawLineMarker(offDC, startTip, startAngle, layer.StartCap, sw)
			drawLineMarker(offDC, endTip, endAngle, layer.EndCap, sw)

			shadowBlur := layer.ShadowBlur
			if shadowBlur <= 0 {
				shadowBlur = 6
			}
			shadowImg, shPad := renderBlurredShadow(offDC.Image(), parseColor(sc, opacity*0.75), math.Max(1, shadowBlur/2.0))
			dc.Push()
			dc.Translate(boxX-float64(shPad), boxY-float64(shPad)+2)
			dc.DrawImage(shadowImg, 0, 0)
			dc.Pop()
		}
	}

	dc.SetColor(parseColor(colStr, opacity))
	dc.SetLineWidth(sw)
	applyLineCapAndDash(dc, layer.LineCap, layer.DashStyle, sw)
	tracePath(dc)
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

func initialBrushSeed(pt Point, multX, multY float64, fallback uint32) uint32 {
	s := int(math.Round(pt.X*multX + pt.Y*multY))
	if s <= 0 {
		return fallback
	}
	return uint32(s)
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
			out = append(out, Point{X: a.X + dx*t, Y: a.Y + dy*t})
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

func scatterRadialDots(dc *gg.Context, pts []Point, spacing float64, maxSamples int, perStep int, radius float64, radialSqrt bool, minR, rSpan, baseA, aSpan float64, colStr string, alpha float64, seed uint32, layerDots *int) {
	strokeDots := 0
	samples := resamplePolylinePoints(pts, spacing, maxSamples)
	for _, p := range samples {
		for k := 0; k < perStep; k++ {
			if strokeDots >= maxDotsPerStroke || *layerDots >= maxDotsPerLayer {
				return
			}
			var u1, u2, u3, u4 float64
			u1, seed = nextBrushRand(seed)
			u2, seed = nextBrushRand(seed)
			u3, seed = nextBrushRand(seed)
			u4, seed = nextBrushRand(seed)

			var ox, oy, distRatio float64
			if radialSqrt {
				angle := u1 * math.Pi * 2
				dist := math.Sqrt(u2) * radius
				ox = math.Cos(angle) * dist
				oy = math.Sin(angle) * dist
				distRatio = 0
			} else {
				angle := u1 * math.Pi * 2
				dist := (u2 + u3) * 0.5 * radius
				ox = math.Cos(angle) * dist
				oy = math.Sin(angle) * dist
				if radius > 0 {
					distRatio = 1 - dist/radius
				}
			}

			dotR := math.Max(minR, math.Min(minR+rSpan+0.1, minR+u4*rSpan))
			dotAlpha := baseA
			if radialSqrt {
				dotAlpha += u3 * aSpan
			} else {
				dotAlpha += distRatio * aSpan
			}
			dc.SetColor(parseColor(colStr, alpha*dotAlpha))
			dc.DrawCircle(p.X+ox, p.Y+oy, dotR)
			dc.Fill()
			strokeDots++
			*layerDots++
		}
	}
}

func scatterSquareDots(dc *gg.Context, pts []Point, sw float64, colStr string, alpha float64, seed uint32, layerDots *int) {
	strokeDots := 0
	samples := resamplePolylinePoints(pts, math.Max(2, sw*0.45), 220)
	spread := sw * 0.38
	for _, p := range samples {
		for g := 0; g < 2; g++ {
			if strokeDots >= maxDotsPerStroke || *layerDots >= maxDotsPerLayer {
				return
			}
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
			strokeDots++
			*layerDots++
		}
	}
}

func scatterCrayonTexture(dc *gg.Context, pts []Point, sw float64, colStr string, alpha float64, layerDots *int) {
	perStep := int(math.Round(sw * 0.7))
	perStep = max(6, min(14, perStep))
	seed := initialBrushSeed(pts[0], 41, 23, 73)
	scatterRadialDots(dc, pts, math.Max(2, sw*0.2), 260, perStep, sw*0.42, true, 0.45, 0.75, 0.32, 0.5, colStr, alpha, seed, layerDots)
}

func scatterSprayTexture(dc *gg.Context, pts []Point, sw float64, colStr string, alpha float64, layerDots *int) {
	perStep := int(math.Round(sw * 0.9))
	perStep = max(8, min(18, perStep))
	seed := initialBrushSeed(pts[0], 53, 37, 97)
	scatterRadialDots(dc, pts, math.Max(2, sw*0.22), 260, perStep, sw*1.05, false, 0.45, 0.75, 0.14, 0.42, colStr, alpha, seed, layerDots)
}

func traceDrawStrokePath(dc *gg.Context, layer Layer, pts, outlinePts []Point, colStr string, sw, alpha float64, brush, dash string, smooth bool, layerDots *int) {
	if len(pts) == 1 {
		if brush == "spray" {
			seed := initialBrushSeed(pts[0], 31, 17, 42)
			scatterRadialDots(dc, pts, 2, 1, 28, sw*1.05, false, 0.45, 0.75, 0.14, 0.42, colStr, alpha, seed, layerDots)
			return
		}
		dc.SetColor(parseColor(colStr, alpha))
		dc.DrawCircle(pts[0].X, pts[0].Y, sw/2)
		dc.Fill()
		return
	}

	if brush == "spray" {
		scatterSprayTexture(dc, pts, sw, colStr, alpha, layerDots)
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
			scatterSquareDots(dc, pts, sw, colStr, alpha, initialBrushSeed(pts[0], 13, 29, 19), layerDots)
		case "crayon":
			dc.SetColor(parseColor(colStr, alpha*0.52))
			traceClosedSmoothOutline(dc, outlinePts)
			dc.Fill()
			scatterCrayonTexture(dc, pts, sw, colStr, alpha, layerDots)
		default:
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
		scatterSquareDots(dc, pts, sw, colStr, alpha, initialBrushSeed(pts[0], 13, 29, 19), layerDots)
	case "crayon":
		dc.SetColor(parseColor(colStr, alpha*0.45))
		dc.SetLineWidth(math.Max(1, sw*0.7))
		dc.SetLineCapRound()
		dc.SetLineJoinRound()
		dc.SetDash()
		tracePolylinePath(dc, pts, false)
		dc.Stroke()
		scatterCrayonTexture(dc, pts, sw, colStr, alpha, layerDots)
	default:
		dc.SetColor(parseColor(colStr, alpha))
		dc.SetLineWidth(sw)
		lineCap := layer.LineCap
		if strings.TrimSpace(lineCap) == "" {
			lineCap = "round"
		}
		applyLineCapAndDash(dc, lineCap, dash, sw)
		tracePolylinePath(dc, pts, smooth)
		dc.Stroke()
		dc.SetDash()
	}
}

func renderDrawLayerPNG(ctx *renderContext) {
	dc, layer, vars, x, y, opacity := ctx.dc, ctx.layer, ctx.vars, ctx.x, ctx.y, ctx.opacity
	w := clampPositiveSpan(layer.Width, 1, 4096)
	h := clampPositiveSpan(layer.Height, 1, 4096)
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

	targetDC := dc
	const drawShadowPad = 48
	var offOriginX, offOriginY float64
	if hasShadow {
		offW := int(math.Min(maxLayerSpan, math.Ceil(w)+drawShadowPad*2))
		offH := int(math.Min(maxLayerSpan, math.Ceil(h)+drawShadowPad*2))
		targetDC = gg.NewContext(offW, offH)
		offOriginX = x - float64(drawShadowPad)
		offOriginY = y - float64(drawShadowPad)
		targetDC.Translate(-offOriginX, -offOriginY)
	}

	layerDots := 0
	for i, stroke := range layer.Strokes {
		if i >= maxDrawStrokes {
			break
		}
		if len(stroke.Points) == 0 {
			continue
		}

		pts := make([]Point, 0, min(len(stroke.Points), maxPointsPerStroke))
		for j, p := range stroke.Points {
			if j >= maxPointsPerStroke {
				break
			}
			pts = append(pts, Point{X: clampCoord(x + p.X*w), Y: clampCoord(y + p.Y*h)})
		}

		var outlinePts []Point
		if len(stroke.Outline) >= 3 {
			outlinePts = make([]Point, 0, min(len(stroke.Outline), maxOutlinePoints))
			for j, p := range stroke.Outline {
				if j >= maxOutlinePoints {
					break
				}
				outlinePts = append(outlinePts, Point{X: clampCoord(x + p.X*w), Y: clampCoord(y + p.Y*h)})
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
		sw = clampPositiveSpan(sw, 4, maxLineStrokeWidth)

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

		traceDrawStrokePath(targetDC, layer, pts, outlinePts, colStr, sw, strokeAlpha, brush, dash, smooth, &layerDots)
	}

	if hasShadow {
		shadowBlur := layer.ShadowBlur
		if shadowBlur <= 0 {
			shadowBlur = 6
		}
		shadowImg, shPad := renderBlurredShadow(targetDC.Image(), parseColor(shadowCol, 1.0), math.Max(1, shadowBlur/2.0))
		dc.Push()
		dc.Translate(offOriginX-float64(shPad), offOriginY-float64(shPad)+2)
		dc.DrawImage(shadowImg, 0, 0)
		dc.Pop()

		dc.Push()
		dc.Translate(offOriginX, offOriginY)
		dc.DrawImage(targetDC.Image(), 0, 0)
		dc.Pop()
	}
}
