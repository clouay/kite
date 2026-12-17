import { useContext, useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  CircleAlertIcon,
  Code2Icon,
  ExternalLinkIcon,
  PencilIcon,
  PlusIcon,
  SlidersHorizontalIcon,
  TrashIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import ImageCreateDialog from "@/components/image/ImageCreateDialog";
import { FlowReadOnlyContext } from "@/lib/flow/context";
import { useImageTemplates } from "@/lib/hooks/api";
import { useAppId } from "@/lib/hooks/params";
import {
  extractTemplateInputs,
  TemplateInputField,
} from "@/lib/image/placeholders";
import { Layer } from "@/lib/types/image.gen";
import { BaseInput, InputProps } from "./FlowNodeEditor";

export function ImageTemplateInput({ data, updateData, errors }: InputProps) {
  const appId = useAppId();
  const templates = useImageTemplates(appId);
  const readOnly = useContext(FlowReadOnlyContext);

  const selectedId = data.image_template_id || "";
  const isMissingTemplate =
    Boolean(selectedId) &&
    templates !== undefined &&
    !templates.some((t) => t?.id === selectedId);

  return (
    <div className="space-y-2">
      <div className="flex space-x-2 items-end">
        <BaseInput
          type="select"
          field="image_template_id"
          title="Image template"
          description="Select an image template to render."
          options={templates
            ?.filter((t): t is NonNullable<typeof t> => !!t)
            .map((t) => ({
              value: t.id,
              label: t.name,
            }))}
          value={selectedId}
          updateValue={(v) => {
            updateData({ image_template_id: v || undefined });
          }}
          errors={errors}
          clearable
        />
        {!readOnly &&
          (selectedId ? (
            !isMissingTemplate && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="outline" size="icon" asChild>
                    <Link
                      href={{
                        pathname: "/apps/[appId]/images/[imageId]",
                        query: {
                          appId,
                          imageId: selectedId,
                        },
                      }}
                      target="_blank"
                    >
                      <PencilIcon className="h-5 w-5" />
                    </Link>
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Edit image template</TooltipContent>
              </Tooltip>
            )
          ) : (
            <ImageCreateDialog
              noRedirect
              onCreated={(v) => updateData({ image_template_id: v })}
            >
              <Button variant="outline" size="icon">
                <PlusIcon className="h-5 w-5" />
              </Button>
            </ImageCreateDialog>
          ))}
      </div>

      {isMissingTemplate && (
        <div className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-2.5 py-2 text-xs text-destructive">
          <CircleAlertIcon className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            Selected image template was deleted or cannot be found. Choose a
            different template to run this block.
          </span>
          <div className="text-[11px] text-muted-foreground rounded-md border border-border/50 bg-muted/20 px-2.5 py-2">
            Use{" "}
            <code className="text-foreground">{"{{result('...').url}}"}</code>{" "}
            in an embed image, media gallery, or message content.
          </div>
        </div>
      )}
    </div>
  );
}

