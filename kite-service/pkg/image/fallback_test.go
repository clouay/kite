package image

import (
	"testing"

	"github.com/fogleman/gg"
	"golang.org/x/image/font"
)

func TestEmbeddedFontFallback(t *testing.T) {
	interFont := tryLoadEmbeddedFont("Inter-400.ttf")
	if interFont == nil {
		t.Fatalf("failed to load embedded Inter-400.ttf")
	}

	symbolsFont := tryLoadEmbeddedFont("NotoSansSymbols-400.ttf")
	if symbolsFont == nil {
		t.Fatalf("failed to load embedded NotoSansSymbols-400.ttf")
	}

	arabicFont := tryLoadEmbeddedFont("NotoSansArabic-400.ttf")
	if arabicFont == nil {
		t.Fatalf("failed to load embedded NotoSansArabic-400.ttf")
	}

	emojiFont := tryLoadEmbeddedFont("NotoEmoji-400.ttf")
	if emojiFont == nil {
		t.Fatalf("failed to load embedded NotoEmoji-400.ttf")
	}

	// Verify fallback routing handles runes missing from Inter
	var fallbackSymbol rune
	for r := rune(0x2100); r <= rune(0x2BFF); r++ {
		if interFont.Index(r) == 0 && symbolsFont.Index(r) != 0 {
			fallbackSymbol = r
			break
		}
	}
	if fallbackSymbol == 0 {
		t.Errorf("expected at least one symbol rune present in NotoSansSymbols but missing from Inter")
	}
	if arabicFont.Index('م') == 0 {
		t.Errorf("expected NotoSansArabic to have >0 for 'م', got 0")
	}

	testText := "Kite " + string(fallbackSymbol) + " مرحبا 🔥"

	face := newFontFace("Inter", false, false, 32)
	defer face.Close()
	adv := font.MeasureString(face, testText)
	if adv <= 0 {
		t.Fatalf("expected positive advance from newFontFace, got %v", adv)
	}

	dc := gg.NewContext(400, 100)
	dc.SetFontFace(face)
	dc.SetRGB(1, 1, 1)
	dc.DrawString(testText, 20, 50)

	t.Logf("Measured text '%s': advance = %v", testText, float64(adv)/64.0)
}

func TestEmbeddedFallbackFullTemplateRender(t *testing.T) {
	data := &ImageData{
		Layers: []Layer{
			{
				ID:       "bg",
				Type:     LayerTypeBackground,
				FillType: "solid",
				Color:    "#1e1f22",
				Width:    600,
				Height:   240,
				Opacity:  1,
				Visible:  true,
			},
			{
				ID:         "username",
				Type:       LayerTypeText,
				Content:    "Kite ★ مرحبا ไทย हिन्दी 🔥",
				FontFamily: "Inter",
				FontSize:   28,
				FontWeight: "bold",
				Color:      "#ffffff",
				X:          50,
				Y:          80,
				Width:      500,
				Height:     50,
				Opacity:    1,
				Visible:    true,
			},
		},
	}

	pngBytes, err := RenderPNG(600, 240, data, map[string]any{})
	if err != nil {
		t.Fatalf("RenderPNG failed with fallback text: %v", err)
	}
	if len(pngBytes) < 500 {
		t.Fatalf("expected valid PNG output, got %d bytes", len(pngBytes))
	}
	t.Logf("Successfully rendered fallback template: %d bytes", len(pngBytes))
}

func TestSolidVsGradientPreservation(t *testing.T) {
	// A layer that has BOTH a gradient and a solid color configured,
	// toggling FillType should determine whether solid or gradient is drawn.
	data := &ImageData{
		Layers: []Layer{
			{
				ID:       "bg",
				Type:     LayerTypeBackground,
				FillType: "solid",
				Color:    "#112233",
				Gradient: &Gradient{
					Angle: 90,
					Stops: []GradientStop{
						{Offset: 0, Color: "#ff0000"},
						{Offset: 100, Color: "#0000ff"},
					},
				},
				Width:   400,
				Height:  200,
				Opacity: 1,
				Visible: true,
			},
		},
	}

	solidBytes, err := RenderPNG(400, 200, data, nil)
	if err != nil {
		t.Fatalf("Failed to render solid: %v", err)
	}

	// Now switch FillType to linear-gradient without modifying Gradient or Color
	data.Layers[0].FillType = "linear-gradient"
	gradBytes, err := RenderPNG(400, 200, data, nil)
	if err != nil {
		t.Fatalf("Failed to render gradient: %v", err)
	}

	if len(solidBytes) == len(gradBytes) {
		t.Fatalf("expected solid and gradient PNG outputs to differ in size/compression")
	}
	t.Logf("Solid size: %d bytes, Gradient size: %d bytes", len(solidBytes), len(gradBytes))
}
