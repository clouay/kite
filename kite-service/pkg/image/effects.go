package image

import (
	"image"
	"image/color"
	"image/draw"
	"math"

	"github.com/fogleman/gg"
	xdraw "golang.org/x/image/draw"
)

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

func applyCanvasClip(dc *gg.Context, canvasRadius float64) {
	if canvasRadius <= 0 {
		return
	}
	cw, ch := float64(dc.Width()), float64(dc.Height())
	r := clampRadius(canvasRadius, cw, ch)
	if r <= 0 {
		return
	}
	dc.Push()
	dc.Identity()
	dc.DrawRoundedRectangle(0, 0, cw, ch, r)
	dc.Clip()
	dc.Pop()
}

func createLinearGradient(x, y, w, h float64, grad *Gradient, vars map[string]any, opacity float64) gg.Pattern {
	if grad == nil || len(grad.Stops) < 2 {
		return nil
	}
	opacity = clampUnit(opacity)
	rad := grad.Angle * math.Pi / 180.0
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
		stopColor := interpolateString(stop.Color, vars)
		c := parseColor(stopColor, opacity)
		offset := stop.Offset
		if offset > 1.0 {
			offset = offset / 100.0
		}
		offset = clampUnit(offset)
		p.AddColorStop(offset, c)
	}
	return p
}

func drawStar(dc *gg.Context, cx, cy, rxOuter, ryOuter, rxInner, ryInner float64) {
	for i := 0; i < 10; i++ {
		angle := -math.Pi/2 + float64(i)*math.Pi/5
		rx, ry := rxOuter, ryOuter
		if i%2 == 1 {
			rx, ry = rxInner, ryInner
		}
		px := cx + rx*math.Cos(angle)
		py := cy + ry*math.Sin(angle)
		if i == 0 {
			dc.MoveTo(px, py)
		} else {
			dc.LineTo(px, py)
		}
	}
	dc.ClosePath()
}

func drawPolygon(dc *gg.Context, cx, cy, rx, ry float64, sides int, rotationOffset float64) {
	if sides < 3 {
		sides = 6
	}
	for i := 0; i < sides; i++ {
		angle := rotationOffset + float64(i)*2*math.Pi/float64(sides)
		px := cx + rx*math.Cos(angle)
		py := cy + ry*math.Sin(angle)
		if i == 0 {
			dc.MoveTo(px, py)
		} else {
			dc.LineTo(px, py)
		}
	}
	dc.ClosePath()
}

func drawShapePath(dc *gg.Context, x, y, w, h, borderRadius float64, shapeType string, freeform bool) {
	cx := x + w/2
	cy := y + h/2
	rx, ry := w/2, h/2
	if !freeform {
		r := math.Min(w, h) / 2
		rx, ry = r, r
	}
	switch shapeType {
	case "circle":
		dc.DrawEllipse(cx, cy, w/2, h/2)
	case "star":
		drawStar(dc, cx, cy, rx, ry, rx*0.382, ry*0.382)
	case "hexagon":
		drawPolygon(dc, cx, cy, rx, ry, 6, -math.Pi/2)
	case "diamond":
		drawPolygon(dc, cx, cy, rx, ry, 4, -math.Pi/2)
	default:
		r := clampRadius(borderRadius, w, h)
		if r > 0 {
			dc.DrawRoundedRectangle(x, y, w, h, r)
		} else {
			dc.DrawRectangle(x, y, w, h)
		}
	}
}

// scaleDownToCover shrinks img to the smallest size that still covers w x h;
// images already near or below target dimensions are returned unchanged.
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
	if dstW <= 0 || dstH <= 0 {
		return img
	}
	dst := image.NewNRGBA(image.Rect(0, 0, dstW, dstH))
	xdraw.ApproxBiLinear.Scale(dst, dst.Bounds(), img, b, xdraw.Src, nil)
	return dst
}

