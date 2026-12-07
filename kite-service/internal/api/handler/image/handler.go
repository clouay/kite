package image

import (
	"encoding/base64"
	"errors"
	"fmt"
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

type ImageHandler struct {
	imageStore store.ImageTemplateStore
}

func NewImageHandler(imageStore store.ImageTemplateStore) *ImageHandler {
	return &ImageHandler{
		imageStore: imageStore,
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
	tmpl, err := h.imageStore.ImageTemplate(c.Context(), c.App.ID, c.Param("imageID"))
	if err != nil {
		if errors.Is(err, store.ErrNotFound) {
			return nil, errUnknownImage()
		}
		return nil, fmt.Errorf("failed to get image template: %w", err)
	}
	return wire.ImageTemplateToWire(tmpl), nil
}

func (h *ImageHandler) HandleImageTemplateCreate(c *handler.Context, req wire.ImageTemplateCreateRequest) (*wire.ImageTemplateCreateResponse, error) {
	count, err := h.imageStore.CountImageTemplatesByApp(c.Context(), c.App.ID)
	if err != nil {
		return nil, fmt.Errorf("failed to count image templates: %w", err)
	}
	if count >= MaxImageTemplatesPerApp {
		return nil, handler.ErrBadRequest("resource_limit", fmt.Sprintf("maximum number of image templates (%d) reached", MaxImageTemplatesPerApp))
	}

	width, height := pkgimage.ClampDimensions(req.Width, req.Height)

	var creatorID null.String
	if c.Session != nil && c.Session.UserID != "" {
		creatorID = null.StringFrom(c.Session.UserID)
	}

	now := time.Now().UTC()
	tmpl, err := h.imageStore.CreateImageTemplate(c.Context(), &model.ImageTemplate{
		ID:            util.UniqueID(),
		AppID:         c.App.ID,
		Name:          req.Name,
		Description:   req.Description,
		CreatorUserID: creatorID,
		Width:         width,
		Height:        height,
		Format:        normalizeFormat(req.Format),
		Data:          req.Data,
		SampleData:    req.SampleData,
		CreatedAt:     now,
		UpdatedAt:     now,
	})
	if err != nil {
		return nil, fmt.Errorf("failed to create image template: %w", err)
	}

	return wire.ImageTemplateToWire(tmpl), nil
}

func (h *ImageHandler) HandleImageTemplateUpdate(c *handler.Context, req wire.ImageTemplateUpdateRequest) (*wire.ImageTemplateUpdateResponse, error) {
	width, height := pkgimage.ClampDimensions(req.Width, req.Height)

	tmpl, err := h.imageStore.UpdateImageTemplate(c.Context(), &model.ImageTemplate{
		ID:          c.Param("imageID"),
		AppID:       c.App.ID,
		Name:        req.Name,
		Description: req.Description,
		Width:       width,
		Height:      height,
		Format:      normalizeFormat(req.Format),
		Data:        req.Data,
		SampleData:  req.SampleData,
		UpdatedAt:   time.Now().UTC(),
	})
	if err != nil {
		if errors.Is(err, store.ErrNotFound) {
			return nil, errUnknownImage()
		}
		return nil, fmt.Errorf("failed to update image template: %w", err)
	}

	return wire.ImageTemplateToWire(tmpl), nil
}

func (h *ImageHandler) HandleImageTemplateDelete(c *handler.Context) (*wire.ImageTemplateDeleteResponse, error) {
	if err := h.imageStore.DeleteImageTemplate(c.Context(), c.App.ID, c.Param("imageID")); err != nil {
		if errors.Is(err, store.ErrNotFound) {
			return nil, errUnknownImage()
		}
		return nil, fmt.Errorf("failed to delete image template: %w", err)
	}
	return &wire.ImageTemplateDeleteResponse{}, nil
}

func (h *ImageHandler) HandleImageTemplateRenderPreview(c *handler.Context, req wire.ImageTemplateRenderPreviewRequest) (*wire.ImageTemplateRenderPreviewResponse, error) {
	width, height := pkgimage.ClampDimensions(req.Width, req.Height)

	imgBytes, ext, err := pkgimage.RenderImageContext(c.Context(), width, height, normalizeFormat(req.Format), &req.Data, req.SampleData)
	if err != nil {
		return nil, fmt.Errorf("failed to render preview: %w", err)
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
	dom, avg, inv, domInv := pkgimage.ExtractImageColors(c.Context(), req.URL)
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
