import { Layer } from "@/lib/types/image.gen";

export const DEFAULT_PLACEHOLDER_PHOTO = "/placeholder-image.png";

export interface BuiltinFlowPlaceholder {
  key: string;
  label: string;
  group: "Command User" | "Server" | "Channel";
  preview: string | number;
  isImage?: boolean;
  isNumeric?: boolean;
}

export const BUILTIN_FLOW_PLACEHOLDERS: BuiltinFlowPlaceholder[] = [
  {
    key: "user.username",
    label: "Username",
    group: "Command User",
    preview: "username",
  },
  {
    key: "user.display_name",
    label: "Display Name",
    group: "Command User",
    preview: "Display Name",
  },
  {
    key: "user.avatar_url",
    label: "Avatar URL",
    group: "Command User",
    preview: DEFAULT_PLACEHOLDER_PHOTO,
    isImage: true,
  },
  {
    key: "user.banner_url",
    label: "Banner URL",
    group: "Command User",
    preview: DEFAULT_PLACEHOLDER_PHOTO,
    isImage: true,
  },
  {
    key: "user.id",
    label: "User ID",
    group: "Command User",
    preview: "123456789012345678",
  },
  {
    key: "user.mention",
    label: "Mention",
    group: "Command User",
    preview: "@username",
  },
  {
    key: "guild.name",
    label: "Guild Name",
    group: "Server",
    preview: "Guild Name",
  },
  {
    key: "guild.icon_url",
    label: "Guild Icon",
    group: "Server",
    preview: DEFAULT_PLACEHOLDER_PHOTO,
    isImage: true,
  },
  {
    key: "guild.banner_url",
    label: "Guild Banner",
    group: "Server",
    preview: DEFAULT_PLACEHOLDER_PHOTO,
    isImage: true,
  },
  {
    key: "guild.member_count",
    label: "Member Count",
    group: "Server",
    preview: 1428,
    isNumeric: true,
  },
  {
    key: "guild.boost_count",
    label: "Boost Count",
    group: "Server",
    preview: 14,
    isNumeric: true,
  },
  {
    key: "guild.boost_level",
    label: "Boost Level",
    group: "Server",
    preview: 3,
    isNumeric: true,
  },
  {
    key: "channel.name",
    label: "Channel Name",
    group: "Channel",
    preview: "general",
  },
  {
    key: "channel.id",
    label: "Channel ID",
    group: "Channel",
    preview: "987654321098765432",
  },
];

const BUILTIN_BY_KEY = new Map<string, BuiltinFlowPlaceholder>(
  BUILTIN_FLOW_PLACEHOLDERS.map((item) => [item.key, item])
);

const AUTO_FLOW_ALIASES: Record<string, string> = {
  "user.avatar": "{{user.avatar_url}}",
  "guild.icon": "{{guild.icon_url}}",
};

export function resolveAutoFlowExpr(key: string): string | undefined {
  const clean = key.trim();
  if (BUILTIN_BY_KEY.has(clean)) {
    return `{{${clean}}}`;
  }
  return AUTO_FLOW_ALIASES[clean];
}

export function isPhotoColorExpression(key: string): boolean {
  const clean = key.trim();
  return (
    /\.(average|dominant|inverse|inverted|dominant_inverse|average_inverse|color)$/i.test(
      clean
    ) ||
    clean.startsWith("photo.") ||
    clean.startsWith("avatar.")
  );
}

export interface TemplateInputUsage {
  layerId: string;
  layerName: string;
  field: string;
}

export interface TemplateInputField {
  key: string;
  title: string;
  isImage: boolean;
  isNumeric: boolean;
  isMax: boolean;
  isList?: boolean;
  fallbackValue: any;
  autoFlowExpr?: string;
  usedBy: TemplateInputUsage[];
}

function humanizePlaceholderKey(key: string): string {
  const builtin = BUILTIN_BY_KEY.get(key);
  if (builtin) return builtin.label;
  if (key === "user.avatar") return "Avatar URL";
  if (key === "guild.icon") return "Guild Icon";
  return key
    .split(".")
    .map((part) =>
      part.replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
    )
    .join(" · ");
}

function humanizeFallbackValue(key: string): string {
  return (
    key
      .split(".")
      .map((part) =>
        part
          .replace(/[_-]+/g, " ")
          .trim()
          .replace(/\b\w/g, (c) => c.toUpperCase())
      )
      .filter(Boolean)
      .join(" ") || "Value"
  );
}

