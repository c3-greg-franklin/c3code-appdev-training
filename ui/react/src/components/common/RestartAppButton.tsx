/**
 * Small icon button at the bottom of the left navigation. It opens a modal with a ready-made prompt that the attendee
 * copies into C3 Code to put the workspace back to the training base: C3 Code resets the code to `main` of the base
 * repository ({@link AppInfo.baseRepoUrl}) and then runs `AssetCareSetup.resetToBase()` to restore the data and model.
 *
 * The app itself changes nothing: a running app cannot rewrite the workspace's code, so the reset is done by C3 Code.
 */
import React, { useMemo, useState } from "react";
import { Check, Copy, RotateCcw } from "lucide-react";
import { useAppInfo } from "@/contexts/appInfoContext";
import { Button } from "@/components/ui/button";
import {
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalFooterActions,
  ModalHeader,
  ModalSubtitle,
  ModalTitle,
} from "@/components/ui/modal";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

/** The prompt pasted into C3 Code. Kept here so it is easy to read and edit. */
function restartPrompt(repoUrl: string): string {
  return `Restart this AssetCare app from the training base.

1. Reset the code to the base in ${repoUrl} (branch main). Make this workspace's package identical to that repository: overwrite every file that differs, add files that are missing, and delete files that are not in the base (new types, pages, metadata, data files). Leave node_modules, gen/ and the built UI output alone, and do not commit or push anything.
2. If ui/react/package.json or package-lock.json changed, run npm ci in ui/react and restart the UI preview.
3. Wait until the package has validated with no issues, then run AssetCareSetup.resetToBase() on the live app to restore the data and the risk model (it takes about two minutes). Show me the lines it returns.
4. Check that AssetCareSetup.status() reports 4 sites, 60 assets, 16 technicians, 1,122 work orders, 30 failure events, 48 sensor series and 69,774 readings, and that asset-risk-v1 is the champion model with asset-risk-v2 and asset-risk-v3 as candidates.`;
}

export function RestartAppButton() {
  const { info } = useAppInfo();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const prompt = useMemo(
    () => restartPrompt(info?.baseRepoUrl || "the training base repository"),
    [info?.baseRepoUrl],
  );

  if (!info?.user.canReset) return null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(prompt);
    } catch {
      // Clipboard API blocked (for example inside an iframe without permission): select the text instead.
      const area = document.getElementById(
        "restart-prompt",
      ) as HTMLTextAreaElement | null;
      area?.select();
      document.execCommand("copy");
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Modal
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setCopied(false);
      }}
    >
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            appearance="secondary"
            size="icon-sm"
            aria-label="Restart app"
            onClick={() => setOpen(true)}
          >
            <RotateCcw className="size-4" />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="right">Restart app</TooltipContent>
      </Tooltip>
      <ModalContent width={620}>
        <ModalHeader>
          <ModalTitle>Restart the app?</ModalTitle>
          <ModalSubtitle>
            Are you sure you want to restart the app?
          </ModalSubtitle>
        </ModalHeader>
        <ModalBody>
          <div className="flex flex-col gap-3 text-c3-regular-body-p2">
            <p>
              Restarting puts your code, data and model back to the start of the
              training. Everything you added is removed. Copy this prompt into
              C3 Code to do it:
            </p>
            <label htmlFor="restart-prompt" className="sr-only">
              Prompt for C3 Code
            </label>
            <textarea
              id="restart-prompt"
              readOnly
              value={prompt}
              rows={12}
              className="w-full resize-none rounded-sm border border-[var(--c3-style-basic-border-neutral)] bg-[var(--c3-style-basic-bg-secondary)] p-3 font-mono text-c3-regular-label-l3 text-[var(--c3-style-basic-fg-primary)]"
              onFocus={(e) => e.currentTarget.select()}
            />
          </div>
        </ModalBody>
        <ModalFooter>
          <ModalFooterActions className="gap-2">
            <Button
              variant="outline"
              appearance="secondary"
              onClick={() => setOpen(false)}
            >
              Close
            </Button>
            <Button
              variant="solid"
              appearance="accent"
              leadingIcon={
                copied ? (
                  <Check className="size-4" />
                ) : (
                  <Copy className="size-4" />
                )
              }
              onClick={copy}
            >
              {copied ? "Copied" : "Copy prompt"}
            </Button>
          </ModalFooterActions>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
