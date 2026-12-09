import type { TypographyVariantsOptions } from '@mui/material/styles';

import { fonts } from '@/theme/tokens';

/** Compact, console-style type scale: 13px body, tabular numbers. */
export const typography: TypographyVariantsOptions = {
  fontFamily: fonts.sans,
  fontSize: 13,
  htmlFontSize: 16,
  fontWeightRegular: 400,
  fontWeightMedium: 500,
  fontWeightBold: 600,
  h1: { fontSize: '1.5rem', fontWeight: 600, lineHeight: 1.3, letterSpacing: '-0.01em' },
  h2: { fontSize: '1.25rem', fontWeight: 600, lineHeight: 1.35, letterSpacing: '-0.005em' },
  h3: { fontSize: '1.0625rem', fontWeight: 600, lineHeight: 1.4 },
  h4: { fontSize: '0.9375rem', fontWeight: 600, lineHeight: 1.4 },
  h5: { fontSize: '0.875rem', fontWeight: 600, lineHeight: 1.45 },
  h6: { fontSize: '0.8125rem', fontWeight: 600, lineHeight: 1.45 },
  subtitle1: { fontSize: '0.875rem', fontWeight: 500, lineHeight: 1.5 },
  subtitle2: { fontSize: '0.8125rem', fontWeight: 500, lineHeight: 1.5 },
  body1: { fontSize: '0.875rem', lineHeight: 1.6 },
  body2: { fontSize: '0.8125rem', lineHeight: 1.55 },
  caption: { fontSize: '0.75rem', lineHeight: 1.45 },
  button: { fontSize: '0.8125rem', fontWeight: 500, textTransform: 'none', letterSpacing: 0 },
  overline: { fontSize: '0.6875rem', fontWeight: 600, letterSpacing: '0.06em', lineHeight: 1.6 },
  label: {
    fontSize: '0.6875rem',
    fontWeight: 600,
    letterSpacing: '0.05em',
    textTransform: 'uppercase',
    lineHeight: 1.5,
  },
  metric: {
    fontSize: '1.5rem',
    fontWeight: 600,
    lineHeight: 1.2,
    letterSpacing: '-0.01em',
    fontVariantNumeric: 'tabular-nums',
  },
  mono: {
    fontFamily: fonts.mono,
    fontSize: '0.75rem',
    lineHeight: 1.55,
  },
};
