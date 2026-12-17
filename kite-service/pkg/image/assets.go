package image

import (
	"bytes"
	_ "embed"
	"image"
	_ "image/png"
	"strings"
	"sync"
)

//go:embed assets/placeholder-image.png
var placeholderImagePNG []byte

//go:embed assets/kite-avatar.png
var kiteAvatarPNG []byte

//go:embed assets/kite-logo.png
var kiteLogoPNG []byte

var (
	bundledAssetsOnce sync.Once
	placeholderImg    image.Image
	kiteAvatarImg     image.Image
	kiteLogoImg       image.Image
)

func initBundledAssets() {
	bundledAssetsOnce.Do(func() {
		if len(placeholderImagePNG) > 0 {
			if img, _, err := image.Decode(bytes.NewReader(placeholderImagePNG)); err == nil {
				placeholderImg = img
			}
		}
		if len(kiteAvatarPNG) > 0 {
			if img, _, err := image.Decode(bytes.NewReader(kiteAvatarPNG)); err == nil {
				kiteAvatarImg = img
			}
		}
		if len(kiteLogoPNG) > 0 {
			if img, _, err := image.Decode(bytes.NewReader(kiteLogoPNG)); err == nil {
				kiteLogoImg = img
			}
		}
	})
}

func loadBundledAsset(uri string) image.Image {
	initBundledAssets()
	switch strings.TrimSpace(uri) {
	case DefaultPlaceholderPhoto:
		return placeholderImg
	case "/icons/icon-maskable-512x512.png":
		return kiteAvatarImg
	case "/logo.png", "/icons/icon-512x512.png":
		return kiteLogoImg
	default:
		return nil
	}
}
