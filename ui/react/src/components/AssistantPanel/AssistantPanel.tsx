/*
 * Copyright 2009-2026 C3 AI (www.c3.ai). All Rights Reserved.
 * Confidential and Proprietary C3 Materials.
 * This material, including without limitation any software, is the confidential trade secret and proprietary
 * information of C3 and its licensors. Reproduction, use and/or distribution of this material in any form is
 * strictly prohibited except as set forth in a written license agreement with C3 and/or its authorized distributors.
 * This material may be covered by one or more patents or pending patent applications.
 */

import React, { Suspense, lazy, useEffect } from 'react';
import { MemoryRouter, Navigate, Route, Routes } from 'react-router';
import { Sparkles, X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Loading } from '@/components/common/Loading';
import { useHtmlDarkMode } from '@/hooks/useHtmlDarkMode';
import { useAssistantPanel } from './AssistantPanelContext';

// Loaded on first open only, so AssetCare's own pages never download the chat bundle.
const NexusChatEmbed = lazy(() =>
  import('@c3/agentix-client-ui').then((m: { NexusChatEmbed: React.ComponentType<Record<string, unknown>> }) => ({
    default: m.NexusChatEmbed,
  }))
);

/**
 * Agentix agent definition the panel chats with. `C3Agent` is Agentix's built-in default agent; replace it with the
 * id of a dedicated AssetCare agent once one is authored (training step 5).
 */
const AGENT_DEF_ID = 'C3Agent';

/**
 * Agentix chat docked on the right of every AssetCare screen.
 *
 * The chat (`NexusChatEmbed`) navigates itself between `/chat` and `/chat#<sessionId>`, so it gets its own
 * `MemoryRouter` beside (not inside) the app's `HashRouter`: switching chats never changes the AssetCare page, and
 * moving between AssetCare pages never resets the chat. It mounts the first time the panel is opened and then stays
 * mounted while hidden, so closing and reopening keeps the conversation. Sign-in rides on the page's own session (a
 * same-origin cookie exchange with the Agentix mount); there is no backend proxy.
 */
export function AssistantPanel() {
  const { isOpen, hasOpened, close } = useAssistantPanel();
  const theme = useHtmlDarkMode();

  // The chat themes off <html data-theme>, while AssetCare toggles a `dark` class: mirror one into the other.
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  if (!hasOpened) return null;

  return (
    <aside
      aria-label="Assistant"
      hidden={!isOpen}
      className="flex h-full w-[440px] max-w-full shrink-0 flex-col border-l border-[var(--c3-style-basic-border-border)] bg-[var(--c3-style-basic-bg-primary)]"
    >
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-[var(--c3-style-basic-border-border)] px-3">
        <div className="flex items-center gap-2 text-[var(--c3-style-basic-fg-primary)]">
          <Sparkles className="size-4 text-[var(--c3-style-basic-fg-accent)]" />
          <span className="text-c3-bold-label-l2">Assistant</span>
        </div>
        <Button size="icon-sm" variant="ghost" appearance="secondary" aria-label="Close assistant" onClick={close}>
          <X className="size-4" />
        </Button>
      </div>
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <Suspense fallback={<Loading />}>
          <MemoryRouter initialEntries={['/chat']}>
            <Routes>
              {/* `/chat` is load-bearing: the chat's own navigation targets `/chat#<sessionId>`. */}
              <Route
                path="/chat"
                element={
                  <NexusChatEmbed
                    agentDefId={AGENT_DEF_ID}
                    sessionSidebarEnabled={false}
                    workspaceEnabled={false}
                    filterHistoryByOrigin
                  />
                }
              />
              <Route path="*" element={<Navigate to="/chat" replace />} />
            </Routes>
          </MemoryRouter>
        </Suspense>
      </div>
    </aside>
  );
}
