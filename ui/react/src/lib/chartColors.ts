/** Design-token colours for the ECharts charts (read from the CSS variables, so dark mode follows). */

export function cssVar(name: string, fallback: string): string {
  if (typeof window === 'undefined') return fallback;
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
}

/** Series palette from the design tokens (accent, success, warning, danger, info, neutral). */
export function chartPalette(): string[] {
  return [
    cssVar('--c3-style-basic-fg-accent', '#2563eb'),
    cssVar('--c3-style-basic-fg-success', '#16a34a'),
    cssVar('--c3-style-basic-fg-warning', '#d97706'),
    cssVar('--c3-style-basic-fg-danger', '#dc2626'),
    cssVar('--c3-style-basic-fg-info', '#0891b2'),
    cssVar('--c3-style-basic-fg-neutral', '#6b7280'),
  ];
}

export const BAND_COLORS = (): Record<string, string> => ({
  High: cssVar('--c3-style-basic-fg-danger', '#dc2626'),
  Medium: cssVar('--c3-style-basic-fg-warning', '#d97706'),
  Low: cssVar('--c3-style-basic-fg-success', '#16a34a'),
});
