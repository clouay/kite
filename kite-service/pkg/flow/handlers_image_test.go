package flow

import (
	"context"
	"encoding/json"
	"fmt"
	"testing"
	"time"

	"github.com/diamondburned/arikawa/v3/discord"
	"github.com/kitecloud/kite/kite-service/pkg/eval"
	"github.com/kitecloud/kite/kite-service/pkg/image"
	"github.com/kitecloud/kite/kite-service/pkg/message"
	"github.com/kitecloud/kite/kite-service/pkg/provider"
	"github.com/kitecloud/kite/kite-service/pkg/thing"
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

func TestIsPhotoColorKey(t *testing.T) {
	assert.True(t, isPhotoColorKey("photo.average"))
	assert.True(t, isPhotoColorKey("avatar.dominant"))
	assert.True(t, isPhotoColorKey("hero.dominant_inverse"))

	assert.False(t, isPhotoColorKey("role.color"))
	assert.False(t, isPhotoColorKey("user.avatar_url"))
	assert.False(t, isPhotoColorKey("guild.name"))
	assert.False(t, isPhotoColorKey("custom_1"))
}

type fakeImageTemplateProvider struct {
	templates map[string]*image.ImageTemplateData
}

func (p *fakeImageTemplateProvider) ImageTemplate(_ context.Context, id string) (*image.ImageTemplateData, error) {
	return p.templates[id], nil
}

func TestBuildActionImageVarsDistinctAndAutofill(t *testing.T) {
	ctx := NewContext(
		context.Background(),
		5*time.Second,
		&TestContextData{},
		FlowProviders{Log: &provider.MockLogProvider{}},
		FlowContextLimits{MaxStackDepth: 10, MaxOperations: 100, MaxCredits: 100},
		eval.NewContext(eval.Env{
			"user": map[string]any{
				"username":   "auto_user",
				"avatar_url": "https://cdn.example/auto_avatar.png",
			},
			"guild": map[string]any{
				"name": "Auto Guild",
			},
			"photo": map[string]any{
				"average": "#112233",
			},
		}),
		nil,
	)
	t.Cleanup(ctx.Cancel)

	tmplData := &image.ImageData{
		Layers: []image.Layer{
			{ID: "t1", Type: image.LayerTypeText, Content: "{{title_1}} {{title_2}}"},
			{ID: "a1", Type: image.LayerTypeImage, ImageURL: "{{avatar_1}}"},
			{ID: "a2", Type: image.LayerTypeImage, ImageURL: "{{avatar_2}}"},
			{ID: "u1", Type: image.LayerTypeText, Content: "{{user.username}} {{user.avatar}} {{guild.name}}"},
			{ID: "c1", Type: image.LayerTypeText, Content: "bg", Color: "{{photo.average}}"},
		},
	}

	// 1. Omitted or blank built-ins auto-fill from flow; distinct custom placeholders stay separate.
	node := &CompiledFlowNode{
		ID:   "img-1",
		Type: FlowNodeTypeActionImageGenerate,
		Data: FlowNodeData{
			ImageTemplateID: "tmpl-1",
			ImageVariables:  `{"avatar_1":"https://example.com/a1.png","avatar_2":"https://example.com/a2.png","title_1":"First Title","title_2":"Second Title","user.username":"   "}`,
		},
	}
	vars, err := buildActionImageVars(node, ctx, tmplData)
	require.NoError(t, err)
	assert.Equal(t, "First Title", vars["title_1"])
	assert.Equal(t, "Second Title", vars["title_2"])
	assert.Equal(t, "https://example.com/a1.png", vars["avatar_1"])
	assert.Equal(t, "https://example.com/a2.png", vars["avatar_2"])
	assert.Equal(t, "auto_user", vars["user.username"])
	assert.Equal(t, "https://cdn.example/auto_avatar.png", vars["user.avatar"])
	assert.Equal(t, "https://cdn.example/auto_avatar.png", vars["user.avatar_url"])
	assert.Equal(t, "Auto Guild", vars["guild.name"])
	// Cross-aliasing should not populate bare keys or leak photo colors into auto-fill vars.
	assert.Nil(t, vars["username"])
	assert.Nil(t, vars["avatar"])
	assert.Nil(t, vars["photo.average"])

	// 2. Non-empty overrides in ImageVariables win over auto-filled built-ins.
	overrideNode := &CompiledFlowNode{
		ID:   "img-2",
		Type: FlowNodeTypeActionImageGenerate,
		Data: FlowNodeData{
			ImageTemplateID: "tmpl-1",
			ImageVariables:  `{"user.username":"Overridden","user.avatar_url":"https://example.com/custom.png"}`,
		},
	}
	overrideVars, err := buildActionImageVars(overrideNode, ctx, tmplData)
	require.NoError(t, err)
	assert.Equal(t, "Overridden", overrideVars["user.username"])
	assert.Equal(t, "https://example.com/custom.png", overrideVars["user.avatar_url"])
	assert.Equal(t, "https://example.com/custom.png", overrideVars["user.avatar"])
	assert.Equal(t, "Auto Guild", overrideVars["guild.name"])
}

func TestExecuteActionImageGenerateDistinctPlaceholdersAndAutofill(t *testing.T) {
	templates := &fakeImageTemplateProvider{
		templates: map[string]*image.ImageTemplateData{
			"tmpl-1": {
				Width:  320,
				Height: 120,
				Format: "png",
				Data: image.ImageData{
					Layers: []image.Layer{
						{ID: "t1", Type: image.LayerTypeText, Content: "{{title_1}} {{title_2}} {{user.username}} {{guild.name}}", Width: 300, Height: 40, Visible: true},
					},
				},
			},
		},
	}
	ctx := NewContext(
		context.Background(),
		5*time.Second,
		&TestContextData{},
		FlowProviders{
			ImageTemplate: templates,
			Log:           &provider.MockLogProvider{},
		},
		FlowContextLimits{MaxStackDepth: 10, MaxOperations: 100, MaxCredits: 100},
		eval.NewContext(eval.Env{
			"user":  map[string]any{"username": "kite"},
			"guild": map[string]any{"name": "KiteGuild"},
		}),
		nil,
	)
	t.Cleanup(ctx.Cancel)

	node := &CompiledFlowNode{
		ID:   "img-gen",
		Type: FlowNodeTypeActionImageGenerate,
		Data: FlowNodeData{
			ImageTemplateID: "tmpl-1",
			ImageVariables:  `{"title_1":"Alpha","title_2":"Beta"}`,
		},
	}

	err := executeActionImageGenerate(node, ctx)
	require.NoError(t, err)

	att, ok := ctx.GetAttachment("image_img-gen.png")
	require.True(t, ok)
	assert.NotEmpty(t, att)
}

func TestBuildActionImageVarsPreservesArraysAndDiscordUsers(t *testing.T) {
	templates := &fakeImageTemplateProvider{
		templates: map[string]*image.ImageTemplateData{
			"tmpl-lb": {
				Width:  480,
				Height: 300,
				Format: "png",
				Data: image.ImageData{
					Layers: []image.Layer{
						{
							ID:              "lb",
							Type:            image.LayerTypeRepeater,
							Visible:         true,
							X:               20,
							Y:               20,
							Width:           440,
							Height:          260,
							ItemsExpression: "{{leaderboard}}",
							MaxItems:        5,
							ItemHeight:      48,
							Gap:             8,
							ItemTemplate: &image.RepeaterTemplate{
								ShowRank:   true,
								ShowAvatar: true,
							},
						},
					},
				},
			},
		},
	}

	userA := eval.NewUserEnv(discord.User{ID: 101, Username: "alice", DisplayName: "Alice"})
	userB := eval.NewUserEnv(discord.User{ID: 102, Username: "bob", DisplayName: "Bob"})

	ctx := NewContext(
		context.Background(),
		5*time.Second,
		&TestContextData{},
		FlowProviders{
			ImageTemplate: templates,
			Log:           &provider.MockLogProvider{},
		},
		FlowContextLimits{MaxStackDepth: 10, MaxOperations: 100, MaxCredits: 100},
		eval.NewContext(eval.Env{
			"pickedAll": func(id string) (any, error) {
				if id == "users" {
					return []*eval.UserEnv{userA, userB}, nil
				}
				return nil, nil
			},
		}),
		nil,
	)
	t.Cleanup(ctx.Cancel)

	ctx.StoreNodeResult(&CompiledFlowNode{ID: "js_node"}, thing.NewFromJSONValue(map[string]any{
		"leaderboard": []any{
			map[string]any{"name": "Alice", "score": "9,850 XP", "avatar": ""},
			map[string]any{"name": "Bob", "score": "7,420 XP", "avatar": ""},
		},
	}))

	tmplData := &templates.templates["tmpl-lb"].Data

	// 1. JS array result preserves structured slice and renders cleanly via executeActionImageGenerate
	jsNode := &CompiledFlowNode{
		ID:   "img-lb-js",
		Type: FlowNodeTypeActionImageGenerate,
		Data: FlowNodeData{
			ImageTemplateID: "tmpl-lb",
			ImageVariables:  `{"leaderboard":"{{result('js_node').leaderboard}}"}`,
		},
	}
	varsJS, err := buildActionImageVars(jsNode, ctx, tmplData)
	require.NoError(t, err)
	arrJS, ok := varsJS["leaderboard"].([]any)
	require.True(t, ok, "expected []any from JS result, got %T", varsJS["leaderboard"])
	require.Len(t, arrJS, 2)
	row0, ok := arrJS[0].(map[string]any)
	require.True(t, ok)
	assert.Equal(t, "Alice", row0["name"])
	assert.Equal(t, "9,850 XP", row0["score"])

	require.NoError(t, executeActionImageGenerate(jsNode, ctx))
	att, ok := ctx.GetAttachment("image_img-lb-js.png")
	require.True(t, ok)
	assert.NotEmpty(t, att)

	// 2. Direct {{pickedAll('users')}} array preserves Discord user maps
	pickedNode := &CompiledFlowNode{
		ID:   "img-lb-picked",
		Type: FlowNodeTypeActionImageGenerate,
		Data: FlowNodeData{
			ImageTemplateID: "tmpl-lb",
			ImageVariables:  `{"users_pick":"{{pickedAll('users')}}"}`,
		},
	}
	varsPicked, err := buildActionImageVars(pickedNode, ctx, tmplData)
	require.NoError(t, err)
	arrPicked, ok := varsPicked["users_pick"].([]any)
	require.True(t, ok, "expected []any from pickedAll, got %T", varsPicked["users_pick"])
	require.Len(t, arrPicked, 2)
	u0, ok := arrPicked[0].(map[string]any)
	require.True(t, ok)
	assert.Equal(t, "alice", u0["username"])
	assert.Equal(t, "Alice", u0["display_name"])
}

func TestBuildActionImageVarsRejectsInvalidInputs(t *testing.T) {
	ctx := NewContext(
		context.Background(),
		5*time.Second,
		&TestContextData{},
		FlowProviders{Log: &provider.MockLogProvider{}},
		FlowContextLimits{MaxStackDepth: 10, MaxOperations: 100, MaxCredits: 100},
		eval.NewContext(eval.Env{}),
		nil,
	)
	t.Cleanup(ctx.Cancel)

	invalidJSON := &CompiledFlowNode{
		ID:   "img-bad-json",
		Type: FlowNodeTypeActionImageGenerate,
		Data: FlowNodeData{
			ImageTemplateID: "tmpl-1",
			ImageVariables:  `{"name": }`,
		},
	}
	_, err := buildActionImageVars(invalidJSON, ctx, nil)
	require.Error(t, err)

	invalidArray := &CompiledFlowNode{
		ID:   "img-bad-array",
		Type: FlowNodeTypeActionImageGenerate,
		Data: FlowNodeData{
			ImageTemplateID: "tmpl-1",
			ImageVariables:  `[1, 2, 3]`,
		},
	}
	_, err = buildActionImageVars(invalidArray, ctx, nil)
	require.Error(t, err)
}

func TestSanitizeAttachmentIDAndLimit(t *testing.T) {
	assert.Equal(t, "block_1", sanitizeAttachmentID("../block/1"))
	assert.Equal(t, "image", sanitizeAttachmentID("///"))

	state := NewFlowContextState()
	for i := 0; i < maxFlowAttachments; i++ {
		require.NoError(t, state.StoreAttachmentChecked(fmt.Sprintf("img_%d.png", i), []byte("ok")))
	}
	err := state.StoreAttachmentChecked("img_overflow.png", []byte("ok"))
	require.Error(t, err)
}
