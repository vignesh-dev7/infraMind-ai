import Box from '@mui/material/Box';
import { useTheme } from '@mui/material/styles';
import Typography from '@mui/material/Typography';
import { PieChart } from '@mui/x-charts/PieChart';
import type { ReactNode } from 'react';

import { Panel } from '@/components/Panel';
import type { Status } from '@/components/StatusChip';
import { PanelMenu } from '@/features/dashboard/components/PanelMenu';

import { enter } from '@/theme/motion';

export interface PodPhase {
  phase: string;
  count: number;
  status: Status;
}

export function PodPhaseChart({
  phases,
  scope,
  state,
}: {
  phases: PodPhase[];
  scope: string;
  state?: ReactNode;
}) {
  const theme = useTheme();
  const total = phases.reduce((sum, p) => sum + p.count, 0);
  const data = phases.map((p, i) => ({
    id: i,
    label: p.phase,
    value: p.count,
    color: theme.palette.status[p.status],
  }));

  return (
    <Panel
      title="Pod phases"
      description={scope}
      actions={<PanelMenu question="Summarise pod health. Why are any pods Pending or Failed?" />}
    >
      {state ?? (
        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'center',
            columnGap: 8,
            rowGap: 4,
            minHeight: 256,
            ...enter(),
          }}
        >
          <Box sx={{ position: 'relative', width: 180, height: 180, flexShrink: 0 }}>
            <PieChart
              width={180}
              height={180}
              series={[
                {
                  data,
                  innerRadius: 62,
                  outerRadius: 88,
                  paddingAngle: 1.5,
                  cornerRadius: 2,
                  highlightScope: { fade: 'global', highlight: 'item' },
                },
              ]}
              hideLegend
              margin={0}
            />
            <Box
              sx={{
                position: 'absolute',
                inset: 0,
                display: 'grid',
                placeItems: 'center',
                pointerEvents: 'none',
                textAlign: 'center',
              }}
            >
              <Box>
                <Typography variant="metric" component="div">
                  {total}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  pods
                </Typography>
              </Box>
            </Box>
          </Box>
          <Box sx={{ flex: '1 1 180px', display: 'grid', gap: 2.5, minWidth: 180, maxWidth: 320 }}>
            {phases.map((p) => (
              <Box key={p.phase} sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Box
                  sx={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    bgcolor: theme.palette.status[p.status],
                  }}
                />
                <Typography variant="body2" sx={{ flex: 1 }} noWrap>
                  {p.phase}
                </Typography>
                <Typography
                  variant="body2"
                  sx={{ fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}
                >
                  {p.count}
                </Typography>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ width: 36, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}
                >
                  {total ? Math.round((p.count / total) * 100) : 0}%
                </Typography>
              </Box>
            ))}
          </Box>
        </Box>
      )}
    </Panel>
  );
}
