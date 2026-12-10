import ForumOutlined from '@mui/icons-material/ForumOutlined';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import { useEffect } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';

import { paths } from '@/app/paths';
import { EmptyState } from '@/components/states/EmptyState';
import { useAssistant } from '@/features/assistant/assistantContext';
import { SessionSwitcher } from '@/features/assistant/components/SessionSwitcher';
import { ChatThread } from '@/features/chat/components/ChatThread';
import { ConversationList } from '@/features/chat/components/ConversationList';
import { layout } from '@/theme';

/** Full-page conversations view. The URL holds the active session. */
export function ChatPage() {
  const { sessionId: routeSession } = useParams();
  const sessionId = routeSession ?? null;
  const navigate = useNavigate();
  // Conversation and unsent text are shared with the drawer, so both carry over.
  const {
    sessionId: assistantSession,
    setSessionId: setAssistantSession,
    draft,
    setDraft,
  } = useAssistant();

  // The drawer follows the conversation open here, so leaving the page keeps it.
  useEffect(() => {
    if (sessionId) setAssistantSession(sessionId);
  }, [sessionId, setAssistantSession]);

  const open = (id: string | null) => {
    if (!id) setAssistantSession(null);
    navigate(id ? paths.chatSession(id) : paths.chat);
  };

  // Opened without a session in the URL: continue the one from the drawer.
  if (!sessionId && assistantSession) {
    return <Navigate to={paths.chatSession(assistantSession)} replace />;
  }

  return (
    <Card
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', md: '280px 1fr' },
        height: `calc(100vh - ${layout.topBarHeight}px - 48px)`,
        minHeight: 480,
      }}
    >
      <Box
        sx={{
          display: { xs: 'none', md: 'flex' },
          flexDirection: 'column',
          borderRight: 1,
          borderColor: 'border.subtle',
          minHeight: 0,
        }}
      >
        <ConversationList
          activeId={sessionId}
          onSelect={(id) => open(id)}
          onNew={() => open(null)}
          onActiveDeleted={() => open(null)}
        />
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', minWidth: 0, minHeight: 0 }}>
        {/* Narrow screens have no sidebar: switch conversations from here. */}
        <Box
          sx={{
            display: { xs: 'flex', md: 'none' },
            px: 6,
            py: 2,
            borderBottom: 1,
            borderColor: 'border.subtle',
          }}
        >
          <SessionSwitcher activeId={sessionId} onSelect={open} />
        </Box>

        <Box sx={{ flex: 1, minHeight: 0 }}>
          <ChatThread
            key={sessionId ?? 'new'}
            sessionId={sessionId}
            onSessionChange={(id) =>
              id ? navigate(paths.chatSession(id), { replace: true }) : open(null)
            }
            draft={draft}
            onDraftChange={setDraft}
            px={6}
            maxWidth={820}
            autoFocus
            empty={
              <EmptyState
                icon={<ForumOutlined />}
                title="Start a conversation"
                description="Ask about cluster health, failing workloads or resource usage. Answers combine live cluster data with your runbooks and cite their sources."
              />
            }
          />
        </Box>
      </Box>
    </Card>
  );
}
