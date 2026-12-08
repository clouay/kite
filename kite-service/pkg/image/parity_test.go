package image

import (
	"bytes"
	"image"
	"image/color"
	"testing"
)

func TestLetterSpacingIncreasesWidthAndRenders(t *testing.T) {
	face := newFontFace("Inter", true, false, 24)
	defer face.Close()

	baseW := measureTextWidthWithSpacing(face, "KITE", 0)
	spacedW := measureTextWidthWithSpacing(face, "KITE", 6)
	if spacedW <= baseW+15 {
		t.Fatalf("expected letter spacing 6 across 4 runes to increase width by ~18px, base=%.2f spaced=%.2f", baseW, spacedW)
	}

	data := &ImageData{
		Layers: []Layer{
			{
				ID:            "txt-spaced",
				Type:          LayerTypeText,
				Visible:       true,
				X:             10,
				Y:             10,
				Width:         300,
				Height:        60,
				Content:       "KITE",
				FontFamily:    "Inter",
				FontSize:      24,
				FontWeight:    "bold",
				LetterSpacing: 6,
				Color:         "#ffffff",
			},
		},
	}

	pngBytes, err := RenderPNG(320, 80, data, map[string]any{})
	if err != nil {
		t.Fatalf("RenderPNG failed: %v", err)
	}
	if len(pngBytes) == 0 {
		t.Fatalf("expected non-empty PNG bytes")
	}
}

func TestRepeaterColorInterpolation(t *testing.T) {
	data := &ImageData{
		Layers: []Layer{
			{
				ID:              "rep",
				Type:            LayerTypeRepeater,
				Visible:         true,
				X:               0,
				Y:               0,
				Width:           200,
				Height:          100,
				ItemsExpression: "rows",
				ItemHeight:      40,
				Gap:             8,
				MaxItems:        2,
				ItemTemplate: &RepeaterTemplate{
					ShowRank:           false,
					ShowAvatar:         false,
					NameField:          "name",
					NameColor:          "#ffffff",
					RowBackgroundColor: "{{accent}}",
					BorderRadius:       4,
				},
			},
		},
	}

	vars := map[string]any{
		"rows": []any{
			map[string]any{"name": "Row1", "accent": "#ff0000"},
			map[string]any{"name": "Row2", "accent": "#00ff00"},
		},
	}

	pngBytes, err := RenderPNG(200, 100, data, vars)
	if err != nil {
		t.Fatalf("RenderPNG failed: %v", err)
	}

	img, _, err := image.Decode(bytes.NewReader(pngBytes))
	if err != nil {
		t.Fatalf("decode failed: %v", err)
	}

	r1, g1, b1, _ := color.NRGBAModel.Convert(img.At(190, 20)).(color.NRGBA).RGBA()
	if r1>>8 < 200 || g1>>8 > 40 || b1>>8 > 40 {
		t.Fatalf("expected red background for row 1, got r=%d g=%d b=%d", r1>>8, g1>>8, b1>>8)
	}

	r2, g2, b2, _ := color.NRGBAModel.Convert(img.At(190, 68)).(color.NRGBA).RGBA()
	if g2>>8 < 200 || r2>>8 > 40 || b2>>8 > 40 {
		t.Fatalf("expected green background for row 2, got r=%d g=%d b=%d", r2>>8, g2>>8, b2>>8)
	}
}

func TestBorderBoxStrokeInset(t *testing.T) {
	data := &ImageData{
		Layers: []Layer{
			{
				ID:          "box",
				Type:        LayerTypeShape,
				ShapeType:   "rectangle",
				Visible:     true,
				X:           10,
				Y:           10,
				Width:       80,
				Height:      40,
				Color:       "#000000",
				BorderWidth: 6,
				BorderColor: "#ff0000",
			},
		},
	}

	pngBytes, err := RenderPNG(100, 60, data, map[string]any{})
	if err != nil {
		t.Fatalf("RenderPNG failed: %v", err)
	}
	img, _, err := image.Decode(bytes.NewReader(pngBytes))
	if err != nil {
		t.Fatalf("decode failed: %v", err)
	}

	// Just outside the box (x=8, y=30) must remain transparent (not bled outside by center stroke)
	_, _, _, outsideA := img.At(8, 30).RGBA()
	if outsideA != 0 {
		t.Fatalf("expected stroke not to bleed outside layer bounds, got alpha=%d", outsideA)
	}
}

func TestBundledKiteLogoPlaceholderAsset(t *testing.T) {
	img := loadBundledAsset(DefaultPlaceholderPhoto)
	if img == nil {
		t.Fatalf("expected bundled Kite avatar placeholder to decode")
	}
	logo := loadBundledAsset("/logo.png")
	if logo == nil {
		t.Fatalf("expected bundled /logo.png asset to decode")
	}

	data := &ImageData{
		Layers: []Layer{
			{
				ID:       "logo-layer",
				Type:     LayerTypeImage,
				Visible:  true,
				X:        0,
				Y:        0,
				Width:    128,
				Height:   128,
				ImageURL: "/logo.png",
			},
		},
	}

	pngBytes, err := RenderPNG(128, 128, data, map[string]any{})
	if err != nil {
		t.Fatalf("RenderPNG failed for /logo.png: %v", err)
	}
	if len(pngBytes) < 300 {
		t.Fatalf("expected valid PNG output for /logo.png, got %d bytes", len(pngBytes))
	}
}

func TestCustomLayerRendererRegistration(t *testing.T) {
	called := false
	customType := "test_custom_layer"
	RegisterLayerRenderer(customType, func(ctx *LayerRenderContext) {
		called = true
		ctx.DC.SetColor(color.NRGBA{R: 12, G: 34, B: 56, A: 255})
		ctx.DC.DrawRectangle(ctx.X, ctx.Y, ctx.Layer.Width, ctx.Layer.Height)
		ctx.DC.Fill()
	})
	defer delete(layerRenderers, customType)

	data := &ImageData{
		Layers: []Layer{
			{
				ID:      "custom-1",
				Type:    LayerType(customType),
				Visible: true,
				X:       0,
				Y:       0,
				Width:   32,
				Height:  32,
			},
		},
	}

	if _, err := RenderPNG(32, 32, data, map[string]any{}); err != nil {
		t.Fatalf("RenderPNG failed: %v", err)
	}
	if !called {
		t.Fatalf("expected custom LayerRenderer to be invoked")
	}
}
