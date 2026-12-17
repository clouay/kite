package image

import (
	"context"
	"encoding/base64"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"time"

	"github.com/kitecloud/kite/kite-service/internal/api/handler"
	"github.com/kitecloud/kite/kite-service/internal/api/wire"
	"github.com/kitecloud/kite/kite-service/internal/model"
	"github.com/kitecloud/kite/kite-service/internal/store"
	"github.com/kitecloud/kite/kite-service/internal/util"
	pkgimage "github.com/kitecloud/kite/kite-service/pkg/image"
	"gopkg.in/guregu/null.v4"
)

// MaxImageTemplatesPerApp bounds how many image templates an app can have.
const MaxImageTemplatesPerApp = 50

const previewRenderTimeout = 10 * time.Second

// MaxImageTemplatesForFeatures returns the image template cap for an app.
// Currently a fixed cap across all plans; replace with a plan feature lookup
// if per-plan limits are added later.
func MaxImageTemplatesForFeatures(_ model.Features) int {
	return MaxImageTemplatesPerApp
}

type ImageHandler struct {
	imageStore store.ImageTemplateStore
	httpClient *http.Client
}

func NewImageHandler(imageStore store.ImageTemplateStore, httpClient *http.Client) *ImageHandler {
	return &ImageHandler{
		imageStore: imageStore,
		httpClient: httpClient,
	}
}

func errUnknownImage() error {
	return handler.ErrNotFound("unknown_image", "Image template not found")
}

func (h *ImageHandler) HandleImageTemplateList(c *handler.Context) (*wire.ImageTemplateListResponse, error) {
	templates, err := h.imageStore.ImageTemplatesByApp(c.Context(), c.App.ID)
	if err != nil {
		return nil, fmt.Errorf("failed to get image templates: %w", err)
	}

	res := make([]*wire.ImageTemplate, len(templates))
	for i, tmpl := range templates {
		res[i] = wire.ImageTemplateToWire(tmpl)
	}

	return &res, nil
}

func (h *ImageHandler) HandleImageTemplateGet(c *handler.Context) (*wire.ImageTemplateGetResponse, error) {
	return wire.ImageTemplateToWire(c.ImageTemplate), nil
}

func (h *ImageHandler) HandleImageTemplateCreate(c *handler.Context, req wire.ImageTemplateCreateRequest) (*wire.ImageTemplateCreateResponse, error) {
	prepared, err := h.PrepareImport(c, []wire.ImageTemplateCreateRequest{req})
	if err != nil {
		return nil, err
	}

	tmpl, err := h.imageStore.CreateImageTemplate(c.Context(), prepared[0])
	if err != nil {
		return nil, fmt.Errorf("failed to create image template: %w", err)
	}

	return wire.ImageTemplateToWire(tmpl), nil
}

// PrepareImport checks the image template limit and returns templates ready to save.
func (h *ImageHandler) PrepareImport(c *handler.Context, reqs []wire.ImageTemplateCreateRequest) ([]*model.ImageTemplate, error) {
	if len(reqs) == 0 {
		return nil, nil
	}

	limit := MaxImageTemplatesForFeatures(c.Features)
	if h.imageStore != nil {
		count, err := h.imageStore.CountImageTemplatesByApp(c.Context(), c.App.ID)
		if err != nil {
			return nil, fmt.Errorf("failed to count image templates: %w", err)
		}
		if count+len(reqs) > limit {
			return nil, handler.ErrBadRequest("resource_limit", fmt.Sprintf("maximum number of image templates (%d) reached", limit))
		}
	}

	now := time.Now().UTC()
	templates := make([]*model.ImageTemplate, len(reqs))
	for i, req := range reqs {
		width, height := pkgimage.ClampDimensions(req.Width, req.Height)
		templates[i] = &model.ImageTemplate{
			ID:            util.UniqueID(),
			AppID:         c.App.ID,
			Name:          req.Name,
			Description:   req.Description,
			CreatorUserID: null.StringFrom(c.Session.UserID),
			Width:         width,
			Height:        height,
			Format:        normalizeFormat(req.Format),
			Data:          req.Data,
			SampleData:    req.SampleData,
			CreatedAt:     now,
			UpdatedAt:     now,
		}
	}
	return templates, nil
}

