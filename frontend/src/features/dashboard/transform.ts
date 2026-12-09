/** Pure mappings from backend responses to dashboard view models. */

import type {
  EventList,
  NamespaceMetrics,
  NodeMetrics,
  Pod,
  RecommendationList,
  Severity,
} from '@/api/types';
import type { Status } from '@/components/StatusChip';
import type { NamespaceUsage } from '@/features/dashboard/components/NamespaceUsageChart';
import type { NodeUsage } from '@/features/dashboard/components/NodeUsageChart';
import type { PodPhase } from '@/features/dashboard/components/PodPhaseChart';
import type { Recommendation } from '@/features/dashboard/components/RecommendationsTable';
import type { WarningEvent } from '@/features/dashboard/components/WarningEventsTable';

export function toNodeUsage(data: NodeMetrics): NodeUsage[] {
  return data.nodes.map((n) => ({
    name: n.node,
    cpu: n.cpu.utilization_percentage,
    memory: n.memory.utilization_percentage,
  }));
}

export function toNamespaceUsage(data: NamespaceMetrics): NamespaceUsage[] {
  return data.namespaces.map((n) => ({
    namespace: n.namespace,
    cpu: n.cpu_millicores,
    memory: n.memory_mib,
  }));
}

const PHASE_ORDER: { phase: string; status: Status }[] = [
  { phase: 'Running', status: 'healthy' },
  { phase: 'Pending', status: 'warning' },
  { phase: 'Failed', status: 'critical' },
  { phase: 'Succeeded', status: 'info' },
  { phase: 'Unknown', status: 'unknown' },
];

export function toPodPhases(pods: Pod[]): PodPhase[] {
  const counts = new Map<string, number>();
  for (const pod of pods) counts.set(pod.status, (counts.get(pod.status) ?? 0) + 1);
  return PHASE_ORDER.map((p) => ({ ...p, count: counts.get(p.phase) ?? 0 })).filter(
    (p) => p.count > 0 || p.phase === 'Running',
  );
}

const CRASH_STATES = new Set(['CrashLoopBackOff', 'Error', 'OOMKilled']);
const IMAGE_STATES = new Set(['ImagePullBackOff', 'ErrImagePull', 'InvalidImageName']);

export interface PodSummary {
  total: number;
  running: number;
  pending: number;
  failed: number;
  crashing: number;
  imagePull: number;
}

export function summarizePods(pods: Pod[]): PodSummary {
  const summary: PodSummary = {
    total: pods.length,
    running: 0,
    pending: 0,
    failed: 0,
    crashing: 0,
    imagePull: 0,
  };
  for (const pod of pods) {
    if (pod.status === 'Running') summary.running += 1;
    else if (pod.status === 'Pending') summary.pending += 1;
    else if (pod.status === 'Failed') summary.failed += 1;
    if (pod.containers.some((c) => CRASH_STATES.has(c.state))) summary.crashing += 1;
    if (pod.containers.some((c) => IMAGE_STATES.has(c.state))) summary.imagePull += 1;
  }
  return summary;
}

const HOUR_MS = 60 * 60 * 1000;

/** Warning events seen in the last hour, newest first (backend already sorts). */
export function toWarningEvents(data: EventList, now = Date.now()): WarningEvent[] {
  return data.events
    .filter((e) => !e.last_timestamp || now - new Date(e.last_timestamp).getTime() <= HOUR_MS)
    .map((e) => ({
      id: `${e.namespace}/${e.name}`,
      time: e.last_timestamp ?? '',
      namespace: e.namespace,
      object: `${e.involved_object.kind.toLowerCase()}/${e.involved_object.name}`,
      reason: e.reason,
      message: e.message,
      count: e.count,
    }));
}

const CATEGORY_LABELS: Record<string, string> = {
  missing_request: 'Missing request',
  missing_limit: 'Missing limit',
  high_limit_utilization: 'Near limit',
  potential_overprovisioning: 'Over-provisioned',
  metrics_unavailable: 'No metrics',
};

export function categoryLabel(category: string): string {
  return CATEGORY_LABELS[category] ?? category.replace(/_/g, ' ');
}

const SEVERITY_RANK: Record<Severity, number> = { critical: 0, warning: 1, info: 2 };
const CONFIDENCE_RANK = { high: 0, medium: 1, low: 2 } as const;

export function toRecommendations(data: RecommendationList): Recommendation[] {
  return [...data.recommendations]
    .sort(
      (a, b) =>
        SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] ||
        CONFIDENCE_RANK[a.confidence] - CONFIDENCE_RANK[b.confidence],
    )
    .map((r, index) => ({
      id: `${index}-${r.namespace}/${r.pod}/${r.container}/${r.resource}/${r.category}`,
      workload: `pod/${r.pod}`,
      namespace: r.namespace,
      container: r.container,
      kind: `${categoryLabel(r.category)} · ${r.resource.toUpperCase() === 'MEMORY' ? 'Memory' : r.resource}`,
      severity: r.severity,
      confidence: r.confidence,
      message: r.message,
      recommendation: r.recommendation,
      system: r.workload_classification.type === 'system',
    }));
}
