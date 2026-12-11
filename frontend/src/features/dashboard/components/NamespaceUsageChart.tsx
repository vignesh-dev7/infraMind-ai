import Box from '@mui/material/Box';
import { useTheme } from '@mui/material/styles';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import { BarChart } from '@mui/x-charts/BarChart';
import { useState, type ReactNode } from 'react';

import { Panel } from '@/components/Panel';
import { chartColor, chartSx } from '@/features/dashboard/components/chartUtils';
import { PanelMenu } from '@/features/dashboard/components/PanelMenu';
import { enter } from '@/theme/motion';
import { formatCpu, formatCpuAxis, formatMemory, formatMemoryAxis } from '@/utils/format';

export interface NamespaceUsage {
  namespace: string;
  cpu: number;
  memory: number;
}

type Metric = 'cpu' | 'memory';

export function NamespaceUsageChart({
  namespaces,
  state,
}: {
  namespaces: NamespaceUsage[];
  state?: ReactNode;
}) {
  const theme = useTheme();
  const [metric, setMetric] = useState<Metric>('cpu');
  const sorted = [...namespaces].sort((a, b) => b[metric] - a[metric]).slice(0, 8);
  const format = metric === 'cpu' ? formatCpu : formatMemory;
  const formatAxis = metric === 'cpu' ? formatCpuAxis : formatMemoryAxis;

  return (
    <Panel
      title="Namespace usage"
      description="Top namespaces by current usage, all namespaces"
      actions={
        <>
          <ToggleButtonGroup
            size="small"
            exclusive
            value={metric}
            onChange={(_, value: Metric | null) => value && setMetric(value)}
            aria-label="Metric"
          >
            <ToggleButton value="cpu">CPU</ToggleButton>
            <ToggleButton value="memory">Memory</ToggleButton>
          </ToggleButtonGroup>
          <PanelMenu question="Which namespaces use the most CPU and memory, and is that expected?" />
        </>
      }
    >
      {state ?? (
        <Box sx={enter()}>
          <BarChart
            height={240}
            layout="horizontal"
            dataset={sorted.map((n) => ({ ...n }))}
            yAxis={[{ scaleType: 'band', dataKey: 'namespace', width: 104, categoryGapRatio: 0.5 }]}
            xAxis={[
              {
                tickNumber: 6,
                label: metric === 'cpu' ? 'CPU (cores)' : 'Memory (GiB)',
                valueFormatter: (v: number) => formatAxis(v),
              },
            ]}
            series={[
              {
                dataKey: metric,
                label: metric === 'cpu' ? 'CPU' : 'Memory',
                color: chartColor(theme, metric === 'cpu' ? 0 : 1),
                valueFormatter: (v) => format(v),
              },
            ]}
            borderRadius={3}
            grid={{ vertical: true }}
            hideLegend
            margin={{ top: 8, right: 16, bottom: 0, left: 0 }}
            sx={chartSx(theme)}
          />
        </Box>
      )}
    </Panel>
  );
}
