import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import { useEffect, useRef, useState, type ReactNode } from 'react';

import { isApiError } from '@/api/client';
import { EmptyState } from '@/components/states/EmptyState';
import { errorMessage } from '@/components/states/panelState';
import { Composer } from '@/features/chat/components/Composer';
import { LiveTurn, MessageList } from '@/features/chat/components/MessageList';
import {
  useConversationMessages,
  useLiveAnswer,
  useSendMessage,
  useSentMessages,
} from '@/features/chat/useChat';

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

  // Watch the question waiting on this thread, even if another view sent it.
  const sent = useSentMessages().filter((m) => m.variables.sessionId === sessionId);
  const waiting = sent.find((m) => m.status === 'pending');
  const [watched, setWatched] = useState<number | null>(null);
  if (waiting && waiting.submittedAt !== watched) setWatched(waiting.submittedAt);
  const latest = sent.find((m) => m.submittedAt === watched);

  const sending = latest?.status === 'pending';
  const failed = latest?.status === 'error';
  const live = useLiveAnswer(latest?.variables.requestId);
  const messages = messagesQuery.data?.messages ?? [];
  const notFound = isApiError(messagesQuery.error) && messagesQuery.error.status === 404;

  function submit(message: string) {
    onDraftChange('');
    const requestId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    send.mutate({ message, sessionId, requestId });
  }

  // A new conversation gets its ID with the first answer: follow it.
  const createdSession = sessionId === null ? latest?.data?.session_id : undefined;
  const follow = useRef(onSessionChange);
  useEffect(() => {
    follow.current = onSessionChange;
  });
  useEffect(() => {
    if (createdSession) follow.current(createdSession);
  }, [createdSession]);

  // Keep the newest message in view.
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [messages.length, sending, failed, live.text.length, live.tools.length]);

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
        {sending && latest && (
          <MessageList messages={[{ role: 'user', content: latest.variables.message }]} />
        )}
        {sending && <LiveTurn answer={live} />}
        {failed && latest && (
          <Alert
            severity="error"
            action={
              <Button color="inherit" size="small" onClick={() => submit(latest.variables.message)}>
                Retry
              </Button>
            }
          >
            {isApiError(latest.error) && latest.error.status === 503
              ? 'The AI provider is unavailable right now. Try again in a moment.'
              : `The question could not be answered. ${errorMessage(latest.error)}`}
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
