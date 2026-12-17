import { describe, expect, it } from "vitest";
import { Layer } from "@/lib/types/image.gen";
import {
  DEFAULT_PLACEHOLDER_PHOTO,
  extractTemplateInputs,
  isPhotoColorExpression,
  resolveAutoFlowExpr,
  resolvePreviewSampleData,
  suggestUniquePlaceholderName,
} from "./placeholders";
import { syncSampleDataWithLayers } from "./state";

function makeTextLayer(
  id: string,
  name: string,
  content: string,
  extra: Partial<Layer> = {}
): Layer {
  return {
    id,
    name,
    type: "text",
    x: 0,
    y: 0,
    width: 200,
    height: 40,
    rotation: 0,
    opacity: 1,
    visible: true,
    content,
    ...extra,
  } as Layer;
}

function makeImageLayer(
  id: string,
  name: string,
  image_url: string,
  extra: Partial<Layer> = {}
): Layer {
  return {
    id,
    name,
    type: "image",
    x: 0,
    y: 0,
    width: 100,
    height: 100,
    rotation: 0,
    opacity: 1,
    visible: true,
    image_url,
    ...extra,
  } as Layer;
}

describe("placeholders extraction & helpers", () => {
  it("produces 0 inputs for static layers even when layer names collide", () => {
    const layers: Layer[] = [
      makeTextLayer("title-a", "Title", "Welcome to the server!"),
      makeTextLayer("title-b", "Title", "Second static heading"),
      makeImageLayer("bg-1", "Background", "https://example.com/bg.png"),
    ];

    expect(extractTemplateInputs(layers)).toEqual([]);
  });

  it("deduplicates shared placeholders and records multi-layer usage", () => {
    const layers: Layer[] = [
      makeTextLayer("text-1", "Greeting", "Hello {{user.username}}"),
      makeTextLayer("text-2", "Shadow", "{{user.username}}"),
    ];

    const inputs = extractTemplateInputs(layers);
    expect(inputs).toHaveLength(1);
    expect(inputs[0].key).toBe("user.username");
    expect(inputs[0].autoFlowExpr).toBe("{{user.username}}");
    expect(inputs[0].usedBy).toEqual([
      { layerId: "text-1", layerName: "Greeting", field: "content" },
      { layerId: "text-2", layerName: "Shadow", field: "content" },
    ]);
  });

  it("extracts distinct unique multi-layer placeholders cleanly", () => {
    const layers: Layer[] = [
      makeTextLayer("title-1", "Title", "{{title_1}}"),
      makeTextLayer("title-2", "Title", "{{title_2}}"),
      makeImageLayer("avatar-1", "Avatar", "{{avatar_1}}"),
      makeImageLayer("avatar-2", "Avatar", "{{avatar_2}}"),
    ];

    const inputs = extractTemplateInputs(layers);
    expect(inputs.map((i) => i.key)).toEqual([
      "title_1",
      "title_2",
      "avatar_1",
      "avatar_2",
    ]);

    const byKey = new Map(inputs.map((i) => [i.key, i]));
    expect(byKey.get("title_1")?.isImage).toBe(false);
    expect(byKey.get("title_2")?.isImage).toBe(false);
    expect(byKey.get("avatar_1")?.isImage).toBe(true);
    expect(byKey.get("avatar_2")?.isImage).toBe(true);
  });

  it("excludes photo color expressions", () => {
    expect(isPhotoColorExpression("photo.average")).toBe(true);
    expect(isPhotoColorExpression("hero.dominant")).toBe(true);
    expect(isPhotoColorExpression("avatar.inverse")).toBe(true);
    expect(isPhotoColorExpression("card.dominant_inverse")).toBe(true);
    expect(isPhotoColorExpression("user.avatar_url")).toBe(false);

    const layers: Layer[] = [
      makeTextLayer("color-text", "Colored", "{{user.username}}", {
        color: "{{hero.dominant}}",
        background_color: "{{photo.average}}",
        border_color: "{{avatar.inverse}}",
        tint_color: "{{card.dominant_inverse}}",
      } as Partial<Layer>),
    ];

    const inputs = extractTemplateInputs(layers);
    expect(inputs.map((i) => i.key)).toEqual(["user.username"]);
  });

  it("extracts placeholders from fill_gradient stops and show_if expressions", () => {
    const layers: Layer[] = [
      makeTextLayer("grad-layer", "Banner", "Static text", {
        show_if: "{{show_banner}}",
        fill_gradient: {
          angle: 90,
          stops: [
            { color: "{{grad_start}}", offset: 0 },
            { color: "{{grad_end}}", offset: 1 },
          ],
        },
      } as Partial<Layer>),
    ];

    const inputs = extractTemplateInputs(layers);
    expect(inputs.map((i) => i.key)).toEqual([
      "show_banner",
      "grad_start",
      "grad_end",
    ]);
  });

  it("resolves autoFlowExpr for built-ins and aliases, and returns undefined for custom keys", () => {
    expect(resolveAutoFlowExpr("user.username")).toBe("{{user.username}}");
    expect(resolveAutoFlowExpr("user.avatar")).toBe("{{user.avatar_url}}");
    expect(resolveAutoFlowExpr("guild.icon")).toBe("{{guild.icon_url}}");
    expect(resolveAutoFlowExpr("title_1")).toBeUndefined();
  });

  it("suggests unique incremented placeholder names without collisions", () => {
    expect(suggestUniquePlaceholderName("title", [])).toBe("title");
    expect(suggestUniquePlaceholderName("title", ["title"])).toBe("title_2");
    expect(suggestUniquePlaceholderName("Title", ["title", "title_2"])).toBe(
      "title_3"
    );
  });

  it("extracts repeater list inputs, bare legacy expressions, and color fields while skipping field mappings", () => {
    const layers: Layer[] = [
      {
        id: "rep-1",
        name: "Leaderboard",
        type: "repeater",
        x: 0,
        y: 0,
        width: 400,
        height: 220,
        rotation: 0,
        opacity: 1,
        visible: true,
        items_expression: "{{leaderboard}}",
        item_template: {
          show_rank: true,
          show_avatar: true,
          avatar_field: "avatar",
          name_field: "name",
          score_field: "score",
          rank_color: "{{accent_color}}",
          score_color: "{{accent_color}}",
          row_background_color: "rgba(255,255,255,0.08)",
        },
      } as Layer,
      {
        id: "rep-legacy",
        name: "Legacy Repeater",
        type: "repeater",
        x: 0,
        y: 240,
        width: 400,
        height: 160,
        rotation: 0,
        opacity: 1,
        visible: true,
        items_expression: "legacy_scores",
        item_template: {
          show_rank: false,
          show_avatar: false,
          name_field: "{{should_be_skipped}}",
          score_field: "{{also_skipped}}",
          avatar_field: "{{avatar_skipped}}",
        },
      } as Layer,
    ];

    const inputs = extractTemplateInputs(layers);
    const byKey = new Map(inputs.map((i) => [i.key, i]));

    expect(inputs.map((i) => i.key)).toEqual([
      "leaderboard",
      "accent_color",
      "legacy_scores",
    ]);
    expect(byKey.get("leaderboard")?.isList).toBe(true);
    expect(Array.isArray(byKey.get("leaderboard")?.fallbackValue)).toBe(true);
    expect(byKey.get("legacy_scores")?.isList).toBe(true);
    expect(byKey.get("accent_color")?.usedBy).toHaveLength(2);
    expect(byKey.has("should_be_skipped")).toBe(false);
    expect(byKey.has("also_skipped")).toBe(false);
    expect(byKey.has("avatar_skipped")).toBe(false);
  });

  it("uses generalized defaults and /placeholder-image.png without persisting defaults into blank fields", () => {
    expect(DEFAULT_PLACEHOLDER_PHOTO).toBe("/placeholder-image.png");

    const layers: Layer[] = [
      makeTextLayer("guild", "Guild", "{{guild.name}}"),
      makeTextLayer("user", "User", "{{user.username}}"),
      makeTextLayer("custom", "Custom", "{{guild_name}}"),
      makeImageLayer("avatar", "Avatar", "{{user.avatar_url}}"),
    ];

    const inputs = extractTemplateInputs(layers);
    const byKey = new Map(inputs.map((i) => [i.key, i]));

    expect(byKey.get("guild.name")?.title).toBe("Guild Name");
    expect(byKey.get("guild.name")?.fallbackValue).toBe("Guild Name");
    expect(byKey.get("user.username")?.fallbackValue).toBe("username");
    expect(byKey.get("guild_name")?.fallbackValue).toBe("Guild Name");
    expect(byKey.get("user.avatar_url")?.fallbackValue).toBe(
      "/placeholder-image.png"
    );

    // Blank / unset sample_data resolves generalized defaults for canvas & preview render
    const resolved = resolvePreviewSampleData(layers, {});
    expect(resolved.guild?.name).toBe("Guild Name");
    expect(resolved.user?.username).toBe("username");
    expect(resolved.guild_name).toBe("Guild Name");
    expect(resolved.user?.avatar_url).toBe("/placeholder-image.png");

    // User overrides take precedence over generalized defaults
    const overridden = resolvePreviewSampleData(layers, {
      guild: { name: "My Server" },
      user: { username: "alice", avatar_url: "https://example.com/a.png" },
    });
    expect(overridden.guild.name).toBe("My Server");
    expect(overridden.user.username).toBe("alice");
    expect(overridden.user.avatar_url).toBe("https://example.com/a.png");

    // syncSampleDataWithLayers keeps blank and default values out of stored sample_data
    const synced = syncSampleDataWithLayers(layers, {
      guild: { name: "Guild Name" },
      guild_name: "   ",
      user: {
        username: "alice",
        avatar_url: "/icons/icon-maskable-512x512.png",
      },
      stale_key: "ignored",
    });
    expect(synced).toEqual({
      user: { username: "alice" },
    });
  });
});
