import type { SxProps, Theme } from '@mui/material/styles';

/** Shared compact styling for MUI X Data Grid tables inside panels. */
export const dataGridSx: SxProps<Theme> = (theme) => ({
  border: 0,
  fontSize: '0.8125rem',
  '--DataGrid-rowBorderColor': theme.palette.border.subtle,
  '--DataGrid-containerBackground': theme.palette.surface.raised,
  '& .MuiDataGrid-columnHeaders': { borderTop: `1px solid ${theme.palette.border.subtle}` },
  '& .MuiDataGrid-columnHeaderTitle': {
    fontWeight: 600,
    fontSize: '0.75rem',
    color: theme.palette.text.secondary,
  },
  '& .MuiDataGrid-columnSeparator': { color: theme.palette.border.subtle },
  '& .MuiDataGrid-cell': { display: 'flex', alignItems: 'center' },
  '& .MuiDataGrid-cell:focus, & .MuiDataGrid-cell:focus-within, & .MuiDataGrid-columnHeader:focus, & .MuiDataGrid-columnHeader:focus-within':
    { outline: 'none' },
  '& .MuiDataGrid-row:hover': { backgroundColor: theme.palette.action.hover },
  '& .MuiDataGrid-footerContainer': { borderColor: theme.palette.border.subtle, minHeight: 40 },
  '& .row-action': { opacity: 0, transition: 'opacity 120ms' },
  '& .MuiDataGrid-row:hover .row-action, & .row-action:focus-visible': { opacity: 1 },
});
