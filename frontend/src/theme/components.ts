import { alpha, type Components, type Theme } from '@mui/material/styles';

import { fonts, radii } from '@/theme/tokens';

/**
 * MUI component overrides. Flat surfaces with 1px borders, compact sizing,
 * no elevation shadows except on floating layers (menus, popovers, tooltips).
 */
export function buildComponents(theme: Theme): Components<Theme> {
  const { palette } = theme;
  const floatingShadow =
    palette.mode === 'dark'
      ? '0 8px 24px rgba(0, 0, 0, 0.45), 0 0 0 1px rgba(255, 255, 255, 0.02)'
      : '0 8px 24px rgba(16, 24, 40, 0.10), 0 1px 3px rgba(16, 24, 40, 0.06)';

  return {
    MuiCssBaseline: {
      styleOverrides: {
        html: { WebkitFontSmoothing: 'antialiased', MozOsxFontSmoothing: 'grayscale' },
        body: {
          backgroundColor: palette.background.default,
          fontFeatureSettings: '"cv11", "ss01"',
        },
        '::selection': { backgroundColor: alpha(palette.primary.main, 0.3) },
        '*': {
          scrollbarWidth: 'thin',
          scrollbarColor: `${palette.border.strong} transparent`,
        },
        'code, pre, kbd': { fontFamily: fonts.mono },
        '@media (prefers-reduced-motion: reduce)': {
          '*, *::before, *::after': {
            animationDuration: '0.01ms !important',
            animationDelay: '0ms !important',
            animationIterationCount: '1 !important',
            transitionDuration: '0.01ms !important',
          },
        },
      },
    },
    MuiPaper: {
      defaultProps: { elevation: 0 },
      styleOverrides: {
        root: { backgroundImage: 'none' },
        outlined: { borderColor: palette.border.subtle },
      },
    },
    MuiCard: {
      defaultProps: { variant: 'outlined' },
      styleOverrides: { root: { borderRadius: radii.lg } },
    },
    MuiButtonBase: { defaultProps: { disableRipple: true } },
    MuiButton: {
      defaultProps: { disableElevation: true, size: 'small' },
      styleOverrides: {
        root: {
          borderRadius: radii.md,
          minWidth: 0,
          '&:focus-visible': {
            outline: `2px solid ${palette.primary.main}`,
            outlineOffset: 2,
          },
        },
        sizeSmall: { height: 30, padding: '0 12px' },
        sizeMedium: { height: 34, padding: '0 14px' },
        outlined: {
          borderColor: palette.border.strong,
          color: palette.text.primary,
          '&:hover': {
            borderColor: palette.border.strong,
            backgroundColor: palette.action.hover,
          },
        },
        text: { color: palette.text.secondary, '&:hover': { color: palette.text.primary } },
      },
    },
    MuiIconButton: {
      defaultProps: { size: 'small' },
      styleOverrides: {
        root: {
          borderRadius: radii.md,
          color: palette.text.secondary,
          '&:hover': { color: palette.text.primary, backgroundColor: palette.action.hover },
          '&:focus-visible': {
            outline: `2px solid ${palette.primary.main}`,
            outlineOffset: 1,
          },
        },
        sizeSmall: { padding: 6 },
      },
    },
    MuiChip: {
      defaultProps: { size: 'small' },
      styleOverrides: {
        root: { borderRadius: radii.sm, fontWeight: 500 },
        sizeSmall: { height: 22, fontSize: '0.75rem' },
        outlined: { borderColor: palette.border.strong },
      },
    },
    MuiTooltip: {
      defaultProps: { arrow: false, enterDelay: 400 },
      styleOverrides: {
        tooltip: {
          backgroundColor: palette.mode === 'dark' ? '#2A313B' : '#1B222C',
          color: '#F1F4F8',
          fontSize: '0.75rem',
          fontWeight: 500,
          borderRadius: radii.sm,
          padding: '5px 8px',
        },
      },
    },
    MuiMenu: {
      styleOverrides: {
        paper: {
          marginTop: 4,
          border: `1px solid ${palette.border.subtle}`,
          boxShadow: floatingShadow,
          backgroundColor: palette.surface.raised,
        },
        list: { padding: 4 },
      },
    },
    MuiPopover: {
      styleOverrides: {
        paper: {
          border: `1px solid ${palette.border.subtle}`,
          boxShadow: floatingShadow,
          backgroundColor: palette.surface.raised,
        },
      },
    },
    MuiMenuItem: {
      styleOverrides: {
        root: {
          borderRadius: radii.sm,
          minHeight: 32,
          fontSize: '0.8125rem',
          gap: 8,
        },
      },
    },
    MuiListItemButton: {
      styleOverrides: {
        root: {
          borderRadius: radii.md,
          '&.Mui-selected': {
            backgroundColor: palette.accent.subtle,
            color: palette.primary.main,
            '&:hover': { backgroundColor: palette.accent.subtle },
          },
        },
      },
    },
    MuiListItemIcon: {
      styleOverrides: { root: { minWidth: 32, color: 'inherit' } },
    },
    MuiDivider: {
      styleOverrides: { root: { borderColor: palette.border.subtle } },
    },
    MuiAppBar: {
      defaultProps: { elevation: 0, color: 'inherit' },
      styleOverrides: {
        root: {
          backgroundColor: palette.background.default,
          borderBottom: `1px solid ${palette.border.subtle}`,
        },
      },
    },
    MuiDrawer: {
      styleOverrides: {
        paper: {
          backgroundColor: palette.background.paper,
          borderColor: palette.border.subtle,
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: radii.md,
          backgroundColor: palette.surface.sunken,
          '& .MuiOutlinedInput-notchedOutline': { borderColor: palette.border.subtle },
          '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: palette.border.strong },
          '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
            borderColor: palette.primary.main,
            borderWidth: 1,
          },
        },
        sizeSmall: { fontSize: '0.8125rem' },
      },
    },
    MuiSelect: { defaultProps: { size: 'small' } },
    MuiTextField: { defaultProps: { size: 'small' } },
    MuiTableCell: {
      styleOverrides: {
        root: { borderColor: palette.border.subtle, fontSize: '0.8125rem' },
        head: {
          color: palette.text.secondary,
          fontWeight: 600,
          fontSize: '0.75rem',
          backgroundColor: palette.surface.raised,
        },
        sizeSmall: { padding: '7px 12px' },
      },
    },
    MuiSkeleton: {
      defaultProps: { animation: 'wave' },
      styleOverrides: { root: { borderRadius: radii.sm } },
    },
    MuiToggleButton: {
      styleOverrides: {
        root: {
          borderColor: palette.border.subtle,
          color: palette.text.secondary,
          textTransform: 'none',
          '&.Mui-selected': {
            backgroundColor: palette.accent.subtle,
            color: palette.primary.main,
          },
        },
        sizeSmall: { padding: '4px 10px', fontSize: '0.75rem' },
      },
    },
    MuiAlert: {
      styleOverrides: {
        root: { borderRadius: radii.md, fontSize: '0.8125rem', alignItems: 'center' },
      },
    },
    MuiBadge: {
      styleOverrides: { badge: { fontWeight: 600 } },
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          border: `1px solid ${palette.border.subtle}`,
          boxShadow: floatingShadow,
          borderRadius: radii.lg,
        },
      },
    },
    MuiFab: {
      styleOverrides: { root: { boxShadow: floatingShadow } },
    },
  };
}
