import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Switch } from "@/components/ui/switch";
import { FlowContextType } from "@/lib/flow/context";
import { useHookedTheme } from "@/lib/hooks/theme";
import { useIsMobile } from "@/lib/hooks/use-mobile";
import {
  hasModifiedEditorSettings,
  useEditorSettingsStore,
} from "@/lib/state/editorSettings";
import { cn } from "@/lib/utils";
import {
  ChevronRightIcon,
  RotateCcwIcon,
  SettingsIcon,
  XIcon,
} from "lucide-react";
import { Fragment, useMemo, useState } from "react";
import {
  EditorSettingItem,
  EditorSettingsContext,
  EditorSettingsScope,
  getEditorSettingsPage,
  getPageResetKeys,
  getVisibleCategories,
  isEditorSettingVisible,
} from "./editorSettingsRegistry";

interface EditorSettingsMenuProps {
  editor?: EditorSettingsScope;
  flowContext?: FlowContextType;
}

export default function EditorSettingsMenu({
  editor = "flow",
  flowContext,
}: EditorSettingsMenuProps = {}) {
  const { theme, setTheme } = useHookedTheme();
  const isMobile = useIsMobile();
  const settings = useEditorSettingsStore((s) => s.values);
  const setSetting = useEditorSettingsStore((s) => s.setSetting);
  const resetSettings = useEditorSettingsStore((s) => s.resetSettings);

  const [open, setOpen] = useState(false);
  const [activeCategoryId, setActiveCategoryId] = useState<string>("general");
  const [subPageStack, setSubPageStack] = useState<string[]>([]);

  const ctx = useMemo<EditorSettingsContext>(
    () => ({
      settings,
      setSetting,
      resetSettings,
      theme,
      setTheme,
      editor,
      flowContext,
      isMobile,
    }),
    [
      settings,
      setSetting,
      resetSettings,
      theme,
      setTheme,
      editor,
      flowContext,
      isMobile,
    ]
  );

  const visibleCategories = useMemo(() => getVisibleCategories(ctx), [ctx]);

  const activeCategory = useMemo(
    () =>
      visibleCategories.find((c) => c.id === activeCategoryId) ??
      visibleCategories[0],
    [visibleCategories, activeCategoryId]
  );

  // Filter nested drill-down stack down to still-visible pages so breakpoint
  // or context changes never leave a hidden sub-page active.
  const effectiveSubPages = useMemo(() => {
    const valid: string[] = [];
    for (const pageId of subPageStack) {
      const page = getEditorSettingsPage(pageId);
      if (page && isEditorSettingVisible(page, ctx)) {
        valid.push(pageId);
      } else {
        break;
      }
    }
    return valid;
  }, [subPageStack, ctx]);

  if (!activeCategory) {
    return null;
  }

  const pageStack = [activeCategory.id, ...effectiveSubPages];
  const currentPage =
    getEditorSettingsPage(pageStack[pageStack.length - 1]) ?? activeCategory;

  const visibleItems = currentPage.items.filter((item) =>
    isEditorSettingVisible(item, ctx)
  );

  const pageResetKeys = getPageResetKeys(currentPage, ctx);
  const hasReset = pageResetKeys.length > 0;
  const canReset =
    hasReset && hasModifiedEditorSettings(settings, pageResetKeys);
  const showFooter = true;
  const hasMultipleCategories = visibleCategories.length > 1;

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (!nextOpen) {
      setSubPageStack([]);
    }
  }

  function selectCategory(categoryId: string) {
    setActiveCategoryId(categoryId);
    setSubPageStack([]);
  }

  function navigateToSubPage(pageId: string) {
    const target = getEditorSettingsPage(pageId);
    if (!target || !isEditorSettingVisible(target, ctx)) return;
    setSubPageStack((prev) =>
      prev[prev.length - 1] === pageId ? prev : [...prev, pageId]
    );
  }

  function navigateToIndex(index: number) {
    if (index <= 0) {
      setSubPageStack([]);
      return;
    }
    setSubPageStack(effectiveSubPages.slice(0, index));
  }

  const triggerButton = (
    <button
      type="button"
      className="flex items-center justify-center p-1.5 md:p-0 text-foreground/80 hover:text-foreground rounded-md hover:bg-muted md:hover:bg-transparent cursor-pointer"
      title="Settings"
      aria-label="Settings"
    >
      <SettingsIcon className="h-5 w-5 flex-none" />
    </button>
  );

  const headerTitle =
    pageStack.length > 1 ? (
      <Breadcrumb>
        <BreadcrumbList className="text-base font-semibold">
          {pageStack.map((pageId, index) => {
            const page = getEditorSettingsPage(pageId);
            if (!page) return null;
            const isLast = index === pageStack.length - 1;

            return (
              <Fragment key={pageId}>
                {index > 0 && <BreadcrumbSeparator />}
                <BreadcrumbItem>
                  {isLast ? (
                    <BreadcrumbPage className="font-semibold">
                      {page.title}
                    </BreadcrumbPage>
                  ) : (
                    <BreadcrumbLink asChild>
                      <button
                        type="button"
                        onClick={() => navigateToIndex(index)}
                        className="cursor-pointer"
                      >
                        {page.title}
                      </button>
                    </BreadcrumbLink>
                  )}
                </BreadcrumbItem>
              </Fragment>
            );
          })}
        </BreadcrumbList>
      </Breadcrumb>
    ) : (
      currentPage.title
    );

  const body = (
    <ScrollArea className="flex-1 min-h-0">
      <div className="px-5 sm:px-6 pb-3">
        {isMobile && hasMultipleCategories && pageStack.length === 1 && (
          <p className="pt-3 pb-1 text-xs leading-relaxed text-muted-foreground">
            {currentPage.description}
          </p>
        )}
        <div className="divide-y divide-border">
          {visibleItems.map((item) => (
            <SettingItemRow
              key={item.id}
              item={item}
              ctx={ctx}
              onNavigate={navigateToSubPage}
            />
          ))}
        </div>
      </div>
    </ScrollArea>
  );

  const footer = showFooter && (
    <div
      className={cn(
        "flex-none flex items-center justify-between gap-2 px-5 sm:px-6 py-3 border-t border-border/70 bg-muted/20",
        isMobile && "pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      )}
    >
      {pageStack.length > 1 ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => navigateToIndex(pageStack.length - 2)}
        >
          Back
        </Button>
      ) : (
        <span className="text-xs text-muted-foreground">
          Saved in this browser only.
        </span>
      )}
      {hasReset && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="gap-1.5"
          disabled={!canReset}
          onClick={() => resetSettings(pageResetKeys)}
        >
          <RotateCcwIcon className="size-3.5" />
          Reset to defaults
        </Button>
      )}
    </div>
  );

  if (isMobile) {
    const mobileHeaderTitle =
      hasMultipleCategories && pageStack.length === 1
        ? "Settings"
        : headerTitle;

    return (
      <Drawer open={open} onOpenChange={handleOpenChange}>
        <DrawerTrigger asChild>{triggerButton}</DrawerTrigger>
        <DrawerContent
          className={cn(
            "flex flex-col p-0 overflow-hidden after:content-[''] after:absolute after:top-full after:left-0 after:right-0 after:h-96 after:bg-background",
            hasMultipleCategories ? "h-[min(80dvh,580px)]" : "max-h-[85dvh]"
          )}
        >
          <div className="flex items-center justify-between gap-3 px-5 pt-3 pb-3 border-b border-border/70 flex-none">
            <div className="min-w-0 text-left">
              <DrawerTitle className="text-base font-semibold">
                {mobileHeaderTitle}
              </DrawerTitle>
              <DrawerDescription
                className={
                  hasMultipleCategories && pageStack.length === 1
                    ? "sr-only"
                    : "text-sm text-muted-foreground mt-0.5"
                }
              >
                {currentPage.description}
              </DrawerDescription>
            </div>
            <DrawerClose asChild>
              <Button
                variant="ghost"
                size="icon"
                className="size-8 -mr-2 rounded-full text-muted-foreground hover:text-foreground flex-none"
              >
                <XIcon className="size-4" />
                <span className="sr-only">Close</span>
              </Button>
            </DrawerClose>
          </div>
          {hasMultipleCategories && pageStack.length === 1 && (
            <div className="flex-none px-5 py-2.5 border-b border-border/70 bg-muted/20">
              {visibleCategories.length <= 3 ? (
                <div
                  className="grid gap-1 rounded-md bg-muted p-1"
                  style={{
                    gridTemplateColumns: `repeat(${visibleCategories.length}, minmax(0, 1fr))`,
                  }}
                >
                  {visibleCategories.map((category) => {
                    const Icon = category.icon;
                    const active = category.id === activeCategory.id;
                    return (
                      <button
                        key={category.id}
                        type="button"
                        onClick={() => selectCategory(category.id)}
                        className={cn(
                          "flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-sm text-xs transition-colors cursor-pointer truncate",
                          active
                            ? "bg-background text-foreground font-medium shadow-sm"
                            : "text-muted-foreground hover:text-foreground"
                        )}
                      >
                        {Icon && <Icon className="size-3.5 flex-none" />}
                        <span className="truncate">{category.title}</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {visibleCategories.map((category) => {
                    const Icon = category.icon;
                    const active = category.id === activeCategory.id;
                    return (
                      <button
                        key={category.id}
                        type="button"
                        onClick={() => selectCategory(category.id)}
                        className={cn(
                          "flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs whitespace-nowrap transition-colors cursor-pointer",
                          active
                            ? "bg-muted text-foreground font-medium"
                            : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                        )}
                      >
                        {Icon && <Icon className="size-3.5 flex-none" />}
                        <span>{category.title}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
          {body}
          {footer}
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>{triggerButton}</DialogTrigger>
      <DialogContent
        className={cn(
          "flex gap-0 p-0 overflow-hidden w-[calc(100%-2rem)] max-h-[calc(100dvh-2rem)]",
          hasMultipleCategories
            ? "max-w-2xl h-[min(82dvh,540px)] flex-row"
            : "max-w-md max-h-[min(85dvh,560px)] flex-col"
        )}
      >
        {hasMultipleCategories && (
          <aside className="w-48 flex-none border-r border-border/70 bg-muted/20 p-3 flex flex-col gap-1">
            <div className="text-sm font-semibold text-foreground px-2.5 pt-1 pb-2">
              Settings
            </div>
            {visibleCategories.map((category) => {
              const Icon = category.icon;
              const active = category.id === activeCategory.id;
              return (
                <button
                  key={category.id}
                  type="button"
                  onClick={() => selectCategory(category.id)}
                  className={cn(
                    "flex items-center gap-2.5 px-2.5 py-2 rounded-md text-sm text-left transition-colors cursor-pointer",
                    active
                      ? "bg-muted text-foreground font-medium"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                  )}
                >
                  {Icon && <Icon className="size-4 flex-none" />}
                  <span className="truncate">{category.title}</span>
                </button>
              );
            })}
          </aside>
        )}

        <div className="flex-1 min-w-0 flex flex-col">
          <DialogHeader className="flex-none text-left px-6 pt-5 pr-12 pb-4 border-b border-border/70 space-y-1">
            <DialogTitle className="text-base font-semibold">
              {headerTitle}
            </DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              {currentPage.description}
            </DialogDescription>
          </DialogHeader>
          {body}
          {footer}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function SettingItemRow({
  item,
  ctx,
  onNavigate,
  compact = false,
}: {
  item: EditorSettingItem;
  ctx: EditorSettingsContext;
  onNavigate: (pageId: string) => void;
  compact?: boolean;
}) {
  const rowPadding = compact ? "py-3" : "py-4";

  if (item.type === "segmented") {
    const currentValue = item.getValue(ctx);
    return (
      <div className={cn(rowPadding, "space-y-2.5")}>
        <div className="space-y-0.5">
          <Label className="text-sm font-medium">{item.label}</Label>
          {item.description && (
            <div className="text-xs leading-relaxed text-muted-foreground">
              {item.description}
            </div>
          )}
        </div>
        <div
          className="grid gap-1 rounded-md bg-muted p-1"
          style={{
            gridTemplateColumns: `repeat(${item.options.length}, minmax(0, 1fr))`,
          }}
        >
          {item.options.map((opt) => {
            const Icon = opt.icon;
            const active = currentValue === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => item.setValue(ctx, opt.value)}
                className={cn(
                  "flex items-center justify-center gap-1.5 py-1.5 px-2 text-xs font-medium rounded-sm transition-colors cursor-pointer",
                  active
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {Icon && <Icon className="size-3.5" />}
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (item.type === "toggle") {
    const checked = item.getValue(ctx);
    const visibleSubSettings = (item.subSettings ?? []).filter((sub) =>
      isEditorSettingVisible(sub, ctx)
    );
    const showSubSettings =
      visibleSubSettings.length > 0 &&
      (item.showSubSettingsWhen === "always" || checked);

    const subPage = item.subPageLink
      ? getEditorSettingsPage(item.subPageLink.pageId)
      : undefined;
    const showSubPageLink =
      item.subPageLink && subPage && isEditorSettingVisible(subPage, ctx);
    const SubIcon = item.subPageLink?.icon;

    return (
      <div className={cn(rowPadding, "space-y-3")}>
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-0.5">
            <Label
              htmlFor={`setting-${item.id}`}
              className="text-sm font-medium cursor-pointer"
            >
              {item.label}
            </Label>
            {item.description && (
              <div className="text-xs leading-relaxed text-muted-foreground">
                {item.description}
              </div>
            )}
          </div>
          <Switch
            id={`setting-${item.id}`}
            checked={checked}
            onCheckedChange={(val) => item.setValue(ctx, val)}
          />
        </div>

        {showSubSettings && (
          <div className="rounded-lg bg-muted/35 px-4 divide-y divide-border/60">
            {visibleSubSettings.map((sub) => (
              <SettingItemRow
                key={sub.id}
                item={sub}
                ctx={ctx}
                onNavigate={onNavigate}
                compact
              />
            ))}
          </div>
        )}

        {showSubPageLink && item.subPageLink && (
          <button
            type="button"
            onClick={() => onNavigate(item.subPageLink!.pageId)}
            className="w-full flex items-center justify-between px-3 py-2 rounded-md border bg-muted/40 hover:bg-muted text-xs font-medium text-foreground transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2">
              {SubIcon && (
                <SubIcon className="size-3.5 text-muted-foreground" />
              )}
              {item.subPageLink.label}
            </span>
            <ChevronRightIcon className="size-4 text-muted-foreground" />
          </button>
        )}
      </div>
    );
  }

  if (item.type === "select") {
    const value = item.getValue(ctx);
    return (
      <div className={cn(rowPadding, "space-y-2")}>
        <div className="space-y-0.5">
          <Label htmlFor={`setting-${item.id}`} className="text-sm font-medium">
            {item.label}
          </Label>
          {item.description && (
            <div className="text-xs leading-relaxed text-muted-foreground">
              {item.description}
            </div>
          )}
        </div>
        <Select value={value} onValueChange={(val) => item.setValue(ctx, val)}>
          <SelectTrigger id={`setting-${item.id}`} className="h-9">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {item.options.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    );
  }

  const targetPage = getEditorSettingsPage(item.pageId);
  if (!targetPage || !isEditorSettingVisible(targetPage, ctx)) {
    return null;
  }
  const Icon = item.icon;
  const summary = item.getSummary?.(ctx);

  return (
    <div className={rowPadding}>
      <button
        type="button"
        onClick={() => onNavigate(item.pageId)}
        className="w-full flex items-center justify-between gap-3 text-left group cursor-pointer"
      >
        <div className="flex items-start gap-2.5 min-w-0">
          {Icon && (
            <Icon className="size-4 text-muted-foreground mt-0.5 flex-none" />
          )}
          <div className="space-y-0.5 min-w-0">
            <div className="text-sm font-medium group-hover:text-foreground">
              {item.label}
            </div>
            {item.description && (
              <div className="text-xs text-muted-foreground">
                {item.description}
              </div>
            )}
          </div>
        </div>
        <div className="flex items-center gap-1.5 flex-none text-xs text-muted-foreground">
          {summary && <span>{summary}</span>}
          <ChevronRightIcon className="size-4" />
        </div>
      </button>
    </div>
  );
}
