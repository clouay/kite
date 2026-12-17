import { describe, expect, it } from "vitest";
import { Layer, MaxLayers } from "@/lib/types/image.gen";
import { ImageTemplate } from "@/lib/types/wire.gen";
import { computeMarqueeHits, expandSelectionToGroups } from "./selection";
import { useImageEditorStore } from "./state";

function makeBaseTemplate(layers: Layer[]): ImageTemplate {
  return {
    id: "tpl-test",
    app_id: "app-test",
    name: "Test Template",
    description: null,
    creator_user_id: null,
    bundle_install_id: null,
    width: 800,
    height: 400,
    format: "png",
    data: {
      border_radius: 0,
      layers,
    },
    sample_data: {},
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    version: "",
  };
}

function makeLayer(
  id: string,
  type: Layer["type"],
  x: number,
  y: number,
  width: number,
  height: number,
  extra: Partial<Layer> = {}
): Layer {
  return {
    id,
    name: id,
    type,
    x,
    y,
    width,
    height,
    rotation: 0,
    opacity: 1,
    visible: true,
    ...extra,
  } as Layer;
}

describe("background independence, single-action undo, bulk select, and groups", () => {
  it("keeps background layer radius and dimensions independent from canvas settings", () => {
    const store = useImageEditorStore.getState();
    store.replaceAll(
      makeBaseTemplate([
        makeLayer("bg-1", "background", 0, 0, 800, 400, { border_radius: 0 }),
        makeLayer("txt-1", "text", 50, 50, 200, 40, { content: "Hi" }),
      ])
    );

    store.updateLayer("bg-1", { border_radius: 32, width: 600, x: 100 });
    store.commitLayerChange();

    let t = useImageEditorStore.getState().template;
    let bg = t.data.layers.find((l) => l.id === "bg-1")!;
    expect(bg.border_radius).toBe(32);
    expect(bg.width).toBe(600);
    expect(bg.x).toBe(100);
    expect(t.data.border_radius).toBe(0);

    // Changing canvas border radius & dimensions leaves background untouched
    store.beginAction();
    store.setCanvasBorderRadius(12);
    store.setCanvasBorderRadius(20);
    store.setCanvasBorderRadius(24);
    store.endAction();
    store.setDimensions(1000, 500);

    t = useImageEditorStore.getState().template;
    bg = t.data.layers.find((l) => l.id === "bg-1")!;
    expect(t.width).toBe(1000);
    expect(t.height).toBe(500);
    expect(t.data.border_radius).toBe(24);
    expect(bg.border_radius).toBe(32);
    expect(bg.width).toBe(600);
    expect(bg.height).toBe(400);
  });

  it("saves canvas corner radius slider drags as a single undo action", () => {
    const store = useImageEditorStore.getState();
    store.replaceAll(
      makeBaseTemplate([makeLayer("bg-1", "background", 0, 0, 800, 400)])
    );

    // Bracketed slider drag (pointerdown -> multiple onChange ticks -> pointerup)
    store.beginAction();
    store.setCanvasBorderRadius(5);
    store.setCanvasBorderRadius(12);
    store.setCanvasBorderRadius(19);
    store.setCanvasBorderRadius(28);
    store.endAction();

    expect(useImageEditorStore.getState().template.data.border_radius).toBe(28);
    expect(useImageEditorStore.getState().history.past).toHaveLength(1);

    useImageEditorStore.getState().undo();
    expect(useImageEditorStore.getState().template.data.border_radius).toBe(0);

    // Continuous non-bracketed rapid edits coalesce into 1 snapshot on flush/undo
    expect(useImageEditorStore.getState().history.past).toHaveLength(0);
    store.setCanvasBorderRadius(10);
    store.setCanvasBorderRadius(18);
    store.setCanvasBorderRadius(30);
    store.commitLayerChange();
    expect(useImageEditorStore.getState().history.past).toHaveLength(1);
    store.undo();
    expect(useImageEditorStore.getState().template.data.border_radius).toBe(0);

    // Calling undo() mid-burst also flushes continuous edits into a single undone step
    store.setCanvasBorderRadius(14);
    store.setCanvasBorderRadius(22);
    store.undo();
    expect(useImageEditorStore.getState().template.data.border_radius).toBe(0);
    expect(useImageEditorStore.getState().history.past).toHaveLength(0);
  });

  it("matches background on full marquee enclosure (and Select All), skipping partial overlap inside bg", () => {
    const layers: Layer[] = [
      makeLayer("bg-1", "background", 0, 0, 400, 300),
      makeLayer("card", "shape", 40, 40, 120, 80),
      makeLayer("title", "text", 200, 60, 140, 40),
      makeLayer("locked", "shape", 50, 50, 20, 20, { locked: true }),
    ];

    // Marquee inside bg overlapping only "card": does NOT select bg-1
    expect(
      computeMarqueeHits(layers, { minX: 30, minY: 30, maxX: 170, maxY: 130 })
    ).toEqual(["card"]);

    // Marquee enclosing bg-1 completely: includes bg-1 plus foreground layers
    expect(
      computeMarqueeHits(layers, { minX: -10, minY: -10, maxX: 410, maxY: 310 })
    ).toEqual(["bg-1", "card", "title"]);

    // Ctrl+A (selectAllLayers) includes visible unlocked background layers too
    const store = useImageEditorStore.getState();
    store.replaceAll(makeBaseTemplate(layers));
    store.selectAllLayers();
    expect(useImageEditorStore.getState().selectedLayerIds).toEqual([
      "bg-1",
      "card",
      "title",
    ]);
  });

  it("groups, expands, renames, toggles collapse, reorders, duplicates, prunes, and undoes cleanly", () => {
    const store = useImageEditorStore.getState();
    store.replaceAll(
      makeBaseTemplate([
        makeLayer("bg-1", "background", 0, 0, 800, 400),
        makeLayer("a", "shape", 20, 20, 50, 50),
        makeLayer("b", "text", 100, 20, 80, 30),
        makeLayer("c", "badge", 200, 20, 60, 24),
      ])
    );

    // Group non-adjacent layers "a" and "c" -> moves them contiguous at highest index (above "b")
    const gid = store.groupLayers(["a", "c"]);
    expect(gid).toBeTruthy();

    let state = useImageEditorStore.getState();
    expect(state.template.data.groups).toHaveLength(1);
    expect(state.template.data.groups?.[0].name).toBe("Group 1");
    expect(state.template.data.layers.map((l) => l.id)).toEqual([
      "bg-1",
      "b",
      "a",
      "c",
    ]);
    expect(expandSelectionToGroups(state.template.data.layers, ["a"])).toEqual([
      "a",
      "c",
    ]);

    // Rename & toggle collapse
    store.renameGroup(gid!, "Header");
    store.toggleGroupCollapsed(gid!);
    state = useImageEditorStore.getState();
    expect(state.template.data.groups?.[0].name).toBe("Header");
    expect(state.template.data.groups?.[0].collapsed).toBe(true);

    // Reorder group backward past "b"
    store.reorderGroup(gid!, "backward");
    expect(
      useImageEditorStore.getState().template.data.layers.map((l) => l.id)
    ).toEqual(["bg-1", "a", "c", "b"]);

    // Duplicate group -> creates new contiguous Copy group
    store.duplicateGroup(gid!);
    state = useImageEditorStore.getState();
    expect(state.template.data.groups).toHaveLength(2);
    expect(state.template.data.groups?.[1].name).toBe("Header Copy");
    expect(state.selectedLayerIds).toHaveLength(2);

    // Undo duplicateGroup
    store.undo();
    expect(useImageEditorStore.getState().template.data.groups).toHaveLength(1);

    // Removing one member of a 2-layer group dissolves the singleton group automatically
    store.removeLayer("a");
    state = useImageEditorStore.getState();
    expect(state.template.data.groups).toHaveLength(0);
    expect(
      state.template.data.layers.find((l) => l.id === "c")?.group_id
    ).toBeUndefined();

    // Undo back to restore both members, then ungroup in 1 action
    store.undo();
    expect(useImageEditorStore.getState().template.data.groups).toHaveLength(1);
    store.ungroupLayers(gid!);
    state = useImageEditorStore.getState();
    expect(state.template.data.groups).toHaveLength(0);
    expect(state.template.data.layers.every((l) => !l.group_id)).toBe(true);
  });

  it("applies saved version content onto the editor cleanly with undo support", () => {
    const store = useImageEditorStore.getState();
    store.replaceAll(
      makeBaseTemplate([
        makeLayer("a", "text", 10, 10, 100, 40, { content: "Current" }),
      ])
    );
    store.startDrawMode({ tool: "draw" });
    expect(useImageEditorStore.getState().drawSession.active).toBe(true);

    store.applyVersionContent({
      width: 1200,
      height: 600,
      format: "jpg",
      data: {
        border_radius: 12,
        layers: [
          makeLayer("old-1", "text", 20, 20, 200, 50, {
            content: "Restored {{title}}",
          }),
        ],
      },
      sample_data: { title: "v1" },
    });

    const restored = useImageEditorStore.getState();
    expect(restored.drawSession.active).toBe(false);
    expect(restored.hasUnsavedChanges).toBe(true);
    expect(restored.template.width).toBe(1200);
    expect(restored.template.height).toBe(600);
    expect(restored.template.format).toBe("jpeg");
    expect(restored.template.data.layers[0].id).toBe("old-1");
    expect(restored.template.sample_data).toEqual({ title: "v1" });
    expect(restored.history.past).toHaveLength(1);

    restored.setTemplateVersion("v_new_hash");
    expect(useImageEditorStore.getState().template.version).toBe("v_new_hash");

    restored.undo();
    const afterUndo = useImageEditorStore.getState();
    expect(afterUndo.template.width).toBe(800);
    expect(afterUndo.template.data.layers[0].id).toBe("a");
  });

  it("enforces MaxLayers cap on addLayer, duplicateLayer, and pasteLayers", () => {
    const store = useImageEditorStore.getState();
    const initial = Array.from({ length: MaxLayers - 1 }, (_, i) =>
      makeLayer(`l-${i}`, "shape", 10, 10, 50, 50)
    );
    store.replaceAll(makeBaseTemplate(initial));

    store.addLayer(makeLayer("l-last", "shape", 20, 20, 50, 50));
    expect(useImageEditorStore.getState().template.data.layers).toHaveLength(
      MaxLayers
    );

    store.addLayer(makeLayer("l-overflow", "shape", 30, 30, 50, 50));
    expect(useImageEditorStore.getState().template.data.layers).toHaveLength(
      MaxLayers
    );

    store.duplicateLayer("l-0");
    expect(useImageEditorStore.getState().template.data.layers).toHaveLength(
      MaxLayers
    );

    store.copyLayers(["l-0"]);
    store.pasteLayers();
    expect(useImageEditorStore.getState().template.data.layers).toHaveLength(
      MaxLayers
    );
  });

  it("copies and pastes layers with fresh IDs, coordinate offsets, and reusable clipboard", () => {
    const store = useImageEditorStore.getState();
    store.replaceAll(
      makeBaseTemplate([
        makeLayer("txt-1", "text", 40, 60, 120, 30, { content: "Hello" }),
        makeLayer("box-1", "shape", 100, 120, 80, 80),
      ])
    );

    store.copyLayers(["txt-1", "box-1"]);
    expect(useImageEditorStore.getState().clipboardLayers).toHaveLength(2);

    store.pasteLayers();
    let state = useImageEditorStore.getState();
    expect(state.template.data.layers).toHaveLength(4);
    expect(state.selectedLayerIds).toHaveLength(2);
    expect(state.selectedLayerIds).not.toContain("txt-1");
    expect(state.selectedLayerIds).not.toContain("box-1");

    const pasted1 = state.template.data.layers.filter((l) =>
      state.selectedLayerIds.includes(l.id)
    );
    expect(pasted1[0].x).toBe(60);
    expect(pasted1[0].y).toBe(80);
    expect(pasted1[1].x).toBe(120);
    expect(pasted1[1].y).toBe(140);

    // Pasting a second time reuses clipboardLayers cleanly
    store.pasteLayers();
    state = useImageEditorStore.getState();
    expect(state.template.data.layers).toHaveLength(6);
    expect(useImageEditorStore.getState().clipboardLayers).toHaveLength(2);
  });

  it("skips locked layers in removeLayer and removeLayers", () => {
    const store = useImageEditorStore.getState();
    store.replaceAll(
      makeBaseTemplate([
        makeLayer("locked-1", "shape", 0, 0, 100, 100, { locked: true }),
        makeLayer("free-1", "shape", 20, 20, 100, 100, { locked: false }),
      ])
    );

    store.removeLayer("locked-1");
    expect(useImageEditorStore.getState().template.data.layers).toHaveLength(2);

    store.removeLayers(["locked-1", "free-1"]);
    const remaining = useImageEditorStore.getState().template.data.layers;
    expect(remaining).toHaveLength(1);
    expect(remaining[0].id).toBe("locked-1");
  });
});
