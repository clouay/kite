package image

import (
	"bytes"
	"context"
	"image"
	"image/color"
	"math/rand"
	"net"
	"net/http"
	"net/http/httptest"
	"sync"
	"testing"
	"time"
)

func TestRenderPNGAndInterpolation(t *testing.T) {
	data := &ImageData{
		Layers: []Layer{
			{
				ID:           "bg",
				Type:         LayerTypeBackground,
				Name:         "Card BG",
				X:            20,
				Y:            20,
				Width:        760,
				Height:       260,
				Visible:      true,
				Opacity:      Float64Ptr(0.9),
				Color:        "#2b2d31",
				BorderRadius: 16,
			},
			{
				ID:         "text-1",
				Type:       LayerTypeText,
				Name:       "Title",
				X:          40,
				Y:          40,
				Width:      300,
				Height:     40,
				Visible:    true,
				Content:    "Welcome {{ user.name }}!",
				FontSize:   24,
				FontWeight: "bold",
				Color:      "#ffffff",
			},
			{
				ID:           "bar-1",
				Type:         LayerTypeProgressBar,
				Name:         "Progress",
				X:            40,
				Y:            120,
				Width:        400,
				Height:       20,
				Visible:      true,
				Value:        "{{ xp }}",
				MaxValue:     "1000",
				FillColor:    "#5865F2",
				BorderRadius: 10,
			},
			{
				ID:           "badge-1",
				Type:         LayerTypeBadge,
				Name:         "Rank",
				X:            500,
				Y:            40,
				Width:        100,
				Height:       32,
				Visible:      true,
				Label:        "Rank #{{ rank }}",
				Color:        "#3ba55c",
				TextColor:    "#ffffff",
				FontSize:     14,
				BorderRadius: 16,
			},
		},
	}

	vars := map[string]any{
		"user": map[string]any{
			"name": "KiteMaster",
		},
		"xp":   500,
		"rank": 1,
	}

	if got := interpolateString(data.Layers[1].Content, vars); got != "Welcome KiteMaster!" {
		t.Fatalf("expected 'Welcome KiteMaster!', got %q", got)
	}
	if got := interpolateString(data.Layers[3].Label, vars); got != "Rank #1" {
		t.Fatalf("expected 'Rank #1', got %q", got)
	}

	pngBytes, err := RenderPNG(800, 300, data, vars)
	if err != nil {
		t.Fatalf("RenderPNG failed: %v", err)
	}
	if len(pngBytes) == 0 {
		t.Fatalf("expected non-empty PNG output")
	}
	img, _, err := image.Decode(bytes.NewReader(pngBytes))
	if err != nil {
		t.Fatalf("failed to decode rendered PNG: %v", err)
	}
	if img.Bounds().Dx() != 800 || img.Bounds().Dy() != 300 {
		t.Fatalf("expected 800x300, got %v", img.Bounds())
	}
}

func TestRenderPNGProfileCardTemplate(t *testing.T) {
	data := &ImageData{
		Layers: []Layer{
			{
				ID: "bg-2", Type: LayerTypeBackground, Name: "Background",
				Width: 800, Height: 360, Visible: true,
			},
			{
				ID: "layer-mvvn1zx7-cfsi", Type: LayerTypeText, Name: "username",
				Content: "{{username}}", FontSize: 54, FontWeight: "bold",
				Color: "#ffffff", Width: 462, Height: 117, X: 32, Y: 190, Visible: true,
			},
			{
				ID: "layer-mvvn2yb8-o2zv", Type: LayerTypeProgressBar, Name: "Level Progress",
				Value: "{{user.xp}}", MaxValue: "2000", Width: 701, Height: 29,
				X: 48, Y: 51, Visible: true, FillColor: "#5865F2", ShowText: true,
			},
			{
				ID: "layer-mvvn5tiv-uz60", Type: LayerTypeText, Name: "Level",
				Content: "Level {{level}}", FontSize: 24, FontWeight: "bold",
				Color: "#ffffff", Width: 260, Height: 48, X: 52, Y: 80, Visible: true,
			},
		},
	}

	vars := map[string]any{
		"username":             "tester",
		"level":                "5",
		"level_progress_value": "1000",
		"image_avatar_url":     DefaultPlaceholderPhoto,
	}

	pngBytes, err := RenderPNG(800, 360, data, vars)
	if err != nil {
		t.Fatalf("RenderPNG failed: %v", err)
	}
	if len(pngBytes) == 0 {
		t.Fatalf("expected non-empty png bytes")
	}
}

func TestFetchDataURIImage(t *testing.T) {
	img := fetchOrDecodeImage(testAvatarURI)
	if img == nil {
		t.Fatalf("fetchOrDecodeImage returned nil for a data URI")
	}
	t.Logf("Decoded bounds: %v", img.Bounds())
}

