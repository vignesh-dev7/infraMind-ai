import type { PaletteOptions } from '@mui/material/styles';

import { darkTokens, lightTokens, type SchemeTokens } from '@/theme/tokens';

function buildPalette(t: SchemeTokens, mode: 'light' | 'dark'): PaletteOptions {
  return {
    mode,
    primary: { main: t.accent.main, dark: t.accent.hover, contrastText: t.accent.contrastText },
    success: { main: t.status.healthy },
    // Dark ink: white on the light-theme amber is hard to read.
    warning: { main: t.status.warning, contrastText: '#121821' },
    error: { main: t.status.critical },
    info: { main: t.status.info },
    background: { default: t.background.canvas, paper: t.background.surface },
    text: { primary: t.text.primary, secondary: t.text.secondary, disabled: t.text.muted },
    divider: t.border.subtle,
    border: { subtle: t.border.subtle, strong: t.border.strong },
    surface: { raised: t.background.raised, sunken: t.background.sunken },
    accent: { subtle: t.accent.subtle },
    status: { ...t.status },
    chart: [...t.chart],
  };
}

export const darkPalette = buildPalette(darkTokens, 'dark');
export const lightPalette = buildPalette(lightTokens, 'light');
