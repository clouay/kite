package bundleinstall

import (
	"context"
	"fmt"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/kitecloud/kite/kite-service/internal/api/handler"
	imagehandler "github.com/kitecloud/kite/kite-service/internal/api/handler/image"
	"github.com/kitecloud/kite/kite-service/internal/api/wire"
	"github.com/kitecloud/kite/kite-service/internal/core/bundle"
	"github.com/kitecloud/kite/kite-service/internal/model"
	"github.com/kitecloud/kite/kite-service/internal/store"
	"github.com/kitecloud/kite/kite-service/pkg/flow"
	pkgimage "github.com/kitecloud/kite/kite-service/pkg/image"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

type bundleImageStore struct {
	store.ImageTemplateStore
	images []*model.ImageTemplate
}

func (s *bundleImageStore) ImageTemplatesByApp(ctx context.Context, appID string) ([]*model.ImageTemplate, error) {
	return s.images, nil
}

func (s *bundleImageStore) CountImageTemplatesByApp(ctx context.Context, appID string) (int, error) {
	return len(s.images), nil
}

func TestBundleIDsRemap(t *testing.T) {
	ids := bundleIDs{
		messages:  map[string]string{"panel": "msg_1"},
		variables: map[string]string{"count": "var_1"},
	}

	flowSource := flow.FlowData{Nodes: []flow.FlowNode{
		{ID: "entry", Type: flow.FlowNodeTypeEntryCommand},
		{ID: "send", Type: flow.FlowNodeTypeActionMessageCreate, Data: flow.FlowNodeData{MessageTemplateID: "panel"}},
		{ID: "set", Type: flow.FlowNodeTypeActionVariableSet, Data: flow.FlowNodeData{VariableID: "count"}},
		{ID: "code", Type: flow.FlowNodeTypeActionJavaScriptRun, Data: flow.FlowNodeData{JavaScriptData: &flow.JavaScriptData{
			Variables: []flow.JavaScriptVariable{{Name: "count", VariableID: "count"}},
		}}},
	}}
	require.NoError(t, ids.remap(&flowSource))
	assert.Equal(t, "", flowSource.Nodes[0].Data.MessageTemplateID)
	assert.Equal(t, "msg_1", flowSource.Nodes[1].Data.MessageTemplateID)
	assert.Equal(t, "var_1", flowSource.Nodes[2].Data.VariableID)
	assert.Equal(t, "var_1", flowSource.Nodes[3].Data.JavaScriptData.Variables[0].VariableID)

	other := flow.FlowData{Nodes: []flow.FlowNode{
		{ID: "send", Type: flow.FlowNodeTypeActionMessageCreate, Data: flow.FlowNodeData{MessageTemplateID: "elsewhere"}},
	}}
	assert.Error(t, ids.remap(&other))

	other = flow.FlowData{Nodes: []flow.FlowNode{
		{ID: "set", Type: flow.FlowNodeTypeActionVariableSet, Data: flow.FlowNodeData{VariableID: "elsewhere"}},
	}}
	assert.Error(t, ids.remap(&other))

	other = flow.FlowData{Nodes: []flow.FlowNode{
		{ID: "code", Type: flow.FlowNodeTypeActionJavaScriptRun, Data: flow.FlowNodeData{JavaScriptData: &flow.JavaScriptData{
			Variables: []flow.JavaScriptVariable{{Name: "x", VariableID: "elsewhere"}},
		}}},
	}}
	assert.Error(t, ids.remap(&other))
}

func TestBundleIDsRemapImages(t *testing.T) {
	ids := newBundleIDs()
	ids.images["card"] = "img_1"

	flowSource := flow.FlowData{Nodes: []flow.FlowNode{
		{ID: "img", Type: flow.FlowNodeTypeActionImageGenerate, Data: flow.FlowNodeData{ImageTemplateID: "card"}},
	}}
	require.NoError(t, ids.remap(&flowSource))
	assert.Equal(t, "img_1", flowSource.Nodes[0].Data.ImageTemplateID)

	other := flow.FlowData{Nodes: []flow.FlowNode{
		{ID: "img", Type: flow.FlowNodeTypeActionImageGenerate, Data: flow.FlowNodeData{ImageTemplateID: "elsewhere"}},
	}}
	assert.Error(t, ids.remap(&other))
}

func TestBundleCreateLimitsCountsImages(t *testing.T) {
	h, _ := bundlesHandler(maxBundleItems)
	cmds := h.commandStore.(*memoryCommandStore)
	cmds.commands[0].FlowSource.Nodes = append(cmds.commands[0].FlowSource.Nodes, flow.FlowNode{
		ID:   "gen",
		Type: flow.FlowNodeTypeActionImageGenerate,
		Data: flow.FlowNodeData{ImageTemplateID: "img0"},
	})
	h.imageStore = &bundleImageStore{
		images: []*model.ImageTemplate{{ID: "img0", AppID: "app", Name: "Card", Format: "png", Width: 400, Height: 200}},
	}
	create := handler.TypedWithBody(h.HandleBundleCreate)

	cmdIDs := make([]string, maxBundleItems)
	for i := range maxBundleItems {
		cmdIDs[i] = fmt.Sprintf("cmd%d", i)
	}
	req := wire.BundleCreateRequest{
		Name: "With Images",
		BundleContentRequest: wire.BundleContentRequest{
			BundleExportRequest: wire.BundleExportRequest{
				CommandIDs: cmdIDs,
			},
		},
	}
	code, res := callAs(t, create, "user", "app", "", req)
	assert.Equal(t, http.StatusBadRequest, code)
	assert.Equal(t, "too_many_items", errorCode(res), res)
}

func TestBundlePrepareImagesImportsAndRemaps(t *testing.T) {
	h, _ := bundlesHandler(0)
	h.imageStore = &bundleImageStore{}
	h.imageHandler = imagehandler.NewImageHandler(h.imageStore, nil)

	images := []bundle.SelectedImage{
		{
			ID:     "card",
			Name:   "Rank Card",
			Width:  400,
			Height: 200,
			Format: "png",
			Data:   pkgimage.ImageData{Layers: []pkgimage.Layer{}},
		},
	}
	ids := newBundleIDs()

	var prepared []*model.ImageTemplate
	var keys []string
	srv := handler.APIHandler(func(c *handler.Context) error {
		c.App = &model.App{ID: "app_1"}
		c.Session = &model.Session{UserID: "user_1"}
		var err error
		prepared, keys, err = h.prepareImages(c, images, ids)
		return err
	})
	rec := httptest.NewRecorder()
	srv.ServeHTTP(rec, httptest.NewRequest(http.MethodPost, "/", nil))
	require.Equal(t, http.StatusOK, rec.Code)
	require.Len(t, prepared, 1)
	assert.Equal(t, "Rank Card", prepared[0].Name)
	assert.Equal(t, "user_1", prepared[0].CreatorUserID.String)
	assert.NotEmpty(t, prepared[0].ID)
	assert.Equal(t, []string{"card"}, keys)
}
