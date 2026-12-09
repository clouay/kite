import { OnboardingCategory, OnboardingSection } from "./types";

export const ONBOARDING_CATEGORIES: OnboardingCategory[] = [
  {
    id: "basics",
    title: "Basics & workspace",
    docIndexPath: "/image-generation/basics/overview",
  },
  {
    id: "layer-fundamentals",
    title: "Layers & layout",
    docIndexPath: "/image-generation/layer-fundamentals/layer-stack-and-ordering",
  },
  {
    id: "layers",
    title: "Layer types",
    docIndexPath: "/image-generation/layers/background-layer",
  },
  {
    id: "controls",
    title: "Colors & effects",
    docIndexPath: "/image-generation/controls/fill-and-gradient-controls",
  },
  {
    id: "placeholders",
    title: "Dynamic placeholders",
    docIndexPath: "/image-generation/placeholders/placeholder-syntax",
  },
  {
    id: "flows",
    title: "Flows & preview",
    docIndexPath: "/image-generation/flows/generate-image-block",
  },
];

export const ONBOARDING_SECTIONS: OnboardingSection[] = [
  // =========================================================================
  // BASICS & WORKSPACE (6)
  // =========================================================================
  {
    id: "overview",
    categoryId: "basics",
    inBasic: true,
    title: "Canvas workspace",
    docPath: "/image-generation/basics/overview",
    body: "Drag, resize, and rotate layers directly on the canvas to design your image. Click Save Changes in the top bar whenever you want to keep your edits.",
    details: "Up to 60 layers per template",
    target: {
      selector: "canvas-viewport",
      preferredSide: "left",
    },
  },
  {
    id: "canvas-dimensions",
    categoryId: "basics",
    inBasic: true,
    title: "Canvas size and corner radius",
    docPath: "/image-generation/basics/canvas-dimensions",
    body: "Pick a standard Discord size preset or enter exact width, height, and outer corner rounding in pixels.",
    details: "16 to 2560 px (default 800 x 400)",
    target: {
      selector: "canvas-dimensions",
      selectCanvas: true,
      preferredSide: "right",
    },
  },
  {
    id: "sample-preview-data",
    categoryId: "basics",
    inBasic: true,
    title: "Sample preview data",
    docPath: "/image-generation/basics/sample-preview-data",
    body: "Every placeholder you add to a layer shows up here so you can test realistic text, numbers, and leaderboard arrays in the editor.",
    details: "Sample values are preview-only and do not affect live commands",
    target: {
      selector: "canvas-sample-data",
      selectCanvas: true,
      preferredSide: "right",
    },
  },
  {
    id: "starter-templates",
    categoryId: "basics",
    inBasic: false,
    title: "Starter templates",
    docPath: "/image-generation/basics/starter-templates",
    body: "Start quickly by loading a pre-built rank card, welcome banner, or leaderboard layout onto the canvas.",
    target: {
      selector: "templates-panel",
      menuTab: "templates",
      preferredSide: "right",
    },
  },
  {
    id: "editor-preferences",
    categoryId: "basics",
    inBasic: false,
    title: "Editor settings",
    docPath: "/image-generation/basics/editor-preferences",
    body: "Open the Settings modal in the top bar to switch theme, adjust grid snapping and smart guide distances, or toggle hover outlines.",
    target: {
      selector: "nav-settings",
      preferredSide: "bottom",
    },
  },
  {
    id: "keyboard-shortcuts-and-context-menu",
    categoryId: "basics",
    inBasic: false,
    title: "Zoom, history, and shortcuts",
    docPath: "/image-generation/basics/keyboard-shortcuts-and-context-menu",
    body: "Use these controls to undo, redo, or fit the canvas to your screen. You can also right-click any layer for alignment and ordering actions.",
    details: "Ctrl+S save | Ctrl+D duplicate | Arrow / Shift+Arrow nudge",
    target: {
      selector: "canvas-controls",
      fallbackSelector: "canvas-viewport",
      preferredSide: "left",
    },
  },

  // =========================================================================
  // LAYER FUNDAMENTALS (5)
  // =========================================================================
  {
    id: "layer-stack-and-ordering",
    categoryId: "layer-fundamentals",
    inBasic: true,
    title: "Layers list and order",
    docPath: "/image-generation/layer-fundamentals/layer-stack-and-ordering",
    body: "Layers draw from bottom to top, with rows higher in this list appearing in front. Drag rows by their grip handle to change overlap order, or click Canvas below to open canvas settings.",
    target: {
      selector: "layers-list",
      menuTab: "layers",
      preferredSide: "right",
    },
  },
  {
    id: "visibility-and-locking",
    categoryId: "layer-fundamentals",
    inBasic: false,
    title: "Hide and lock layers",
    docPath: "/image-generation/layer-fundamentals/visibility-and-locking",
    body: "Click the eye icon to temporarily hide a layer from previews and rendered images, or lock it to prevent accidental drags on the canvas.",
    target: {
      selector: "layer-visibility-lock",
      anyLayer: true,
      preferredSide: "right",
    },
  },
  {
    id: "opacity",
    categoryId: "layer-fundamentals",
    inBasic: false,
    title: "Layer opacity",
    docPath: "/image-generation/layer-fundamentals/opacity",
    body: "Adjust transparency from 0% to 100% across the entire layer, including its fill, border, and shadow.",
    target: {
      selector: "layer-opacity",
      anyLayer: true,
      preferredSide: "right",
    },
  },
  {
    id: "transform-and-dimensions",
    categoryId: "layer-fundamentals",
    inBasic: false,
    title: "Position, size, and rotation",
    docPath: "/image-generation/layer-fundamentals/transform-and-dimensions",
    body: "Set exact X and Y coordinates, pixel dimensions, and rotation, or snap the layer to canvas edges and centers with one click.",
    target: {
      selector: "layer-transform",
      anyLayer: true,
      preferredSide: "right",
    },
  },
  {
    id: "conditional-visibility-show-if",
    categoryId: "layer-fundamentals",
    inBasic: false,
    title: "Show if condition",
    docPath: "/image-generation/layer-fundamentals/conditional-visibility-show-if",
    body: "Show or hide a layer dynamically per flow run using a variable check, equality (==), or inequality (!=).",
    details: "{{role}} == 'VIP'  |  {{is_vip}}",
    target: {
      selector: "layer-show-if",
      anyLayer: true,
      openAdvanced: true,
      preferredSide: "right",
    },
  },

  // =========================================================================
  // LAYER TYPES (11)
  // =========================================================================
  {
    id: "background-layer",
    categoryId: "layers",
    inBasic: true,
    title: "Background layer",
    docPath: "/image-generation/layers/background-layer",
    body: "Fills the full card behind all other layers with a solid color, gradient, border, and optional canvas corner rounding.",
    target: {
      selector: "layer-settings",
      fallbackSelector: "add-preset-background",
      layerType: "background",
      preferredSide: "right",
    },
  },
  {
    id: "shape-layer-overview",
    categoryId: "layers",
    inBasic: false,
    title: "Shape layer",
    docPath: "/image-generation/layers/shape-layer-overview",
    body: "Draw rectangles, circles, hexagons, diamonds, or stars for panels, badges, dividers, and decorative frames.",
    target: {
      selector: "layer-settings",
      fallbackSelector: "add-preset-shape",
      layerType: "shape",
      preferredSide: "right",
    },
  },
  {
    id: "shape-glassmorphism",
    categoryId: "layers",
    inBasic: false,
    title: "Backdrop blur",
    docPath: "/image-generation/layers/shape-glassmorphism",
    body: "Blurs everything drawn behind an unrotated shape to create frosted glass panels. Pair with a translucent fill color so the blur stays visible.",
    details: "0 to 48 px (applies when rotation is 0 deg)",
    target: {
      selector: "control-backdrop-blur",
      fallbackSelector: "add-preset-shape",
      layerType: "shape",
      openAdvanced: true,
      preferredSide: "right",
    },
  },
  {
    id: "text-layer-overview",
    categoryId: "layers",
    inBasic: true,
    title: "Text layer",
    docPath: "/image-generation/layers/text-layer-overview",
    body: "Display static labels or dynamic variables with bundled fonts, alignment, outlines, and shadows. Double-click any unlocked text layer on the canvas to edit it inline.",
    target: {
      selector: "layer-settings",
      fallbackSelector: "add-preset-text",
      layerType: "text",
      preferredSide: "right",
    },
  },
  {
    id: "text-overflow-modes",
    categoryId: "layers",
    inBasic: false,
    title: "Text overflow modes",
    docPath: "/image-generation/layers/text-overflow-modes",
    body: "Keep long Discord names from breaking your layout. Wrap adds lines, Auto-fit shrinks font size to fit width, and Truncate adds an ellipsis.",
    target: {
      selector: "layer-settings",
      fallbackSelector: "add-preset-text",
      layerType: "text",
      preferredSide: "right",
    },
  },
  {
    id: "image-layer-overview",
    categoryId: "layers",
    inBasic: true,
    title: "Image layer",
    docPath: "/image-generation/layers/image-layer-overview",
    body: "Load user avatars, server icons, or custom HTTPS URLs with circle or polygon masks and cover/contain scaling.",
    details: "Supports dynamic tokens like {{user.avatar_url}}",
    target: {
      selector: "layer-settings",
      fallbackSelector: "add-preset-image",
      layerType: "image",
      preferredSide: "right",
    },
  },
  {
    id: "image-silhouette-effects",
    categoryId: "layers",
    inBasic: false,
    title: "Silhouette vs. box effects",
    docPath: "/image-generation/layers/image-silhouette-effects",
    body: "On unmasked transparent PNGs with 0 px corner radius, borders and drop shadows can trace the transparent cutout contour instead of the outer box.",
    target: {
      selector: "layer-advanced",
      fallbackSelector: "add-preset-image",
      layerType: "image",
      openAdvanced: true,
      preferredSide: "right",
    },
  },
  {
    id: "progress-bar-overview",
    categoryId: "layers",
    inBasic: false,
    title: "Progress bar layer",
    docPath: "/image-generation/layers/progress-bar-overview",
    body: "Show XP or level progress from Value and Max Value placeholders using a horizontal bar, circular ring, or 10-part segmented track.",
    target: {
      selector: "layer-settings",
      fallbackSelector: "add-preset-progress_bar",
      layerType: "progress_bar",
      preferredSide: "right",
    },
  },
  {
    id: "badge-layer",
    categoryId: "layers",
    inBasic: false,
    title: "Badge layer",
    docPath: "/image-generation/layers/badge-layer",
    body: "Compact pill container with background fill, border, and single-line text for ranks, roles, or tags.",
    target: {
      selector: "layer-settings",
      fallbackSelector: "add-preset-badge",
      layerType: "badge",
      preferredSide: "right",
    },
  },
  {
    id: "repeater-layer-overview",
    categoryId: "layers",
    inBasic: false,
    title: "Repeater (leaderboard list)",
    docPath: "/image-generation/layers/repeater-layer-overview",
    body: "Bind a list placeholder to repeat styled user rows automatically for leaderboards, rosters, or top rankings.",
    details: "Up to 25 rows",
    target: {
      selector: "layer-settings",
      fallbackSelector: "add-preset-repeater",
      layerType: "repeater",
      preferredSide: "right",
    },
  },
  {
    id: "repeater-row-template",
    categoryId: "layers",
    inBasic: false,
    title: "Repeater direction and field mapping",
    docPath: "/image-generation/layers/repeater-row-template",
    body: "Switch rows between vertical and horizontal layout, or remap the name, score, and avatar keys to match custom arrays or modal user pickers.",
    target: {
      selector: "layer-advanced",
      fallbackSelector: "add-preset-repeater",
      layerType: "repeater",
      openAdvanced: true,
      preferredSide: "right",
    },
  },
  {
    id: "line-layer",
    categoryId: "layers",
    inBasic: false,
    title: "Line layer",
    docPath: "/image-generation/layers/line-layer",
    body: "Shape straight, curved, elbow, or spline lines by dragging vertices (with X/Y axis snapping), pulling segment midpoints to insert points, double-clicking points to remove them, or dragging the curve bend handle.",
    target: {
      selector: "layer-settings",
      fallbackSelector: "add-preset-line",
      layerType: "line",
      preferredSide: "right",
    },
  },
  {
    id: "draw-layer",
    categoryId: "layers",
    inBasic: false,
    title: "Draw tool and sketch layer",
    docPath: "/image-generation/layers/draw-layer",
    body: "Click the Draw button in the left rail to sketch freehand strokes or straight segments right on the canvas, then edit stroke color, thickness, and smoothing anytime.",
    target: {
      selector: "tab-draw",
      fallbackSelector: "add-preset-draw",
      preferredSide: "right",
    },
  },

  // =========================================================================
  // COLORS & EFFECTS (7)
  // =========================================================================
  {
    id: "fill-and-gradient-controls",
    categoryId: "controls",
    inBasic: false,
    title: "Fills and linear gradients",
    docPath: "/image-generation/controls/fill-and-gradient-controls",
    body: "Switch between a solid color and a linear gradient with customizable angle and stops. Gradient stops also accept variables and image colors.",
    target: {
      selector: "control-fill",
      fallbackSelector: "add-preset-shape",
      layerType: "shape",
      preferredSide: "right",
    },
  },
  {
    id: "photo-color-extraction",
    categoryId: "controls",
    inBasic: false,
    title: "Color picker and image color linking",
    docPath: "/image-generation/colors/photo-color-extraction",
    body: "Click the color swatch to pick hex/RGBA colors, reuse recent swatches, or link any color field to an Image layer's dominant or average palette color.",
    details: "Example: {{user.avatar_url.dominant}}",
    target: {
      selector: "control-color-input",
      anyLayer: true,
      preferredSide: "right",
    },
  },
  {
    id: "border-controls",
    categoryId: "controls",
    inBasic: false,
    title: "Borders",
    docPath: "/image-generation/controls/border-controls",
    body: "Add an inner border from 1 to 40 px without expanding the layer's outer width or height.",
    target: {
      selector: "control-border",
      fallbackSelector: "add-preset-shape",
      layerType: "shape",
      preferredSide: "right",
    },
  },
  {
    id: "shadow-controls",
    categoryId: "controls",
    inBasic: false,
    title: "Drop shadows",
    docPath: "/image-generation/controls/shadow-controls",
    body: "Cast a soft shadow or colored glow beneath shapes, text, and images.",
    target: {
      selector: "control-shadow",
      fallbackSelector: "add-preset-shape",
      anyLayer: true,
      openAdvanced: true,
      preferredSide: "right",
    },
  },
  {
    id: "text-outline-controls",
    categoryId: "controls",
    inBasic: false,
    title: "Text outline",
    docPath: "/image-generation/controls/text-outline-controls",
    body: "Draw an outline around text glyphs to keep names readable over bright images.",
    details: "0 to 8 px",
    target: {
      selector: "control-text-outline",
      fallbackSelector: "add-preset-text",
      layerType: "text",
      preferredSide: "right",
    },
  },
  {
    id: "layer-blur-control",
    categoryId: "controls",
    inBasic: false,
    title: "Image blur",
    docPath: "/image-generation/controls/layer-blur-control",
    body: "Soften a background photo or image layer directly before masking and borders are drawn.",
    details: "0 to 24 px",
    target: {
      selector: "control-blur",
      fallbackSelector: "add-preset-image",
      layerType: "image",
      openAdvanced: true,
      preferredSide: "right",
    },
  },
  {
    id: "overlay-tint-control",
    categoryId: "controls",
    inBasic: false,
    title: "Image color overlay",
    docPath: "/image-generation/controls/overlay-tint-control",
    body: "Apply a dark or tinted wash directly over an image so foreground text remains readable without extra layers.",
    target: {
      selector: "control-overlay-tint",
      fallbackSelector: "add-preset-image",
      layerType: "image",
      openAdvanced: true,
      preferredSide: "right",
    },
  },

  // =========================================================================
  // PLACEHOLDERS (1)
  // =========================================================================
  {
    id: "placeholder-syntax",
    categoryId: "placeholders",
    inBasic: true,
    title: "Dynamic placeholders",
    docPath: "/image-generation/placeholders/placeholder-syntax",
    body: "Click the variable button beside text, URL, or numeric fields to insert built-in Discord data (user, server, channel) or create custom variables to fill from flow blocks. Reusing a key across layers updates them together.",
    details: "{{user.display_name}}  |  {{custom_stat}}",
    target: {
      selector: "control-variable-input",
      fallbackSelector: "add-preset-text",
      layerType: "text",
      preferredSide: "right",
    },
  },

  // =========================================================================
  // FLOWS & PREVIEW (2)
  // =========================================================================
  {
    id: "generate-image-block",
    categoryId: "flows",
    inBasic: true,
    title: "Using this template in a flow",
    docPath: "/image-generation/flows/generate-image-block",
    body: "Add a Generate Image block in any command, modal, or event flow and pick this template. All {{placeholders}} you created appear as inputs automatically, and you can copy the template ID here if needed.",
    target: {
      selector: "canvas-advanced",
      selectCanvas: true,
      openAdvanced: true,
      preferredSide: "right",
    },
  },
  {
    id: "server-preview-dialog",
    categoryId: "flows",
    inBasic: true,
    title: "Preview render",
    docPath: "/image-generation/rendering-and-limits/server-preview-dialog",
    body: "Click Preview to test the exact PNG or JPEG output produced by Kite's backend using your Sample Preview Data before deploying commands.",
    target: {
      selector: "nav-preview",
      preferredSide: "bottom",
    },
  },
];

export const BASIC_ONBOARDING_SECTIONS = ONBOARDING_SECTIONS.filter(
  (s) => s.inBasic
);
