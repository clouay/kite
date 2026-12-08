import React, { useEffect, useState } from "react";
import {
  IMAGE_EDITOR_BETA,
  getImageBetaDiscordUrl,
  getImageBetaGitHubIssuesUrl,
} from "@/lib/image/beta";
import { ChevronDownIcon, ChevronUpIcon } from "lucide-react";

const COLLAPSE_STORAGE_KEY = "kite_image_beta_banner_collapsed_v1";

export default function ImageBetaBanner() {
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    try {
      if (localStorage.getItem(COLLAPSE_STORAGE_KEY) === "1") {
        setCollapsed(true);
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  if (!IMAGE_EDITOR_BETA) return null;

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(COLLAPSE_STORAGE_KEY, next ? "1" : "0");
      } catch {
        // Ignore storage access errors
      }
      return next;
    });
  };

  const githubIssuesUrl = getImageBetaGitHubIssuesUrl();
  const discordUrl = getImageBetaDiscordUrl();

  if (collapsed) {
    return (
      <div className="rounded-lg border bg-card px-4 py-2.5 flex items-center justify-between gap-3 text-sm">
        <span className="text-muted-foreground truncate">
          The image editor is in beta. Report issues on{" "}
          <a
            href={githubIssuesUrl}
            target="_blank"
            rel="noreferrer"
            className="text-primary hover:underline"
          >
            GitHub
          </a>{" "}
          or{" "}
          <a
            href={discordUrl}
            target="_blank"
            rel="noreferrer"
            className="text-primary hover:underline"
          >
            Discord
          </a>
          .
        </span>
        <button
          type="button"
          onClick={toggleCollapsed}
          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground shrink-0 cursor-pointer"
        >
          <span>Show</span>
          <ChevronDownIcon className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-lg border bg-card px-4 py-3 text-sm flex items-start justify-between gap-3">
      <p className="text-muted-foreground leading-relaxed min-w-0">
        The image editor is in beta, so bugs and preview differences can
        happen. Report issues on{" "}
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
      <button
        type="button"
        onClick={toggleCollapsed}
        className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground mt-0.5 shrink-0 cursor-pointer"
      >
        <span>Hide</span>
        <ChevronUpIcon className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
