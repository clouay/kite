package image

import (
	"embed"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"sync"

	"github.com/golang/freetype/truetype"
	"golang.org/x/image/font/gofont/gobold"
	"golang.org/x/image/font/gofont/gobolditalic"
	"golang.org/x/image/font/gofont/goitalic"
	"golang.org/x/image/font/gofont/gomono"
	"golang.org/x/image/font/gofont/gomonobold"
	"golang.org/x/image/font/gofont/goregular"
)

//go:embed fonts/*.ttf
var embeddedFonts embed.FS

var (
	fontOnce       sync.Once
	fontRegular    *truetype.Font
	fontBold       *truetype.Font
	fontItalic     *truetype.Font
	fontBoldItalic *truetype.Font
	fontMono       *truetype.Font
	fontMonoBold   *truetype.Font

	parsedFontsLock sync.RWMutex
	parsedFonts     = make(map[string]*truetype.Font)

	fallbackFontsLock    sync.RWMutex
	fallbackFontsRegular []*truetype.Font
	fallbackFontsBold    []*truetype.Font
)

// tryLoadEmbeddedFont reads and parses a TTF font from the embedded fonts FS.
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

// tryLoadTTFFiles attempts to read and parse the first available TTF font from a slice of paths.
func tryLoadTTFFiles(paths []string) *truetype.Font {
	for _, p := range paths {
		if p == "" {
			continue
		}
		data, err := os.ReadFile(p)
		if err == nil && len(data) > 0 {
			if f, err := truetype.Parse(data); err == nil {
				return f
			}
		}
	}
	return nil
}

// getFontSearchDirs returns optional external directories for finding additional/system font files.
func getFontSearchDirs() []string {
	var dirs []string
	if customDir := strings.TrimSpace(os.Getenv("KITE_FONTS_DIR")); customDir != "" {
		dirs = append(dirs, customDir)
	}
	dirs = append(dirs,
		filepath.Join("pkg", "image", "fonts"),
		filepath.Join("..", "kite-service", "pkg", "image", "fonts"),
		filepath.Join("fonts"),
		`C:\Windows\Fonts`,
		`/usr/share/fonts/truetype`,
		`/usr/share/fonts/truetype/dejavu`,
		`/usr/share/fonts/opentype/noto`,
		`/usr/share/fonts/truetype/noto`,
	)
	return dirs
}

// getFontCandidates generates prioritized external file path candidates for a given font base name and weight.
func getFontCandidates(fontBaseName string, bold bool) []string {
	weightName := "400"
	if bold {
		weightName = "700"
	}
	primary := fmt.Sprintf("%s-%s.ttf", fontBaseName, weightName)
	fallback := fmt.Sprintf("%s-400.ttf", fontBaseName)

	dirs := getFontSearchDirs()
	var res []string
	for _, d := range dirs {
		res = append(res, filepath.Join(d, primary))
		if bold {
			res = append(res, filepath.Join(d, fallback))
		}
		res = append(res, filepath.Join(d, fmt.Sprintf("%s.ttf", fontBaseName)))
	}
	return res
}

// loadFontByBase loads from embedded fonts first, then optional external directories.
func loadFontByBase(fontBaseName string, bold bool, extraPaths ...string) *truetype.Font {
	var embeddedNames []string
	if bold {
		embeddedNames = append(embeddedNames,
			fmt.Sprintf("%s-700.ttf", fontBaseName),
			fmt.Sprintf("%s-600.ttf", fontBaseName),
			fmt.Sprintf("%s-400.ttf", fontBaseName),
			fmt.Sprintf("%s.ttf", fontBaseName),
		)
	} else {
		embeddedNames = append(embeddedNames,
			fmt.Sprintf("%s-400.ttf", fontBaseName),
			fmt.Sprintf("%s-500.ttf", fontBaseName),
			fmt.Sprintf("%s.ttf", fontBaseName),
		)
	}
	for _, name := range embeddedNames {
		if f := tryLoadEmbeddedFont(name); f != nil {
			return f
		}
	}
	candidates := append(getFontCandidates(fontBaseName, bold), extraPaths...)
	return tryLoadTTFFiles(candidates)
}

