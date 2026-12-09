import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Typography from '@mui/material/Typography';
import type { ReactNode } from 'react';

import { StatusDot, type Status } from '@/components/StatusChip';

export interface Kpi {
  label: string;
  value: ReactNode;
  suffix?: string;
  detail: string;
  status: Status;
}

/** One bordered strip of key figures, separated by dividers rather than separate cards. */
export function KpiStrip({ items }: { items: Kpi[] }) {
  return (
    <Card
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: '1fr 1fr', md: `repeat(${items.length}, 1fr)` },
      }}
    >
      {items.map((kpi, index) => (
        <Box
          key={kpi.label}
          sx={{
            px: 5,
            py: 4,
            borderLeft: { md: index === 0 ? 0 : 1 },
            borderTop: { xs: index > 1 ? 1 : 0, md: 0 },
            borderColor: { xs: 'border.subtle', md: 'border.subtle' },
            minWidth: 0,
          }}
        >
          <Typography variant="label" color="text.secondary" component="div">
            {kpi.label}
          </Typography>
          <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1, mt: 2 }}>
            <Typography variant="metric" component="div">
              {kpi.value}
            </Typography>
            {kpi.suffix && (
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {kpi.suffix}
              </Typography>
            )}
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mt: 1.5 }}>
            <StatusDot status={kpi.status} size={6} />
            <Typography variant="caption" color="text.secondary" noWrap>
              {kpi.detail}
            </Typography>
          </Box>
        </Box>
      ))}
    </Card>
  );
}