func TestAvatarLayerPNG(t *testing.T) {
	layer := Layer{
		ID:       "layer-mvvn3qt1-tndw",
		Name:     "Image / Avatar",
		Type:     LayerTypeImage,
		Width:    187,
		Height:   187,
		X:        551,
		Y:        117,
		ImageURL: "{{image_avatar}}",
		Visible:  true,
		Opacity:  Float64Ptr(1),
	}
	vars := map[string]any{
		"image_avatar_url": testAvatarURI,
	}

	data := &ImageData{
		Layers: []Layer{layer},
	}
	pngBytes, err := RenderPNG(800, 360, data, vars)
	if err != nil {
		t.Fatalf("RenderPNG failed: %v", err)
	}
	t.Logf("Generated PNG bytes len=%d", len(pngBytes))

	img, _, err := image.Decode(bytes.NewReader(pngBytes))
	if err != nil {
		t.Fatalf("Failed to decode generated PNG: %v", err)
	}
	c := img.At(551+90, 117+90)
	_, _, _, a := c.RGBA()
	t.Logf("Pixel at center of avatar: %v, alpha=%d", c, a)
	if a == 0 {
		t.Fatalf("Avatar pixel is transparent, image did not draw!")
	}
}

func TestResolveVarPrecedenceAndLiteralSampleStrings(t *testing.T) {
	vars := map[string]any{
		"name":       "FlatName",
		"pack_title": "Sample Pack",
		"user": map[string]any{
			"name": "NestedUser",
		},
	}

	if got := resolveVar("user.name", vars); got != "NestedUser" {
		t.Fatalf("expected nested user.name 'NestedUser', got %v", got)
	}
	if got := resolveVar("pack_title", vars); got != "Sample Pack" {
		t.Fatalf("expected literal string starting with 'Sample ' to be preserved, got %v", got)
	}
	if got := interpolateString("Hello {{missing}}", nil); got != "Hello " {
		t.Fatalf("expected missing placeholder with nil vars to expand empty, got %q", got)
	}
}

func TestRenderPNGRepeater(t *testing.T) {
	data := &ImageData{
		Layers: []Layer{
			{
				ID:              "rep-1",
				Type:            LayerTypeRepeater,
				Name:            "Leaderboard",
				X:               20,
				Y:               30,
				Width:           560,
				Height:          200,
				Visible:         true,
				ItemsExpression: "players",
				Direction:       "vertical",
				ItemHeight:      45,
				Gap:             10,
				MaxItems:        3,
				ItemTemplate: &RepeaterTemplate{
					ShowRank:           true,
					RankColor:          "#949ba4",
					NameField:          "name",
					NameColor:          "#ffffff",
					ScoreField:         "score",
					ScoreColor:         "#5865F2",
					RowBackgroundColor: "#232428",
					BorderRadius:       8,
				},
			},
		},
	}

	vars := map[string]any{
		"players": []any{
			map[string]any{"name": "Alice", "score": 950},
			map[string]any{"name": "Bob", "score": 820},
		},
	}

	pngBytes, err := RenderPNG(600, 400, data, vars)
	if err != nil {
		t.Fatalf("RenderPNG repeater failed: %v", err)
	}
	if len(pngBytes) < 200 {
		t.Fatalf("expected non-empty repeater PNG, got %d bytes", len(pngBytes))
	}
}

func TestImagePlaceholderLinking(t *testing.T) {
	data := &ImageData{
		Layers: []Layer{
			{
				ID:      "player_name",
				Type:    LayerTypeText,
				Content: "Default Name",
				Width:   200,
				Height:  40,
				Visible: true,
			},
			{
				ID:      "rank_badge",
				Type:    LayerTypeBadge,
				Label:   "Default Role",
				Width:   100,
				Height:  30,
				Visible: true,
			},
		},
	}

	vars := map[string]any{
		"welcome_card.player_name.text":     "DiscordHero",
		"{{welcome_card.rank_badge.label}}": "VIP Member",
	}

	if got := resolveLayerValue(data.Layers[0], "text", data.Layers[0].Content, vars); got != "DiscordHero" {
		t.Fatalf("expected DiscordHero, got %q", got)
	}
	if got := resolveLayerValue(data.Layers[1], "label", data.Layers[1].Label, vars); got != "VIP Member" {
		t.Fatalf("expected VIP Member, got %q", got)
	}

	pngBytes, err := RenderPNG(800, 300, data, vars)
	if err != nil {
		t.Fatalf("RenderPNG failed: %v", err)
	}
	if len(pngBytes) == 0 {
		t.Fatalf("RenderPNG returned empty bytes")
	}

	friendlyVars := map[string]any{
		"player_name": "FriendlyHero",
		"rank_badge":  "Legendary",
	}
	if got := resolveLayerValue(data.Layers[0], "text", data.Layers[0].Content, friendlyVars); got != "FriendlyHero" {
		t.Fatalf("expected FriendlyHero, got %q", got)
	}
	if got := resolveLayerValue(data.Layers[1], "label", data.Layers[1].Label, friendlyVars); got != "Legendary" {
		t.Fatalf("expected Legendary, got %q", got)
	}
}

