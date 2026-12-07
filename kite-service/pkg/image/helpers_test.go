package image

import (
	"bytes"
	"encoding/base64"
	"image"
	"image/color"
	"image/png"
)

// testAvatarURI is a small two-color PNG as a data URI, so tests that draw
// images don't depend on downloading one.
var testAvatarURI = func() string {
	img := image.NewNRGBA(image.Rect(0, 0, 64, 64))
	for y := 0; y < 64; y++ {
		for x := 0; x < 64; x++ {
			c := color.NRGBA{R: 88, G: 101, B: 242, A: 255}
			if x < 16 {
				c = color.NRGBA{R: 235, G: 69, B: 158, A: 255}
			}
			img.SetNRGBA(x, y, c)
		}
	}
	var buf bytes.Buffer
	if err := png.Encode(&buf, img); err != nil {
		panic(err)
	}
	return "data:image/png;base64," + base64.StdEncoding.EncodeToString(buf.Bytes())
}()