// boxBlurImage applies a premultiplied-alpha 3-pass separable box blur to src.
func boxBlurImage(src image.Image, radius int) *image.NRGBA {
	b := src.Bounds()
	w, h := b.Dx(), b.Dy()
	dst := image.NewNRGBA(image.Rect(0, 0, w, h))
	draw.Draw(dst, dst.Bounds(), src, b.Min, draw.Src)
	if radius <= 0 || w <= 1 || h <= 1 {
		return dst
	}
	if radius > 48 {
		radius = 48
	}

	premult := make([]uint8, len(dst.Pix))
	for i := 0; i < len(dst.Pix); i += 4 {
		a := uint16(dst.Pix[i+3])
		switch a {
		case 0:
			// leave 0,0,0,0
		case 255:
			premult[i] = dst.Pix[i]
			premult[i+1] = dst.Pix[i+1]
			premult[i+2] = dst.Pix[i+2]
			premult[i+3] = 255
		default:
			premult[i] = uint8((uint16(dst.Pix[i])*a + 127) / 255)
			premult[i+1] = uint8((uint16(dst.Pix[i+1])*a + 127) / 255)
			premult[i+2] = uint8((uint16(dst.Pix[i+2])*a + 127) / 255)
			premult[i+3] = uint8(a)
		}
	}

	tmp := make([]uint8, len(premult))
	for pass := 0; pass < 3; pass++ {
		boxBlurLine(premult, tmp, h, w, dst.Stride, 4, radius)
		boxBlurLine(tmp, premult, w, h, 4, dst.Stride, radius)
	}

	for i := 0; i < len(premult); i += 4 {
		a := uint16(premult[i+3])
		switch a {
		case 0:
			dst.Pix[i] = 0
			dst.Pix[i+1] = 0
			dst.Pix[i+2] = 0
			dst.Pix[i+3] = 0
		case 255:
			dst.Pix[i] = premult[i]
			dst.Pix[i+1] = premult[i+1]
			dst.Pix[i+2] = premult[i+2]
			dst.Pix[i+3] = 255
		default:
			r := (uint16(premult[i])*255 + a/2) / a
			g := (uint16(premult[i+1])*255 + a/2) / a
			bl := (uint16(premult[i+2])*255 + a/2) / a
			if r > 255 {
				r = 255
			}
			if g > 255 {
				g = 255
			}
			if bl > 255 {
				bl = 255
			}
			dst.Pix[i] = uint8(r)
			dst.Pix[i+1] = uint8(g)
			dst.Pix[i+2] = uint8(bl)
			dst.Pix[i+3] = uint8(a)
		}
	}
	return dst
}

// renderBlurredShadow extracts the alpha mask of src tinted with shadowColor,
// places it into a padded buffer so the blur never clips at the source bounds,
// and applies a 3-pass premultiplied blur. Returns the blurred shadow and padding.
func renderBlurredShadow(src image.Image, shadowColor color.Color, blurRadius float64) (*image.NRGBA, int) {
	if src == nil {
		return nil, 0
	}
	sil := makeSilhouette(src, shadowColor)
	b := sil.Bounds()
	w, h := b.Dx(), b.Dy()
	if w <= 0 || h <= 0 {
		return sil, 0
	}
	r := int(math.Round(blurRadius))
	if r < 0 {
		r = 0
	}
	if r > 48 {
		r = 48
	}
	pad := r * 2
	if pad < 2 {
		pad = 2
	}
	padded := image.NewNRGBA(image.Rect(0, 0, w+pad*2, h+pad*2))
	draw.Draw(padded, image.Rect(pad, pad, pad+w, pad+h), sil, b.Min, draw.Src)
	if r > 0 {
		return boxBlurImage(padded, r), pad
	}
	return padded, pad
}

