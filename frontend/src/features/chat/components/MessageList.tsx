import AutoAwesomeOutlined from '@mui/icons-material/AutoAwesomeOutlined';
import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';
import { useEffect, useState } from 'react';

import type { ChatMessage } from '@/api/types';
import { MarkdownMessage } from '@/features/chat/components/MarkdownMessage';
import { ToolsUsed } from '@/features/chat/components/ToolsUsed';
import { toTurns, type ToolUse } from '@/features/chat/turns';

function UserBubble({ content }: { content: string }) {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
      <Box
        sx={{
          maxWidth: '85%',
          px: 3.5,
          py: 2.5,
          borderRadius: 2,
          borderTopRightRadius: 4,
          bgcolor: 'surface.raised',
          border: 1,
          borderColor: 'border.subtle',
          whiteSpace: 'pre-wrap',
          overflowWrap: 'anywhere',
        }}
      >
        <Typography variant="body2">{content}</Typography>
      </Box>
    </Box>
  );
}

function AssistantAvatar() {
  return (
    <Box
      sx={{
        width: 26,
        height: 26,
        flexShrink: 0,
        display: 'grid',
        placeItems: 'center',
        borderRadius: 1.5,
        border: 1,
        borderColor: 'border.subtle',
        bgcolor: 'surface.raised',
        color: 'primary.main',
        mt: 0.25,
      }}
    >
      <AutoAwesomeOutlined sx={{ fontSize: 14 }} />
    </Box>
  );
}

function AssistantTurn({ content, tools }: { content: string; tools: ToolUse[] }) {
  return (
    <Box sx={{ display: 'flex', gap: 3, minWidth: 0 }}>
      <AssistantAvatar />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        {tools.length > 0 && <ToolsUsed tools={tools} />}
        <MarkdownMessage content={content} />
      </Box>
    </Box>
  );
}

const THINKING_STEPS = [
  'Reading cluster state…',
  'Checking events and metrics…',
  'Looking up runbooks…',
  'Writing the answer…',
];

/** Shown while the agent works. Answers often take 10–30 seconds. */
export function ThinkingIndicator() {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const started = Date.now();
    const id = window.setInterval(
      () => setSeconds(Math.floor((Date.now() - started) / 1000)),
      1000,
    );
    return () => window.clearInterval(id);
  }, []);
  const step = THINKING_STEPS[Math.min(Math.floor(seconds / 6), THINKING_STEPS.length - 1)];

  return (
    <Box sx={{ display: 'flex', gap: 3, alignItems: 'center' }} role="status" aria-live="polite">
      <AssistantAvatar />
      <CircularProgress size={14} thickness={5} />
      <Typography variant="body2" color="text.secondary">
        {step}
      </Typography>
      <Typography
        variant="caption"
        color="text.secondary"
        sx={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {seconds}s
      </Typography>
    </Box>
  );
}

export function MessageList({ messages }: { messages: ChatMessage[] }) {
  return (
    <>
      {toTurns(messages).map((turn, index) =>
        turn.role === 'user' ? (
          <UserBubble key={index} content={turn.content} />
        ) : (
          <AssistantTurn key={index} content={turn.content} tools={turn.tools} />
        ),
      )}
    </>
  );
}
