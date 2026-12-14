import type { Pod } from '@/api/types';
import type { Status } from '@/components/StatusChip';

const BROKEN = new Set([
  'CrashLoopBackOff',
  'Error',
  'OOMKilled',
  'ImagePullBackOff',
  'ErrImagePull',
  'InvalidImageName',
  'CreateContainerConfigError',
]);

/** The word to show for a pod and how worried to be about it. */
export function podHealth(pod: Pod): { label: string; status: Status } {
  const broken = pod.containers.find((c) => BROKEN.has(c.state));
  if (broken) return { label: broken.state, status: 'critical' };
  if (pod.status === 'Failed') return { label: 'Failed', status: 'critical' };
  if (pod.status === 'Succeeded') return { label: 'Completed', status: 'info' };
  if (pod.status === 'Pending') return { label: 'Pending', status: 'warning' };
  if (pod.status !== 'Running') return { label: pod.status, status: 'unknown' };
  if (pod.containers.some((c) => !c.ready)) return { label: 'Not ready', status: 'warning' };
  return { label: 'Running', status: 'healthy' };
}

export const isProblem = (pod: Pod) => ['critical', 'warning'].includes(podHealth(pod).status);

export interface NamespacePods {
  namespace: string;
  pods: Pod[];
  problems: number;
}

export function groupByNamespace(pods: Pod[]): NamespacePods[] {
  const groups = new Map<string, Pod[]>();
  for (const pod of pods) {
    const group = groups.get(pod.namespace);
    if (group) group.push(pod);
    else groups.set(pod.namespace, [pod]);
  }
  return [...groups.entries()]
    .map(([namespace, items]) => ({
      namespace,
      pods: items,
      problems: items.filter(isProblem).length,
    }))
    .sort((a, b) => a.namespace.localeCompare(b.namespace));
}

export const podLink = (namespace: string, pod?: string) =>
  `/pods?${new URLSearchParams(pod ? { namespace, pod } : { namespace })}`;
