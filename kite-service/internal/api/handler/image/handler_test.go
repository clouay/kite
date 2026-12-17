package image

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/kitecloud/kite/kite-service/internal/api/handler"
	"github.com/kitecloud/kite/kite-service/internal/api/wire"
	"github.com/kitecloud/kite/kite-service/internal/model"
	"github.com/kitecloud/kite/kite-service/internal/store"
	pkgimage "github.com/kitecloud/kite/kite-service/pkg/image"
	"gopkg.in/guregu/null.v4"
)

type memoryImageStore struct {
	templates map[string]*model.ImageTemplate
	countErr  error
}

func (m *memoryImageStore) ImageTemplatesByApp(ctx context.Context, appID string) ([]*model.ImageTemplate, error) {
	var out []*model.ImageTemplate
	for _, tmpl := range m.templates {
		if tmpl.AppID == appID {
			out = append(out, tmpl)
		}
	}
	return out, nil
}

func (m *memoryImageStore) CountImageTemplatesByApp(ctx context.Context, appID string) (int, error) {
	if m.countErr != nil {
		return 0, m.countErr
	}
	count := 0
	for _, tmpl := range m.templates {
		if tmpl.AppID == appID {
			count++
		}
	}
	return count, nil
}

func (m *memoryImageStore) ImageTemplate(ctx context.Context, appID, id string) (*model.ImageTemplate, error) {
	tmpl, ok := m.templates[id]
	if !ok || tmpl.AppID != appID {
		return nil, store.ErrNotFound
	}
	return tmpl, nil
}

func (m *memoryImageStore) CreateImageTemplate(ctx context.Context, tmpl *model.ImageTemplate) (*model.ImageTemplate, error) {
	m.templates[tmpl.ID] = tmpl
	return tmpl, nil
}

func (m *memoryImageStore) UpdateImageTemplate(ctx context.Context, tmpl *model.ImageTemplate, _ store.ItemChange) (*model.ImageTemplate, error) {
	m.templates[tmpl.ID] = tmpl
	return tmpl, nil
}

func (m *memoryImageStore) DeleteImageTemplate(ctx context.Context, appID, id, _ string) error {
	delete(m.templates, id)
	return nil
}

func callImageHandler(t *testing.T, fn handler.HandlerFunc, body any) (int, map[string]any) {
	t.Helper()
	srv := handler.APIHandler(func(c *handler.Context) error {
		c.App = &model.App{ID: "app_1"}
		c.Session = &model.Session{UserID: "user_1"}
		return fn(c)
	})
	raw, err := json.Marshal(body)
	if err != nil {
		t.Fatalf("marshal body: %v", err)
	}
	req := httptest.NewRequest(http.MethodPost, "/", strings.NewReader(string(raw)))
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()
	srv.ServeHTTP(rec, req)

	var parsed map[string]any
	if err := json.Unmarshal(rec.Body.Bytes(), &parsed); err != nil {
		t.Fatalf("unmarshal response (%d): %v", rec.Code, err)
	}
	return rec.Code, parsed
}

func TestHandleImageTemplateCreateLimit(t *testing.T) {
	imStore := &memoryImageStore{templates: make(map[string]*model.ImageTemplate)}
	for i := 0; i < MaxImageTemplatesPerApp; i++ {
		id := string(rune('a'+i%26)) + string(rune('0'+i/26))
		imStore.templates[id] = &model.ImageTemplate{ID: id, AppID: "app_1"}
	}

	h := NewImageHandler(imStore, nil)
	code, res := callImageHandler(t, handler.TypedWithBody(h.HandleImageTemplateCreate), wire.ImageTemplateCreateRequest{
		Name:   "Over Cap",
		Width:  800,
		Height: 400,
		Format: "png",
		Data:   pkgimage.ImageData{Layers: []pkgimage.Layer{}},
	})
	if code != http.StatusBadRequest {
		t.Fatalf("expected 400 when limit reached, got %d (%v)", code, res)
	}
	errObj, _ := res["error"].(map[string]any)
	if errObj["code"] != "resource_limit" {
		t.Fatalf("expected error code resource_limit, got %v", errObj["code"])
	}

	delete(imStore.templates, "a0")
	code, res = callImageHandler(t, handler.TypedWithBody(h.HandleImageTemplateCreate), wire.ImageTemplateCreateRequest{
		Name:        "Allowed",
		Description: null.StringFrom("ok"),
		Width:       400,
		Height:      200,
		Format:      "png",
		Data:        pkgimage.ImageData{Layers: []pkgimage.Layer{}},
	})
	if code != http.StatusOK {
		t.Fatalf("expected 200 under limit, got %d (%v)", code, res)
	}
}

func TestHandleImageTemplateRenderPreview(t *testing.T) {
	h := NewImageHandler(&memoryImageStore{templates: map[string]*model.ImageTemplate{}}, nil)
	code, res := callImageHandler(t, handler.TypedWithBody(h.HandleImageTemplateRenderPreview), wire.ImageTemplateRenderPreviewRequest{
		Width:  200,
		Height: 100,
		Format: "png",
		Data: pkgimage.ImageData{
			Layers: []pkgimage.Layer{
				{
					ID:      "bg",
					Type:    pkgimage.LayerTypeBackground,
					Visible: true,
					X:       0, Y: 0, Width: 200, Height: 100,
					Color: "#1e1f22",
				},
			},
		},
	})
	if code != http.StatusOK {
		t.Fatalf("expected 200 preview response, got %d (%v)", code, res)
	}
	dataObj, _ := res["data"].(map[string]any)
	dataURL, _ := dataObj["data_url"].(string)
	if !strings.HasPrefix(dataURL, "data:image/png;base64,") {
		t.Fatalf("expected PNG data URL, got %q", dataURL)
	}
}

func TestHandleImageExtractColorsErrorReturns400(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusNotFound)
	}))
	defer srv.Close()

	h := NewImageHandler(&memoryImageStore{templates: map[string]*model.ImageTemplate{}}, srv.Client())
	code, res := callImageHandler(t, handler.TypedWithBody(h.HandleImageExtractColors), wire.ImageExtractColorsRequest{
		URL: srv.URL + "/missing.png",
	})
	if code != http.StatusBadRequest {
		t.Fatalf("expected 400 when color extraction fails, got %d (%v)", code, res)
	}
	errObj, _ := res["error"].(map[string]any)
	if errObj["code"] != "extract_colors_failed" {
		t.Fatalf("expected extract_colors_failed, got %v", errObj["code"])
	}
}