// shearImageHorizontal applies a bilinear horizontal shear (top slants right when shearX > 0)
// to emulate oblique/italic text consistently across bundled fonts without italic TTF files.
// Returns the sheared image and the left X padding added to preserve glyph overhangs.
func shearImageHorizontal(src image.Image, shearX float64) (*image.NRGBA, int) {
	if src == nil || math.Abs(shearX) < 1e-6 {
		b := src.Bounds()
		out := image.NewNRGBA(image.Rect(0, 0, b.Dx(), b.Dy()))
		draw.Draw(out, out.Bounds(), src, b.Min, draw.Src)
		return out, 0
	}
	sb := src.Bounds()
	w, h := sb.Dx(), sb.Dy()
	if w <= 0 || h <= 0 {
		return image.NewNRGBA(image.Rect(0, 0, 0, 0)), 0
	}

	srcNRGBA := image.NewNRGBA(image.Rect(0, 0, w, h))
	draw.Draw(srcNRGBA, srcNRGBA.Bounds(), src, sb.Min, draw.Src)

	midY := float64(h) / 2.0
	maxShift := int(math.Ceil(math.Abs(shearX)*midY)) + 2
	dstW := w + maxShift*2
	dst := image.NewNRGBA(image.Rect(0, 0, dstW, h))

	// Bilinear sample in premultiplied RGBA so transparent boundaries don't darken.
	samplePremult := func(fx, fy float64) (r, g, b, a float64) {
		x0 := int(math.Floor(fx))
		y0 := int(math.Floor(fy))
		tx := fx - float64(x0)
		ty := fy - float64(y0)
		readAt := func(px, py int) (float64, float64, float64, float64) {
			if px < 0 || px >= w || py < 0 || py >= h {
				return 0, 0, 0, 0
			}
			idx := py*srcNRGBA.Stride + px*4
			pa := float64(srcNRGBA.Pix[idx+3])
			if pa == 0 {
				return 0, 0, 0, 0
			}
			return float64(srcNRGBA.Pix[idx]) * (pa / 255.0),
				float64(srcNRGBA.Pix[idx+1]) * (pa / 255.0),
				float64(srcNRGBA.Pix[idx+2]) * (pa / 255.0),
				pa
		}
		r00, g00, b00, a00 := readAt(x0, y0)
		r10, g10, b10, a10 := readAt(x0+1, y0)
		r01, g01, b01, a01 := readAt(x0, y0+1)
		r11, g11, b11, a11 := readAt(x0+1, y0+1)
		w00 := (1 - tx) * (1 - ty)
		w10 := tx * (1 - ty)
		w01 := (1 - tx) * ty
		w11 := tx * ty
		return r00*w00 + r10*w10 + r01*w01 + r11*w11,
			g00*w00 + g10*w10 + g01*w01 + g11*w11,
			b00*w00 + b10*w10 + b01*w01 + b11*w11,
			a00*w00 + a10*w10 + a01*w01 + a11*w11
	}

	for y := 0; y < h; y++ {
		shift := (midY - float64(y)) * shearX
		for x := 0; x < dstW; x++ {
			sx := float64(x-maxShift) - shift
			if sx < -1 || sx > float64(w) {
				continue
			}
			pr, pg, pb, pa := samplePremult(sx, float64(y))
			if pa < 0.5 {
				continue
			}
			if pa > 255 {
				pa = 255
			}
			inv := 255.0 / pa
			rr := math.Min(255, math.Round(pr*inv))
			gg := math.Min(255, math.Round(pg*inv))
			bb := math.Min(255, math.Round(pb*inv))
			idx := y*dst.Stride + x*4
			dst.Pix[idx] = uint8(rr)
			dst.Pix[idx+1] = uint8(gg)
			dst.Pix[idx+2] = uint8(bb)
			dst.Pix[idx+3] = uint8(math.Round(pa))
		}
	}
	return dst, maxShift
}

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

// makeSilhouette extracts the alpha mask of src and tints all opaque pixels with tint.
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

// glassBackdropAlpha reduces opaque hex fills to 25% alpha when backdrop blur is active,
// matching the glassmorphic surface rendered in the web preview.
func glassBackdropAlpha(rawColor string, backdropBlur, opacity float64) float64 {
	if backdropBlur > 0 && !hasExplicitAlpha(rawColor) {
		return clampUnit(opacity) * 0.25
	}
	return clampUnit(opacity)
}

func applyImageOpacity(img image.Image, opacity float64) image.Image {
	if img == nil || opacity >= 0.999 {
		return img
	}
	b := img.Bounds()
	w, h := b.Dx(), b.Dy()
	if w <= 0 || h <= 0 {
		return img
	}
	dst := image.NewNRGBA(image.Rect(0, 0, w, h))
	if opacity <= 0 {
		return dst
	}
	draw.Draw(dst, dst.Bounds(), img, b.Min, draw.Src)
	for i := 3; i < len(dst.Pix); i += 4 {
		dst.Pix[i] = uint8(math.Round(float64(dst.Pix[i]) * opacity))
	}
	return dst
}
