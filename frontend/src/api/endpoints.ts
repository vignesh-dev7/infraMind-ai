import { apiGet, apiRequest } from '@/api/client';
import type {
  ClusterHealth,
  ClusterList,
  Conversation,
  ConversationList,
  ConversationMessages,
  DocType,
  KnowledgeList,
  EventList,
  NamespaceList,
  NamespaceMetrics,
  NodeMetrics,
  PodList,
  PodLogs,
  RecommendationList,
} from '@/api/types';

type Ns = string | undefined;
/** undefined = the backend's default cluster. */
type Cluster = string | undefined;

// ---- Cluster -------------------------------------------------------------

export const clusterApi = {
  clusters: (signal?: AbortSignal) => apiGet<ClusterList>('/clusters', undefined, signal),
  health: (cluster: Cluster, signal?: AbortSignal) =>
    apiGet<ClusterHealth>('/cluster/health', { cluster }, signal),
  namespaces: (cluster: Cluster, signal?: AbortSignal) =>
    apiGet<NamespaceList>('/namespaces', { cluster }, signal),
  pods: (cluster: Cluster, namespace: Ns, signal?: AbortSignal) =>
    apiGet<PodList>('/pods', { cluster, namespace }, signal),
  podLogs: (
    cluster: Cluster,
    namespace: string,
    pod: string,
    container: string,
    previous: boolean,
    signal?: AbortSignal,
  ) =>
    apiGet<PodLogs>(
      `/pods/${encodeURIComponent(namespace)}/${encodeURIComponent(pod)}/logs`,
      { cluster, container, previous, tail_lines: 500 },
      signal,
    ),
  warningEvents: (cluster: Cluster, namespace: Ns, signal?: AbortSignal) =>
    apiGet<EventList>('/events', { cluster, namespace, event_type: 'Warning' }, signal),
  nodeMetrics: (cluster: Cluster, signal?: AbortSignal) =>
    apiGet<NodeMetrics>('/metrics/nodes', { cluster }, signal),
  namespaceMetrics: (cluster: Cluster, namespace: Ns, signal?: AbortSignal) =>
    apiGet<NamespaceMetrics>('/metrics/namespaces', { cluster, namespace }, signal),
  recommendations: (cluster: Cluster, namespace: Ns, signal?: AbortSignal) =>
    apiGet<RecommendationList>('/recommendations/resources', { cluster, namespace }, signal),
};

// ---- Knowledge base -------------------------------------------------------

export const knowledgeApi = {
  list: (signal?: AbortSignal) => apiGet<KnowledgeList>('/knowledge/documents', undefined, signal),
  remove: (source: string) =>
    apiRequest<void>(`/knowledge/documents/${source}`, {
      method: 'DELETE',
      timeoutMs: 120_000,
    }),
  upload: (body: { filename: string; doc_type: DocType; content: string }) =>
    apiRequest<{ source: string; title: string }>('/knowledge/documents', {
      method: 'POST',
      body,
      timeoutMs: 120_000, // indexing calls the embedding API
    }),
};

// ---- Conversations (chat itself is in chatStream.ts) -----------------------

export const conversationsApi = {
  list: (limit = 50, offset = 0, signal?: AbortSignal) =>
    apiGet<ConversationList>('/conversations', { limit, offset }, signal),
  get: (id: string, signal?: AbortSignal) =>
    apiGet<Conversation>(`/conversations/${encodeURIComponent(id)}`, undefined, signal),
  messages: (id: string, includeTools = false, signal?: AbortSignal) =>
    apiGet<ConversationMessages>(
      `/conversations/${encodeURIComponent(id)}/messages`,
      { include_tools: includeTools },
      signal,
    ),
  create: (title?: string) =>
    apiRequest<Conversation>('/conversations', { method: 'POST', body: { title } }),
  rename: (id: string, title: string) =>
    apiRequest<Conversation>(`/conversations/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: { title },
    }),
  clear: (id: string) =>
    apiRequest<Conversation>(`/conversations/${encodeURIComponent(id)}/messages`, {
      method: 'DELETE',
    }),
  remove: (id: string) =>
    apiRequest<void>(`/conversations/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};
