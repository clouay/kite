package image

import (
	"bytes"
	"context"
	"fmt"
	"image/jpeg"
	"net/http"
	"strings"

	"github.com/fogleman/gg"
)

// RenderOptions configures external resource access for an image render.
type RenderOptions struct {
	HTTPClient            *http.Client
	DisallowExternalFetch bool
}

// RenderImage renders ImageData to the requested format ("png" or "jpeg").
func RenderImage(w, h int, format string, data *ImageData, vars map[string]any) ([]byte, string, error) {
	return RenderImageContext(context.Background(), w, h, format, data, vars)
}

// RenderImageContext renders like RenderImage, bounding image downloads to ctx and renderFetchTimeout.
func RenderImageContext(ctx context.Context, w, h int, format string, data *ImageData, vars map[string]any) ([]byte, string, error) {
	return RenderImageWithOptions(ctx, w, h, format, data, vars, RenderOptions{})
}

// RenderImageWithOptions renders ImageData with explicit fetch and HTTP client options.
func RenderImageWithOptions(ctx context.Context, w, h int, format string, data *ImageData, vars map[string]any, opts RenderOptions) ([]byte, string, error) {
	if ctx == nil {
		ctx = context.Background()
	}
	w, h = ClampDimensions(w, h)

	localVars := make(map[string]any, len(vars))
	for k, v := range vars {
		localVars[k] = v
	}

	fetchCtx, cancel := context.WithTimeout(ctx, renderFetchTimeout)
	defer cancel()
	f := newImageFetcherWithOptions(fetchCtx, opts)

	var activeLayers []Layer
	if data != nil {
		layers := data.Layers
		if len(layers) > MaxLayers {
			layers = layers[:MaxLayers]
		}
		activeLayers = make([]Layer, 0, len(layers))
		for _, layer := range layers {
			if !layer.Visible {
				continue
			}
			if layer.ShowIf != "" && !photoColorRegex.MatchString(layer.ShowIf) && !evalShowIf(layer.ShowIf, localVars) {
				continue
			}
			activeLayers = append(activeLayers, layer)
		}

		f.prefetch(imageLayerURLs(activeLayers, localVars))
		if usesPhotoColors(data) {
			calculateAndInjectPhotoColors(f, activeLayers, localVars)
		}
	}

	dc := gg.NewContext(w, h)
	if data != nil {
		applyCanvasClip(dc, data.BorderRadius)
		for i, layer := range activeLayers {
			if !evalShowIf(layer.ShowIf, localVars) {
				continue
			}
			renderLayerPNG(f, dc, layer, localVars, 0, 0, data.BorderRadius, i)
		}
	}

	var buf bytes.Buffer
	fmtLower := strings.ToLower(strings.TrimSpace(format))
	if fmtLower == "jpeg" || fmtLower == "jpg" {
		if err := jpeg.Encode(&buf, dc.Image(), &jpeg.Options{Quality: 92}); err != nil {
			return nil, "", fmt.Errorf("failed to encode JPEG: %w", err)
		}
		return buf.Bytes(), "jpg", nil
	}

	if err := dc.EncodePNG(&buf); err != nil {
		return nil, "", fmt.Errorf("failed to encode PNG: %w", err)
	}
	return buf.Bytes(), "png", nil
}

// RenderPNG renders ImageData to a PNG byte slice.
func RenderPNG(w, h int, data *ImageData, vars map[string]any) ([]byte, error) {
	b, _, err := RenderImage(w, h, "png", data, vars)
	return b, err
}
