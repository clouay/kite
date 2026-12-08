import { FlowContextType } from "@/lib/flow/context";
import {
  CanvasGridVariant,
  EditorSettings,
  SnapDistance,
  snapDistanceOptions,
} from "@/lib/state/editorSettings";
import {
  Grid2x2Icon,
  LucideIcon,
  MoonStarIcon,
  SlidersHorizontalIcon,
  SunIcon,
} from "lucide-react";

export type EditorSettingsScope = "flow" | "message";

export interface EditorSettingsContext {
  settings: EditorSettings;
  setSetting: <K extends keyof EditorSettings>(
    key: K,
    value: EditorSettings[K]
  ) => void;
  resetSettings: (keys?: (keyof EditorSettings)[]) => void;
  theme: string | undefined;
  setTheme: (theme: string) => void;
  editor: EditorSettingsScope;
  flowContext?: FlowContextType;
  isMobile: boolean;
}

export interface EditorSettingVisibility {
  editors?: EditorSettingsScope[];
  flowContexts?: FlowContextType[];
  hideOnMobile?: boolean;
  hideOnDesktop?: boolean;
  isVisible?: (ctx: EditorSettingsContext) => boolean;
}

/** Evaluates editor, flow, responsive, and custom visibility rules for a setting or page. */
export function isEditorSettingVisible(
  target: EditorSettingVisibility,
  ctx: EditorSettingsContext
): boolean {
  if (target.editors && !target.editors.includes(ctx.editor)) {
    return false;
  }
  if (
    target.flowContexts &&
    (!ctx.flowContext || !target.flowContexts.includes(ctx.flowContext))
  ) {
    return false;
  }
  if (target.hideOnMobile && ctx.isMobile) {
    return false;
  }
  if (target.hideOnDesktop && !ctx.isMobile) {
    return false;
  }
  if (target.isVisible && !target.isVisible(ctx)) {
    return false;
  }
  return true;
}

export interface EditorSettingSubPageLink {
  pageId: string;
  label: string;
  description?: string;
  icon?: LucideIcon;
}

export type EditorSettingItem = EditorSettingVisibility &
  (
    | {
        id: string;
        type: "segmented";
        label: string;
        description?: string;
        options: { value: string; label: string; icon?: LucideIcon }[];
        getValue: (ctx: EditorSettingsContext) => string;
        setValue: (ctx: EditorSettingsContext, value: string) => void;
      }
    | {
        id: string;
        type: "toggle";
        label: string;
        description?: string;
        getValue: (ctx: EditorSettingsContext) => boolean;
        setValue: (ctx: EditorSettingsContext, value: boolean) => void;
        subSettings?: EditorSettingItem[];
        showSubSettingsWhen?: "checked" | "always";
        subPageLink?: EditorSettingSubPageLink;
      }
    | {
        id: string;
        type: "select";
        label: string;
        description?: string;
        options: { value: string; label: string }[];
        getValue: (ctx: EditorSettingsContext) => string;
        setValue: (ctx: EditorSettingsContext, value: string) => void;
      }
    | {
        id: string;
        type: "subpage";
        pageId: string;
        label: string;
        description?: string;
        icon?: LucideIcon;
        getSummary?: (ctx: EditorSettingsContext) => string | undefined;
      }
  );

export interface EditorSettingsPage extends EditorSettingVisibility {
  id: string;
  title: string;
  description: string;
  icon?: LucideIcon;
  resetKeys?: (keyof EditorSettings)[];
  items: EditorSettingItem[];
}

const snapDistanceLabels: Record<SnapDistance, string> = {
  9: "9px",
  18: "18px (Default)",
  36: "36px",
  54: "54px",
};

export const editorSettingsCategories: EditorSettingsPage[] = [
  {
    id: "general",
    title: "General",
    description: "Editor appearance and general preferences.",
    icon: SlidersHorizontalIcon,
    items: [
      {
        id: "theme",
        type: "segmented",
        label: "Theme",
        description: "Choose between light and dark mode.",
        options: [
          { value: "light", label: "Light", icon: SunIcon },
          { value: "dark", label: "Dark", icon: MoonStarIcon },
        ],
        getValue: (ctx) => (ctx.theme === "dark" ? "dark" : "light"),
        setValue: (ctx, value) => ctx.setTheme(value),
      },
    ],
  },
  {
    id: "grid",
    title: "Grid and canvas",
    description: "Grid snapping and canvas background options.",
    icon: Grid2x2Icon,
    editors: ["flow"],
    resetKeys: [
      "snapToGrid",
      "snapDistance",
      "stepSmoothing",
      "matchGridToSnap",
      "gridVariant",
    ],
    items: [
      {
        id: "snap-to-grid",
        type: "toggle",
        label: "Snap to grid",
        description: "Align blocks to a grid while dragging.",
        editors: ["flow"],
        getValue: (ctx) => ctx.settings.snapToGrid,
        setValue: (ctx, value) => ctx.setSetting("snapToGrid", value),
        subSettings: [
          {
            id: "snap-distance",
            type: "select",
            label: "Grid size",
            description: "Distance between grid snap points.",
            editors: ["flow"],
            options: snapDistanceOptions.map((distance) => ({
              value: String(distance),
              label: snapDistanceLabels[distance],
            })),
            getValue: (ctx) => String(ctx.settings.snapDistance),
            setValue: (ctx, value) =>
              ctx.setSetting("snapDistance", Number(value) as SnapDistance),
          },
          {
            id: "step-smoothing",
            type: "toggle",
            label: "Smooth snapping",
            description: "Animate movement between grid steps while dragging.",
            editors: ["flow"],
            getValue: (ctx) => ctx.settings.stepSmoothing,
            setValue: (ctx, value) => ctx.setSetting("stepSmoothing", value),
          },
          {
            id: "match-grid-to-snap",
            type: "toggle",
            label: "Match background grid",
            description:
              "Set the background grid spacing to match the grid size.",
            editors: ["flow"],
            getValue: (ctx) => ctx.settings.matchGridToSnap,
            setValue: (ctx, value) => ctx.setSetting("matchGridToSnap", value),
          },
        ],
      },
      {
        id: "grid-variant",
        type: "segmented",
        label: "Background grid",
        description: "Pattern shown on the canvas background.",
        editors: ["flow"],
        options: [
          { value: "dots", label: "Dots" },
          { value: "lines", label: "Lines" },
          { value: "cross", label: "Crosses" },
          { value: "none", label: "None" },
        ],
        getValue: (ctx) => ctx.settings.gridVariant,
        setValue: (ctx, value) =>
          ctx.setSetting("gridVariant", value as CanvasGridVariant),
      },
    ],
  },
];

// Nested drill-down pages referenced by `subPageLink` or `subpage` items.
export const editorSettingsSubPages: Record<string, EditorSettingsPage> = {};

/** Looks up a top-level category or nested sub-page by ID. */
export function getEditorSettingsPage(
  pageId: string
): EditorSettingsPage | undefined {
  return (
    editorSettingsCategories.find((c) => c.id === pageId) ??
    editorSettingsSubPages[pageId]
  );
}

/** Returns all categories visible for the active editor context with at least one visible item. */
export function getVisibleCategories(
  ctx: EditorSettingsContext
): EditorSettingsPage[] {
  return editorSettingsCategories.filter(
    (category) =>
      isEditorSettingVisible(category, ctx) &&
      category.items.some((item) => isEditorSettingVisible(item, ctx))
  );
}
