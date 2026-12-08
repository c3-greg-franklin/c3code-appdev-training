/**
 * Small pieces used by the workshop modal (follow-along steps and capstone projects): a Copy button that confirms itself, and the quiet panel
 * a prompt is shown in.
 */
import React, { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";

export async function copyText(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // Clipboard API blocked (for example inside an iframe without permission): copy through a hidden textarea.
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.className = "fixed -left-[9999px] top-0";
    document.body.appendChild(area);
    area.select();
    document.execCommand("copy");
    document.body.removeChild(area);
  }
}

/** Copy button that turns into a green "Copied" for two seconds. */
export function CopyButton({
  text,
  label,
  compact,
}: {
  text: string;
  label: string;
  compact?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const onClick = async () => {
    await copyText(text);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };
  return (
    <Button
      size="sm"
      variant={copied ? "soft" : compact ? "ghost" : "outline"}
      appearance={copied ? "success" : "secondary"}
      leadingIcon={
        copied ? <Check className="size-4" /> : <Copy className="size-4" />
      }
      onClick={onClick}
      aria-label={label}
      className="shrink-0"
    >
      {copied ? "Copied" : "Copy"}
    </Button>
  );
}

/** The prompt text itself: a quiet block with an accent rule on the left. */
export function PromptText({ text }: { text: string }) {
  return (
    <p className="rounded-sm border-l-2 border-[var(--c3-style-basic-border-accent)] bg-[var(--c3-style-basic-bg-secondary)] px-3 py-2 text-c3-regular-body-p2 leading-relaxed text-[var(--c3-style-basic-fg-primary)] select-all">
      {text}
    </p>
  );
}
