import React from "react";
import {
  Background,
  BackgroundVariant,
  ControlButton,
  Controls,
} from "@xyflow/react";
import {
  HandIcon,
  Maximize2Icon,
  MousePointer2Icon,
  Redo2Icon,
  Undo2Icon,
} from "lucide-react";
import { EditorSettings } from "@/lib/state/editorSettings";

interface CanvasControlsProps {
  isSelectButtonActive: boolean;
  isHandButtonActive: boolean;
  drawSessionActive: boolean;
  canUndo: boolean;
  canRedo: boolean;
  settings: EditorSettings;
  onSelectMode: () => void;
  onHandMode: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onFitView: () => void;
}

export function CanvasControls({
  isSelectButtonActive,
  isHandButtonActive,
  canUndo,
  canRedo,
  settings,
  onSelectMode,
  onHandMode,
  onUndo,
  onRedo,
  onFitView,
}: CanvasControlsProps) {
  return (
    <>
      <Controls
        showInteractive={false}
        position="bottom-right"
        className="scale-110 !hidden md:!flex !z-50"
      >
        <ControlButton
          aria-pressed={isSelectButtonActive}
          onClick={onSelectMode}
          title="Select & Marquee (V)"
          className={
            (isSelectButtonActive
              ? "!bg-foreground/15 !text-foreground"
              : "!text-muted-foreground hover:!text-foreground") +
            " [@media(pointer:coarse)]:!w-9 [@media(pointer:coarse)]:!h-9 touch-manipulation"
          }
        >
          <MousePointer2Icon className="size-4 !fill-none" />
        </ControlButton>
        <ControlButton
          aria-pressed={isHandButtonActive}
          onClick={onHandMode}
          title="Hand / Pan (H or hold Space)"
          className={
            (isHandButtonActive
              ? "!bg-foreground/15 !text-foreground"
              : "!text-muted-foreground hover:!text-foreground") +
            " [@media(pointer:coarse)]:!w-9 [@media(pointer:coarse)]:!h-9 touch-manipulation"
          }
        >
          <HandIcon className="size-4 !fill-none" />
        </ControlButton>
        <ControlButton
          onClick={onUndo}
          disabled={!canUndo}
          title="Undo"
          className="[@media(pointer:coarse)]:!w-9 [@media(pointer:coarse)]:!h-9 touch-manipulation"
        >
          <Undo2Icon className="size-5 !fill-none" />
        </ControlButton>
        <ControlButton
          onClick={onRedo}
          disabled={!canRedo}
          title="Redo"
          className="[@media(pointer:coarse)]:!w-9 [@media(pointer:coarse)]:!h-9 touch-manipulation"
        >
          <Redo2Icon className="size-5 !fill-none" />
        </ControlButton>
        <ControlButton
          onClick={onFitView}
          title="Fit View"
          className="[@media(pointer:coarse)]:!w-9 [@media(pointer:coarse)]:!h-9 touch-manipulation"
        >
          <Maximize2Icon className="size-5 !fill-none" />
        </ControlButton>
      </Controls>
      {settings.gridVariant !== "none" && (
        <Background
          variant={
            settings.gridVariant === "lines"
              ? BackgroundVariant.Lines
              : settings.gridVariant === "cross"
              ? BackgroundVariant.Cross
              : BackgroundVariant.Dots
          }
          gap={
            settings.imageSnapMode === "grid" && settings.matchGridToSnap
              ? settings.snapDistance
              : settings.gridVariant === "cross"
              ? 24
              : 20
          }
          size={settings.gridVariant === "cross" ? 6 : 1}
          lineWidth={1}
          patternClassName={
            settings.gridVariant === "lines"
              ? "!stroke-muted-foreground/15"
              : settings.gridVariant === "cross"
              ? "!stroke-muted-foreground/22"
              : undefined
          }
          className="!bg-muted/20"
        />
      )}
    </>
  );
}