func TestMultipleBackgroundLayersAndGradientOverlay(t *testing.T) {
	data := &ImageData{
		Layers: []Layer{
			{
				ID:      "base-bg",
				Type:    LayerTypeBackground,
				Name:    "Base Background",
				X:       0,
				Y:       0,
				Width:   800,
				Height:  400,
				Visible: true,
				Color:   "#1e1f22",
			},
			{
				ID:       "banner-img",
				Type:     LayerTypeImage,
				Name:     "Banner Image",
				X:        0,
				Y:        0,
				Width:    800,
				Height:   400,
				Visible:  true,
				ImageURL: testAvatarURI,
			},
			{
				ID:      "grad-overlay",
				Type:    LayerTypeBackground,
				Name:    "Transparent Gradient Overlay",
				X:       0,
				Y:       0,
				Width:   800,
				Height:  400,
				Visible: true,
				Gradient: &Gradient{
					Angle: 180,
					Stops: []GradientStop{
						{Offset: 0, Color: "rgba(0,0,0,0)"},
						{Offset: 1, Color: "rgba(0,0,0,0.85)"},
					},
				},
			},
			{
				ID:       "title-text",
				Type:     LayerTypeText,
				Name:     "Title",
				X:        50,
				Y:        320,
				Width:    400,
				Height:   50,
				Visible:  true,
				Content:  "Welcome to the Server",
				Color:    "#ffffff",
				FontSize: 32,
			},
		},
	}

	pngBytes, err := RenderPNG(800, 400, data, map[string]any{})
	if err != nil {
		t.Fatalf("RenderPNG failed: %v", err)
	}
	if len(pngBytes) == 0 {
		t.Fatalf("RenderPNG returned empty bytes")
	}

	img, _, err := image.Decode(bytes.NewReader(pngBytes))
	if err != nil {
		t.Fatalf("Failed to decode generated PNG: %v", err)
	}

	cTop := img.At(400, 50)
	_, _, _, aTop := cTop.RGBA()
	if aTop == 0 {
		t.Fatalf("Top area should not be transparent: %v", cTop)
	}

	cBot := img.At(400, 380)
	_, _, _, aBot := cBot.RGBA()
	if aBot == 0 {
		t.Fatalf("Bottom area should not be transparent: %v", cBot)
	}
}

func TestRendererEffectsAndSecurity(t *testing.T) {
	privateIPs := []string{"127.0.0.1", "10.0.0.1", "172.16.5.4", "192.168.1.1", "169.254.169.254", "0.0.0.0", "::1"}
	for _, s := range privateIPs {
		ip := net.ParseIP(s)
		if !isPrivateOrReservedIP(ip) {
			t.Fatalf("expected IP %s to be blocked as private/reserved", s)
		}
	}
	publicIP := net.ParseIP("8.8.8.8")
	if isPrivateOrReservedIP(publicIP) {
		t.Fatalf("expected 8.8.8.8 to be allowed as public IP")
	}

	w, h := ClampDimensions(50000, 50000)
	if w != MaxCanvasDimension || h != MaxCanvasDimension {
		t.Fatalf("expected clamped dimensions %dx%d, got %dx%d", MaxCanvasDimension, MaxCanvasDimension, w, h)
	}

	data := &ImageData{
		Version: 1,
		Layers: []Layer{
			{
				ID:      "bg",
				Type:    LayerTypeBackground,
				Visible: true,
				X:       0, Y: 0, Width: 800, Height: 300,
				Color: "#111214",
			},
			{
				ID:        "glass-card",
				Type:      LayerTypeShape,
				ShapeType: "rectangle",
				Visible:   true,
				X:         40, Y: 30, Width: 720, Height: 240,
				Color:        "rgba(255, 255, 255, 0.08)",
				BackdropBlur: 8,
				BorderRadius: 20,
				BorderWidth:  1,
				BorderColor:  "rgba(255, 255, 255, 0.2)",
			},
			{
				ID:        "hex-shape",
				Type:      LayerTypeShape,
				ShapeType: "hexagon",
				Visible:   true,
				X:         70, Y: 70, Width: 120, Height: 120,
				Rotation: 15,
				Color:    "#5865F2",
			},
			{
				ID:            "ring-xp",
				Type:          LayerTypeProgressBar,
				ProgressStyle: "ring",
				Visible:       true,
				X:             230, Y: 70, Width: 110, Height: 110,
				Value:     "75",
				MaxValue:  "100",
				FillColor: "#23a55a",
				ShowText:  true,
			},
			{
				ID:            "seg-xp",
				Type:          LayerTypeProgressBar,
				ProgressStyle: "segmented",
				Visible:       true,
				X:             370, Y: 180, Width: 320, Height: 22,
				Value:        "60",
				MaxValue:     "100",
				FillColor:    "#5865F2",
				BorderRadius: 4,
			},
			{
				ID:      "hero-title",
				Type:    LayerTypeText,
				Visible: true,
				X:       370, Y: 75, Width: 320, Height: 60,
				Content:       "SuperLongUsernameThatNeedsAutoFit",
				FontSize:      36,
				FontWeight:    "bold",
				TextTransform: "uppercase",
				AutoFit:       true,
				StrokeWidth:   2,
				StrokeColor:   "#000000",
				Color:         "#ffffff",
			},
		},
	}

	var wg sync.WaitGroup
	for i := 0; i < 6; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			bytesOut, ext, err := RenderImage(800, 300, "jpeg", data, map[string]any{})
			if err != nil {
				t.Errorf("concurrent RenderImage failed: %v", err)
				return
			}
			if ext != "jpg" || len(bytesOut) == 0 {
				t.Errorf("unexpected output ext=%s len=%d", ext, len(bytesOut))
			}
		}()
	}
	wg.Wait()
}

