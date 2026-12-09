import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Tooltip from '@mui/material/Tooltip';
import { useState } from 'react';

import { PageHeader } from '@/components/PageHeader';
import { StatusChip } from '@/components/StatusChip';
import { DashboardToolbar } from '@/features/dashboard/components/DashboardToolbar';
import { ALL_NAMESPACES } from '@/features/dashboard/constants';
import { KpiStrip } from '@/features/dashboard/components/KpiStrip';
import { NamespaceUsageChart } from '@/features/dashboard/components/NamespaceUsageChart';
import { NodeUsageChart } from '@/features/dashboard/components/NodeUsageChart';
import { PodPhaseChart } from '@/features/dashboard/components/PodPhaseChart';
import { RecommendationsTable } from '@/features/dashboard/components/RecommendationsTable';
import { WarningEventsTable } from '@/features/dashboard/components/WarningEventsTable';
import {
  sampleCluster,
  sampleEvents,
  sampleNamespaces,
  sampleNodes,
  samplePodPhases,
  sampleRecommendations,
} from '@/features/dashboard/preview/sampleData';
import { usePersistentState } from '@/hooks/usePersistentState';

export function DashboardPage() {
  const [namespace, setNamespace] = useState(ALL_NAMESPACES);
  const [refreshSeconds, setRefreshSeconds] = usePersistentState('inframind.dashboard.refresh', 30);
  const c = sampleCluster;

  return (
    <>
      <PageHeader
        title="Cluster overview"
        meta={
          <>
            <StatusChip status={c.status} label="Degraded" />
            <Tooltip title="Design preview. Live cluster data is connected in the next step.">
              <Chip label="Sample data" variant="outlined" sx={{ color: 'status.warning' }} />
            </Tooltip>
          </>
        }
        description={`Context ${c.context} · Kubernetes ${c.version}`}
        actions={
          <DashboardToolbar
            namespaces={sampleNamespaces.map((n) => n.namespace)}
            namespace={namespace}
            onNamespaceChange={setNamespace}
            refreshSeconds={refreshSeconds}
            onRefreshSecondsChange={setRefreshSeconds}
            onRefresh={() => undefined}
            updatedLabel="Updated just now"
          />
        }
      />

      <Box sx={{ display: 'grid', gap: 4 }}>
        <KpiStrip
          items={[
            {
              label: 'Cluster',
              value: 'Degraded',
              detail: '2 issues need attention',
              status: 'warning',
            },
            {
              label: 'Nodes ready',
              value: c.nodesReady,
              suffix: `/ ${c.nodesTotal}`,
              detail: 'All nodes Ready',
              status: 'healthy',
            },
            {
              label: 'Pods running',
              value: c.podsRunning,
              suffix: `/ ${c.podsTotal}`,
              detail: '2 Pending · 1 Failed',
              status: 'warning',
            },
            {
              label: 'Warning events',
              value: c.warningEvents,
              detail: 'Last hour',
              status: c.warningEvents > 0 ? 'warning' : 'healthy',
            },
            {
              label: 'Recommendations',
              value: c.recommendations,
              detail: '1 under-provisioned',
              status: 'critical',
            },
          ]}
        />

        <Box sx={{ display: 'grid', gap: 4, gridTemplateColumns: { xs: '1fr', lg: '3fr 2fr' } }}>
          <NodeUsageChart nodes={sampleNodes} />
          <PodPhaseChart phases={samplePodPhases} />
        </Box>

        <NamespaceUsageChart namespaces={sampleNamespaces} />

        <Box sx={{ display: 'grid', gap: 4, gridTemplateColumns: { xs: '1fr', xl: '1fr 1fr' } }}>
          <WarningEventsTable events={sampleEvents} />
          <RecommendationsTable items={sampleRecommendations} />
        </Box>
      </Box>
    </>
  );
}
