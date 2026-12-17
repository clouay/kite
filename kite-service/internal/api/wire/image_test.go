package wire

import (
	"testing"

	"github.com/kitecloud/kite/kite-service/pkg/image"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestImageTemplateCreateRequestValidate(t *testing.T) {
	valid := ImageTemplateCreateRequest{
		Name:   "Level Card",
		Width:  800,
		Height: 300,
		Format: "png",
		Data:   image.ImageData{Layers: []image.Layer{}},
	}
	require.NoError(t, valid.Validate())

	zeroDims := valid
	zeroDims.Width = 0
	zeroDims.Height = 0
	require.NoError(t, zeroDims.Validate())

	tooSmall := valid
	tooSmall.Width = image.MinDimension - 1
	assert.Error(t, tooSmall.Validate())

	tooBig := valid
	tooBig.Height = image.MaxDimension + 1
	assert.Error(t, tooBig.Validate())

	tooManyLayers := valid
	tooManyLayers.Data.Layers = make([]image.Layer, image.MaxLayers+1)
	assert.Error(t, tooManyLayers.Validate())
}

func TestImageExtractColorsRequestValidate(t *testing.T) {
	require.NoError(t, ImageExtractColorsRequest{URL: "https://cdn.discordapp.com/embed/avatars/0.png"}.Validate())
	require.NoError(t, ImageExtractColorsRequest{URL: "http://example.com/avatar.png"}.Validate())

	assert.Error(t, ImageExtractColorsRequest{URL: ""}.Validate())
	assert.Error(t, ImageExtractColorsRequest{URL: "javascript:alert(1)"}.Validate())
	assert.Error(t, ImageExtractColorsRequest{URL: "file:///etc/passwd"}.Validate())
	assert.Error(t, ImageExtractColorsRequest{URL: "data:image/png;base64,abc"}.Validate())
}
