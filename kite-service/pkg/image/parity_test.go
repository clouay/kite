package image

import (
	"bytes"
	"encoding/json"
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

func TestBackgroundRadiusIndependentFromCanvasClipAndGroupsRoundTrip(t *testing.T) {
	data := &ImageData{
		Version:      1,
		BorderRadius: 0,
		Groups: []LayerGroup{
			{ID: "g-1", Name: "Header", Collapsed: true},
		},
		Layers: []Layer{
			{
				ID:           "bg",
				Type:         LayerTypeBackground,
				Visible:      true,
				X:            0,
				Y:            0,
				Width:        100,
				Height:       100,
				Color:        "#112233",
				BorderRadius: 40,
			},
			{
				ID:        "fg",
				Type:      LayerTypeShape,
				ShapeType: "rectangle",
				GroupID:   "g-1",
				Visible:   true,
				X:         0,
				Y:         0,
				Width:     100,
				Height:    100,
				Color:     "#ff0000",
			},
		},
	}

	// Verify ImageData.BorderRadius=0 does NOT clip foreground corners even though background has BorderRadius=40
	pngBytes, err := RenderPNG(100, 100, data, map[string]any{})
	if err != nil {
		t.Fatalf("RenderPNG failed: %v", err)
	}
	img, _, err := image.Decode(bytes.NewReader(pngBytes))
	if err != nil {
		t.Fatalf("decode failed: %v", err)
	}
	r, _, _, a := img.At(1, 1).RGBA()
	if a>>8 < 250 || r>>8 < 240 {
		t.Fatalf("expected corner pixel (1,1) to remain opaque red unclipped by background radius, got r=%d a=%d", r>>8, a>>8)
	}

	// Verify ImageData.BorderRadius=40 clips canvas corners
	data.BorderRadius = 40
	clippedBytes, err := RenderPNG(100, 100, data, map[string]any{})
	if err != nil {
		t.Fatalf("RenderPNG clipped failed: %v", err)
	}
	clippedImg, _, err := image.Decode(bytes.NewReader(clippedBytes))
	if err != nil {
		t.Fatalf("decode clipped failed: %v", err)
	}
	_, _, _, aClipped := clippedImg.At(1, 1).RGBA()
	if aClipped>>8 != 0 {
		t.Fatalf("expected corner pixel (1,1) to be clipped transparent when canvas border_radius=40, got a=%d", aClipped>>8)
	}

	// Verify Groups and Layer.GroupID JSON round-trip
	encoded, err := json.Marshal(data)
	if err != nil {
		t.Fatalf("marshal failed: %v", err)
	}
	var decoded ImageData
	if err := json.Unmarshal(encoded, &decoded); err != nil {
		t.Fatalf("unmarshal failed: %v", err)
	}
	if len(decoded.Groups) != 1 || decoded.Groups[0].ID != "g-1" || decoded.Groups[0].Name != "Header" || !decoded.Groups[0].Collapsed {
		t.Fatalf("expected group metadata to round-trip, got %+v", decoded.Groups)
	}
	if len(decoded.Layers) != 2 || decoded.Layers[1].GroupID != "g-1" {
		t.Fatalf("expected layer group_id to round-trip, got %+v", decoded.Layers)
	}
}

func TestItalicTextProducesDistinctSlantedGlyphs(t *testing.T) {
	render := func(italic bool) []byte {
		style := "normal"
		if italic {
			style = "italic"
		}
		data := &ImageData{
			Layers: []Layer{
				{
					ID:         "txt",
					Type:       LayerTypeText,
					Visible:    true,
					X:          20,
					Y:          10,
					Width:      160,
					Height:     80,
					Content:    "HELLO",
					FontFamily: "Inter",
					FontSize:   48,
					FontStyle:  style,
					Color:      "#ffffff",
				},
			},
		}
		out, err := RenderPNG(200, 100, data, nil)
		if err != nil {
			t.Fatalf("RenderPNG failed: %v", err)
		}
		return out
	}

	normalBytes := render(false)
	italicBytes := render(true)
	if bytes.Equal(normalBytes, italicBytes) {
		t.Fatal("expected italic rendering to differ from normal rendering")
	}
}

func TestTextDropShadowIsSoftlyBlurred(t *testing.T) {
	data := &ImageData{
		Layers: []Layer{
			{
				ID:          "txt",
				Type:        LayerTypeText,
				Visible:     true,
				X:           20,
				Y:           20,
				Width:       160,
				Height:      60,
				Content:     "I",
				FontFamily:  "Inter",
				FontSize:    40,
				TextAlign:   "center",
				Color:       "#ffffff",
				ShadowColor: "#5865F2",
				ShadowBlur:  12,
			},
		},
	}

	pngBytes, err := RenderPNG(200, 100, data, nil)
	if err != nil {
		t.Fatalf("RenderPNG failed: %v", err)
	}
	img, _, err := image.Decode(bytes.NewReader(pngBytes))
	if err != nil {
		t.Fatalf("decode failed: %v", err)
	}

	softAlphaPixels := 0
	for y := 0; y < 100; y++ {
		for x := 0; x < 200; x++ {
			c := color.NRGBAModel.Convert(img.At(x, y)).(color.NRGBA)
			if c.A > 2 && c.A < 220 && c.B > 150 {
				softAlphaPixels++
			}
		}
	}
	if softAlphaPixels < 40 {
		t.Fatalf("expected soft blurred shadow halo around text, found only %d soft alpha pixels", softAlphaPixels)
	}
}

func TestImageBlurNoDarkEdgeFringe(t *testing.T) {
	data := &ImageData{
		Layers: []Layer{
			{
				ID:       "img",
				Type:     LayerTypeImage,
				Visible:  true,
				X:        10,
				Y:        10,
				Width:    80,
				Height:   80,
				ImageURL: DefaultPlaceholderPhoto,
				Blur:     12,
			},
		},
	}

	pngBytes, err := RenderPNG(100, 100, data, nil)
	if err != nil {
		t.Fatalf("RenderPNG failed: %v", err)
	}
	img, _, err := image.Decode(bytes.NewReader(pngBytes))
	if err != nil {
		t.Fatalf("decode failed: %v", err)
	}
	// Border pixels inside the blurred frame should keep full alpha (no dark halo transparency).
	_, _, _, a := img.At(12, 50).RGBA()
	if a>>8 < 245 {
		t.Fatalf("expected blurred image border pixel to remain opaque, got alpha=%d", a>>8)
	}
}

func TestRotatedShapeBackdropBlurAndFreeformPolygon(t *testing.T) {
	data := &ImageData{
		Layers: []Layer{
			{
				ID:      "bg",
				Type:    LayerTypeBackground,
				Visible: true,
				X:       0, Y: 0, Width: 200, Height: 120,
				Color: "#111827",
			},
			{
				ID:      "stripe",
				Type:    LayerTypeShape,
				Visible: true,
				X:       95, Y: 0, Width: 10, Height: 120,
				Color: "#ff0000",
			},
			{
				ID:        "glass",
				Type:      LayerTypeShape,
				ShapeType: "diamond",
				Freeform:  true,
				Visible:   true,
				X:         20, Y: 20, Width: 160, Height: 80,
				Rotation:     15,
				Color:        "#ffffff",
				BackdropBlur: 10,
			},
		},
	}

	pngBytes, err := RenderPNG(200, 120, data, nil)
	if err != nil {
		t.Fatalf("RenderPNG failed: %v", err)
	}
	img, _, err := image.Decode(bytes.NewReader(pngBytes))
	if err != nil {
		t.Fatalf("decode failed: %v", err)
	}

	// Just left of the stripe inside the rotated glass shape (x=88, y=60) should pick up blurred red tint.
	rGlass, _, bGlass, _ := color.NRGBAModel.Convert(img.At(88, 60)).(color.NRGBA).RGBA()
	if rGlass>>8 <= bGlass>>8+15 {
		t.Fatalf("expected rotated glass backdrop blur to smear red stripe horizontally, got r=%d b=%d", rGlass>>8, bGlass>>8)
	}
}

func TestElbowLineOffsetAndCurvedZero(t *testing.T) {
	// Elbow with curve = 50 -> t = 0.75 -> vertical segment at X = 0 + 200*0.75 = 150
	data := &ImageData{
		Layers: []Layer{
			{
				ID:          "elbow",
				Type:        LayerTypeLine,
				LineType:    "elbow",
				Visible:     true,
				X:           0,
				Y:           0,
				Width:       200,
				Height:      100,
				Color:       "#22c55e",
				StrokeWidth: 6,
				Curve:       Float64Ptr(50),
				Points:      []Point{{X: 0, Y: 0.1}, {X: 1, Y: 0.9}},
			},
			{
				ID:          "curved_zero",
				Type:        LayerTypeLine,
				LineType:    "curved",
				Visible:     true,
				X:           0,
				Y:           100,
				Width:       200,
				Height:      80,
				Color:       "#38bdf8",
				StrokeWidth: 6,
				Curve:       Float64Ptr(0),
				Points:      []Point{{X: 0, Y: 0.5}, {X: 1, Y: 0.5}},
			},
		},
	}

	pngBytes, err := RenderPNG(200, 180, data, nil)
	if err != nil {
		t.Fatalf("RenderPNG failed: %v", err)
	}
	img, _, err := image.Decode(bytes.NewReader(pngBytes))
	if err != nil {
		t.Fatalf("decode failed: %v", err)
	}

	// Vertical segment of elbow at x=150, y=50 should be green
	_, gElbow, _, _ := color.NRGBAModel.Convert(img.At(150, 50)).(color.NRGBA).RGBA()
	if gElbow>>8 < 180 {
		t.Fatalf("expected elbow vertical bend at x=150 to be green, got g=%d", gElbow>>8)
	}
	// Curved line with explicit Curve=0 should run straight along y=140, NOT bend down/up to curve=35
	_, _, bMid, aMid := color.NRGBAModel.Convert(img.At(100, 140)).(color.NRGBA).RGBA()
	if aMid>>8 < 200 || bMid>>8 < 180 {
		t.Fatalf("expected curve=0 line midpoint at (100,140) to be straight sky blue, got b=%d a=%d", bMid>>8, aMid>>8)
	}
}
