/*
 * Copyright 2009-2026 C3 AI (www.c3.ai). All Rights Reserved.
 * Confidential and Proprietary C3 Materials.
 * This material, including without limitation any software, is the confidential trade secret and proprietary
 * information of C3 and its licensors. Reproduction, use and/or distribution of this material in any form is
 * strictly prohibited except as set forth in a written license agreement with C3 and/or its authorized distributors.
 * This material may be covered by one or more patents or pending patent applications.
 */

import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';

/** Open/closed state of the assistant side panel, shared by the top-bar toggle and the panel itself. */
export interface AssistantPanelState {
  /** True while the panel is visible. */
  isOpen: boolean;
  /** True once the panel has been opened at least once (the chat stays mounted after that, so it keeps its state). */
  hasOpened: boolean;
  open: () => void;
  close: () => void;
  toggle: () => void;
}

const AssistantPanelContext = createContext<AssistantPanelState | null>(null);

const STORAGE_KEY = 'assetcare.assistantPanelOpen';

/**
 * Holds the assistant panel state above both routers (the app's HashRouter and the panel's own MemoryRouter), so the
 * toggle in the app's top bar and the panel beside the app read the same value. The open state is remembered for
 * the browser session.
 */
export function AssistantPanelProvider({ children }: { children: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState<boolean>(() => sessionStorage.getItem(STORAGE_KEY) === 'true');
  const [hasOpened, setHasOpened] = useState<boolean>(isOpen);

  const setOpen = useCallback((next: boolean) => {
    setIsOpen(next);
    if (next) setHasOpened(true);
    sessionStorage.setItem(STORAGE_KEY, String(next));
  }, []);

  const value = useMemo<AssistantPanelState>(
    () => ({
      isOpen,
      hasOpened,
      open: () => setOpen(true),
      close: () => setOpen(false),
      toggle: () => setOpen(!isOpen),
    }),
    [isOpen, hasOpened, setOpen]
  );

  return <AssistantPanelContext.Provider value={value}>{children}</AssistantPanelContext.Provider>;
}

/** Reads the assistant panel state; must be used under {@link AssistantPanelProvider}. */
export function useAssistantPanel(): AssistantPanelState {
  const ctx = useContext(AssistantPanelContext);
  if (!ctx) throw new Error('useAssistantPanel must be used inside AssistantPanelProvider');
  return ctx;
}