func TestProgressBarImplicitGradientAndShadowInterpolation(t *testing.T) {
	data := &ImageData{
		Version:      1,
		BorderRadius: 16,
		Layers: []Layer{
			{
				ID:      "bg",
				Type:    LayerTypeBackground,
				Visible: true,
				X:       0, Y: 0, Width: 500, Height: 220,
				Color: "#111827",
			},
			{
				ID:        "panel",
				Type:      LayerTypeShape,
				ShapeType: "rectangle",
				Visible:   true,
				X:         20, Y: 20, Width: 460, Height: 180,
				Color:       "#1f2937",
				ShadowBlur:  12,
				ShadowColor: "{{accent_color}}",
			},
			{
				ID:      "pb_implicit",
				Type:    LayerTypeProgressBar,
				Visible: true,
				X:       40, Y: 50, Width: 420, Height: 28,
				Value:           "75",
				MaxValue:        "100",
				BackgroundColor: "#374151",
				FillGradient: &Gradient{
					Angle: 90,
					Stops: []GradientStop{
						{Offset: 0, Color: "{{accent_color}}"},
						{Offset: 1, Color: "#ec4899"},
					},
				},
			},
			{
				ID:      "rep",
				Type:    LayerTypeRepeater,
				Visible: true,
				X:       40, Y: 96, Width: 420, Height: 96,
				FontSize:   14,
				MaxItems:   2,
				ItemHeight: 42,
				Gap:        8,
				// No ItemsExpression braces -> bare key + default ItemTemplate fields
				ItemsExpression: "leaderboard",
				ItemTemplate: &RepeaterTemplate{
					ShowRank:           true,
					RankColor:          "{{accent_color}}",
					ShowAvatar:         true,
					RowBackgroundColor: "rgba(255,255,255,0.08)",
					AlternateRowColor:  "rgba(255,255,255,0.04)",
					BorderRadius:       10,
				},
			},
		},
	}

	vars := map[string]any{
		"accent_color": "#5865F2",
		"leaderboard": []any{
			map[string]any{
				"name":  "ExtremelyLongPlayerUsernameThatShouldTruncateBeforeCollidingWithTheScore",
				"score": "99,999 XP",
			},
			map[string]any{
				"name":  "SecondPlayer",
				"score": "12,345 XP",
			},
		},
	}

	pngBytes, ext, err := RenderImage(500, 220, "png", data, vars)
	if err != nil {
		t.Fatalf("RenderImage failed: %v", err)
	}
	if ext != "png" || len(pngBytes) == 0 {
		t.Fatalf("expected non-empty png, got ext=%q len=%d", ext, len(pngBytes))
	}

	// Verify the center pixel of the progress bar uses the interpolated accent gradient, not fallback #5865F2 only
	img, _, err := image.Decode(bytes.NewReader(pngBytes))
	if err != nil {
		t.Fatalf("failed to decode output PNG: %v", err)
	}
	// Pixel near left edge (x=55, y=64) should be close to #5865F2, pixel near x=300, y=64 closer to #ec4899
	r1, _, b1, _ := img.At(55, 64).RGBA()
	r2, _, b2, _ := img.At(300, 64).RGBA()
	if r2 <= r1 && b1 <= b2 {
		t.Fatalf("expected gradient transition across progress bar, got left=(r:%d,b:%d) mid=(r:%d,b:%d)", r1>>8, b1>>8, r2>>8, b2>>8)
	}
}