// initFonts performs one-time initialization of core fallback fonts and built-in fonts.
func initFonts() {
	fontOnce.Do(func() {
		var err error
		fontRegular = loadFontByBase("Inter", false,
			filepath.Join("..", "kite-web", "src", "lib", "og", "Inter-Regular.ttf"),
			filepath.Join("kite-web", "src", "lib", "og", "Inter-Regular.ttf"),
			`/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf`,
			`C:\Windows\Fonts\segoeui.ttf`,
			`C:\Windows\Fonts\arial.ttf`,
		)
		if fontRegular == nil {
			fontRegular, err = truetype.Parse(goregular.TTF)
			if err != nil {
				panic(fmt.Sprintf("failed to parse regular font: %v", err))
			}
		}

		fontBold = loadFontByBase("Inter", true,
			filepath.Join("..", "kite-web", "src", "lib", "og", "Inter-Bold.ttf"),
			filepath.Join("kite-web", "src", "lib", "og", "Inter-Bold.ttf"),
			`/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf`,
			`C:\Windows\Fonts\segoeuib.ttf`,
			`C:\Windows\Fonts\arialbd.ttf`,
		)
		if fontBold == nil {
			fontBold, err = truetype.Parse(gobold.TTF)
			if err != nil {
				panic(fmt.Sprintf("failed to parse bold font: %v", err))
			}
		}

		fontItalic, _ = truetype.Parse(goitalic.TTF)
		fontBoldItalic, _ = truetype.Parse(gobolditalic.TTF)
		fontMono, _ = truetype.Parse(gomono.TTF)
		fontMonoBold, _ = truetype.Parse(gomonobold.TTF)

		loadGlobalFallbackFonts()
	})
}

// loadGlobalFallbackFonts initializes the embedded open-source script/symbol/emoji fallbacks
// plus optional external/system CJK fallbacks when installed on the host.
func loadGlobalFallbackFonts() {
	fallbackFontNames := []struct {
		name       string
		allowBold  bool
		extraPaths []string
	}{
		// Optional external/system CJK fallbacks (when KITE_FONTS_DIR or OS fonts provide them)
		{name: "NotoSansJP", allowBold: true},
		{name: "NotoSansSC", allowBold: false},
		{name: "NotoSansKR", allowBold: false},

		// Embedded Indic & Regional Scripts
		{name: "NotoSansBengali", allowBold: false},
		{name: "NotoSansDevanagari", allowBold: false},
		{name: "NotoSansOriya", allowBold: false},
		{name: "NotoSansGurmukhi", allowBold: false},
		{name: "NotoSansTelugu", allowBold: false},
		{name: "NotoSansTamil", allowBold: false},
		{
			name:       "NotoSansGeorgian",
			allowBold:  false,
			extraPaths: []string{`C:\Windows\Fonts\sylfaen.ttf`},
		},

		// Embedded Middle Eastern & Southeast Asian Scripts
		{name: "NotoSansArabic", allowBold: false},
		{name: "NotoSansHebrew", allowBold: false},
		{name: "NotoSansThai", allowBold: false},

		// Embedded Symbols, Math & Monochrome Emoji
		{name: "NotoSansSymbols", allowBold: false},
		{name: "NotoSansSymbols2", allowBold: false},
		{name: "NotoSansMath", allowBold: false},
		{name: "NotoEmoji", allowBold: false},

		// Optional external/OS system fallbacks
		{
			name:      "SystemFallback",
			allowBold: false,
			extraPaths: []string{
				`/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf`,
				`C:\Windows\Fonts\segoeui.ttf`,
			},
		},
	}

	fallbackFontsLock.Lock()
	defer fallbackFontsLock.Unlock()

	fallbackFontsRegular = nil
	fallbackFontsBold = nil

	for _, spec := range fallbackFontNames {
		if f := loadFontByBase(spec.name, false, spec.extraPaths...); f != nil {
			fallbackFontsRegular = append(fallbackFontsRegular, f)
			if spec.allowBold {
				if fb := loadFontByBase(spec.name, true, spec.extraPaths...); fb != nil {
					fallbackFontsBold = append(fallbackFontsBold, fb)
				} else {
					fallbackFontsBold = append(fallbackFontsBold, f)
				}
			} else {
				fallbackFontsBold = append(fallbackFontsBold, f)
			}
		}
	}
}

