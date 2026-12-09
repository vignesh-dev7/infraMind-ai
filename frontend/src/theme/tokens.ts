/**
 * Design tokens: the single source of colours, spacing, radii and type sizes.
 * Components never hard-code these values; they read them from the theme.
 */

export const fonts = {
  sans: '"Inter Variable", Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  mono: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
} as const;

/** Base spacing unit in px. theme.spacing(n) = n * 4px. */
export const SPACING_UNIT = 4;

export const radii = {
  sm: 4,
  md: 6,
  lg: 8,
} as const;

export const layout = {
  navWidth: 232,
  navWidthCollapsed: 60,
  topBarHeight: 52,
  assistantWidth: 440,
  assistantMinWidth: 360,
  assistantMaxWidth: 720,
  contentMaxWidth: 1600,
} as const;

/** Cool neutral scale shared by both colour schemes. */
const neutral = {
  0: '#FFFFFF',
  25: '#FAFBFC',
  50: '#F4F6F8',
  100: '#EBEEF2',
  200: '#DDE2E8',
  300: '#C6CDD6',
  400: '#9AA4B1',
  500: '#6F7A88',
  600: '#525C69',
  700: '#3A424D',
  800: '#262C35',
  850: '#1D222A',
  900: '#161A20',
  950: '#0F1216',
} as const;

const blue = {
  300: '#7FB0FF',
  400: '#5C97F7',
  500: '#2F6FE0',
  600: '#1F5FD6',
  700: '#184BAA',
} as const;

export interface SchemeTokens {
  background: { canvas: string; surface: string; raised: string; sunken: string };
  border: { subtle: string; strong: string };
  text: { primary: string; secondary: string; muted: string };
  accent: { main: string; hover: string; contrastText: string; subtle: string };
  status: {
    healthy: string;
    warning: string;
    critical: string;
    info: string;
    unknown: string;
  };
  /** Categorical series colours for charts, in order of use. */
  chart: readonly string[];
}

export const darkTokens: SchemeTokens = {
  background: {
    canvas: neutral[950],
    surface: neutral[900],
    raised: neutral[850],
    sunken: '#0B0D10',
  },
  border: { subtle: neutral[800], strong: neutral[700] },
  text: { primary: '#E7EBF0', secondary: neutral[400], muted: neutral[500] },
  accent: {
    main: blue[400],
    hover: blue[300],
    contrastText: '#0B1424',
    subtle: 'rgba(92, 151, 247, 0.14)',
  },
  status: {
    healthy: '#3DBE84',
    warning: '#E9A93A',
    critical: '#F0645F',
    info: blue[400],
    unknown: neutral[500],
  },
  chart: ['#5C97F7', '#3DBDB4', '#E9A93A', '#A68BF5', '#EF7BA5', '#8FA3B8'],
};

export const lightTokens: SchemeTokens = {
  background: {
    canvas: neutral[50],
    surface: neutral[0],
    raised: neutral[25],
    sunken: neutral[100],
  },
  border: { subtle: neutral[200], strong: neutral[300] },
  text: { primary: '#121821', secondary: neutral[600], muted: neutral[500] },
  accent: {
    main: blue[600],
    hover: blue[700],
    contrastText: '#FFFFFF',
    subtle: 'rgba(31, 95, 214, 0.08)',
  },
  status: {
    healthy: '#1E8E5A',
    warning: '#B7791F',
    critical: '#CF3B37',
    info: blue[600],
    unknown: neutral[500],
  },
  chart: ['#1F5FD6', '#16958C', '#C98712', '#7A5AE0', '#D1497D', '#5F7388'],
};
