import { describe, expect, it, beforeEach } from "vitest";
import {
  editorSettingsCategories,
  EditorSettingsContext,
  getEditorSettingsPage,
  getVisibleCategories,
  isEditorSettingVisible,
} from "@/components/common/editorSettingsRegistry";
import {
  defaultEditorSettings,
  EditorSettings,
  hasModifiedEditorSettings,
  sanitizeEditorSettings,
  snapToStep,
  useEditorSettingsStore,
} from "./editorSettings";

function makeContext(
  overrides: Partial<EditorSettingsContext> = {}
): EditorSettingsContext {
  return {
    settings: { ...defaultEditorSettings },
    setSetting: () => {},
    resetSettings: () => {},
    theme: "dark",
    setTheme: () => {},
    editor: "flow",
    flowContext: "command",
    isMobile: false,
    ...overrides,
  };
}

describe("editorSettings store and sanitization", () => {
  beforeEach(() => {
    useEditorSettingsStore.setState({ values: { ...defaultEditorSettings } });
  });

  it("fills missing or invalid persisted values with defaults", () => {
    expect(sanitizeEditorSettings(undefined)).toEqual(defaultEditorSettings);
    expect(
      sanitizeEditorSettings({
        snapToGrid: true,
        snapDistance: 36,
        stepSmoothing: false,
        matchGridToSnap: false,
        gridVariant: "lines",
        imageSnapMode: "grid",
        guideSnapDistance: 16,
        showHoverOutlines: false,
      })
    ).toEqual({
      snapToGrid: true,
      snapDistance: 36,
      stepSmoothing: false,
      matchGridToSnap: false,
      gridVariant: "lines",
      imageSnapMode: "grid",
      guideSnapDistance: 16,
      showHoverOutlines: false,
    });

    expect(
      sanitizeEditorSettings({
        snapToGrid: "yes" as unknown as boolean,
        snapDistance: 999 as unknown as EditorSettings["snapDistance"],
        stepSmoothing: "no" as unknown as boolean,
        matchGridToSnap: 1 as unknown as boolean,
        gridVariant: "hex" as unknown as EditorSettings["gridVariant"],
        imageSnapMode: "invalid" as unknown as EditorSettings["imageSnapMode"],
        guideSnapDistance: 99 as unknown as EditorSettings["guideSnapDistance"],
        showHoverOutlines: "true" as unknown as boolean,
      })
    ).toEqual(defaultEditorSettings);
  });

  it("updates and resets settings globally or per key", () => {
    const store = useEditorSettingsStore.getState();
    expect(hasModifiedEditorSettings(store.values)).toBe(false);

    store.setSetting("snapToGrid", true);
    store.setSetting("snapDistance", 54);
    store.setSetting("stepSmoothing", false);
    store.setSetting("gridVariant", "cross");

    const updated = useEditorSettingsStore.getState().values;
    expect(updated.snapToGrid).toBe(true);
    expect(updated.snapDistance).toBe(54);
    expect(updated.stepSmoothing).toBe(false);
    expect(updated.gridVariant).toBe("cross");
    expect(hasModifiedEditorSettings(updated, ["matchGridToSnap"])).toBe(false);
    expect(hasModifiedEditorSettings(updated, ["stepSmoothing"])).toBe(true);

    useEditorSettingsStore.getState().resetSettings(["snapToGrid"]);
    expect(useEditorSettingsStore.getState().values).toEqual({
      ...defaultEditorSettings,
      snapDistance: 54,
      stepSmoothing: false,
      gridVariant: "cross",
    });

    useEditorSettingsStore.getState().resetSettings();
    expect(useEditorSettingsStore.getState().values).toEqual(
      defaultEditorSettings
    );
  });

  it("snaps coordinates to the nearest step", () => {
    expect(snapToStep(10, 18)).toBe(18);
    expect(snapToStep(8, 18)).toBe(0);
    expect(snapToStep(27, 18)).toBe(36);
    expect(snapToStep(-26, 18)).toBe(-18);
    expect(snapToStep(12.5, 0)).toBe(12.5);
  });
});

describe("editorSettingsRegistry visibility and categories", () => {
  it("evaluates editor, flowContext, device, and custom visibility rules", () => {
    expect(
      isEditorSettingVisible(
        { editors: ["flow"], flowContexts: ["command"] },
        makeContext({ editor: "flow", flowContext: "command" })
      )
    ).toBe(true);

    expect(
      isEditorSettingVisible(
        { editors: ["flow"], flowContexts: ["command"] },
        makeContext({ editor: "message" })
      )
    ).toBe(false);

    expect(
      isEditorSettingVisible(
        { editors: ["flow"], flowContexts: ["command"] },
        makeContext({ editor: "flow", flowContext: "event_discord" })
      )
    ).toBe(false);

    expect(
      isEditorSettingVisible(
        { hideOnMobile: true },
        makeContext({ isMobile: true })
      )
    ).toBe(false);

    expect(
      isEditorSettingVisible(
        { hideOnDesktop: true },
        makeContext({ isMobile: false })
      )
    ).toBe(false);

    expect(
      isEditorSettingVisible(
        { isVisible: (ctx) => ctx.settings.snapToGrid },
        makeContext({
          settings: { ...defaultEditorSettings, snapToGrid: true },
        })
      )
    ).toBe(true);
  });

  it("filters categories by editor scope and keeps settings unique", () => {
    const flowCtx = makeContext({ editor: "flow" });
    const messageCtx = makeContext({
      editor: "message",
      flowContext: undefined,
    });
    const imageCtx = makeContext({
      editor: "image",
      flowContext: undefined,
    });

    expect(getVisibleCategories(flowCtx).map((c) => c.id)).toEqual([
      "general",
      "grid",
    ]);
    expect(getVisibleCategories(messageCtx).map((c) => c.id)).toEqual([
      "general",
    ]);
    expect(getVisibleCategories(imageCtx).map((c) => c.id)).toEqual([
      "general",
      "grid",
    ]);
    expect(getEditorSettingsPage("grid")?.title).toBe("Grid and canvas");

    const gridPage = getEditorSettingsPage("grid")!;
    const smartVisible = gridPage.items
      .filter((item) => isEditorSettingVisible(item, imageCtx))
      .map((item) => item.id);
    expect(smartVisible).toEqual([
      "image-snap-mode",
      "guide-snap-distance",
      "grid-variant",
      "hover-outlines",
    ]);

    const gridSnapCtx = makeContext({
      editor: "image",
      flowContext: undefined,
      settings: { ...defaultEditorSettings, imageSnapMode: "grid" },
    });
    expect(
      gridPage.items
        .filter((item) => isEditorSettingVisible(item, gridSnapCtx))
        .map((item) => item.id)
    ).toEqual([
      "image-snap-mode",
      "image-grid-size",
      "image-match-grid",
      "grid-variant",
      "hover-outlines",
    ]);

    const offCtx = makeContext({
      editor: "image",
      flowContext: undefined,
      settings: { ...defaultEditorSettings, imageSnapMode: "off" },
    });
    expect(
      gridPage.items
        .filter((item) => isEditorSettingVisible(item, offCtx))
        .map((item) => item.id)
    ).toEqual(["image-snap-mode", "grid-variant", "hover-outlines"]);

    const allIds = editorSettingsCategories.flatMap((cat) =>
      cat.items.map((item) => item.id)
    );
    expect(new Set(allIds).size).toBe(allIds.length);
  });
});
