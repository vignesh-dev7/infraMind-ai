import { apiGet, apiRequest } from '@/api/client';
import type {
  ChatResponse,
  ClusterHealth,
  Conversation,
  ConversationList,
  ConversationMessages,
  EventList,
  NamespaceList,
  NamespaceMetrics,
  NodeMetrics,
  PodList,
  RecommendationList,
} from '@/api/types';

type Ns = string | undefined;

// ---- Cluster -------------------------------------------------------------

export const clusterApi = {
  health: (signal?: AbortSignal) => apiGet<ClusterHealth>('/cluster/health', undefined, signal),
  namespaces: (signal?: AbortSignal) => apiGet<NamespaceList>('/namespaces', undefined, signal),
  pods: (namespace: Ns, signal?: AbortSignal) => apiGet<PodList>('/pods', { namespace }, signal),
  warningEvents: (namespace: Ns, signal?: AbortSignal) =>
    apiGet<EventList>('/events', { namespace, event_type: 'Warning' }, signal),
  nodeMetrics: (signal?: AbortSignal) => apiGet<NodeMetrics>('/metrics/nodes', undefined, signal),
  namespaceMetrics: (signal?: AbortSignal) =>
    apiGet<NamespaceMetrics>('/metrics/namespaces', undefined, signal),
  recommendations: (namespace: Ns, signal?: AbortSignal) =>
    apiGet<RecommendationList>('/recommendations/resources', { namespace }, signal),
};

// ---- Chat and conversations ----------------------------------------------

/** Agent answers can take 10–30 s or more while tools run. */
const CHAT_TIMEOUT_MS = 120_000;

export const chatApi = {
  send: (message: string, sessionId?: string) =>
    apiRequest<ChatResponse>('/chat', {
      method: 'POST',
      body: { message, session_id: sessionId },
      timeoutMs: CHAT_TIMEOUT_MS,
    }),
};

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
