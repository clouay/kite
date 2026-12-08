package image

import (
	"context"
	"image"
	"image/color"
	"math/rand"
	"testing"
	"time"
)

// A value that contains a placeholder itself is put in as it is, it used to
// be expanded again forever.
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

// Lookups that scan the variables pick the same one on every render.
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

// The running sum blur gives what blurring every window one by one gives.
func TestBoxBlurMatchesNaiveBlur(t *testing.T) {
	r := rand.New(rand.NewSource(1))
	src := image.NewNRGBA(image.Rect(0, 0, 23, 17))
	for i := range src.Pix {
		src.Pix[i] = uint8(r.Intn(256))
	}

	for _, radius := range []int{1, 3, 30} {
		got := boxBlurImage(src, radius)
		want := naiveBoxBlur(src, min(radius, 24))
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
	copy(dst.Pix, src.Pix)
	tmp := image.NewNRGBA(src.Rect)
	for pass := 0; pass < 2; pass++ {
		for y := 0; y < h; y++ {
			for x := 0; x < w; x++ {
				for c := 0; c < 4; c++ {
					sum := 0
					for k := -radius; k <= radius; k++ {
						sum += int(dst.Pix[y*dst.Stride+clamp(x+k, w)*4+c])
					}
					tmp.Pix[y*tmp.Stride+x*4+c] = uint8(sum / (2*radius + 1))
				}
			}
		}
		for y := 0; y < h; y++ {
			for x := 0; x < w; x++ {
				for c := 0; c < 4; c++ {
					sum := 0
					for k := -radius; k <= radius; k++ {
						sum += int(tmp.Pix[clamp(y+k, h)*tmp.Stride+x*4+c])
					}
					dst.Pix[y*dst.Stride+x*4+c] = uint8(sum / (2*radius + 1))
				}
			}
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

// Images of one render are loaded once, and a render stops downloading once
// its context ended.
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