function collectLayerStringFields(
  obj: unknown,
  path: string,
  out: Array<{ field: string; value: string }>
) {
  if (typeof obj === "string") {
    if (obj.includes("{")) {
      out.push({ field: path, value: obj });
    }
    return;
  }
  if (Array.isArray(obj)) {
    for (let i = 0; i < obj.length; i++) {
      collectLayerStringFields(obj[i], `${path}[${i}]`, out);
    }
    return;
  }
  if (obj && typeof obj === "object") {
    for (const [k, v] of Object.entries(obj)) {
      if (k === "id" || k === "name" || k === "type") continue;
      collectLayerStringFields(v, path ? `${path}.${k}` : k, out);
    }
  }
}

const SKIPPED_LAYER_FIELDS = new Set([
  "item_template.name_field",
  "item_template.score_field",
  "item_template.avatar_field",
]);

function extractPlaceholderTokens(raw: string): string[] {
  const tokens: string[] = [];
  // Track double-brace spans so single-brace scanner ignores them.
  const doubleSpans: Array<[number, number]> = [];
  for (const m of raw.matchAll(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g)) {
    if (m[1]) tokens.push(m[1].trim());
    if (m.index !== undefined) {
      doubleSpans.push([m.index, m.index + m[0].length]);
    }
  }
  for (const m of raw.matchAll(/\{([a-zA-Z0-9_.-]+)\}/g)) {
    const idx = m.index ?? -1;
    const insideDouble = doubleSpans.some(
      ([s, e]) => idx >= s && idx + m[0].length <= e
    );
    if (!insideDouble && m[1]) {
      tokens.push(m[1].trim());
    }
  }
  return tokens;
}

export function extractTemplateInputs(layers: Layer[]): TemplateInputField[] {
  const byKey = new Map<string, TemplateInputField>();

  for (const layer of layers || []) {
    if (!layer || typeof layer !== "object") continue;

    const layerId = layer.id || "";
    const layerName = layer.name || layer.id || "Layer";

    const fields: Array<{ field: string; value: string }> = [];
    collectLayerStringFields(layer, "", fields);

    if (
      layer.type === "repeater" &&
      layer.items_expression &&
      !layer.items_expression.includes("{")
    ) {
      const bareKey = layer.items_expression.trim();
      if (bareKey) {
        fields.push({ field: "items_expression", value: `{{${bareKey}}}` });
      }
    }

    for (const { field, value } of fields) {
      if (SKIPPED_LAYER_FIELDS.has(field)) {
        continue;
      }

      const tokens = extractPlaceholderTokens(value);
      for (const key of tokens) {
        if (!key || isPhotoColorExpression(key)) continue;

        const builtin = BUILTIN_BY_KEY.get(key);
        const isList = field === "items_expression";
        const isImage =
          !isList &&
          (Boolean(builtin?.isImage) ||
            field === "image_url" ||
            (layer.type === "image" && field === "image_url") ||
            /(avatar|image|icon|photo|pfp|pic|banner|logo|thumbnail|img)/i.test(
              key
            ));

        const isMax =
          field === "max_value" || /(max|limit|target|goal)/i.test(key);

        const isNumeric =
          !isList &&
          (Boolean(builtin?.isNumeric) ||
            (layer.type === "progress_bar" && field === "value") ||
            isMax ||
            /(xp|exp|score|points|level|rank|count|total|members|percent|pct)/i.test(
              key
            ));

        let fallbackValue: any = builtin?.preview;
        if (fallbackValue === undefined) {
          if (isList) {
            fallbackValue = [
              {
                rank: 1,
                name: "User 1",
                score: "2,450 XP",
                avatar: DEFAULT_PLACEHOLDER_PHOTO,
              },
              {
                rank: 2,
                name: "User 2",
                score: "1,890 XP",
                avatar: DEFAULT_PLACEHOLDER_PHOTO,
              },
              {
                rank: 3,
                name: "User 3",
                score: "1,320 XP",
                avatar: DEFAULT_PLACEHOLDER_PHOTO,
              },
              {
                rank: 4,
                name: "User 4",
                score: "980 XP",
                avatar: DEFAULT_PLACEHOLDER_PHOTO,
              },
              {
                rank: 5,
                name: "User 5",
                score: "740 XP",
                avatar: DEFAULT_PLACEHOLDER_PHOTO,
              },
            ];
          } else if (isImage) {
            fallbackValue = DEFAULT_PLACEHOLDER_PHOTO;
          } else if (isMax) {
            fallbackValue = /(xp|exp|score)/i.test(key) ? 2000 : 100;
          } else if (isNumeric) {
            if (/(xp|exp|score)/i.test(key)) fallbackValue = 1250;
            else if (/(level)/i.test(key)) fallbackValue = 42;
            else if (/(count|total|members)/i.test(key)) fallbackValue = 500;
            else if (/(rank)/i.test(key)) fallbackValue = 1;
            else fallbackValue = 65;
          } else {
            fallbackValue = humanizeFallbackValue(key);
          }
        }

        const existing = byKey.get(key);
        if (!existing) {
          byKey.set(key, {
            key,
            title: humanizePlaceholderKey(key),
            isImage,
            isNumeric,
            isMax,
            isList,
            fallbackValue,
            autoFlowExpr: resolveAutoFlowExpr(key),
            usedBy: [{ layerId, layerName, field }],
          });
        } else {
          if (isList && !existing.isList) {
            existing.isList = true;
            if (!builtin) existing.fallbackValue = fallbackValue;
          }
          if (isImage && !existing.isImage) {
            existing.isImage = true;
            if (!builtin && !existing.isList) {
              existing.fallbackValue = DEFAULT_PLACEHOLDER_PHOTO;
            }
          } else if (
            isNumeric &&
            !existing.isImage &&
            !existing.isList &&
            !existing.isNumeric
          ) {
            existing.isNumeric = true;
            if (!builtin) existing.fallbackValue = fallbackValue;
          }
          const alreadyListed = existing.usedBy.some(
            (u) => u.layerId === layerId && u.field === field
          );
          if (!alreadyListed) {
            existing.usedBy.push({ layerId, layerName, field });
          }
        }
      }
    }
  }

  return Array.from(byKey.values());
}

