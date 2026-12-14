import Box from '@mui/material/Box';
import { useEffect, useMemo, useState } from 'react';

import { PageHeader } from '@/components/PageHeader';
import { errorMessage, METRICS_HINT, panelState } from '@/components/states/panelState';
import { StatusChip } from '@/components/StatusChip';
import { DashboardToolbar } from '@/features/dashboard/components/DashboardToolbar';
import { KpiStrip, type Kpi } from '@/features/dashboard/components/KpiStrip';
import { NamespaceUsageChart } from '@/features/dashboard/components/NamespaceUsageChart';
import { NodeUsageChart } from '@/features/dashboard/components/NodeUsageChart';
import { PodsByNamespace } from '@/features/dashboard/components/PodsByNamespace';
import { PodPhaseChart } from '@/features/dashboard/components/PodPhaseChart';
import {
  BarsSkeleton,
  ColumnsSkeleton,
  DonutSkeleton,
  RowsSkeleton,
} from '@/features/dashboard/components/skeletons';
import { RecommendationsTable } from '@/features/dashboard/components/RecommendationsTable';
import { WarningEventsTable } from '@/features/dashboard/components/WarningEventsTable';
import { useSelectedCluster } from '@/features/clusters/selection';
import { ALL_NAMESPACES } from '@/features/dashboard/constants';
import {
  summarizePods,
  toNamespaceUsage,
  toNodeUsage,
  toPodPhases,
  toRecommendations,
  toWarningEvents,
} from '@/features/dashboard/transform';
import { useDashboardData, useDashboardRefresh } from '@/features/dashboard/useDashboardData';
import { usePersistentState } from '@/hooks/usePersistentState';
import { enter } from '@/theme/motion';
import { formatRelativeTime } from '@/utils/format';

const UNAVAILABLE: Pick<Kpi, 'value' | 'status'> = { value: '—', status: 'unknown' };

