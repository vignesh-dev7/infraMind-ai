import {
  skipToken,
  useMutation,
  useMutationState,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { confirmAction, streamChat, type ChatStreamEvent } from '@/api/chatStream';
import { isApiError } from '@/api/client';
import { conversationsApi } from '@/api/endpoints';
import { getSelectedCluster } from '@/features/clusters/selection';
import type { ChatResponse, ConversationMessages } from '@/api/types';
import { applyEvent, emptyAnswer, type LiveAnswer } from '@/features/chat/liveAnswer';

export const chatKeys = {
  all: ['conversations'] as const,
  list: () => [...chatKeys.all, 'list'] as const,
  messages: (id: string) => [...chatKeys.all, 'messages', id] as const,
  send: () => [...chatKeys.all, 'send'] as const,
  live: (requestId: string) => [...chatKeys.all, 'live', requestId] as const,
};

const LIST_LIMIT = 100;

export function useConversationList() {
  return useQuery({
    queryKey: chatKeys.list(),
    queryFn: ({ signal }) => conversationsApi.list(LIST_LIMIT, 0, signal),
    staleTime: 10_000,
  });
}

/** Messages of one conversation, including tool calls for the "Tools used" panel. */
export function useConversationMessages(sessionId: string | null) {
  return useQuery({
    queryKey: chatKeys.messages(sessionId ?? ''),
    queryFn: ({ signal }) => conversationsApi.messages(sessionId as string, true, signal),
    enabled: Boolean(sessionId),
    staleTime: Infinity,
    // A missing conversation (404) will not appear by retrying.
    retry: (count, error) => !(isApiError(error) && error.status === 404) && count < 1,
  });
}

export interface SendVariables {
  message: string;
  sessionId: string | null;
  /** Identifies the question while its answer streams in. */
  requestId: string;
  /** Set when this is the answer to an approval request, not a question. */
  decision?: { actionId: string; approved: boolean };
}

/**
 * Sends a message to the agent. On success the answer is appended to the
 * cached conversation, so the thread updates without a refetch.
 */
export function useSendMessage(onSession?: (sessionId: string) => void) {
  const queryClient = useQueryClient();

  return useMutation<ChatResponse, Error, SendVariables>({
    mutationKey: chatKeys.send(),
    mutationFn: ({ message, sessionId, requestId, decision }) => {
      const onEvent = (event: ChatStreamEvent) => {
        queryClient.setQueryData<LiveAnswer>(chatKeys.live(requestId), (answer) =>
          applyEvent(answer ?? emptyAnswer, event),
        );
      };
      return decision
        ? confirmAction(sessionId as string, decision.actionId, decision.approved, onEvent)
        : streamChat(message, sessionId ?? undefined, getSelectedCluster(), onEvent);
    },
    onSuccess: (data) => {
      queryClient.setQueryData<ConversationMessages>(chatKeys.messages(data.session_id), (old) => ({
        session_id: data.session_id,
        messages: [
          ...(old?.messages ?? []),
          ...(data.query ? [{ role: 'user' as const, content: data.query }] : []),
          // While approval is pending the card says what is needed.
          ...(data.pending_action ? [] : [{ role: 'assistant' as const, content: data.response }]),
        ],
        pending_action: data.pending_action,
      }));
      // The answer shows at once; the refetch adds which tools produced it.
      void queryClient.invalidateQueries({ queryKey: chatKeys.messages(data.session_id) });
      void queryClient.invalidateQueries({ queryKey: chatKeys.list() });
      onSession?.(data.session_id);
    },
    onError: (_error, { sessionId }) => {
      // The backend may have stored the question before failing; show what it kept.
      if (sessionId) void queryClient.invalidateQueries({ queryKey: chatKeys.messages(sessionId) });
    },
  });
}

/**
 * Every question sent to the agent, whichever view sent it. Lets a thread show
 * one that was still waiting when the user moved from the drawer to the page.
 */
export function useSentMessages() {
  return useMutationState({
    filters: { mutationKey: chatKeys.send() },
    select: ({ state }) => ({
      status: state.status,
      variables: state.variables as SendVariables,
      data: state.data as ChatResponse | undefined,
      error: state.error,
      submittedAt: state.submittedAt,
    }),
  });
}

/** The partial answer to a waiting question, shared by every view. */
export function useLiveAnswer(requestId: string | undefined): LiveAnswer {
  const { data } = useQuery<LiveAnswer>({
    queryKey: chatKeys.live(requestId ?? ''),
    queryFn: skipToken,
  });
  return data ?? emptyAnswer;
}

export function useConversationActions() {
  const queryClient = useQueryClient();
  const refreshList = () => queryClient.invalidateQueries({ queryKey: chatKeys.list() });

  const rename = useMutation({
    mutationFn: ({ id, title }: { id: string; title: string }) =>
      conversationsApi.rename(id, title),
    onSuccess: refreshList,
  });
  const clear = useMutation({
    mutationFn: (id: string) => conversationsApi.clear(id),
    onSuccess: (_data, id) => {
      queryClient.setQueryData<ConversationMessages>(chatKeys.messages(id), {
        session_id: id,
        messages: [],
      });
      return refreshList();
    },
  });
  const remove = useMutation({
    mutationFn: (id: string) => conversationsApi.remove(id),
    onSuccess: (_data, id) => {
      queryClient.removeQueries({ queryKey: chatKeys.messages(id) });
      return refreshList();
    },
  });

  return { rename, clear, remove };
}
