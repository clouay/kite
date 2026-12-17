package image

import (
	"fmt"
	"testing"

	"golang.org/x/image/font"
	"golang.org/x/image/math/fixed"
)

func TestFontRegistry(t *testing.T) {
	initFonts()

	families := []string{
		"Inter",
		"Roboto",
		"Montserrat",
		"Poppins",
		"Oswald",
		"Bebas Neue",
		"Fira Code",
		"JetBrains Mono",
		"Merriweather",
		"Playfair Display",
		"Comic Neue",
		"Orbitron",
		"Press Start 2P",
	}

	for _, fam := range families {
		if loadFont(fam, false, false) == nil {
			t.Fatalf("expected regular font for %q", fam)
		}
		if loadFont(fam, true, false) == nil {
			t.Fatalf("expected bold font for %q", fam)
		}
	}

	fallbackFontsLock.RLock()
	nReg := len(fallbackFontsRegular)
	fallbackFontsLock.RUnlock()
	if nReg == 0 {
		t.Fatalf("expected fallbackFontsRegular to have entries")
	}
}

func TestFontCacheBoundedByCanonicalKey(t *testing.T) {
	initFonts()
	for i := 0; i < 100; i++ {
		f := loadFont(fmt.Sprintf("UnknownCustomFont-%d", i), false, false)
		if f != fontRegular {
			t.Fatalf("expected unknown font to resolve to fontRegular")
		}
	}

	parsedFontsLock.RLock()
	cacheLen := len(parsedFonts)
	parsedFontsLock.RUnlock()

	// At most 13 families * 2 weights = 26 entries regardless of unknown inputs.
	if cacheLen > 26 {
		t.Fatalf("expected bounded font cache, got %d entries", cacheLen)
	}
}

func TestNoGlyphAndZeroWidthHandling(t *testing.T) {
	face := newFontFace("Inter", false, false, 24)
	defer face.Close()

	mf, ok := face.(*multiFallbackFace)
	if !ok {
		t.Skip("not a multiFallbackFace")
	}

	unmappedRune := rune(0xFFFF)
	_, _, _, _, glyphOk := mf.Glyph(fixed.Point26_6{}, unmappedRune)
	if glyphOk {
		t.Fatalf("expected Glyph to return ok=false for unmapped rune")
	}

	for _, zw := range []rune{'\uFE0F', '\u200D', '\u200B', '\uFEFF'} {
		adv, advOk := mf.GlyphAdvance(zw)
		if !advOk || adv != 0 {
			t.Fatalf("expected zero advance for %U, got %v (ok=%v)", zw, adv, advOk)
		}
	}

	if font.MeasureString(face, "Hello World") <= 0 {
		t.Fatalf("expected positive advance for ASCII text")
	}
}
