import Box from '@mui/material/Box';
import type { ReactNode } from 'react';

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <Box
      component="kbd"
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        height: 18,
        px: 1.25,
        borderRadius: 1,
        border: 1,
        borderColor: 'border.strong',
        bgcolor: 'surface.raised',
        color: 'text.secondary',
        fontSize: '0.6875rem',
        lineHeight: 1,
      }}
    >
      {children}
    </Box>
  );
}
