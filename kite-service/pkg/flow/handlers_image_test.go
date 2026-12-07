package flow

import (
	"encoding/json"
	"testing"

	"github.com/kitecloud/kite/kite-service/pkg/image"
	"github.com/kitecloud/kite/kite-service/pkg/message"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// Only the files a message uses are sent with it, and their URL is taken out
// of the content.
func TestFilesForMessageOnlyAttachesUsedFiles(t *testing.T) {
	ctx := &FlowContext{FlowContextState: *NewFlowContextState()}
	ctx.StoreAttachment("image_a.png", []byte("a"))
	ctx.StoreAttachment("image_a_2.png", []byte("b"))

	data := message.MessageData{Content: "Here " + AttachmentURIPrefix + "image_a.png"}
	files := ctx.FilesForMessage(&data)
	require.Len(t, files, 1)
	assert.Equal(t, "image_a.png", files[0].Name)
	assert.Equal(t, "Here", data.Content)

	assert.Empty(t, ctx.FilesForMessage(&message.MessageData{Content: "no image"}))
}

// Generated images aren't saved with resume points.
func TestStateJSONLeavesOutAttachments(t *testing.T) {
	state := NewFlowContextState()
	state.StoreAttachment("image_a.png", []byte("a big image"))

	raw, err := json.Marshal(state)
	require.NoError(t, err)
	assert.NotContains(t, string(raw), "image_a.png")
}

func TestTemplatePlaceholders(t *testing.T) {
	data := &image.ImageData{Layers: []image.Layer{
		{Content: "Hi {{ user.username }} from {{guild.name}}"},
		{Gradient: &image.Gradient{Stops: []image.GradientStop{{Color: "{{color}}"}}}, Content: "{{guild.name}}"},
	}}
	assert.Equal(t, []string{"user.username", "guild.name", "color"}, templatePlaceholders(data))
}
