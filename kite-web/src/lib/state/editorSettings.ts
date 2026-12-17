import { create } from "zustand";
import { createJSONStorage, persist, StateStorage } from "zustand/middleware";

const noopStorage: StateStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
};

export const canvasGridVariants = ["dots", "lines", "cross", "none"] as const;
export type CanvasGridVariant = (typeof canvasGridVariants)[number];

export const snapDistanceOptions = [9, 18, 36, 54] as const;
export type SnapDistance = (typeof snapDistanceOptions)[number];

export const guideSnapDistanceOptions = [2, 4, 6, 10, 16, 24] as const;
export type GuideSnapDistance = (typeof guideSnapDistanceOptions)[number];

export const imageSnapModes = ["smart", "grid", "off"] as const;
export type ImageSnapMode = (typeof imageSnapModes)[number];

export interface EditorSettings {
  snapToGrid: boolean;
  snapDistance: SnapDistance;
  stepSmoothing: boolean;
  matchGridToSnap: boolean;
  gridVariant: CanvasGridVariant;
  imageSnapMode: ImageSnapMode;
  guideSnapDistance: GuideSnapDistance;
  showHoverOutlines: boolean;
}

export const defaultEditorSettings: EditorSettings = {
  snapToGrid: false,
  snapDistance: 18,
  stepSmoothing: true,
  matchGridToSnap: true,
  gridVariant: "dots",
  imageSnapMode: "smart",
  guideSnapDistance: 6,
  showHoverOutlines: true,
};

/** Normalizes partial or persisted settings, falling back to defaults for invalid values. */
export function sanitizeEditorSettings(
  raw?: Partial<EditorSettings> | null
): EditorSettings {
  const snapDistance = snapDistanceOptions.includes(
    raw?.snapDistance as SnapDistance
  )
    ? (raw!.snapDistance as SnapDistance)
    : defaultEditorSettings.snapDistance;

  const guideSnapDistance = guideSnapDistanceOptions.includes(
    raw?.guideSnapDistance as GuideSnapDistance
  )
    ? (raw!.guideSnapDistance as GuideSnapDistance)
    : defaultEditorSettings.guideSnapDistance;

  const imageSnapMode = imageSnapModes.includes(
    raw?.imageSnapMode as ImageSnapMode
  )
    ? (raw!.imageSnapMode as ImageSnapMode)
    : defaultEditorSettings.imageSnapMode;

  const gridVariant = canvasGridVariants.includes(
    raw?.gridVariant as CanvasGridVariant
  )
    ? (raw!.gridVariant as CanvasGridVariant)
    : defaultEditorSettings.gridVariant;

  return {
    snapToGrid:
      typeof raw?.snapToGrid === "boolean"
        ? raw.snapToGrid
        : defaultEditorSettings.snapToGrid,
    snapDistance,
    stepSmoothing:
      typeof raw?.stepSmoothing === "boolean"
        ? raw.stepSmoothing
        : defaultEditorSettings.stepSmoothing,
    matchGridToSnap:
      typeof raw?.matchGridToSnap === "boolean"
        ? raw.matchGridToSnap
        : defaultEditorSettings.matchGridToSnap,
    gridVariant,
    imageSnapMode,
    guideSnapDistance,
    showHoverOutlines:
      typeof raw?.showHoverOutlines === "boolean"
        ? raw.showHoverOutlines
        : defaultEditorSettings.showHoverOutlines,
  };
}

/** Rounds a coordinate to the nearest grid step. */
export function snapToStep(value: number, step: number): number {
  return step > 0 ? Math.round(value / step) * step : value;
}

/** Returns whether any of the checked editor setting keys differ from their default. */
export function hasModifiedEditorSettings(
  values: EditorSettings,
  keys?: (keyof EditorSettings)[]
): boolean {
  const targetKeys =
    keys ?? (Object.keys(defaultEditorSettings) as (keyof EditorSettings)[]);
  return targetKeys.some((key) => values[key] !== defaultEditorSettings[key]);
}

export interface EditorSettingsStore {
  values: EditorSettings;
  setSetting: <K extends keyof EditorSettings>(
    key: K,
    value: EditorSettings[K]
  ) => void;
  resetSettings: (keys?: (keyof EditorSettings)[]) => void;
}

export const useEditorSettingsStore = create<EditorSettingsStore>()(
  persist(
    (set) => ({
      values: defaultEditorSettings,
      setSetting: (key, value) =>
        set((state) => ({
          values: sanitizeEditorSettings({
            ...state.values,
            [key]: value,
          }),
        })),
      resetSettings: (keys) =>
        set((state) => {
          if (!keys || keys.length === 0) {
            return { values: { ...defaultEditorSettings } };
          }
          const next = { ...state.values };
          for (const key of keys) {
            (
              next as Record<
                keyof EditorSettings,
                EditorSettings[keyof EditorSettings]
              >
            )[key] = defaultEditorSettings[key];
          }
          return { values: next };
        }),
    }),
    {
      name: "kite-editor-settings",
      version: 1,
      storage: createJSONStorage(() =>
        typeof window !== "undefined" && window.localStorage
          ? window.localStorage
          : noopStorage
      ),
      merge: (persisted, current) => {
        const persistedValues = (
          persisted as Partial<EditorSettingsStore> | undefined
        )?.values;
        return {
          ...current,
          values: sanitizeEditorSettings(persistedValues),
        };
      },
    }
  )
);
