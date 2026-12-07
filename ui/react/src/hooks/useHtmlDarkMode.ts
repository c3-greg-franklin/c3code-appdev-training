/*
 * Copyright 2009-2026 C3 AI (www.c3.ai). All Rights Reserved.
 * Confidential and Proprietary C3 Materials.
 * This material, including without limitation any software, is the confidential trade secret and proprietary
 * information of C3 and its licensors. Reproduction, use and/or distribution of this material in any form is
 * strictly prohibited except as set forth in a written license agreement with C3 and/or its authorized distributors.
 * This material may be covered by one or more patents or pending patent applications.
 */

import { useEffect, useState } from 'react';

export type HtmlTheme = 'light' | 'dark';

function readTheme(): HtmlTheme {
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}

/**
 * The app's current light/dark theme, read from the `dark` class that {@link useTheme} toggles on `<html>`, and kept
 * in sync with a MutationObserver so components outside the toggle's own state (the Toaster, the assistant panel)
 * follow every change.
 */
export function useHtmlDarkMode(): HtmlTheme {
  const [theme, setTheme] = useState<HtmlTheme>(readTheme);

  useEffect(() => {
    const observer = new MutationObserver(() => setTheme(readTheme()));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    setTheme(readTheme());
    return () => observer.disconnect();
  }, []);

  return theme;
}
