/**
 * The small fixed button in the bottom-right corner that lets an attendee jump to the instructor's final version
 * and back.
 *
 * - In an attendee's app (`versionLabel != 'Final version'`): "Switch to final version" opens `finalVersionUrl` in
 *   the same tab with `?returnTo=<this app's URL>`. When no URL is configured the button is disabled and reads
 *   "Final version not deployed yet".
 * - In the final version: "Back to my version" goes to the remembered `returnTo`; hidden when there is none.
 *   Opening the final version never touches the attendee's code or data: it is just a navigation.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAppInfo } from '@/contexts/AppInfoProvider';
import { useAssistantPanel } from '@/components/AssistantPanel/AssistantPanelContext';

const RETURN_TO_KEY = 'assetcare.returnTo';
const FINAL_LABEL = 'Final version';

function readReturnTo(): string | null {
  // HashRouter keeps the query string before the '#', so window.location.search still holds ?returnTo=...
  const fromUrl = new URLSearchParams(window.location.search).get('returnTo');
  if (fromUrl) {
    sessionStorage.setItem(RETURN_TO_KEY, fromUrl);
    return fromUrl;
  }
  return sessionStorage.getItem(RETURN_TO_KEY);
}

export function VersionSwitchButton() {
  const { info } = useAppInfo();
  const { isOpen: assistantOpen } = useAssistantPanel();
  const [returnTo, setReturnTo] = useState<string | null>(null);

  useEffect(() => {
    setReturnTo(readReturnTo());
  }, []);

  const thisAppUrl = useMemo(() => `${window.location.origin}${window.location.pathname}`, []);
  if (!info) return null;

  const isFinal = info.versionLabel === FINAL_LABEL;
  // Sit left of the assistant panel (440px wide) while it is open, so the button never covers the chat composer.
  const wrapper = `fixed bottom-4 z-40 ${assistantOpen ? 'right-[456px]' : 'right-4'}`;

  if (isFinal) {
    if (!returnTo) return null;
    return (
      <div className={wrapper}>
        <Button
          size="sm"
          variant="outline"
          appearance="secondary"
          leadingIcon={<ArrowLeft className="size-4" />}
          onClick={() => {
            window.location.href = returnTo;
          }}
        >
          Back to my version
        </Button>
      </div>
    );
  }

  const target = info.finalVersionUrl?.trim();
  if (!target) {
    return (
      <div className={wrapper}>
        <Button size="sm" variant="outline" appearance="secondary" disabled>
          Final version not deployed yet
        </Button>
      </div>
    );
  }
  const url = `${target}${target.includes('?') ? '&' : '?'}returnTo=${encodeURIComponent(thisAppUrl)}`;
  return (
    <div className={wrapper}>
      <Button
        size="sm"
        variant="outline"
        appearance="secondary"
        trailingIcon={<ExternalLink className="size-4" />}
        onClick={() => {
          window.location.href = url;
        }}
      >
        Switch to final version
      </Button>
    </div>
  );
}