func TestLineAndDrawLayerRendering(t *testing.T) {
	smoothTrue := true
	data := &ImageData{
		Version: 1,
		Layers: []Layer{
			{
				ID:      "bg",
				Type:    LayerTypeBackground,
				Visible: true,
				X:       0, Y: 0, Width: 400, Height: 240,
				Color: "#0f172a",
			},
			{
				ID:       "line_straight",
				Type:     LayerTypeLine,
				LineType: "straight",
				Visible:  true,
				X:        20, Y: 30, Width: 360, Height: 24,
				Color:       "{{accent_color}}",
				StrokeWidth: 4,
				StartCap:    "circle",
				EndCap:      "arrow",
				Points:      []Point{{X: 0, Y: 0.5}, {X: 1, Y: 0.5}},
			},
			{
				ID:        "line_curved",
				Type:      LayerTypeLine,
				LineType:  "curved",
				DashStyle: "dashed",
				Visible:   true,
				X:         20, Y: 70, Width: 360, Height: 60,
				Color:       "#38bdf8",
				StrokeWidth: 3,
				Curve:       Float64Ptr(50),
				EndCap:      "diamond",
				Points:      []Point{{X: 0, Y: 0.8}, {X: 1, Y: 0.2}},
			},
			{
				ID:        "line_elbow",
				Type:      LayerTypeLine,
				LineType:  "elbow",
				DashStyle: "dotted",
				Visible:   true,
				X:         20, Y: 140, Width: 160, Height: 50,
				Color:       "#22c55e",
				StrokeWidth: 3,
				Points:      []Point{{X: 0, Y: 0}, {X: 1, Y: 1}},
			},
			{
				ID:      "draw_sketch",
				Type:    LayerTypeDraw,
				Visible: true,
				X:       200, Y: 135, Width: 180, Height: 80,
				Color:       "#f97316",
				StrokeWidth: 5,
				Smooth:      &smoothTrue,
				Strokes: []DrawStroke{
					{
						Points: []Point{
							{X: 0.1, Y: 0.8},
							{X: 0.4, Y: 0.2},
							{X: 0.7, Y: 0.7},
							{X: 0.9, Y: 0.3},
						},
						Color:       "#f97316",
						StrokeWidth: 5,
					},
					{
						Points:      []Point{{X: 0.5, Y: 0.5}},
						Color:       "#ffffff",
						StrokeWidth: 6,
					},
				},
			},
		},
	}

	pngBytes, ext, err := RenderImage(400, 240, "png", data, map[string]any{
		"accent_color": "#ef4444",
	})
	if err != nil {
		t.Fatalf("RenderImage failed: %v", err)
	}
	if ext != "png" || len(pngBytes) == 0 {
		t.Fatalf("expected non-empty png, got ext=%q len=%d", ext, len(pngBytes))
	}

	img, _, err := image.Decode(bytes.NewReader(pngBytes))
	if err != nil {
		t.Fatalf("failed to decode output PNG: %v", err)
	}

	// Verify straight line midpoint at (200, 42) has the interpolated #ef4444 red channel rather than background #0f172a
	rLine, _, bLine, _ := img.At(200, 42).RGBA()
	if rLine>>8 < 180 || bLine>>8 > 100 {
		t.Fatalf("expected red interpolated line pixel at (200,42), got r=%d b=%d", rLine>>8, bLine>>8)
	}

	// Verify single-dot draw stroke at (290, 175) drew white
	rDot, gDot, bDot, _ := img.At(290, 175).RGBA()
	if rDot>>8 < 200 || gDot>>8 < 200 || bDot>>8 < 200 {
		t.Fatalf("expected bright dot stroke at (290,175), got r=%d g=%d b=%d", rDot>>8, gDot>>8, bDot>>8)
	}
}

func TestRenderDrawBrushTypes(t *testing.T) {
	smoothTrue := true
	brushes := []string{"pen", "pencil", "marker", "highlighter", "brush", "crayon", "spray"}
	strokes := make([]DrawStroke, 0, len(brushes)+1)
	for i, b := range brushes {
		y := 0.1 + float64(i)*0.12
		strokes = append(strokes, DrawStroke{
			BrushType:   b,
			Color:       "#f97316",
			StrokeWidth: 10,
			Opacity:     0.9,
			Points: []Point{
				{X: 0.08, Y: y},
				{X: 0.5, Y: y + 0.03},
				{X: 0.92, Y: y},
			},
		})
	}
	strokes = append(strokes, DrawStroke{
		BrushType:   "spray",
		Color:       "#38bdf8",
		StrokeWidth: 14,
		Points:      []Point{{X: 0.5, Y: 0.92}},
	})

	data := &ImageData{
		Version: 1,
		Layers: []Layer{
			{
				ID:      "bg",
				Type:    LayerTypeBackground,
				Visible: true,
				X:       0, Y: 0, Width: 400, Height: 240,
				FillType: "solid",
				Color:    "#0f172a",
			},
			{
				ID:      "draw_brushes",
				Type:    LayerTypeDraw,
				Visible: true,
				X:       20, Y: 10, Width: 360, Height: 220,
				Smooth:  &smoothTrue,
				Strokes: strokes,
			},
		},
	}

	pngBytes, ext, err := RenderImage(400, 240, "png", data, nil)
	if err != nil {
		t.Fatalf("RenderImage failed: %v", err)
	}
	if ext != "png" || len(pngBytes) == 0 {
		t.Fatalf("expected non-empty png, got ext=%q len=%d", ext, len(pngBytes))
	}

	img, _, err := image.Decode(bytes.NewReader(pngBytes))
	if err != nil {
		t.Fatalf("failed to decode output PNG: %v", err)
	}

	// Verify pen midpoint at (200, 38) rendered non-background orange pixel
	rMid, gMid, _, _ := img.At(200, 38).RGBA()
	if rMid>>8 < 180 || gMid>>8 < 70 {
		t.Fatalf("expected orange draw stroke pixel near (200,38), got r=%d g=%d", rMid>>8, gMid>>8)
	}
}

