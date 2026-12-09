package image

import (
	"bytes"
	"image"
	"net"
	"sync"
	"testing"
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
				Opacity:      0.9,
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

func TestRenderPNGWithTest2Template(t *testing.T) {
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
		"username":             "clouay",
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
		Opacity:  1,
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

func TestSampleDataOverride(t *testing.T) {
	vars := map[string]any{
		"image_avatar":     "Sample image_avatar",
		"image_avatar_url": "https://cdn.discordapp.com/avatars/1229512532516016149/50dd0eb04f3727738a7b8d35843b08a8.webp",
	}

	val := resolveVar("image_avatar", vars)
	if val != "https://cdn.discordapp.com/avatars/1229512532516016149/50dd0eb04f3727738a7b8d35843b08a8.webp" {
		t.Fatalf("expected real url, got %v", val)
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

func TestCanvaFeaturesAndSecurity(t *testing.T) {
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
				ID:          "panel",
				Type:        LayerTypeShape,
				ShapeType:   "rectangle",
				Visible:     true,
				X:           20, Y: 20, Width: 460, Height: 180,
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
				ID:         "rep",
				Type:       LayerTypeRepeater,
				Visible:    true,
				X:          40, Y: 96, Width: 420, Height: 96,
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
				ID:          "line_straight",
				Type:        LayerTypeLine,
				LineType:    "straight",
				Visible:     true,
				X:           20, Y: 30, Width: 360, Height: 24,
				Color:       "{{accent_color}}",
				StrokeWidth: 4,
				StartCap:    "circle",
				EndCap:      "arrow",
				Points:      []Point{{X: 0, Y: 0.5}, {X: 1, Y: 0.5}},
			},
			{
				ID:          "line_curved",
				Type:        LayerTypeLine,
				LineType:    "curved",
				DashStyle:   "dashed",
				Visible:     true,
				X:           20, Y: 70, Width: 360, Height: 60,
				Color:       "#38bdf8",
				StrokeWidth: 3,
				Curve:       50,
				EndCap:      "diamond",
				Points:      []Point{{X: 0, Y: 0.8}, {X: 1, Y: 0.2}},
			},
			{
				ID:          "line_elbow",
				Type:        LayerTypeLine,
				LineType:    "elbow",
				DashStyle:   "dotted",
				Visible:     true,
				X:           20, Y: 140, Width: 160, Height: 50,
				Color:       "#22c55e",
				StrokeWidth: 3,
				Points:      []Point{{X: 0, Y: 0}, {X: 1, Y: 1}},
			},
			{
				ID:          "draw_sketch",
				Type:        LayerTypeDraw,
				Visible:     true,
				X:           200, Y: 135, Width: 180, Height: 80,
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
				ID:       "bg",
				Type:     LayerTypeBackground,
				Visible:  true,
				X:        0, Y: 0, Width: 240, Height: 140,
				FillType:     "solid",
				Color:        "#0f172a",
				BorderRadius: 29,
			},
			{
				ID:       "avatar",
				Type:     LayerTypeImage,
				Visible:  true,
				X:        10, Y: 10, Width: 60, Height: 60,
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
				ID:       "bg",
				Type:     LayerTypeBackground,
				Visible:  true,
				X:        0, Y: 0, Width: 240, Height: 120,
				FillType: "solid",
				Color:    "#3b82f6",
			},
			{
				ID:            "txt",
				Type:          LayerTypeText,
				Visible:       true,
				X:             20, Y: 20, Width: 200, Height: 80,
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