// loadFont loads a primary font by family name, weight, and style, with caching.
func loadFont(family string, bold bool, italic bool) *truetype.Font {
	initFonts()
	famLower := strings.ToLower(strings.TrimSpace(family))
	cacheKey := fmt.Sprintf("%s-%t-%t", famLower, bold, italic)

	parsedFontsLock.RLock()
	cached, ok := parsedFonts[cacheKey]
	parsedFontsLock.RUnlock()
	if ok {
		return cached
	}

	var foundFont *truetype.Font
	switch {
	case strings.Contains(famLower, "bebas"):
		foundFont = loadFontByBase("BebasNeue", bold)
	case strings.Contains(famLower, "impact"):
		// Proprietary Impact-400.ttf removed; fall back cleanly to condensed display fonts
		foundFont = loadFontByBase("Oswald", true)
		if foundFont == nil {
			foundFont = loadFontByBase("BebasNeue", false)
		}
	case strings.Contains(famLower, "press start"):
		foundFont = loadFontByBase("PressStart2P", false)
	case strings.Contains(famLower, "orbitron"):
		foundFont = loadFontByBase("Orbitron", bold)
	case strings.Contains(famLower, "comic"):
		foundFont = loadFontByBase("ComicNeue", bold, `C:\Windows\Fonts\comicbd.ttf`, `C:\Windows\Fonts\comic.ttf`)
	case strings.Contains(famLower, "playfair"):
		foundFont = loadFontByBase("PlayfairDisplay", bold, `C:\Windows\Fonts\timesbd.ttf`, `C:\Windows\Fonts\times.ttf`)
	case strings.Contains(famLower, "merriweather"):
		foundFont = loadFontByBase("Merriweather", bold,
			`/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf`,
			`C:\Windows\Fonts\timesbd.ttf`, `C:\Windows\Fonts\times.ttf`)
	case strings.Contains(famLower, "fira"):
		foundFont = loadFontByBase("FiraCode", bold, `C:\Windows\Fonts\consolab.ttf`, `C:\Windows\Fonts\consola.ttf`)
	case strings.Contains(famLower, "jetbrains"):
		foundFont = loadFontByBase("JetBrainsMono", bold, `C:\Windows\Fonts\consolab.ttf`, `C:\Windows\Fonts\consola.ttf`)
	case strings.Contains(famLower, "oswald"):
		foundFont = loadFontByBase("Oswald", bold)
	case strings.Contains(famLower, "montserrat"):
		foundFont = loadFontByBase("Montserrat", bold)
	case strings.Contains(famLower, "poppins"):
		foundFont = loadFontByBase("Poppins", bold)
	case strings.Contains(famLower, "roboto"):
		foundFont = loadFontByBase("Roboto", bold, `C:\Windows\Fonts\arialbd.ttf`, `C:\Windows\Fonts\arial.ttf`)
	case strings.Contains(famLower, "serif") || strings.Contains(famLower, "times"):
		if bold {
			foundFont = loadFontByBase("Merriweather", true,
				`/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf`,
				`C:\Windows\Fonts\timesbd.ttf`, `C:\Windows\Fonts\times.ttf`)
		} else {
			foundFont = loadFontByBase("Merriweather", false,
				`/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf`,
				`C:\Windows\Fonts\times.ttf`)
		}
	case strings.Contains(famLower, "mono") || strings.Contains(famLower, "consolas") || strings.Contains(famLower, "courier"):
		if bold {
			foundFont = loadFontByBase("JetBrainsMono", true)
			if foundFont == nil {
				foundFont = loadFontByBase("FiraCode", true,
					`/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf`,
					`C:\Windows\Fonts\consolab.ttf`)
			}
		} else {
			foundFont = loadFontByBase("JetBrainsMono", false)
			if foundFont == nil {
				foundFont = loadFontByBase("FiraCode", false,
					`/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf`,
					`C:\Windows\Fonts\consola.ttf`)
			}
		}
	default:
		// Default / Inter / sans-serif
		if bold {
			foundFont = loadFontByBase("Inter", true,
				filepath.Join("..", "kite-web", "src", "lib", "og", "Inter-Bold.ttf"),
				filepath.Join("kite-web", "src", "lib", "og", "Inter-Bold.ttf"),
				`/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf`,
				`C:\Windows\Fonts\segoeuib.ttf`,
				`C:\Windows\Fonts\arialbd.ttf`,
			)
		} else {
			foundFont = loadFontByBase("Inter", false,
				filepath.Join("..", "kite-web", "src", "lib", "og", "Inter-Regular.ttf"),
				filepath.Join("kite-web", "src", "lib", "og", "Inter-Regular.ttf"),
				`/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf`,
				`C:\Windows\Fonts\segoeui.ttf`,
				`C:\Windows\Fonts\arial.ttf`,
			)
		}
	}

	if foundFont == nil {
		if bold && italic && fontBoldItalic != nil {
			foundFont = fontBoldItalic
		} else if bold {
			foundFont = fontBold
		} else if italic && fontItalic != nil {
			foundFont = fontItalic
		} else {
			foundFont = fontRegular
		}
	}

	parsedFontsLock.Lock()
	parsedFonts[cacheKey] = foundFont
	parsedFontsLock.Unlock()

	return foundFont
}
