import React from "react";
import env from "@/lib/env/client";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { OnboardingTrack } from "./types";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  basicTotal: number;
  advancedTotal: number;
  onSelectTrack: (track: OnboardingTrack) => void;
}

export default function OnboardingTrackDialog({
  open,
  onOpenChange,
  basicTotal,
  advancedTotal,
  onSelectTrack,
}: Props) {
  const docsUrl = `${env.NEXT_PUBLIC_DOCS_LINK}/image-generation/basics/overview`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-lg w-[calc(100%-2rem)] sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle>Image editor walkthrough</DialogTitle>
          <DialogDescription>
            Choose how much detail you want. Each step highlights the control in
            the editor and links to the full documentation.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => onSelectTrack("basic")}
            className="w-full rounded-lg border border-border p-3.5 hover:bg-muted/50 text-left transition-colors cursor-pointer space-y-1"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-foreground">Basic</span>
              <span className="text-xs text-muted-foreground">
                {basicTotal} steps
              </span>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Core workflow: canvas setup, layers, placeholders, photo colors,
              and preview.
            </p>
          </button>

          <button
            type="button"
            onClick={() => onSelectTrack("advanced")}
            className="w-full rounded-lg border border-border p-3.5 hover:bg-muted/50 text-left transition-colors cursor-pointer space-y-1"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-foreground">
                Advanced
              </span>
              <span className="text-xs text-muted-foreground">
                {advancedTotal} steps
              </span>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Every setting, layer option, shared control, placeholder rule, and
              server limit.
            </p>
          </button>
        </div>

        <DialogFooter className="flex-row items-center justify-between sm:justify-between gap-2 pt-1">
          <a
            href={docsUrl}
            target="_blank"
            rel="noreferrer"
            className="text-xs text-primary hover:underline"
          >
            Browse docs
          </a>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
