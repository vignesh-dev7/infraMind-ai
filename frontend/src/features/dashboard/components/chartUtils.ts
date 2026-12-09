import type { Theme } from '@mui/material/styles';

export function chartColor(theme: Theme, index: number): string {
  const { chart } = theme.palette;
  return chart[index % chart.length] ?? theme.palette.primary.main;
}

/** Axis and grid styling shared by all charts. */
export function chartSx(theme: Theme) {
  return {
    '& .MuiChartsAxis-line, & .MuiChartsAxis-tick': { stroke: theme.palette.border.strong },
    '& .MuiChartsAxis-tickLabel': { fill: theme.palette.text.secondary, fontSize: 11 },
    '& .MuiChartsAxis-label': { fill: theme.palette.text.secondary, fontSize: 11 },
    '& .MuiChartsGrid-line': { stroke: theme.palette.border.subtle, strokeDasharray: '3 3' },
  } as const;
}
