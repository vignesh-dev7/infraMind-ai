import Box from '@mui/material/Box';
import { useTheme } from '@mui/material/styles';
import { BarChart } from '@mui/x-charts/BarChart';
import type { ReactNode } from 'react';

import { Panel } from '@/components/Panel';
import { ChartLegend } from '@/features/dashboard/components/ChartLegend';
import { chartColor, chartSx } from '@/features/dashboard/components/chartUtils';
import { PanelMenu } from '@/features/dashboard/components/PanelMenu';
import { enter } from '@/theme/motion';
import { formatPercent } from '@/utils/format';

export interface NodeUsage {
  name: string;
  cpu: number;
  memory: number;
}

export function NodeUsageChart({ nodes, state }: { nodes: NodeUsage[]; state?: ReactNode }) {
  const theme = useTheme();
  const cpuColor = chartColor(theme, 0);
  const memColor = chartColor(theme, 1);

  return (
    <Panel
      title="Node utilization"
      description="CPU and memory usage as % of allocatable"
      actions={
        <PanelMenu question="Analyse CPU and memory pressure across my nodes. Are any nodes at risk?" />
      }
    >
      {state ?? (
        <Box sx={enter()}>
          <ChartLegend
            items={[
              { label: 'CPU', color: cpuColor },
              { label: 'Memory', color: memColor },
            ]}
          />
          <BarChart
            height={240}
            dataset={nodes.map((n) => ({ ...n }))}
            xAxis={[
              { scaleType: 'band', dataKey: 'name', categoryGapRatio: 0.45, barGapRatio: 0.15 },
            ]}
            yAxis={[
              {
                min: 0,
                max: 100,
                tickInterval: [0, 25, 50, 75, 100],
                valueFormatter: (v: number) => `${v}%`,
                width: 48,
              },
            ]}
            series={[
              {
                dataKey: 'cpu',
                label: 'CPU',
                color: cpuColor,
                valueFormatter: (v) => formatPercent(v),
              },
              {
                dataKey: 'memory',
                label: 'Memory',
                color: memColor,
                valueFormatter: (v) => formatPercent(v),
              },
            ]}
            borderRadius={3}
            grid={{ horizontal: true }}
            hideLegend
            margin={{ top: 16, right: 8, bottom: 0, left: 0 }}
            sx={chartSx(theme)}
          />
        </Box>
      )}
    </Panel>
  );
}