func TestRenderDrawStrokeOutlinePolygon(t *testing.T) {
	data := &ImageData{
		Version:      1,
		BorderRadius: 29,
		Layers: []Layer{
			{
				ID:      "bg",
				Type:    LayerTypeBackground,
				Visible: true,
				X:       0, Y: 0, Width: 240, Height: 140,
				FillType:     "solid",
				Color:        "#0f172a",
				BorderRadius: 29,
			},
			{
				ID:      "avatar",
				Type:    LayerTypeImage,
				Visible: true,
				X:       10, Y: 10, Width: 60, Height: 60,
				Mask:     "circle",
				ImageURL: DefaultPlaceholderPhoto,
			},
			{
				ID:      "draw_outline",
				Type:    LayerTypeDraw,
				Visible: true,
				X:       20, Y: 20, Width: 200, Height: 100,
				Strokes: []DrawStroke{
					{
						BrushType:   "brush",
						Color:       "#22c55e",
						StrokeWidth: 16,
						Opacity:     1,
						Points: []Point{
							{X: 0.15, Y: 0.5, P: 0.4},
							{X: 0.5, Y: 0.35, P: 0.8},
							{X: 0.85, Y: 0.65, P: 0.5},
						},
						Outline: []Point{
							{X: 0.12, Y: 0.42},
							{X: 0.5, Y: 0.25},
							{X: 0.88, Y: 0.56},
							{X: 0.85, Y: 0.72},
							{X: 0.5, Y: 0.45},
							{X: 0.14, Y: 0.58},
						},
					},
				},
			},
		},
	}

	pngBytes, ext, err := RenderImage(240, 140, "png", data, nil)
	if err != nil {
		t.Fatalf("RenderImage failed: %v", err)
	}
	if ext != "png" || len(pngBytes) == 0 {
		t.Fatalf("expected non-empty png")
	}

	img, _, err := image.Decode(bytes.NewReader(pngBytes))
	if err != nil {
		t.Fatalf("decode failed: %v", err)
	}

	// Center of draw curve (20 + 0.5*200 = 120, 20 + 0.35*100 = 55) must be green
	_, gMid, bMid, _ := img.At(120, 55).RGBA()
	if gMid>>8 < 140 || bMid>>8 > 120 {
		t.Fatalf("expected green filled outline polygon at (120,55), got g=%d b=%d", gMid>>8, bMid>>8)
	}
}

func TestRenderTextSmoothOutline(t *testing.T) {
	data := &ImageData{
		Version: 1,
		Layers: []Layer{
			{
				ID:      "bg",
				Type:    LayerTypeBackground,
				Visible: true,
				X:       0, Y: 0, Width: 240, Height: 120,
				FillType: "solid",
				Color:    "#3b82f6",
			},
			{
				ID:      "txt",
				Type:    LayerTypeText,
				Visible: true,
				X:       20, Y: 20, Width: 200, Height: 80,
				Content:       "O",
				FontFamily:    "Montserrat, sans-serif",
				FontSize:      56,
				FontWeight:    "bold",
				Color:         "#ffffff",
				TextAlign:     "center",
				VerticalAlign: "middle",
				StrokeWidth:   4,
				StrokeColor:   "#000000",
			},
		},
	}

	pngBytes, err := RenderPNG(240, 120, data, nil)
	if err != nil {
		t.Fatalf("RenderPNG failed: %v", err)
	}

	img, _, err := image.Decode(bytes.NewReader(pngBytes))
	if err != nil {
		t.Fatalf("decode failed: %v", err)
	}

	darkPixels := 0
	whitePixels := 0
	for y := 25; y < 95; y++ {
		for x := 80; x < 160; x++ {
			r, g, b, _ := img.At(x, y).RGBA()
			if r>>8 < 20 && g>>8 < 20 && b>>8 < 20 {
				darkPixels++
			} else if r>>8 > 240 && g>>8 > 240 && b>>8 > 240 {
				whitePixels++
			}
		}
	}
	if whitePixels < 50 || darkPixels < 80 {
		t.Fatalf("expected substantial white fill (%d) and dark outline (%d) pixels", whitePixels, darkPixels)
	}
}

func TestInterpolateDoesNotExpandValuesAgain(t *testing.T) {
	vars := map[string]any{"username": "{{username}}", "nick": "{username}", "x": "ok"}

	done := make(chan string, 1)
	go func() { done <- interpolateString("Hi {{username}} {nick} {x}", vars) }()

	select {
	case got := <-done:
		if want := "Hi {{username}} {username} ok"; got != want {
			t.Fatalf("got %q, want %q", got, want)
		}
	case <-time.After(2 * time.Second):
		t.Fatal("interpolateString didn't return")
	}
}

func TestInterpolateKeepsUnknownBraces(t *testing.T) {
	got := interpolateString("{not a var} {{", map[string]any{"a": "b"})
	if want := "{not a var} {{"; got != want {
		t.Fatalf("got %q, want %q", got, want)
	}
}

func TestResolveLayerValueIsStable(t *testing.T) {
	layer := Layer{ID: "player_name", Name: "Player Name", Type: LayerTypeText, Content: "Default"}
	vars := map[string]any{"long_card.player_name.text": "long", "card.player_name.text": "short"}
	for i := 0; i < 50; i++ {
		if got := resolveLayerValue(layer, "content", layer.Content, vars); got != "short" {
			t.Fatalf("run %d: got %q, want %q", i, got, "short")
		}
	}
}

func TestResolveLayerValueSkipsExplicitPlaceholders(t *testing.T) {
	layer := Layer{ID: "layer-1", Name: "username", Type: LayerTypeText, Content: "{{user_2}}"}
	vars := map[string]any{"layer-1": "hijack", "user.username": "user", "user_2": "Alice"}
	got := resolveLayerValue(layer, "content", layer.Content, vars)
	if got != "{{user_2}}" {
		t.Fatalf("got %q, want %q", got, "{{user_2}}")
	}
	if interpolated := interpolateString(got, vars); interpolated != "Alice" {
		t.Fatalf("interpolated got %q, want %q", interpolated, "Alice")
	}
}

