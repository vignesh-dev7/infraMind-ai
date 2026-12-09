/**
 * SAMPLE DATA for the design preview only (Phase 7 Step 1).
 * Replaced by live API data in Step 3. Never shown without the "Sample data" label.
 */

export const sampleCluster = {
  context: 'minikube',
  version: 'v1.31.0',
  status: 'warning' as const,
  nodesReady: 3,
  nodesTotal: 3,
  podsRunning: 42,
  podsTotal: 45,
  warningEvents: 7,
  recommendations: 5,
};

export const sampleNodes = [
  { name: 'control-plane', cpu: 46, memory: 58 },
  { name: 'worker-1', cpu: 72, memory: 81 },
  { name: 'worker-2', cpu: 31, memory: 44 },
];

export const samplePodPhases = [
  { phase: 'Running', count: 42, status: 'healthy' as const },
  { phase: 'Pending', count: 2, status: 'warning' as const },
  { phase: 'Failed', count: 1, status: 'critical' as const },
  { phase: 'Succeeded', count: 6, status: 'unknown' as const },
];

/** CPU in millicores, memory in MiB. */
export const sampleNamespaces = [
  { namespace: 'payments', cpu: 1240, memory: 2860 },
  { namespace: 'kube-system', cpu: 860, memory: 1420 },
  { namespace: 'monitoring', cpu: 720, memory: 2310 },
  { namespace: 'checkout', cpu: 540, memory: 980 },
  { namespace: 'ingress-nginx', cpu: 210, memory: 340 },
  { namespace: 'auth', cpu: 180, memory: 410 },
  { namespace: 'batch', cpu: 90, memory: 260 },
];

const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString();

export const sampleEvents = [
  {
    id: '1',
    time: minutesAgo(2),
    namespace: 'payments',
    object: 'pod/payment-api-7d9f8c6b5-x2kqp',
    reason: 'BackOff',
    message: 'Back-off restarting failed container api in pod payment-api-7d9f8c6b5-x2kqp',
    count: 14,
  },
  {
    id: '2',
    time: minutesAgo(6),
    namespace: 'payments',
    object: 'pod/payment-api-7d9f8c6b5-x2kqp',
    reason: 'OOMKilling',
    message: 'Memory cgroup out of memory: killed process 2731 (java)',
    count: 3,
  },
  {
    id: '3',
    time: minutesAgo(11),
    namespace: 'checkout',
    object: 'pod/cart-worker-5b7d9-lm2ns',
    reason: 'FailedScheduling',
    message: '0/3 nodes are available: 3 Insufficient memory.',
    count: 5,
  },
  {
    id: '4',
    time: minutesAgo(18),
    namespace: 'monitoring',
    object: 'pod/prometheus-0',
    reason: 'Unhealthy',
    message: 'Readiness probe failed: HTTP probe failed with statuscode: 503',
    count: 2,
  },
  {
    id: '5',
    time: minutesAgo(34),
    namespace: 'auth',
    object: 'pod/keycloak-6c8f7-pq9zt',
    reason: 'Failed',
    message: 'Failed to pull image "keycloak:26.9": manifest unknown',
    count: 1,
  },
];

export const sampleRecommendations = [
  {
    id: '1',
    workload: 'deployment/payment-api',
    namespace: 'payments',
    container: 'api',
    kind: 'Under-provisioned',
    current: 'mem limit 512 Mi',
    suggested: 'mem limit 1 Gi',
  },
  {
    id: '2',
    workload: 'statefulset/prometheus',
    namespace: 'monitoring',
    container: 'prometheus',
    kind: 'Over-provisioned',
    current: 'cpu request 2 cores',
    suggested: 'cpu request 500m',
  },
  {
    id: '3',
    workload: 'deployment/cart-worker',
    namespace: 'checkout',
    container: 'worker',
    kind: 'Missing limits',
    current: 'no limits',
    suggested: 'cpu 500m · mem 512 Mi',
  },
  {
    id: '4',
    workload: 'deployment/keycloak',
    namespace: 'auth',
    container: 'keycloak',
    kind: 'Over-provisioned',
    current: 'mem request 2 Gi',
    suggested: 'mem request 768 Mi',
  },
  {
    id: '5',
    workload: 'deployment/report-job',
    namespace: 'batch',
    container: 'runner',
    kind: 'Missing requests',
    current: 'no requests',
    suggested: 'cpu 100m · mem 256 Mi',
  },
];
