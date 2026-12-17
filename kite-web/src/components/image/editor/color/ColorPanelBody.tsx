import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { HexColorPicker } from "react-colorful";
import { CheckIcon, PipetteIcon, PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  DEFAULT_PLACEHOLDER_PHOTO,
  resolvePreviewSampleData,
  useImageEditorStore,
} from "@/lib/image/state";
import {
  extractColorsFromImage,
  getCachedPhotoColors,
  getDistinctFallbackColors,
  invertHexColor,
  isLightColor,
  rgbToHex,
  toHexColor,
} from "@/lib/image/photoColors";
import { Layer } from "@/lib/types/image.gen";
import {
  DEFAULT_COLORS,
  DEFAULT_SAVED_COLORS,
  DYNAMIC_COLOR_RE,
  DYNAMIC_KIND_LABELS,
  PHOTO_KINDS,
  PhotoSource,
  RECENT_KEY,
  SAVED_KEY,
  buildPhotoSourceMetadata,
  extractDocumentColors,
  hexToRgb,
  isDynamicColor,
  isHexColor,
  pushRecentColor,
  readList,
  slugify,
  useResolvedHex,
  writeList,
} from "./colorUtils";
import { Section, Swatch, SwatchGrid } from "./ColorSwatches";

export function ColorPanelBody({
  value,
  placeholder = "#000000",
  onChange,
  className,
}: {
  value: string;
  placeholder?: string;
  onChange: (v: string) => void;
  className?: string;
}) {
  const template = useImageEditorStore((s) => s.template);
  const setHighlightedLayerId = useImageEditorStore(
    (s) => s.setHighlightedLayerId
  );
  const sampleData = useMemo(
    () =>
      resolvePreviewSampleData(
        template.data?.layers || [],
        template.sample_data
      ),
    [template.data?.layers, template.sample_data]
  );

  const [currentValue, setCurrentValue] = useState<string>(value);
  useEffect(() => {
    setCurrentValue(value);
  }, [value]);

  const resolvedHex = useResolvedHex(currentValue, placeholder);
  const dynamic = isDynamicColor(currentValue);
  const dynamicMatch = dynamic
    ? currentValue.trim().match(DYNAMIC_COLOR_RE)
    : null;

  const [typedHex, setTypedHex] = useState<string | null>(null);
  const displayHexText = typedHex ?? resolvedHex.toUpperCase();

  const [recent, setRecent] = useState<string[]>([]);
  const [saved, setSaved] = useState<string[]>([]);
  const [editingSaved, setEditingSaved] = useState(false);
  const [photos, setPhotos] = useState<PhotoSource[]>([]);
  const [selectedPhotoKey, setSelectedPhotoKey] = useState<string>("");
  const lastCommitted = useRef<string | null>(null);

  useEffect(() => {
    setRecent(readList(RECENT_KEY, []));
    setSaved(readList(SAVED_KEY, DEFAULT_SAVED_COLORS));
    const sync = () => setRecent(readList(RECENT_KEY, []));
    window.addEventListener("kite-recent-colors", sync);
    return () => window.removeEventListener("kite-recent-colors", sync);
  }, []);

  useEffect(() => {
    return () => {
      if (lastCommitted.current) pushRecentColor(lastCommitted.current);
      setHighlightedLayerId(null);
    };
  }, [setHighlightedLayerId]);

  const commit = useCallback(
    (next: string) => {
      setCurrentValue(next);
      setTypedHex(null);
      lastCommitted.current = isHexColor(next) ? toHexColor(next) : null;
      onChange(next);
    },
    [onChange]
  );

  const saveCurrent = () => {
    setSaved((prev) => {
      if (prev.includes(resolvedHex)) return prev;
      const next = [...prev, resolvedHex];
      writeList(SAVED_KEY, next);
      return next;
    });
  };

  const removeSaved = (hex: string) => {
    setSaved((prev) => {
      const next = prev.filter((c) => c !== hex);
      writeList(SAVED_KEY, next);
      if (next.length === 0) setEditingSaved(false);
      return next;
    });
  };

  const hasEyeDropper = typeof window !== "undefined" && "EyeDropper" in window;
  const pickFromScreen = async () => {
    try {
      const res = await new (window as any).EyeDropper().open();
      if (res?.sRGBHex) commit(toHexColor(res.sRGBHex));
    } catch {
      // cancelled
    }
  };

  const documentColors = useMemo(
    () => extractDocumentColors(template.data?.layers),
    [template.data?.layers]
  );

  const layersRef = useRef<Layer[]>(template.data?.layers || []);
  layersRef.current = template.data?.layers || [];

  const imageLayerKey = useMemo(() => {
    const imgLayers = (template.data?.layers || []).filter(
      (l: Layer) => l.type === "image"
    );
    return imgLayers.map((l: Layer) => `${l.id}:${l.image_url}`).join(";");
  }, [template.data?.layers]);

  useEffect(() => {
    const sources = buildPhotoSourceMetadata(layersRef.current, sampleData);
    if (sources.length === 0) {
      setPhotos([]);
      return;
    }

    let cancelled = false;
    const build = () => {
      if (cancelled) return;
      setPhotos(
        sources.map((s) => {
          const c =
            getCachedPhotoColors(s.url) ||
            getDistinctFallbackColors(
              s.url === DEFAULT_PLACEHOLDER_PHOTO ? s.key : s.url,
              s.slotIndex
            );
          return {
            ...s,
            colors: {
              dominant: c.dominant,
              average: c.average,
              inverse: c.inverse || invertHexColor(c.average),
            },
          };
        })
      );
    };

    build();
    sources.forEach((s) => {
      if (!getCachedPhotoColors(s.url)) {
        extractColorsFromImage(s.url, build, s.slotIndex);
      }
    });

    window.addEventListener("photo-colors-ready", build);
    return () => {
      cancelled = true;
      window.removeEventListener("photo-colors-ready", build);
    };
  }, [imageLayerKey, sampleData]);

  const activePhoto = useMemo(() => {
    if (photos.length === 0) return null;
    if (selectedPhotoKey) {
      const found = photos.find((p) => p.key === selectedPhotoKey);
      if (found) return found;
    }
    if (dynamicMatch) {
      const targetVar = dynamicMatch[1].toLowerCase();
      const exact = photos.find(
        (p) =>
          p.varName.toLowerCase() === targetVar ||
          p.key.toLowerCase() === targetVar
      );
      if (exact) return exact;

      const matched = photos.find(
        (p) =>
          p.layerName.toLowerCase() === targetVar ||
          slugify(p.layerName) === targetVar
      );
      if (matched) return matched;
    }
    return photos[0];
  }, [photos, selectedPhotoKey, dynamicMatch]);

  const handlePhotoChange = (newKey: string) => {
    setSelectedPhotoKey(newKey);
    const chosen = photos.find((p) => p.key === newKey);
    if (!chosen) return;

    if (dynamicMatch) {
      const kind = dynamicMatch[2];
      const normalizedKind =
        kind === "color"
          ? "average"
          : kind === "inverted" || kind === "average_inverse"
          ? "inverse"
          : kind;
      commit(`{{${chosen.varName}.${normalizedKind}}}`);
    }
  };

  const staticSelected = (hex: string) =>
    !dynamic && toHexColor(hex) === resolvedHex;
  const rgb = hexToRgb(resolvedHex);

  return (
    <ScrollArea className="flex-1 min-h-0 w-full [&_[data-radix-scroll-area-viewport]]:overscroll-contain">
      <div className={cn("space-y-4 px-4 py-3 pb-8", className)}>
        {photos.length > 0 && activePhoto && (
          <section className="space-y-2">
            <div className="flex h-6 items-center justify-between gap-2">
              <h4 className="text-xs font-medium text-muted-foreground shrink-0">
                From image
              </h4>

              {photos.length > 1 ? (
                <Select
                  value={activePhoto.key}
                  onValueChange={handlePhotoChange}
                  onOpenChange={(isOpen) => {
                    if (!isOpen) setHighlightedLayerId(null);
                  }}
                >
                  <SelectTrigger
                    onMouseEnter={() =>
                      setHighlightedLayerId(activePhoto.layerId || null)
                    }
                    onMouseLeave={() => setHighlightedLayerId(null)}
                    className="h-6 w-auto max-w-[200px] gap-1.5 px-2 py-0 text-[11px] border-border/60 bg-muted/40 cursor-pointer"
                  >
                    <div className="flex items-center gap-1.5 truncate">
                      <img
                        src={activePhoto.url}
                        alt=""
                        className="size-3.5 rounded-sm object-cover shrink-0"
                      />
                      <span className="truncate">{activePhoto.layerName}</span>
                    </div>
                  </SelectTrigger>
                  <SelectContent align="end" className="z-[60]">
                    {photos.map((p) => (
                      <SelectItem
                        key={p.key}
                        value={p.key}
                        onMouseEnter={() =>
                          setHighlightedLayerId(p.layerId || null)
                        }
                        onFocus={() => setHighlightedLayerId(p.layerId || null)}
                        onMouseLeave={() => setHighlightedLayerId(null)}
                        className="text-xs cursor-pointer"
                      >
                        <div className="flex items-center gap-2">
                          <img
                            src={p.url}
                            alt=""
                            className="size-4 rounded-sm object-cover shrink-0"
                          />
                          <span className="truncate">{p.layerName}</span>
                          <span className="text-[10px] text-muted-foreground font-mono">
                            ({p.varName})
                          </span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <div
                  onMouseEnter={() =>
                    setHighlightedLayerId(activePhoto.layerId || null)
                  }
                  onMouseLeave={() => setHighlightedLayerId(null)}
                  className="flex items-center gap-1.5 text-[11px] text-muted-foreground truncate max-w-[190px] cursor-default rounded px-1 py-0.5 transition-colors hover:bg-muted/60 hover:text-foreground"
                >
                  <img
                    src={activePhoto.url}
                    alt=""
                    className="size-3.5 rounded-sm object-cover shrink-0"
                  />
                  <span className="truncate">{activePhoto.layerName}</span>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="grid grid-cols-3 gap-1.5">
                {PHOTO_KINDS.map(({ kind, label, hint }) => {
                  const token = `{{${activePhoto.varName}.${kind}}}`;
                  const active =
                    !!dynamicMatch &&
                    (dynamicMatch[1].toLowerCase() ===
                      activePhoto.varName.toLowerCase() ||
                      dynamicMatch[1].toLowerCase() ===
                        activePhoto.key.toLowerCase()) &&
                    (DYNAMIC_KIND_LABELS[dynamicMatch[2]] || "") === label;
                  return (
                    <button
                      key={kind}
                      type="button"
                      onClick={() => commit(token)}
                      onMouseEnter={() =>
                        setHighlightedLayerId(activePhoto.layerId || null)
                      }
                      onMouseLeave={() => setHighlightedLayerId(null)}
                      title={`${hint}. Updates automatically from ${activePhoto.layerName}.`}
                      aria-pressed={active}
                      className={cn(
                        "flex flex-col overflow-hidden rounded-md border text-left transition-colors hover:border-foreground/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
                        active && "border-foreground ring-1 ring-foreground"
                      )}
                    >
                      <span
                        className="flex h-7 items-center justify-center"
                        style={{ backgroundColor: activePhoto.colors[kind] }}
                      >
                        {active && (
                          <CheckIcon
                            className={cn(
                              "size-3.5",
                              isLightColor(activePhoto.colors[kind])
                                ? "text-black"
                                : "text-white"
                            )}
                            strokeWidth={3}
                          />
                        )}
                      </span>
                      <span className="px-1.5 py-1 text-[11px] font-medium leading-tight">
                        {label}
                      </span>
                    </button>
                  );
                })}
              </div>

              <p
                onMouseEnter={() =>
                  setHighlightedLayerId(activePhoto.layerId || null)
                }
                onMouseLeave={() => setHighlightedLayerId(null)}
                className="text-[11px] leading-snug text-muted-foreground"
              >
                Linked to{" "}
                <span className="font-mono text-foreground">
                  {activePhoto.layerName}
                </span>{" "}
                (
                <span className="font-mono text-muted-foreground">
                  {activePhoto.varName}
                </span>
                ). Recalculates dynamically when generated.
              </p>
            </div>
          </section>
        )}

        {documentColors.length > 0 && (
          <Section title="In this design">
            <SwatchGrid>
              {documentColors.map((c) => (
                <Swatch
                  key={c}
                  color={c}
                  selected={staticSelected(c)}
                  onSelect={() => commit(c)}
                />
              ))}
            </SwatchGrid>
          </Section>
        )}

        <Section
          title="Saved"
          action={
            saved.length > 0 && (
              <button
                type="button"
                onClick={() => setEditingSaved((e) => !e)}
                className="text-xs text-muted-foreground hover:text-foreground cursor-pointer"
              >
                {editingSaved ? "Done" : "Edit"}
              </button>
            )
          }
        >
          <SwatchGrid>
            {saved.map((c) => (
              <Swatch
                key={c}
                color={c}
                label="Saved"
                selected={staticSelected(c)}
                onSelect={() => commit(c)}
                onRemove={editingSaved ? () => removeSaved(c) : undefined}
              />
            ))}
            {!editingSaved && (
              <button
                type="button"
                onClick={saveCurrent}
                disabled={saved.includes(resolvedHex)}
                title="Save current color"
                aria-label="Save current color"
                className="flex aspect-square items-center justify-center rounded-md border border-dashed text-muted-foreground transition-colors hover:border-foreground/40 hover:text-foreground disabled:pointer-events-none disabled:opacity-40 cursor-pointer"
              >
                <PlusIcon className="size-3.5" />
              </button>
            )}
          </SwatchGrid>
        </Section>

        {recent.length > 0 && (
          <Section title="Recent">
            <SwatchGrid>
              {recent.map((c) => (
                <Swatch
                  key={c}
                  color={c}
                  selected={staticSelected(c)}
                  onSelect={() => commit(c)}
                />
              ))}
            </SwatchGrid>
          </Section>
        )}

        <Section title="Default">
          <SwatchGrid>
            {DEFAULT_COLORS.map((c) => (
              <Swatch
                key={c}
                color={c}
                selected={staticSelected(c)}
                onSelect={() => commit(c)}
              />
            ))}
          </SwatchGrid>
        </Section>

        <Section title="Custom">
          <div className="space-y-2.5">
            <div className="kite-color-picker" data-vaul-no-drag>
              <HexColorPicker color={resolvedHex} onChange={commit} />
            </div>

            <div className="flex items-center gap-1.5">
              <Input
                value={displayHexText}
                onChange={(e) => {
                  const v = e.target.value;
                  setTypedHex(v);
                  const withHash = v.startsWith("#") ? v : `#${v}`;
                  if (isHexColor(withHash)) commit(toHexColor(withHash));
                }}
                onBlur={() => setTypedHex(null)}
                spellCheck={false}
                aria-label="Hex color"
                className="h-8 min-w-0 flex-[1.6] px-2 font-mono text-xs uppercase"
              />
              {(["R", "G", "B"] as const).map((ch, i) => (
                <label key={ch} className="relative min-w-0 flex-1">
                  <span className="pointer-events-none absolute left-1.5 top-1/2 -translate-y-1/2 text-[10px] font-medium text-muted-foreground">
                    {ch}
                  </span>
                  <Input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={255}
                    value={rgb[i]}
                    onChange={(e) => {
                      const n = Math.max(
                        0,
                        Math.min(255, parseInt(e.target.value, 10) || 0)
                      );
                      const next = [...rgb] as [number, number, number];
                      next[i] = n;
                      commit(rgbToHex(next[0], next[1], next[2]));
                    }}
                    aria-label={
                      ch === "R" ? "Red" : ch === "G" ? "Green" : "Blue"
                    }
                    className="h-8 pl-4 pr-0.5 text-xs tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                  />
                </label>
              ))}
              {hasEyeDropper && (
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={pickFromScreen}
                  title="Pick a color from the screen"
                  aria-label="Pick a color from the screen"
                  className="size-8 shrink-0 cursor-pointer"
                >
                  <PipetteIcon className="size-3.5" />
                </Button>
              )}
            </div>
          </div>
        </Section>
      </div>
    </ScrollArea>
  );
}
