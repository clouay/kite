package image

import (
	"testing"

	"github.com/fogleman/gg"
	"golang.org/x/image/font"
)

func TestEmbeddedFontFallbackToInter(t *testing.T) {
	pixelFont := tryLoadEmbeddedFont("PressStart2P-400.ttf")
	if pixelFont == nil {
		t.Fatalf("failed to load embedded PressStart2P-400.ttf")
	}
	interFont := tryLoadEmbeddedFont("Inter-400.ttf")
	if interFont == nil {
		t.Fatalf("failed to load embedded Inter-400.ttf")
	}

	// Verify Inter covers a character that PressStart2P omits (e.g. bullet '•').
	if pixelFont.Index('•') != 0 {
		t.Skip("PressStart2P includes bullet rune")
	}
	if interFont.Index('•') == 0 {
		t.Fatalf("expected Inter to include bullet rune")
	}

	face := newFontFace("Press Start 2P", false, false, 24)
	defer face.Close()

	testText := "Level 5 • Member"
	adv := font.MeasureString(face, testText)
	if adv <= 0 {
		t.Fatalf("expected positive advance, got %v", adv)
	}

	dc := gg.NewContext(400, 100)
	dc.SetFontFace(face)
	dc.SetRGB(1, 1, 1)
	dc.DrawString(testText, 20, 50)
}
