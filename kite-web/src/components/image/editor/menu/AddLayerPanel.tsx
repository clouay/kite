import React, { useState } from "react";
import { ChevronDownIcon, ChevronRightIcon, SearchIcon } from "lucide-react";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useImageEditorStore } from "@/lib/image/state";
import { cn } from "@/lib/utils";
import { ADD_LAYER_SECTIONS, createLayerFromPreset } from "../layers";

export function AddLayerTab({
  onSelectLayer,
  hideHeader = false,
  onStartDraw,
}: {
  onSelectLayer: (id: string) => void;
  hideHeader?: boolean;
  onStartDraw?: () => void;
}) {
  const template = useImageEditorStore((s) => s.template);
  const addLayer = useImageEditorStore((s) => s.addLayer);
  const startDrawMode = useImageEditorStore((s) => s.startDrawMode);
  const [search, setSearch] = useState("");
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const toggleCollapsed = (title: string) =>
    setCollapsed((c) => ({ ...c, [title]: !c[title] }));

  const handleAdd = (type: string) => {
    if (type === "draw") {
      startDrawMode({
        targetLayerId: null,
        tool: "draw",
      });
      onStartDraw?.();
      return;
    }
    const item = createLayerFromPreset(type, template);
    if (item) {
      addLayer(item);
      const newId = useImageEditorStore.getState().selectedLayerId;
      if (newId) onSelectLayer(newId);
    }
  };

  const normalizedSearch = search.toLowerCase().trim();
  const filteredSections = ADD_LAYER_SECTIONS.map((s) => ({
    ...s,
    items: s.items.filter(
      (item) =>
        item.title.toLowerCase().includes(normalizedSearch) ||
        item.description.toLowerCase().includes(normalizedSearch)
    ),
  })).filter((s) => s.items.length > 0);

  return (
    <div className="w-full h-full flex flex-col min-h-0 overflow-hidden">
      <div className={cn("flex-none", hideHeader ? "px-4 py-3" : "p-5")}>
        {!hideHeader && (
          <>
            <div className="text-xl font-bold text-foreground mb-2">
              Add Layer
            </div>
            <div className="text-muted-foreground mb-5">
              Choose an element to place on your canvas.
            </div>
          </>
        )}
        <div className="relative">
          <Input
            placeholder="Search ..."
            className="pl-10"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <SearchIcon className="absolute size-5 left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        </div>
      </div>

      <ScrollArea className="flex-1 min-h-0 mr-1">
        <div className="space-y-3 pl-3 pr-1 pb-5">
          {filteredSections.map((section, i) => {
            const isCollapsed = !normalizedSearch && collapsed[section.title];
            return (
              <div key={i}>
                <button
                  type="button"
                  onClick={() => toggleCollapsed(section.title)}
                  className="w-full flex items-center gap-1 text-foreground font-medium mb-2 px-2 hover:text-foreground/80"
                >
                  {isCollapsed ? (
                    <ChevronRightIcon className="h-4 w-4 flex-none" />
                  ) : (
                    <ChevronDownIcon className="h-4 w-4 flex-none" />
                  )}
                  <span>{section.title}</span>
                  <span className="ml-auto text-muted-foreground text-sm font-normal">
                    {section.items.length}
                  </span>
                </button>
                {!isCollapsed && (
                  <div className="space-y-2">
                    {section.items.map((item) => {
                      const Icon = item.icon;
                      return (
                        <div
                          key={item.id}
                          onClick={() => handleAdd(item.id)}
                          className="p-2 hover:bg-muted rounded-md relative select-none cursor-pointer"
                        >
                          <div className="flex items-start space-x-3">
                            <div
                              className="rounded-md w-8 h-8 flex justify-center items-center flex-none"
                              style={{ backgroundColor: item.color }}
                            >
                              <Icon className="h-5 w-5 text-white" />
                            </div>
                            <div className="overflow-hidden">
                              <div className="font-medium text-foreground leading-5 truncate mb-1">
                                {item.title}
                              </div>
                              <div className="text-sm text-muted-foreground">
                                {item.description}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </ScrollArea>
    </div>
  );
}
