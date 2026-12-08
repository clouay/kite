import React from "react";
import {
  IMAGE_EDITOR_BETA,
  getImageBetaDiscordUrl,
  getImageBetaGitHubIssuesUrl,
  dismissImageBetaPermanently,
  snoozeImageBetaForSession,
} from "@/lib/image/beta";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onStartOnboarding: () => void;
}

export default function ImageBetaNoticeDialog({
  open,
  onOpenChange,
  onStartOnboarding,
}: Props) {
  if (!IMAGE_EDITOR_BETA) return null;

  const githubIssuesUrl = getImageBetaGitHubIssuesUrl();
  const discordUrl = getImageBetaDiscordUrl();

  const handleClose = () => {
    dismissImageBetaPermanently();
    onOpenChange(false);
  };

  const handleRemindLater = () => {
    snoozeImageBetaForSession();
    onOpenChange(false);
  };

  const handleStartOnboarding = () => {
    snoozeImageBetaForSession();
    onOpenChange(false);
    onStartOnboarding();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-lg w-[calc(100%-2rem)] sm:max-w-[460px]">
        <DialogHeader>
          <DialogTitle>Image editor (Beta)</DialogTitle>
          <DialogDescription>
            The image editor is still in beta. Expect bugs and small differences
            between the live canvas and what Discord renders.
          </DialogDescription>
        </DialogHeader>

        <p className="text-sm text-muted-foreground leading-relaxed">
          Report issues on{" "}
          <a
            href={githubIssuesUrl}
            target="_blank"
            rel="noreferrer"
            className="text-primary hover:underline"
          >
            GitHub
          </a>{" "}
          or share feedback in{" "}
          <a
            href={discordUrl}
            target="_blank"
            rel="noreferrer"
            className="text-primary hover:underline"
          >
            Discord
          </a>
          .
        </p>

        <DialogFooter className="flex-col sm:flex-row sm:justify-end gap-2">
          <Button type="button" variant="outline" onClick={handleClose}>
            Close
          </Button>
          <Button type="button" variant="secondary" onClick={handleRemindLater}>
            Remind me later
          </Button>
          <Button type="button" onClick={handleStartOnboarding}>
            Start onboarding
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