func (h *ImageHandler) HandleImageTemplateUpdate(c *handler.Context, req wire.ImageTemplateUpdateRequest) (*wire.ImageTemplateUpdateResponse, error) {
	width, height := pkgimage.ClampDimensions(req.Width, req.Height)

	change := c.ItemChange(req.EditorSession)
	change.BaseVersion = req.BaseVersion
	tmpl, err := h.imageStore.UpdateImageTemplate(c.Context(), &model.ImageTemplate{
		ID:          c.ImageTemplate.ID,
		AppID:       c.App.ID,
		Name:        req.Name,
		Description: req.Description,
		Width:       width,
		Height:      height,
		Format:      normalizeFormat(req.Format),
		Data:        req.Data,
		SampleData:  req.SampleData,
		UpdatedAt:   time.Now().UTC(),
	}, change)
	if err != nil {
		if errors.Is(err, store.ErrNotFound) {
			return nil, errUnknownImage()
		}
		if errors.Is(err, store.ErrOutdated) {
			return nil, handler.ErrItemOutdated()
		}
		return nil, fmt.Errorf("failed to update image template: %w", err)
	}

	return wire.ImageTemplateToWire(tmpl), nil
}

func (h *ImageHandler) HandleImageTemplateDelete(c *handler.Context) (*wire.ImageTemplateDeleteResponse, error) {
	if err := h.imageStore.DeleteImageTemplate(c.Context(), c.App.ID, c.ImageTemplate.ID, c.Session.UserID); err != nil {
		if errors.Is(err, store.ErrNotFound) {
			return nil, errUnknownImage()
		}
		return nil, fmt.Errorf("failed to delete image template: %w", err)
	}
	return &wire.ImageTemplateDeleteResponse{}, nil
}

func (h *ImageHandler) HandleImageTemplateRenderPreview(c *handler.Context, req wire.ImageTemplateRenderPreviewRequest) (*wire.ImageTemplateRenderPreviewResponse, error) {
	width, height := pkgimage.ClampDimensions(req.Width, req.Height)

	ctx, cancel := context.WithTimeout(c.Context(), previewRenderTimeout)
	defer cancel()

	imgBytes, ext, err := pkgimage.RenderImageWithOptions(
		ctx,
		width,
		height,
		normalizeFormat(req.Format),
		&req.Data,
		req.SampleData,
		pkgimage.RenderOptions{HTTPClient: h.httpClient},
	)
	if err != nil {
		slog.With("error", err, "app_id", c.App.ID).Warn("Failed to render image template preview")
		return nil, handler.ErrBadRequest("render_failed", "Failed to render image preview")
	}

	mimeType := "image/png"
	if ext == "jpg" {
		mimeType = "image/jpeg"
	}
	dataURL := fmt.Sprintf("data:%s;base64,%s", mimeType, base64.StdEncoding.EncodeToString(imgBytes))

	return &wire.ImageTemplateRenderPreviewResponse{
		DataURL: dataURL,
		Width:   width,
		Height:  height,
		Format:  ext,
	}, nil
}

func (h *ImageHandler) HandleImageExtractColors(c *handler.Context, req wire.ImageExtractColorsRequest) (*wire.ImageExtractColorsResponse, error) {
	ctx, cancel := context.WithTimeout(c.Context(), previewRenderTimeout)
	defer cancel()

	dom, avg, inv, domInv, err := pkgimage.ExtractImageColorsWithClient(ctx, h.httpClient, req.URL)
	if err != nil {
		slog.With("error", err, "app_id", c.App.ID).Warn("Failed to extract image colors")
		return nil, handler.ErrBadRequest("extract_colors_failed", "Failed to load image from URL")
	}
	return &wire.ImageExtractColorsResponse{
		Dominant:        dom,
		Average:         avg,
		Inverse:         inv,
		DominantInverse: domInv,
	}, nil
}

func normalizeFormat(format string) string {
	if format == "jpg" || format == "jpeg" {
		return "jpeg"
	}
	return "png"
}