export function ImageVariablesInput({ data, updateData, errors }: InputProps) {
  const appId = useAppId();
  const templates = useImageTemplates(appId);
  const readOnly = useContext(FlowReadOnlyContext);
  const [viewMode, setViewMode] = useState<"fields" | "json">("fields");
  const [jsonSwitchError, setJsonSwitchError] = useState<string | null>(null);

  const selectedTemplate = templates?.find(
    (t) => t?.id === data.image_template_id
  );
  const templateLayers = (
    selectedTemplate?.data as { layers?: Layer[] } | undefined
  )?.layers;

  const parsedValues = useMemo<Record<string, string>>(() => {
    if (!data.image_variables) return {};
    try {
      const obj = JSON.parse(data.image_variables);
      if (typeof obj === "object" && obj !== null) {
        const result: Record<string, string> = {};
        for (const [k, v] of Object.entries(obj)) {
          result[k] = typeof v === "object" ? JSON.stringify(v) : String(v);
        }
        return result;
      }
    } catch {
      // ignore invalid JSON while editing
    }
    return {};
  }, [data.image_variables]);

  const templateInputs = useMemo<TemplateInputField[]>(
    () => extractTemplateInputs(templateLayers || []),
    [templateLayers]
  );

  const unusedSavedKeys = useMemo(() => {
    const activeKeys = new Set(templateInputs.map((i) => i.key));
    const unused: string[] = [];
    const seen = new Set<string>();
    for (const rawKey of Object.keys(parsedValues)) {
      const cleanKey = rawKey.replace(/^\{\{\s*|\s*\}\}$/g, "").trim();
      if (!cleanKey || activeKeys.has(cleanKey) || seen.has(cleanKey)) {
        continue;
      }
      seen.add(cleanKey);
      unused.push(rawKey);
    }
    return unused;
  }, [parsedValues, templateInputs]);

  const getRowValue = (key: string): string => {
    if (parsedValues[key] !== undefined) return parsedValues[key];
    if (parsedValues[`{{${key}}}`] !== undefined) {
      return parsedValues[`{{${key}}}`];
    }
    return "";
  };

  const commitValues = (next: Record<string, string>) => {
    updateData({
      image_variables:
        Object.keys(next).length > 0
          ? JSON.stringify(next, null, 2)
          : undefined,
    });
  };

  const updateField = (key: string, value: string) => {
    const next = { ...parsedValues };
    delete next[key];
    delete next[`{{${key}}}`];
    if (value.trim() !== "") {
      next[key] = value;
    }
    commitValues(next);
  };

  const deleteRawKey = (rawKey: string) => {
    const cleanKey = rawKey.replace(/^\{\{\s*|\s*\}\}$/g, "").trim();
    const next = { ...parsedValues };
    delete next[rawKey];
    if (cleanKey) {
      delete next[cleanKey];
      delete next[`{{${cleanKey}}}`];
    }
    commitValues(next);
  };

  if (!data.image_template_id) {
    return (
      <div className="rounded-lg border border-border/60 bg-muted/20 p-4 text-center">
        <div className="text-xs text-muted-foreground">
          Select an image template above to configure its inputs.
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <div className="font-medium text-foreground text-sm">
            Template inputs
          </div>
          <div className="text-muted-foreground text-xs">
            Fill in dynamic {"{{placeholders}}"} used by the template layers.
          </div>
        </div>
        <div className="flex items-center space-x-1 shrink-0">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 text-xs flex items-center space-x-1 px-2 text-muted-foreground hover:text-foreground"
            onClick={() => {
              if (viewMode === "fields") {
                setJsonSwitchError(null);
                setViewMode("json");
                return;
              }
              const raw = (data.image_variables || "").trim();
              if (raw !== "") {
                try {
                  const parsed = JSON.parse(raw);
                  if (
                    typeof parsed !== "object" ||
                    parsed === null ||
                    Array.isArray(parsed)
                  ) {
                    setJsonSwitchError(
                      "Variables JSON must be an object before switching to fields."
                    );
                    toast.error(
                      "Fix invalid JSON before switching to form fields."
                    );
                    return;
                  }
                } catch {
                  setJsonSwitchError(
                    "Invalid JSON syntax. Fix it before switching to fields."
                  );
                  toast.error(
                    "Fix invalid JSON before switching to form fields."
                  );
                  return;
                }
              }
              setJsonSwitchError(null);
              setViewMode("fields");
            }}
            title={
              viewMode === "fields"
                ? "Switch to JSON editor"
                : "Switch to form fields"
            }
          >
            {viewMode === "fields" ? (
              <>
                <Code2Icon className="h-3.5 w-3.5" />
                <span>JSON</span>
              </>
            ) : (
              <>
                <SlidersHorizontalIcon className="h-3.5 w-3.5" />
                <span>Fields</span>
              </>
            )}
          </Button>
        </div>
      </div>

      {viewMode === "json" ? (
        <div className="space-y-1.5">
          <BaseInput
            type="textarea"
            field="image_variables"
            errors={errors}
            value={data.image_variables || ""}
            placeholder={`{\n  "user.username": "{{user.username}}",\n  "user.avatar_url": "{{user.avatar_url}}"\n}`}
            updateValue={(v) => {
              setJsonSwitchError(null);
              updateData({ image_variables: v || undefined });
            }}
            placeholders
          />
          {jsonSwitchError && (
            <div className="text-xs text-destructive">{jsonSwitchError}</div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {errors?.image_variables && (
            <div className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-2.5 py-2 text-xs text-destructive">
              <CircleAlertIcon className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{errors.image_variables}</span>
            </div>
          )}
          {templateInputs.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border bg-muted/20 p-4 text-center space-y-2">
              <div className="text-xs text-muted-foreground">
                This template only has static layers. Add{" "}
                <code className="text-foreground">{"{{placeholder}}"}</code>{" "}
                inputs to layers in the Image Editor to pass dynamic flow data.
              </div>
              {!readOnly && (
                <div className="pt-1 flex items-center justify-center">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs gap-1.5"
                    asChild
                  >
                    <Link
                      href={{
                        pathname: "/apps/[appId]/images/[imageId]",
                        query: { appId, imageId: data.image_template_id },
                      }}
                      target="_blank"
                    >
                      <ExternalLinkIcon className="h-3.5 w-3.5" />
                      <span>Open image editor</span>
                    </Link>
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {templateInputs.map((input) => {
                const currentVal = getRowValue(input.key);
                const usedByNames = Array.from(
                  new Set(input.usedBy.map((u) => u.layerName))
                ).join(", ");
                return (
                  <div key={input.key} className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                        <span className="text-xs font-semibold text-foreground truncate">
                          {input.title}
                        </span>
                        <Badge
                          variant="secondary"
                          className="text-[10px] font-mono px-1.5 py-0 h-4"
                        >
                          &#123;&#123;{input.key}&#125;&#125;
                        </Badge>
                        {input.isList && (
                          <Badge
                            variant="outline"
                            className="text-[10px] px-1.5 py-0 h-4 text-cyan-500 border-cyan-500/30"
                          >
                            List
                          </Badge>
                        )}
                        {input.autoFlowExpr && (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Badge
                                variant="outline"
                                className="text-[10px] px-1.5 py-0 h-4 text-primary border-primary/30"
                              >
                                Auto
                              </Badge>
                            </TooltipTrigger>
                            <TooltipContent>
                              Auto-fills from {input.autoFlowExpr} if left blank
                            </TooltipContent>
                          </Tooltip>
                        )}
                      </div>
                      {!readOnly && currentVal !== "" && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-5 w-5 text-muted-foreground hover:text-destructive shrink-0"
                          onClick={() => updateField(input.key, "")}
                          title="Clear override"
                        >
                          <TrashIcon className="h-3 w-3" />
                        </Button>
                      )}
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      Used by {usedByNames}
                      {input.autoFlowExpr && currentVal === ""
                        ? ` · Auto-fills ${input.autoFlowExpr}`
                        : ""}
                    </div>
                    <BaseInput
                      field={`image_var_${input.key}`}
                      value={currentVal}
                      placeholder={
                        input.autoFlowExpr
                          ? `Auto: ${input.autoFlowExpr} (override optional)`
                          : input.isList
                          ? "e.g. {{result('js_node').leaderboard}} or {{pickedAll('users')}}"
                          : "Enter value or pick placeholder..."
                      }
                      updateValue={(v) => updateField(input.key, v)}
                      placeholders
                      errors={errors}
                    />
                  </div>
                );
              })}

              {!readOnly && (
                <div className="pt-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground gap-1.5"
                    asChild
                  >
                    <Link
                      href={{
                        pathname: "/apps/[appId]/images/[imageId]",
                        query: { appId, imageId: data.image_template_id },
                      }}
                      target="_blank"
                    >
                      <ExternalLinkIcon className="h-3.5 w-3.5" />
                      <span>Add or edit inputs in image editor</span>
                    </Link>
                  </Button>
                </div>
              )}
            </div>
          )}

          {unusedSavedKeys.length > 0 && (
            <div className="rounded-lg border border-border/60 bg-muted/20 p-3 space-y-2">
              <div className="text-xs font-medium text-muted-foreground">
                Unused saved inputs
              </div>
              <div className="space-y-1.5">
                {unusedSavedKeys.map((rawKey) => (
                  <div
                    key={rawKey}
                    className="flex items-center justify-between gap-2 text-xs bg-background/70 rounded px-2 py-1.5 border border-border/40"
                  >
                    <div className="min-w-0 flex-1">
                      <span className="font-mono text-foreground block truncate">
                        {rawKey}
                      </span>
                      <span className="text-[11px] text-muted-foreground block truncate">
                        {parsedValues[rawKey]}
                      </span>
                    </div>
                    {!readOnly && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6 text-muted-foreground hover:text-destructive shrink-0"
                        onClick={() => deleteRawKey(rawKey)}
                        title="Remove unused input"
                      >
                        <TrashIcon className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
          <div className="text-[11px] text-muted-foreground rounded-md border border-border/50 bg-muted/20 px-2.5 py-2">
            Use{" "}
            <code className="text-foreground">{"{{result('...').url}}"}</code>{" "}
            in an embed image, media gallery, or message content.
          </div>
        </div>
      )}
    </div>
  );
}
