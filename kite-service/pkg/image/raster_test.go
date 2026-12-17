package image

import (
	"bytes"
	"encoding/json"
	"image"
	"testing"
)

func TestProgressBarSolidVsGradient(t *testing.T) {
	solidJSON := `{
		"layers": [
			{"x": 0, "y": 0, "id": "bar", "type": "progress_bar", "visible": true, "value": "100", "max_value": "100", "width": 200, "height": 20, "fill_color": "#a855f7", "fill_gradient": {"stops": [{"color": "#00ff00", "offset": 0}, {"color": "#ec4899", "offset": 1}]}}
		]
	}`

	var solidData ImageData
	if err := json.Unmarshal([]byte(solidJSON), &solidData); err != nil {
		t.Fatalf("unmarshal error: %v", err)
	}

	solidPNG, err := RenderPNG(200, 20, &solidData, nil)
	if err != nil {
		t.Fatalf("render solid failed: %v", err)
	}
	solidImg, _, err := image.Decode(bytes.NewReader(solidPNG))
	if err != nil {
		t.Fatalf("decode solid failed: %v", err)
	}

	gradJSON := `{
		"layers": [
			{"x": 0, "y": 0, "id": "bar", "type": "progress_bar", "visible": true, "fill_type": "gradient", "value": "100", "max_value": "100", "width": 200, "height": 20, "fill_color": "#a855f7", "fill_gradient": {"angle": 90, "stops": [{"color": "#00ff00", "offset": 0}, {"color": "#ec4899", "offset": 1}]}}
		]
	}`
	var gradData ImageData
	if err := json.Unmarshal([]byte(gradJSON), &gradData); err != nil {
		t.Fatalf("unmarshal error: %v", err)
	}

	gradPNG, err := RenderPNG(200, 20, &gradData, nil)
	if err != nil {
		t.Fatalf("render gradient failed: %v", err)
	}
	gradImg, _, err := image.Decode(bytes.NewReader(gradPNG))
	if err != nil {
		t.Fatalf("decode gradient failed: %v", err)
	}

	sr, sg, sb, _ := solidImg.At(10, 10).RGBA()
	gr, gg, gb, _ := gradImg.At(10, 10).RGBA()
	if sr == gr && sg == gg && sb == gb {
		t.Fatalf("expected solid fill (%d,%d,%d) and gradient start (%d,%d,%d) to differ at (10,10)", sr>>8, sg>>8, sb>>8, gr>>8, gg>>8, gb>>8)
	}
}
