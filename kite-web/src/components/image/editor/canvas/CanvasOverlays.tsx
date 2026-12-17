import React from "react";
import { ViewportPortal } from "@xyflow/react";
import ImageDrawOverlay from "../ImageDrawOverlay";
import { BoundingBox, SnapGuide } from "./types";

interface CanvasOverlaysProps {
  templateWidth: number;
  templateHeight: number;
  snapGuides: SnapGuide[];
  guideColor: string;
  guideShadow: string;
  groupSelectionBounds: BoundingBox | null;
  groupBoxRef: React.RefObject<HTMLDivElement | null>;
  drawSessionActive: boolean;
  isDrawPanning: boolean;
  minZoom: number;
  maxZoom: number;
  translateExtent: [[number, number], [number, number]];
}

export function CanvasOverlays({
  templateWidth,
  templateHeight,
  snapGuides,
  guideColor,
  guideShadow,
  groupSelectionBounds,
  groupBoxRef,
  drawSessionActive,
  isDrawPanning,
  minZoom,
  maxZoom,
  translateExtent,
}: CanvasOverlaysProps) {
  return (
    <>
      {snapGuides.length > 0 && (
        <ViewportPortal>
          <div
            className="pointer-events-none overflow-hidden"
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              width: `${templateWidth}px`,
              height: `${templateHeight}px`,
              zIndex: 9998,
            }}
          >
            {snapGuides.map((g, i) =>
              g.orientation === "vertical" ? (
                <div
                  key={`v-${i}-${g.position}`}
                  className="absolute top-0 bottom-0 pointer-events-none"
                  style={{
                    left: `${g.position}px`,
                    width: "1px",
                    backgroundColor: guideColor,
                    boxShadow: guideShadow,
                  }}
                />
              ) : (
                <div
                  key={`h-${i}-${g.position}`}
                  className="absolute left-0 right-0 pointer-events-none"
                  style={{
                    top: `${g.position}px`,
                    height: "1px",
                    backgroundColor: guideColor,
                    boxShadow: guideShadow,
                  }}
                />
              )
            )}
          </div>
        </ViewportPortal>
      )}
      {groupSelectionBounds && (
        <ViewportPortal>
          <div
            ref={groupBoxRef}
            className="pointer-events-none border-2 border-dashed border-primary bg-primary/5 rounded-[2px]"
            style={{
              position: "absolute",
              transform: `translate(${groupSelectionBounds.x}px, ${groupSelectionBounds.y}px)`,
              width: `${groupSelectionBounds.width}px`,
              height: `${groupSelectionBounds.height}px`,
              zIndex: 9999,
            }}
          />
        </ViewportPortal>
      )}
      {drawSessionActive && (
        <ImageDrawOverlay
          isPanning={isDrawPanning}
          minZoom={minZoom}
          maxZoom={maxZoom}
          translateExtent={translateExtent}
        />
      )}
    </>
  );
}