func TestBoxBlurMatchesNaiveBlur(t *testing.T) {
	r := rand.New(rand.NewSource(1))
	src := image.NewNRGBA(image.Rect(0, 0, 23, 17))
	for i := range src.Pix {
		src.Pix[i] = uint8(r.Intn(256))
	}

	for _, radius := range []int{1, 3, 30} {
		got := boxBlurImage(src, radius)
		want := naiveBoxBlur(src, min(radius, 48))
		for i := range want.Pix {
			if got.Pix[i] != want.Pix[i] {
				t.Fatalf("radius %d: pixel byte %d is %d, want %d", radius, i, got.Pix[i], want.Pix[i])
			}
		}
	}
}

func naiveBoxBlur(src *image.NRGBA, radius int) *image.NRGBA {
	w, h := src.Rect.Dx(), src.Rect.Dy()
	clamp := func(v, n int) int { return max(0, min(v, n-1)) }
	dst := image.NewNRGBA(src.Rect)
	premult := make([]uint8, len(src.Pix))
	for i := 0; i < len(src.Pix); i += 4 {
		a := uint16(src.Pix[i+3])
		switch a {
		case 0:
		case 255:
			copy(premult[i:i+4], src.Pix[i:i+4])
		default:
			premult[i] = uint8((uint16(src.Pix[i])*a + 127) / 255)
			premult[i+1] = uint8((uint16(src.Pix[i+1])*a + 127) / 255)
			premult[i+2] = uint8((uint16(src.Pix[i+2])*a + 127) / 255)
			premult[i+3] = uint8(a)
		}
	}
	tmp := make([]uint8, len(premult))
	for pass := 0; pass < 3; pass++ {
		for y := 0; y < h; y++ {
			for x := 0; x < w; x++ {
				for c := 0; c < 4; c++ {
					sum := 0
					for k := -radius; k <= radius; k++ {
						sum += int(premult[y*src.Stride+clamp(x+k, w)*4+c])
					}
					tmp[y*src.Stride+x*4+c] = uint8(sum / (2*radius + 1))
				}
			}
		}
		for y := 0; y < h; y++ {
			for x := 0; x < w; x++ {
				for c := 0; c < 4; c++ {
					sum := 0
					for k := -radius; k <= radius; k++ {
						sum += int(tmp[clamp(y+k, h)*src.Stride+x*4+c])
					}
					premult[y*src.Stride+x*4+c] = uint8(sum / (2*radius + 1))
				}
			}
		}
	}
	for i := 0; i < len(premult); i += 4 {
		a := uint16(premult[i+3])
		switch a {
		case 0:
		case 255:
			copy(dst.Pix[i:i+4], premult[i:i+4])
		default:
			for c := 0; c < 3; c++ {
				v := (uint16(premult[i+c])*255 + a/2) / a
				if v > 255 {
					v = 255
				}
				dst.Pix[i+c] = uint8(v)
			}
			dst.Pix[i+3] = uint8(a)
		}
	}
	return dst
}

func TestScaleDownToCover(t *testing.T) {
	src := image.NewNRGBA(image.Rect(0, 0, 1000, 500))
	src.Set(0, 0, color.White)

	got := scaleDownToCover(src, 100, 100).Bounds()
	if got.Dx() != 200 || got.Dy() != 100 {
		t.Fatalf("got %dx%d, want 200x100", got.Dx(), got.Dy())
	}
	if small := scaleDownToCover(src, 900, 450); small != src {
		t.Fatal("an image about the size it's drawn at should be kept")
	}
}

func TestImageFetcher(t *testing.T) {
	f := newImageFetcher(context.Background())
	f.prefetch([]string{testAvatarURI, testAvatarURI, ""})
	if len(f.loaded) != 1 {
		t.Fatalf("loaded %d images, want 1", len(f.loaded))
	}
	if f.get(testAvatarURI) == nil {
		t.Fatal("expected the data URI to load")
	}

	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if img := newImageFetcher(ctx).get("https://example.com/never.png"); img != nil {
		t.Fatal("a fetcher whose context ended shouldn't download")
	}
}

func TestUsesPhotoColors(t *testing.T) {
	with := &ImageData{Layers: []Layer{{Type: LayerTypeText, Color: "{{avatar.dominant}}"}}}
	without := &ImageData{Layers: []Layer{{Type: LayerTypeText, Color: "#ffffff", Content: "{{username}}"}}}
	if !usesPhotoColors(with) {
		t.Fatal("expected a template with {{avatar.dominant}} to use photo colors")
	}
	if usesPhotoColors(without) {
		t.Fatal("expected a template without color placeholders not to use photo colors")
	}
}

func TestSSRFReservedIPRanges(t *testing.T) {
	blocked := []string{
		"198.18.0.1",
		"240.0.0.1",
		"224.0.0.1",
		"64:ff9b::127.0.0.1",
		"2002:7f00:0001::1",
		"100::1",
	}
	for _, raw := range blocked {
		ip := net.ParseIP(raw)
		if ip == nil {
			t.Fatalf("failed to parse IP %q", raw)
		}
		if !isPrivateOrReservedIP(ip) {
			t.Fatalf("expected IP %s to be blocked as private/reserved", raw)
		}
	}
}

