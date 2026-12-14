/** Response types for the Kubrion backend (mirrors backend/app). */

// ---- Cluster -------------------------------------------------------------

export interface ClusterList {
  default: string;
  clusters: string[];
}

export interface ClusterHealth {
  cluster_version: string;
  total_nodes: number;
  ready_nodes: number;
  unhealthy_nodes: number;
  cluster_status: 'Healthy' | 'Degraded';
  nodes: {
    name: string;
    status: 'Ready' | 'NotReady';
    kubernetes_version: string;
    architecture: string;
  }[];
}

export interface NamespaceList {
  total_namespaces: number;
  namespaces: {
    name: string;
    status: string;
    created_at: string | null;
    labels: Record<string, string>;
  }[];
}

export interface ContainerState {
  name: string;
  ready: boolean;
  restart_count: number;
  state: string;
}

export interface Pod {
  name: string;
  namespace: string;
  /** Pod phase: Pending, Running, Succeeded, Failed, Unknown. */
  status: string;
  node: string | null;
  pod_ip: string | null;
  restart_count: number;
  containers: ContainerState[];
  created_at: string | null;
}

export interface PodList {
  total_pods: number;
  namespace_filter: string | null;
  pods: Pod[];
}

export interface PodLogs {
  namespace: string;
  pod_name: string;
  logs: string;
}

export interface KubeEvent {
  name: string;
  namespace: string;
  type: string;
  reason: string;
  message: string;
  count: number;
  first_timestamp: string | null;
  last_timestamp: string | null;
  involved_object: { kind: string; name: string; namespace: string | null };
}

export interface EventList {
  total_events: number;
  namespace_filter: string | null;
  type_filter: string | null;
  events: KubeEvent[];
}

// ---- Metrics (need metrics-server; 503 when unavailable) ------------------

export interface NodeMetrics {
  total_nodes: number;
  nodes: {
    node: string;
    cpu: { usage_millicores: number; allocatable_cores: number; utilization_percentage: number };
    memory: { usage_mib: number; allocatable_mib: number; utilization_percentage: number };
  }[];
}

export interface NamespaceMetrics {
  total_namespaces: number;
  namespaces: {
    namespace: string;
    total_pods: number;
    cpu_millicores: number;
    memory_mib: number;
  }[];
}

export type Severity = 'critical' | 'warning' | 'info';

export interface ResourceRecommendation {
  namespace: string;
  pod: string;
  container: string;
  workload_classification: { type: string; classification_source: string };
  recommendation_policy: { policy: string; action_required: string; message: string };
  resource: string;
  category: string;
  severity: Severity;
  confidence: 'high' | 'medium' | 'low';
  confidence_reason: string;
  message: string;
  recommendation: string;
  usage_percentage: number | null;
}

export interface RecommendationList {
  namespace: string;
  total_recommendations: number;
  summary: Record<Severity, number>;
  confidence_summary: Record<'high' | 'medium' | 'low', number>;
  recommendations: ResourceRecommendation[];
}

// ---- Knowledge base -------------------------------------------------------

export type DocType = 'runbook' | 'environment' | 'architecture';

export interface KnowledgeList {
  upload_enabled: boolean;
  documents: { source: string; title: string; uploaded: boolean }[];
}

// ---- Chat and conversations ----------------------------------------------

/** A cluster change waiting for the user to approve it. */
export interface PendingAction {
  action_id: string;
  action: string;
  cluster: string;
  namespace: string;
  target: string;
  summary: string;
}

export interface ChatResponse {
  session_id: string;
  query: string;
  response: string;
  pending_action?: PendingAction | null;
}

export interface Conversation {
  session_id: string;
  title: string;
  created_at: string;
  updated_at: string;
}

export interface ConversationList {
  total: number;
  limit: number;
  offset: number;
  conversations: Conversation[];
}

export interface ChatMessage {
  role: 'user' | 'assistant' | 'tool';
  content: string;
  tool_calls?: string[] | null;
  tool_name?: string | null;
}

export interface ConversationMessages {
  session_id: string;
  messages: ChatMessage[];
  pending_action?: PendingAction | null;
}
