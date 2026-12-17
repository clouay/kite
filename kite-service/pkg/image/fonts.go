package image

import (
	"embed"
	"fmt"
	"strings"
	"sync"

	"github.com/golang/freetype/truetype"
	"golang.org/x/image/font/gofont/gobold"
	"golang.org/x/image/font/gofont/goregular"
)

//go:embed fonts/*.ttf
var embeddedFonts embed.FS

var (
	fontOnce    sync.Once
	fontRegular *truetype.Font
	fontBold    *truetype.Font

	parsedFontsLock sync.RWMutex
	parsedFonts     = make(map[string]*truetype.Font)

	fallbackFontsLock    sync.RWMutex
	fallbackFontsRegular []*truetype.Font
	fallbackFontsBold    []*truetype.Font
)

func tryLoadEmbeddedFont(filename string) *truetype.Font {
	if filename == "" {
		return nil
	}
	data, err := embeddedFonts.ReadFile("fonts/" + filename)
	if err != nil || len(data) == 0 {
		return nil
	}
	f, err := truetype.Parse(data)
	if err != nil {
		return nil
	}
	return f
}

func loadEmbeddedByBase(base string, bold bool) *truetype.Font {
	if bold {
		if f := tryLoadEmbeddedFont(base + "-700.ttf"); f != nil {
			return f
		}
	}
	return tryLoadEmbeddedFont(base + "-400.ttf")
}

func resolveFontBase(family string) (base string, allowBold bool) {
	famLower := strings.ToLower(strings.TrimSpace(family))
	switch {
	case strings.Contains(famLower, "bebas"):
		return "BebasNeue", false
	case strings.Contains(famLower, "impact"):
		return "Oswald", true
	case strings.Contains(famLower, "press start"):
		return "PressStart2P", false
	case strings.Contains(famLower, "orbitron"):
		return "Orbitron", true
	case strings.Contains(famLower, "comic"):
		return "ComicNeue", true
	case strings.Contains(famLower, "playfair"):
		return "PlayfairDisplay", true
	case strings.Contains(famLower, "merriweather"):
		return "Merriweather", true
	case strings.Contains(famLower, "fira"):
		return "FiraCode", true
	case strings.Contains(famLower, "jetbrains"):
		return "JetBrainsMono", true
	case strings.Contains(famLower, "oswald"):
		return "Oswald", true
	case strings.Contains(famLower, "montserrat"):
		return "Montserrat", true
	case strings.Contains(famLower, "poppins"):
		return "Poppins", true
	case strings.Contains(famLower, "roboto"):
		return "Roboto", true
	case strings.Contains(famLower, "serif") || strings.Contains(famLower, "times"):
		return "Merriweather", true
	case strings.Contains(famLower, "mono") || strings.Contains(famLower, "consolas") || strings.Contains(famLower, "courier"):
		return "JetBrainsMono", true
	default:
		return "Inter", true
	}
}

func initFonts() {
	fontOnce.Do(func() {
		var err error
		fontRegular = loadEmbeddedByBase("Inter", false)
		if fontRegular == nil {
			fontRegular, err = truetype.Parse(goregular.TTF)
			if err != nil {
				panic(fmt.Sprintf("failed to parse regular font: %v", err))
			}
		}

		fontBold = loadEmbeddedByBase("Inter", true)
		if fontBold == nil {
			fontBold, err = truetype.Parse(gobold.TTF)
			if err != nil {
				panic(fmt.Sprintf("failed to parse bold font: %v", err))
			}
		}

		parsedFontsLock.Lock()
		parsedFonts["Inter-false"] = fontRegular
		parsedFonts["Inter-true"] = fontBold
		parsedFontsLock.Unlock()

		fallbackFontsLock.Lock()
		fallbackFontsRegular = []*truetype.Font{fontRegular}
		fallbackFontsBold = []*truetype.Font{fontBold, fontRegular}
		fallbackFontsLock.Unlock()
	})
}

func loadFont(family string, bold bool, _ bool) *truetype.Font {
	initFonts()
	base, allowBold := resolveFontBase(family)
	useBold := bold && allowBold
	cacheKey := fmt.Sprintf("%s-%t", base, useBold)

	parsedFontsLock.RLock()
	cached, ok := parsedFonts[cacheKey]
	parsedFontsLock.RUnlock()
	if ok {
		return cached
	}

	foundFont := loadEmbeddedByBase(base, useBold)
	if foundFont == nil {
		if useBold {
			foundFont = fontBold
		} else {
			foundFont = fontRegular
		}
	}

	parsedFontsLock.Lock()
	parsedFonts[cacheKey] = foundFont
	parsedFontsLock.Unlock()

	return foundFont
}