func TestDisallowExternalFetchBlocksHTTP(t *testing.T) {
	called := 0
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		called++
		w.WriteHeader(http.StatusOK)
	}))
	defer srv.Close()

	data := &ImageData{
		Layers: []Layer{
			{
				ID:      "img",
				Type:    LayerTypeImage,
				Visible: true,
				X:       0, Y: 0, Width: 64, Height: 64,
				ImageURL: srv.URL + "/avatar.png",
			},
		},
	}

	_, _, err := RenderImageWithOptions(context.Background(), 64, 64, "png", data, nil, RenderOptions{
		HTTPClient:            srv.Client(),
		DisallowExternalFetch: true,
	})
	if err != nil {
		t.Fatalf("RenderImageWithOptions failed: %v", err)
	}
	if called != 0 {
		t.Fatalf("expected 0 external HTTP requests when DisallowExternalFetch=true, got %d", called)
	}
}

func TestDataURICountedAgainstFetchBudget(t *testing.T) {
	f := newImageFetcher(context.Background())
	// Each distinct data URI consumes one fetch slot up to maxFetchesPerRender.
	for i := 0; i < maxFetchesPerRender; i++ {
		if !f.consumeFetchSlot() {
			t.Fatalf("expected slot %d to succeed", i)
		}
	}
	const redPixelB64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
	if img := f.load("data:image/png;base64," + redPixelB64); img != nil {
		t.Fatal("expected data: URI to fail once maxFetchesPerRender slots are exhausted")
	}
}

func TestConcurrentRenderSharedVarsNoRace(t *testing.T) {
	data := &ImageData{
		Layers: []Layer{
			{
				ID:      "avatar",
				Type:    LayerTypeImage,
				Visible: true,
				X:       0, Y: 0, Width: 40, Height: 40,
				ImageURL: "{{avatar}}",
			},
			{
				ID:      "tint",
				Type:    LayerTypeShape,
				Visible: true,
				X:       40, Y: 0, Width: 40, Height: 40,
				Color: "{{avatar.dominant}}",
			},
		},
	}
	sharedVars := map[string]any{
		"avatar": testAvatarURI,
	}

	var wg sync.WaitGroup
	for i := 0; i < 8; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			if _, _, err := RenderImageWithOptions(context.Background(), 80, 40, "png", data, sharedVars, RenderOptions{}); err != nil {
				t.Errorf("concurrent render failed: %v", err)
			}
		}()
	}
	wg.Wait()
	if _, mutated := sharedVars["avatar.dominant"]; mutated {
		t.Fatal("expected caller vars map not to be mutated by RenderImageWithOptions")
	}
}

func TestCanvasRadiusPreservedAfterImageAndOpacityZeroSkipped(t *testing.T) {
	data := &ImageData{
		BorderRadius: 24,
		Layers: []Layer{
			{
				ID:      "photo",
				Type:    LayerTypeImage,
				Visible: true,
				X:       0, Y: 0, Width: 50, Height: 50,
				ImageURL: testAvatarURI,
			},
			{
				ID:      "corner-fill",
				Type:    LayerTypeShape,
				Visible: true,
				X:       0, Y: 0, Width: 100, Height: 100,
				Color: "#ff0000",
			},
			{
				ID:      "hidden-by-opacity",
				Type:    LayerTypeShape,
				Visible: true,
				Opacity: Float64Ptr(0),
				X:       20, Y: 20, Width: 60, Height: 60,
				Color: "#00ff00",
			},
			{
				ID:      "badge-square",
				Type:    LayerTypeBadge,
				Visible: true,
				X:       10, Y: 30, Width: 80, Height: 40,
				Label:     "OK",
				Color:     "#0000ff",
				TextColor: "#ffffff",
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

	if _, _, _, aCorner := img.At(1, 1).RGBA(); aCorner != 0 {
		t.Fatalf("expected canvas top-left corner to remain clipped after image layer ResetClip, got alpha %d", aCorner)
	}
	rMid, gMid, _, _ := img.At(50, 22).RGBA()
	if rMid>>8 < 200 || gMid>>8 > 50 {
		t.Fatalf("expected opacity=0 green shape to be skipped leaving red behind it, got r=%d g=%d", rMid>>8, gMid>>8)
	}
	_, _, bBadgeCorner, _ := img.At(11, 31).RGBA()
	if bBadgeCorner>>8 < 200 {
		t.Fatalf("expected BorderRadius=0 badge to keep square blue corners, got b=%d", bBadgeCorner>>8)
	}
}

func TestEvalShowIfNumericZeroAndGlassBackdrop(t *testing.T) {
	if evalShowIf("score", map[string]any{"score": float64(0)}) {
		t.Fatal("expected float64(0) in evalShowIf to evaluate false")
	}
	if !evalShowIf("score", map[string]any{"score": float64(1.5)}) {
		t.Fatal("expected positive float64 in evalShowIf to evaluate true")
	}
	if alpha := glassBackdropAlpha("#ffffff", 8, 1); alpha != 0.25 {
		t.Fatalf("expected opaque hex backdrop blur alpha 0.25, got %v", alpha)
	}
}
