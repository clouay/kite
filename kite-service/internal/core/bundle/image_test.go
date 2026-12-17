package bundle

import (
	"encoding/json"
	"testing"

	"github.com/kitecloud/kite/kite-service/internal/model"
	"github.com/kitecloud/kite/kite-service/pkg/flow"
	"github.com/kitecloud/kite/kite-service/pkg/image"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func imageFlow(imageID string) flow.FlowData {
	return flow.FlowData{Nodes: []flow.FlowNode{
		{ID: "entry", Type: flow.FlowNodeTypeEntryCommand, Data: flow.FlowNodeData{Name: "card"}},
		{ID: "img", Type: flow.FlowNodeTypeActionImageGenerate, Data: flow.FlowNodeData{ImageTemplateID: imageID}},
	}}
}

// Image templates come with the items that use them, and only those.
func TestSelectAddsUsedImages(t *testing.T) {
	raw, err := json.Marshal(imageFlow("card"))
	require.NoError(t, err)
	b := &Bundle{
		Commands: []Command{{ID: "cmd", FlowSource: raw}},
		Images: []Image{
			{ID: "card", Name: "Rank card", Width: 800, Height: 300, Format: "png", Data: json.RawMessage(`{"layers":[{"id":"bg","type":"background"}]}`)},
			{ID: "unused", Name: "Unused", Data: json.RawMessage(`{"layers":[]}`)},
		},
	}

	sel, err := b.Select([]string{"cmd"}, nil)
	require.NoError(t, err)
	require.Len(t, sel.Images, 1)
	assert.Equal(t, "card", sel.Images[0].ID)
	assert.Equal(t, "Rank card", sel.Images[0].Name)
	require.Len(t, sel.Images[0].Data.Layers, 1)
	assert.Equal(t, "bg", sel.Images[0].Data.Layers[0].ID)

	sel, err = b.Select([]string{"unused"}, nil)
	require.NoError(t, err)
	require.Len(t, sel.Images, 1)
	assert.Equal(t, "unused", sel.Images[0].ID)
	assert.True(t, b.HasItem("card"))
}

func TestExportIncludesImages(t *testing.T) {
	cmd := &model.Command{ID: "cmd", FlowSource: imageFlow("img_1")}
	img := &model.ImageTemplate{
		ID:         "img_1",
		Name:       "Welcome",
		Width:      1000,
		Height:     400,
		Format:     "png",
		Data:       image.ImageData{Layers: []image.Layer{{ID: "title", Type: image.LayerTypeText, Content: "Welcome {{user.username}}"}}},
		SampleData: map[string]any{"username": "Wumpus"},
	}

	b, err := Export("test", ExportItems{Commands: []*model.Command{cmd}, Images: []*model.ImageTemplate{img}}, nil)
	require.NoError(t, err)
	require.Len(t, b.Images, 1)
	assert.Equal(t, "img_1", b.Images[0].ID)

	// What's exported is added again.
	content, err := json.Marshal(b)
	require.NoError(t, err)
	parsed, err := Parse(content)
	require.NoError(t, err)
	sel, err := parsed.Select([]string{"cmd"}, nil)
	require.NoError(t, err)
	require.Len(t, sel.Images, 1)
	assert.Equal(t, "Welcome {{user.username}}", sel.Images[0].Data.Layers[0].Content)
	assert.Equal(t, "Wumpus", sel.Images[0].SampleData["username"])
}
