package wire

import (
	"encoding/json"
	"errors"
	"fmt"
	"net/url"
	"time"

	validation "github.com/go-ozzo/ozzo-validation/v4"
	"github.com/kitecloud/kite/kite-service/internal/model"
	"github.com/kitecloud/kite/kite-service/pkg/image"
	"gopkg.in/guregu/null.v4"
)

// maxImageTemplateDataSize bounds the layers of an image template as JSON, so
// a template can't fill the database with data URIs.
const maxImageTemplateDataSize = 1024 * 1024

var imageFormatRule = validation.In("", "png", "jpeg", "jpg")

var imageDimensionRule = validation.By(func(value any) error {
	dim, ok := value.(int)
	if !ok || dim == 0 {
		return nil
	}
	if dim < image.MinDimension || dim > image.MaxDimension {
		return fmt.Errorf("must be between %d and %d", image.MinDimension, image.MaxDimension)
	}
	return nil
})

var imageURLRule = validation.By(func(value any) error {
	raw, ok := value.(string)
	if !ok || raw == "" {
		return nil
	}
	u, err := url.ParseRequestURI(raw)
	if err != nil || (u.Scheme != "http" && u.Scheme != "https") || u.Host == "" {
		return errors.New("must be a valid http or https URL")
	}
	return nil
})

var imageDataSizeRule = validation.By(func(value any) error {
	raw, err := json.Marshal(value)
	if err != nil {
		return err
	}
	if len(raw) > maxImageTemplateDataSize {
		return errors.New("must be at most 1 MB")
	}
	return nil
})

var imageLayersRule = validation.By(func(value any) error {
	if data, ok := value.(image.ImageData); ok && len(data.Layers) > image.MaxLayers {
		return fmt.Errorf("must have at most %d layers", image.MaxLayers)
	}
	return nil
})

type ImageTemplate struct {
	ID              string          `json:"id"`
	AppID           string          `json:"app_id"`
	Name            string          `json:"name"`
	Description     null.String     `json:"description"`
	CreatorUserID   null.String     `json:"creator_user_id"`
	BundleInstallID null.String     `json:"bundle_install_id"`
	Width           int             `json:"width"`
	Height          int             `json:"height"`
	Format          string          `json:"format"`
	Data            image.ImageData `json:"data"`
	SampleData      map[string]any  `json:"sample_data"`
	CreatedAt       time.Time       `json:"created_at"`
	UpdatedAt       time.Time       `json:"updated_at"`
	// Version identifies the content, see BaseVersion of the update request.
	Version string `json:"version"`
}

type ImageTemplateListResponse = []*ImageTemplate

type ImageTemplateGetResponse = ImageTemplate

type ImageTemplateCreateRequest struct {
	Name        string          `json:"name"`
	Description null.String     `json:"description"`
	Width       int             `json:"width"`
	Height      int             `json:"height"`
	Format      string          `json:"format"`
	Data        image.ImageData `json:"data"`
	SampleData  map[string]any  `json:"sample_data"`
}

func (req ImageTemplateCreateRequest) Validate() error {
	return validation.ValidateStruct(&req,
		validation.Field(&req.Name, validation.Required, validation.Length(1, 100)),
		validation.Field(&req.Description, validation.Length(0, 255)),
		validation.Field(&req.Width, imageDimensionRule),
		validation.Field(&req.Height, imageDimensionRule),
		validation.Field(&req.Format, imageFormatRule),
		validation.Field(&req.Data, imageLayersRule, imageDataSizeRule),
		validation.Field(&req.SampleData, imageDataSizeRule),
	)
}

type ImageTemplateCreateResponse = ImageTemplate

type ImageTemplateUpdateRequest struct {
	Name          string          `json:"name"`
	Description   null.String     `json:"description"`
	Width         int             `json:"width"`
	Height        int             `json:"height"`
	Format        string          `json:"format"`
	Data          image.ImageData `json:"data"`
	SampleData    map[string]any  `json:"sample_data"`
	EditorSession string          `json:"editor_session,omitempty"`
	BaseVersion   string          `json:"base_version,omitempty"`
}

func (req ImageTemplateUpdateRequest) Validate() error {
	return validation.ValidateStruct(&req,
		validation.Field(&req.Name, validation.Required, validation.Length(1, 100)),
		validation.Field(&req.Description, validation.Length(0, 255)),
		validation.Field(&req.Width, imageDimensionRule),
		validation.Field(&req.Height, imageDimensionRule),
		validation.Field(&req.Format, imageFormatRule),
		validation.Field(&req.Data, imageLayersRule, imageDataSizeRule),
		validation.Field(&req.SampleData, imageDataSizeRule),
		validation.Field(&req.EditorSession, editorSessionLength),
	)
}

type ImageTemplateUpdateResponse = ImageTemplate

type ImageTemplateDeleteResponse = Empty

type ImageTemplateRenderPreviewRequest struct {
	Width      int             `json:"width"`
	Height     int             `json:"height"`
	Format     string          `json:"format"`
	Data       image.ImageData `json:"data"`
	SampleData map[string]any  `json:"sample_data"`
}

func (req ImageTemplateRenderPreviewRequest) Validate() error {
	return validation.ValidateStruct(&req,
		validation.Field(&req.Width, imageDimensionRule),
		validation.Field(&req.Height, imageDimensionRule),
		validation.Field(&req.Format, imageFormatRule),
		validation.Field(&req.Data, imageLayersRule, imageDataSizeRule),
		validation.Field(&req.SampleData, imageDataSizeRule),
	)
}

type ImageTemplateRenderPreviewResponse struct {
	DataURL string `json:"data_url"`
	Width   int    `json:"width"`
	Height  int    `json:"height"`
	Format  string `json:"format"`
}

type ImageExtractColorsRequest struct {
	URL string `json:"url"`
}

func (req ImageExtractColorsRequest) Validate() error {
	return validation.ValidateStruct(&req,
		validation.Field(&req.URL, validation.Required, validation.Length(1, 2048), imageURLRule),
	)
}

type ImageExtractColorsResponse struct {
	Dominant        string `json:"dominant"`
	Average         string `json:"average"`
	Inverse         string `json:"inverse"`
	DominantInverse string `json:"dominant_inverse"`
}

func ImageTemplateToWire(t *model.ImageTemplate) *ImageTemplate {
	if t == nil {
		return nil
	}
	return &ImageTemplate{
		ID:              t.ID,
		AppID:           t.AppID,
		Name:            t.Name,
		Description:     t.Description,
		CreatorUserID:   t.CreatorUserID,
		BundleInstallID: t.BundleInstallID,
		Width:           t.Width,
		Height:          t.Height,
		Format:          t.Format,
		Data:            t.Data,
		SampleData:      t.SampleData,
		CreatedAt:       t.CreatedAt,
		UpdatedAt:       t.UpdatedAt,
		Version:         t.ContentVersion,
	}
}
