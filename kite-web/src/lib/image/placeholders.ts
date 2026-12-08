import { Layer } from "@/lib/types/image.gen";

export const DEFAULT_PLACEHOLDER_PHOTO = "/icons/icon-maskable-512x512.png";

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
    preview: "kite",
  },
  {
    key: "user.display_name",
    label: "Display Name",
    group: "Command User",
    preview: "Kite",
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
    preview: "/logo.png",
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
    preview: "@kite",
  },
  {
    key: "guild.name",
    label: "Server Name",
    group: "Server",
    preview: "Kite Community",
  },
  {
    key: "guild.icon_url",
    label: "Server Icon",
    group: "Server",
    preview: "/logo.png",
    isImage: true,
  },
  {
    key: "guild.banner_url",
    label: "Server Banner",
    group: "Server",
    preview: "/logo.png",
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
  if (key === "guild.icon") return "Server Icon";
  return key
    .split(".")
    .map((part) =>
      part
        .replace(/[_-]+/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase())
    )
    .join(" · ");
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
              { name: "Kite", score: "2,450 XP", avatar: DEFAULT_PLACEHOLDER_PHOTO },
              { name: "Nova", score: "1,890 XP", avatar: DEFAULT_PLACEHOLDER_PHOTO },
              { name: "Echo", score: "1,320 XP", avatar: DEFAULT_PLACEHOLDER_PHOTO },
            ];
          } else if (isImage) {
            fallbackValue = DEFAULT_PLACEHOLDER_PHOTO;
          } else if (isMax) {
            fallbackValue = /(xp|exp|score)/i.test(key) ? 2000 : 100;
          } else if (isNumeric) {
            if (/(xp|exp|score)/i.test(key)) fallbackValue = 1250;
            else if (/(count|total|members)/i.test(key)) fallbackValue = 500;
            else if (/(rank)/i.test(key)) fallbackValue = 1;
            else fallbackValue = 65;
          } else {
            fallbackValue = `Sample ${key}`;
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
