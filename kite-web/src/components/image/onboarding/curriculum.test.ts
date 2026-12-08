import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  BASIC_ONBOARDING_SECTIONS,
  ONBOARDING_CATEGORIES,
  ONBOARDING_SECTIONS,
} from "./curriculum";

const DOCS_ROOT = path.resolve(__dirname, "../../../../../kite-docs/docs");

describe("image editor onboarding curriculum", () => {
  it("contains concise unique walkthrough sections mapped to valid categories", () => {
    expect(ONBOARDING_SECTIONS).toHaveLength(34);
    expect(BASIC_ONBOARDING_SECTIONS).toHaveLength(10);

    const basicIds = new Set(BASIC_ONBOARDING_SECTIONS.map((s) => s.id));
    for (const requiredBasicId of [
      "overview",
      "canvas-dimensions",
      "layer-stack-and-ordering",
      "background-layer",
      "text-layer-overview",
      "image-layer-overview",
      "placeholder-syntax",
      "sample-preview-data",
      "generate-image-block",
      "server-preview-dialog",
    ]) {
      expect(
        basicIds.has(requiredBasicId),
        `Missing basic section: ${requiredBasicId}`
      ).toBe(true);
    }

    const categoryIds = new Set(ONBOARDING_CATEGORIES.map((c) => c.id));
    expect(categoryIds.size).toBe(6);

    const seenIds = new Set<string>();
    const seenDocPaths = new Set<string>();

    for (const section of ONBOARDING_SECTIONS) {
      expect(seenIds.has(section.id)).toBe(false);
      seenIds.add(section.id);

      expect(categoryIds.has(section.categoryId)).toBe(true);
      expect(section.title.trim().length).toBeGreaterThan(0);
      expect(section.body.trim().length).toBeGreaterThan(0);
      expect(section.target.selector.trim().length).toBeGreaterThan(0);

      expect(seenDocPaths.has(section.docPath)).toBe(false);
      seenDocPaths.add(section.docPath);
    }
  });

  it("does not reference nonexistent syntax, em dashes, or internal code symbols", () => {
    const forbiddenSubstrings = [
      "photo.vibrant",
      "{{index_1}}",
      "{{item.",
      "—",
      "ClampDimensions",
      "handlers_image.go",
      "fogleman/gg",
      "evalShowIf",
      "buildActionImageVars",
    ];
    const pipePlaceholderPattern = /\{\{[^}]+\s\|\s[^}]+\}\}/;

    for (const section of ONBOARDING_SECTIONS) {
      const textFields = [section.title, section.body, section.details || ""];

      for (const field of textFields) {
        for (const forbidden of forbiddenSubstrings) {
          expect(
            field.includes(forbidden),
            `Unexpected '${forbidden}' in section ${section.id}`
          ).toBe(false);
        }
        expect(
          pipePlaceholderPattern.test(field),
          `Unexpected pipe fallback syntax in section ${section.id}`
        ).toBe(false);
      }
    }
  });

  it("maps every category index and section docPath to an existing markdown file", () => {
    for (const category of ONBOARDING_CATEGORIES) {
      const relative = category.docIndexPath.replace(/^\//, "");
      const filePath = path.join(DOCS_ROOT, `${relative}.md`);
      expect(
        fs.existsSync(filePath),
        `Missing category doc: ${filePath}`
      ).toBe(true);
    }

    for (const section of ONBOARDING_SECTIONS) {
      const relative = section.docPath.replace(/^\//, "");
      const filePath = path.join(DOCS_ROOT, `${relative}.md`);
      expect(fs.existsSync(filePath), `Missing section doc: ${filePath}`).toBe(
        true
      );
    }
  });
});
