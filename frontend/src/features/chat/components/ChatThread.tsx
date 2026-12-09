import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import { useEffect, useRef, type ReactNode } from 'react';

import { isApiError } from '@/api/client';
import { EmptyState } from '@/components/states/EmptyState';
import { errorMessage } from '@/components/states/panelState';
import { Composer } from '@/features/chat/components/Composer';
import { MessageList, ThinkingIndicator } from '@/features/chat/components/MessageList';
import { useConversationMessages, useSendMessage } from '@/features/chat/useChat';

interface ChatThreadProps {
  /** Conversation to show; null for a new conversation. */
  sessionId: string | null;
  /** Called when the backend creates a session, or to start over (null). */
  onSessionChange: (sessionId: string | null) => void;
  draft: string;
  onDraftChange: (draft: string) => void;
  /** Shown when the conversation has no messages yet. */
  empty: ReactNode;
  /** Horizontal padding and maximum content width. */
  px?: number;
  maxWidth?: number;
  autoFocus?: boolean;
}

export function ChatThread({
  sessionId,
  onSessionChange,
  draft,
  onDraftChange,
  empty,
  px = 5,
  maxWidth,
  autoFocus,
}: ChatThreadProps) {
  const messagesQuery = useConversationMessages(sessionId);
  const send = useSendMessage();
  const scrollRef = useRef<HTMLDivElement>(null);
  const currentSession = useRef(sessionId);
  useEffect(() => {
    currentSession.current = sessionId;
  }, [sessionId]);

  const sending = send.isPending && send.variables?.sessionId === sessionId;
  const failed = send.isError && send.variables?.sessionId === sessionId;
  const messages = messagesQuery.data?.messages ?? [];
  const notFound = isApiError(messagesQuery.error) && messagesQuery.error.status === 404;

  function submit(message: string, targetSession = sessionId) {
    onDraftChange('');
    send.mutate(
      { message, sessionId: targetSession },
      {
        onSuccess: (data) => {
          // Follow a newly created session only if the user is still on this thread.
          if (currentSession.current === targetSession && data.session_id !== targetSession) {
            onSessionChange(data.session_id);
          }
        },
      },
    );
  }

  // Keep the newest message in view.
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [messages.length, sending, failed]);

  let body: ReactNode;
  if (notFound) {
    body = (
      <EmptyState
        compact
        title="Conversation not found"
        description="It may have been deleted."
        action={
          <Button variant="outlined" onClick={() => onSessionChange(null)}>
            Start a new conversation
          </Button>
        }
      />
    );
  } else if (sessionId && messagesQuery.isPending) {
    body = (
      <Stack spacing={4}>
        <Skeleton variant="rounded" height={40} sx={{ ml: 'auto', width: '60%' }} />
        <Skeleton variant="rounded" height={120} />
      </Stack>
    );
  } else if (messagesQuery.isError) {
    body = (
      <Alert
        severity="warning"
        action={
          <Button color="inherit" size="small" onClick={() => void messagesQuery.refetch()}>
            Retry
          </Button>
        }
      >
        Could not load this conversation. {errorMessage(messagesQuery.error)}
      </Alert>
    );
  } else if (messages.length === 0 && !sending && !failed) {
    body = empty;
  } else {
    body = (
      <Stack spacing={6}>
        <MessageList messages={messages} />
        {sending && send.variables && (
          <MessageList messages={[{ role: 'user', content: send.variables.message }]} />
        )}
        {sending && <ThinkingIndicator />}
        {failed && send.variables && (
          <Alert
            severity="error"
            action={
              <Button
                color="inherit"
                size="small"
                onClick={() => send.variables && submit(send.variables.message)}
              >
                Retry
              </Button>
            }
          >
            {isApiError(send.error) && send.error.status === 503
              ? 'The AI provider is unavailable right now. Try again in a moment.'
              : `The question could not be answered. ${errorMessage(send.error)}`}
          </Alert>
        )}
      </Stack>
    );
  }

  const column = { maxWidth, mx: 'auto', width: '100%' } as const;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
      <Box ref={scrollRef} sx={{ flex: 1, minHeight: 0, overflowY: 'auto', px, py: 6 }}>
        <Box sx={column}>{body}</Box>
      </Box>
      <Box sx={{ flexShrink: 0, px, pt: 3, pb: 4, borderTop: 1, borderColor: 'border.subtle' }}>
        <Box sx={column}>
          <Composer
            value={draft}
            onChange={onDraftChange}
            onSubmit={(message) => submit(message)}
            disabled={sending || notFound}
            disabledReason={sending ? 'Waiting for the answer' : undefined}
            autoFocus={autoFocus}
          />
        </Box>
      </Box>
    </Box>
  );
}
