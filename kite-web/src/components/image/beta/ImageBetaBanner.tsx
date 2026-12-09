import React from "react";
import {
  IMAGE_EDITOR_BETA,
  getImageBetaDiscordUrl,
  getImageBetaGitHubIssuesUrl,
} from "@/lib/image/beta";

export default function ImageBetaBanner() {
  if (!IMAGE_EDITOR_BETA) return null;

  const githubIssuesUrl = getImageBetaGitHubIssuesUrl();
  const discordUrl = getImageBetaDiscordUrl();

  return (
    <div className="rounded-lg border bg-card px-4 py-3 text-sm">
      <p className="text-muted-foreground leading-relaxed">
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
    </div>
  );
}