function getNestedPreviewValue(obj: Record<string, any>, key: string): any {
  if (!obj) return undefined;
  if (obj[key] !== undefined) return obj[key];
  if (!key.includes(".")) return undefined;
  let cur: any = obj;
  for (const part of key.split(".")) {
    if (cur == null || typeof cur !== "object") return undefined;
    cur = cur[part];
  }
  return cur;
}

function setPreviewValue(
  obj: Record<string, any>,
  key: string,
  value: any
): void {
  if (obj[key] !== undefined || !key.includes(".")) {
    obj[key] = value;
  }
  if (key.includes(".")) {
    const parts = key.split(".");
    let cur: any = obj;
    for (let i = 0; i < parts.length - 1; i++) {
      if (typeof cur[parts[i]] !== "object" || cur[parts[i]] === null) {
        cur[parts[i]] = {};
      }
      cur = cur[parts[i]];
    }
    cur[parts[parts.length - 1]] = value;
  }
}

function isValidImagePreviewUrl(val: string): boolean {
  const s = val.trim();
  return (
    s.startsWith("http://") ||
    s.startsWith("https://") ||
    s.startsWith("data:") ||
    s.startsWith("blob:") ||
    s.startsWith("/")
  );
}

/**
 * Resolves a preview/render context from stored user overrides (`sampleData`),
 * filling any missing or blank template input with its generalized default.
 */
export function resolvePreviewSampleData(
  layers: Layer[],
  sampleData: Record<string, any> = {}
): Record<string, any> {
  const resolved: Record<string, any> = JSON.parse(
    JSON.stringify(sampleData || {})
  );

  for (const input of extractTemplateInputs(layers || [])) {
    const currentVal = getNestedPreviewValue(resolved, input.key);
    const isBlank =
      currentVal === undefined ||
      currentVal === null ||
      (typeof currentVal === "string" && currentVal.trim() === "");

    if (isBlank) {
      setPreviewValue(resolved, input.key, input.fallbackValue);
      continue;
    }

    if (input.isImage) {
      if (
        typeof currentVal !== "string" ||
        !isValidImagePreviewUrl(currentVal)
      ) {
        setPreviewValue(resolved, input.key, DEFAULT_PLACEHOLDER_PHOTO);
      }
      continue;
    }

    if (input.isNumeric && typeof currentVal === "string") {
      const trimmed = currentVal.trim();
      const parsed = Number(trimmed);
      if (trimmed !== "" && Number.isFinite(parsed)) {
        setPreviewValue(resolved, input.key, parsed);
      }
    }
  }

  return resolved;
}

export function suggestUniquePlaceholderName(
  baseName: string,
  existingKeys: Iterable<string>
): string {
  const sanitized =
    baseName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_.-]+/g, "_")
      .replace(/^_+|_+$/g, "") || "value";

  const used = new Set(
    Array.from(existingKeys, (k) => k.trim().toLowerCase()).filter(Boolean)
  );

  if (!used.has(sanitized)) return sanitized;

  let suffix = 2;
  while (used.has(`${sanitized}_${suffix}`)) {
    suffix++;
  }
  return `${sanitized}_${suffix}`;
}
