import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import type { ReactNode } from 'react';

interface PanelProps {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  /** Remove body padding, for tables that run edge to edge. */
  flush?: boolean;
  minHeight?: number;
}

/** Bordered dashboard panel with a consistent header row. */
export function Panel({ title, description, actions, children, flush, minHeight }: PanelProps) {
  return (
    <Card sx={{ display: 'flex', flexDirection: 'column', minHeight, height: '100%' }}>
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: 3,
          px: 4,
          pt: 3.5,
          pb: flush ? 3 : 1,
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="h5" component="h2">
            {title}
          </Typography>
          {description && (
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
              {description}
            </Typography>
          )}
        </Box>
        {actions && (
          <Stack
            direction="row"
            spacing={1}
            useFlexGap
            sx={{ alignItems: 'center', flexWrap: 'wrap', mt: -1, mr: -1.5 }}
          >
            {actions}
          </Stack>
        )}
      </Box>
      <Box sx={{ flex: 1, minHeight: 0, px: flush ? 0 : 4, pb: flush ? 0 : 3.5 }}>{children}</Box>
    </Card>
  );
}