/** Re-render periodically so relative times ("12s ago") stay current. */
function useNow(intervalMs = 10_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

export function DashboardPage() {
  // Remount on a cluster change, so the namespace filter starts over.
  const cluster = useSelectedCluster();
  return <Dashboard key={cluster ?? ''} />;
}

function Dashboard() {
  const [namespace, setNamespace] = useState(ALL_NAMESPACES);
  const [refreshSeconds, setRefreshSeconds] = usePersistentState('inframind.dashboard.refresh', 30);
  const q = useDashboardData(namespace, refreshSeconds);
  const { refresh, fetching } = useDashboardRefresh();
  const now = useNow();

  const scopeLabel = namespace === ALL_NAMESPACES ? 'All namespaces' : `Namespace ${namespace}`;

  const nodes = useMemo(
    () => (q.nodeMetrics.data ? toNodeUsage(q.nodeMetrics.data) : []),
    [q.nodeMetrics.data],
  );
  const namespaceUsage = useMemo(
    () => (q.namespaceMetrics.data ? toNamespaceUsage(q.namespaceMetrics.data) : []),
    [q.namespaceMetrics.data],
  );
  const pods = q.pods.data?.pods;
  const podPhases = useMemo(() => (pods ? toPodPhases(pods) : []), [pods]);
  const podSummary = useMemo(() => (pods ? summarizePods(pods) : undefined), [pods]);
  const events = useMemo(
    () => (q.events.data ? toWarningEvents(q.events.data, now) : []),
    [q.events.data, now],
  );
  const recommendations = useMemo(
    () => (q.recommendations.data ? toRecommendations(q.recommendations.data) : []),
    [q.recommendations.data],
  );

  const health = q.health.data;
  const lastUpdated = Math.max(...Object.values(q).map((query) => query.dataUpdatedAt));

  // ---- KPIs ----------------------------------------------------------------

  const clusterKpi: Kpi = health
    ? {
        label: 'Cluster',
        value: health.cluster_status,
        detail:
          health.unhealthy_nodes > 0
            ? `${plural(health.unhealthy_nodes, 'node')} not Ready`
            : 'Kubernetes API reachable',
        status: health.cluster_status === 'Healthy' ? 'healthy' : 'warning',
      }
    : {
        label: 'Cluster',
        ...UNAVAILABLE,
        value: q.health.isPending ? '…' : 'Unreachable',
        status: q.health.isPending ? 'unknown' : 'critical',
        detail: q.health.isPending ? 'Loading' : errorMessage(q.health.error),
      };

  const nodesKpi: Kpi = health
    ? {
        label: 'Nodes ready',
        value: health.ready_nodes,
        suffix: `/ ${health.total_nodes}`,
        detail: health.unhealthy_nodes > 0 ? 'Some nodes NotReady' : 'All nodes Ready',
        status: health.unhealthy_nodes > 0 ? 'critical' : 'healthy',
      }
    : {
        label: 'Nodes ready',
        ...UNAVAILABLE,
        detail: q.health.isPending ? 'Loading' : 'Unavailable',
      };

  let podsKpi: Kpi = {
    label: 'Pods running',
    ...UNAVAILABLE,
    detail: q.pods.isPending ? 'Loading' : 'Unavailable',
  };
  if (podSummary) {
    const problems = [
      podSummary.pending && `${podSummary.pending} Pending`,
      podSummary.failed && `${podSummary.failed} Failed`,
      podSummary.crashing && `${podSummary.crashing} crashing`,
      podSummary.imagePull && `${podSummary.imagePull} image pull`,
    ].filter(Boolean);
    podsKpi = {
      label: 'Pods running',
      value: podSummary.running,
      suffix: `/ ${podSummary.total}`,
      detail: problems.length ? problems.join(' · ') : 'No problems found',
      status:
        podSummary.failed || podSummary.crashing
          ? 'critical'
          : podSummary.pending || podSummary.imagePull
            ? 'warning'
            : 'healthy',
    };
  }

  const eventsKpi: Kpi = q.events.data
    ? {
        label: 'Warning events',
        value: events.length,
        detail: 'Last hour',
        status: events.length > 0 ? 'warning' : 'healthy',
      }
    : {
        label: 'Warning events',
        ...UNAVAILABLE,
        detail: q.events.isPending ? 'Loading' : 'Unavailable',
      };

  const recData = q.recommendations.data;
  const recKpi: Kpi = recData
    ? {
        label: 'Recommendations',
        value: recData.total_recommendations,
        detail:
          [
            recData.summary.critical && `${recData.summary.critical} critical`,
            recData.summary.warning && `${recData.summary.warning} warning`,
            recData.summary.info && `${recData.summary.info} info`,
          ]
            .filter(Boolean)
            .join(' · ') || 'Nothing to change',
        status: recData.summary.critical
          ? 'critical'
          : recData.summary.warning
            ? 'warning'
            : 'healthy',
      }
    : {
        label: 'Recommendations',
        ...UNAVAILABLE,
        detail: q.recommendations.isPending ? 'Loading' : 'Unavailable',
      };

  // ---- Render --------------------------------------------------------------

  return (
    <>
      <PageHeader
        title="Cluster overview"
        meta={
          health ? (
            <StatusChip
              status={health.cluster_status === 'Healthy' ? 'healthy' : 'warning'}
              label={health.cluster_status}
            />
          ) : q.health.isError ? (
            <StatusChip status="critical" label="Unreachable" />
          ) : null
        }
        description={
          health
            ? `Kubernetes ${health.cluster_version} · ${plural(health.total_nodes, 'node')} · ${scopeLabel}`
            : scopeLabel
        }
        actions={
          <DashboardToolbar
            namespaces={q.namespaces.data?.namespaces.map((n) => n.name) ?? []}
            namespace={namespace}
            onNamespaceChange={setNamespace}
            refreshSeconds={refreshSeconds}
            onRefreshSecondsChange={setRefreshSeconds}
            onRefresh={() => void refresh()}
            updatedLabel={
              fetching
                ? 'Refreshing…'
                : lastUpdated > 0
                  ? `Updated ${formatRelativeTime(new Date(lastUpdated), new Date(now))}`
                  : ''
            }
          />
        }
      />

      <Box
        sx={{
          display: 'grid',
          gap: 4,
          '& > :nth-of-type(1)': enter(0),
          '& > :nth-of-type(2)': enter(1),
          '& > :nth-of-type(3)': enter(2),
          '& > :nth-of-type(4)': enter(3),
          '& > :nth-of-type(5)': enter(4),
        }}
      >
        <KpiStrip
          items={[
            { ...clusterKpi, loading: q.health.isPending },
            { ...nodesKpi, loading: q.health.isPending },
            { ...podsKpi, loading: q.pods.isPending },
            { ...eventsKpi, loading: q.events.isPending },
            { ...recKpi, loading: q.recommendations.isPending },
          ]}
        />

        <Box sx={{ display: 'grid', gap: 4, gridTemplateColumns: { xs: '1fr', lg: '3fr 2fr' } }}>
          <NodeUsageChart
            nodes={nodes}
            state={panelState(q.nodeMetrics, {
              title: 'Node metrics unavailable',
              hint: METRICS_HINT,
              skeleton: <ColumnsSkeleton />,
            })}
          />
          <PodPhaseChart
            phases={podPhases}
            scope={scopeLabel}
            state={panelState(q.pods, {
              title: 'Pods unavailable',
              height: 256,
              skeleton: <DonutSkeleton />,
            })}
          />
        </Box>

        <PodsByNamespace
          pods={pods ?? []}
          state={panelState(q.pods, {
            title: 'Pods unavailable',
            height: 160,
            skeleton: <RowsSkeleton />,
          })}
        />

        <NamespaceUsageChart
          namespaces={namespaceUsage}
          state={panelState(q.namespaceMetrics, {
            title: 'Namespace metrics unavailable',
            hint: METRICS_HINT,
            skeleton: <BarsSkeleton />,
          })}
        />

        <Box sx={{ display: 'grid', gap: 4, gridTemplateColumns: { xs: '1fr', xl: '1fr 1fr' } }}>
          <WarningEventsTable
            events={events}
            state={panelState(q.events, {
              title: 'Events unavailable',
              height: 200,
              skeleton: <RowsSkeleton />,
            })}
          />
          <RecommendationsTable
            items={recommendations}
            state={panelState(q.recommendations, {
              title: 'Recommendations unavailable',
              hint: METRICS_HINT,
              height: 200,
              skeleton: <RowsSkeleton />,
            })}
          />
        </Box>
      </Box>
    </>
  );
}
