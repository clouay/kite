package image

import (
	"image"

	"github.com/golang/freetype/truetype"
	"golang.org/x/image/font"
	"golang.org/x/image/math/fixed"
)

type fallbackFaceItem struct {
	font *truetype.Font
	face font.Face
}

// multiFallbackFace routes missing glyphs to fallback fonts and suppresses
// visible .notdef boxes for unmapped codepoints.
type multiFallbackFace struct {
	primaryFont *truetype.Font
	primaryFace font.Face
	fallbacks   []fallbackFaceItem
}

func isZeroWidthRune(r rune) bool {
	switch r {
	case '\u200B', '\u200C', '\u200D', '\u2060', '\uFE0E', '\uFE0F', '\uFEFF':
		return true
	default:
		return false
	}
}

func (m *multiFallbackFace) selectFace(r rune) (font.Face, bool) {
	if m.primaryFont != nil && m.primaryFont.Index(r) != 0 {
		return m.primaryFace, true
	}
	for _, fb := range m.fallbacks {
		if fb.font != nil && fb.font.Index(r) != 0 {
			return fb.face, true
		}
	}
	return m.primaryFace, false
}

func (m *multiFallbackFace) Glyph(dot fixed.Point26_6, r rune) (dr image.Rectangle, mask image.Image, maskp image.Point, advance fixed.Int26_6, ok bool) {
	if isZeroWidthRune(r) {
		return image.Rectangle{}, nil, image.Point{}, 0, false
	}
	face, found := m.selectFace(r)
	if !found {
		adv, _ := m.primaryFace.GlyphAdvance(' ')
		return image.Rectangle{}, nil, image.Point{}, adv, false
	}
	return face.Glyph(dot, r)
}

func (m *multiFallbackFace) GlyphBounds(r rune) (bounds fixed.Rectangle26_6, advance fixed.Int26_6, ok bool) {
	if isZeroWidthRune(r) {
		return fixed.Rectangle26_6{}, 0, true
	}
	face, found := m.selectFace(r)
	if !found {
		adv, _ := m.primaryFace.GlyphAdvance(' ')
		return fixed.Rectangle26_6{}, adv, false
	}
	return face.GlyphBounds(r)
}

func (m *multiFallbackFace) GlyphAdvance(r rune) (advance fixed.Int26_6, ok bool) {
	if isZeroWidthRune(r) {
		return 0, true
	}
	face, found := m.selectFace(r)
	if !found {
		return m.primaryFace.GlyphAdvance(' ')
	}
	return face.GlyphAdvance(r)
}

func (m *multiFallbackFace) Kern(r0, r1 rune) fixed.Int26_6 {
	if m.primaryFont != nil && m.primaryFont.Index(r0) != 0 && m.primaryFont.Index(r1) != 0 {
		return m.primaryFace.Kern(r0, r1)
	}
	return 0
}

func (m *multiFallbackFace) Metrics() font.Metrics {
	return m.primaryFace.Metrics()
}

func (m *multiFallbackFace) Close() error {
	_ = m.primaryFace.Close()
	for _, fb := range m.fallbacks {
		_ = fb.face.Close()
	}
	return nil
}

// newFontFace creates a stateful font.Face for a single render goroutine.
// Callers must close the returned face when finished.
func newFontFace(family string, bold bool, italic bool, size float64) font.Face {
	initFonts()
	if size <= 4 {
		size = 14
	}
	if size > 400 {
		size = 400
	}
	fnt := loadFont(family, bold, italic)
	opts := &truetype.Options{
		Size:    size,
		DPI:     72,
		Hinting: font.HintingNone,
	}
	primaryFace := truetype.NewFace(fnt, opts)

	fallbackFontsLock.RLock()
	var fList []*truetype.Font
	if bold {
		fList = fallbackFontsBold
	} else {
		fList = fallbackFontsRegular
	}
	targets := make([]*truetype.Font, len(fList))
	copy(targets, fList)
	fallbackFontsLock.RUnlock()

	var fallbacks []fallbackFaceItem
	for _, fbFont := range targets {
		if fbFont != nil && fbFont != fnt {
			fallbacks = append(fallbacks, fallbackFaceItem{
				font: fbFont,
				face: truetype.NewFace(fbFont, opts),
			})
		}
	}

	return &multiFallbackFace{
		primaryFont: fnt,
		primaryFace: primaryFace,
		fallbacks:   fallbacks,
	}
}
