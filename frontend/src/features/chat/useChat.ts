import { useMutation, useMutationState, useQuery, useQueryClient } from '@tanstack/react-query';

import { isApiError } from '@/api/client';
import { chatApi, conversationsApi } from '@/api/endpoints';
import type { ChatResponse, ConversationMessages } from '@/api/types';

export const chatKeys = {
  all: ['conversations'] as const,
  list: () => [...chatKeys.all, 'list'] as const,
  messages: (id: string) => [...chatKeys.all, 'messages', id] as const,
  send: () => [...chatKeys.all, 'send'] as const,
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
}

/**
 * Sends a message to the agent. On success the answer is appended to the
 * cached conversation, so the thread updates without a refetch.
 */
export function useSendMessage(onSession?: (sessionId: string) => void) {
  const queryClient = useQueryClient();

  return useMutation<ChatResponse, Error, SendVariables>({
    mutationKey: chatKeys.send(),
    mutationFn: ({ message, sessionId }) => chatApi.send(message, sessionId ?? undefined),
    onSuccess: (data) => {
      queryClient.setQueryData<ConversationMessages>(chatKeys.messages(data.session_id), (old) => ({
        session_id: data.session_id,
        messages: [
          ...(old?.messages ?? []),
          { role: 'user', content: data.query },
          { role: 'assistant', content: data.response },
        ],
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
