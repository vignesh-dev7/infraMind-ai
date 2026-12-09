import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import ButtonBase from '@mui/material/ButtonBase';
import Popover from '@mui/material/Popover';
import Typography from '@mui/material/Typography';
import { useState } from 'react';

import { useAssistant } from '@/features/assistant/assistantContext';
import { ConversationList } from '@/features/chat/components/ConversationList';
import { useConversationList } from '@/features/chat/useChat';

/** Drawer title button: shows the active conversation and opens the switcher. */
export function SessionSwitcher() {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const { sessionId, setSessionId } = useAssistant();
  const list = useConversationList();
  const title =
    (sessionId && list.data?.conversations.find((c) => c.session_id === sessionId)?.title) ||
    'New conversation';

  const close = () => setAnchor(null);

  return (
    <>
      <ButtonBase
        onClick={(e) => setAnchor(e.currentTarget)}
        aria-haspopup="dialog"
        aria-expanded={Boolean(anchor)}
        sx={{
          minWidth: 0,
          display: 'flex',
          alignItems: 'center',
          gap: 1,
          px: 2,
          py: 1,
          ml: -2,
          borderRadius: 1.5,
          '&:hover': { bgcolor: 'action.hover' },
        }}
      >
        <Typography variant="h5" noWrap>
          {title}
        </Typography>
        <ExpandMoreRounded sx={{ fontSize: 18, color: 'text.secondary' }} />
      </ButtonBase>

      <Popover
        open={Boolean(anchor)}
        anchorEl={anchor}
        onClose={close}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        slotProps={{ paper: { sx: { width: 340, height: 460, mt: 1 } } }}
      >
        <ConversationList
          activeId={sessionId}
          autoFocusSearch
          onSelect={(id) => {
            setSessionId(id);
            close();
          }}
          onNew={() => {
            setSessionId(null);
            close();
          }}
          onActiveDeleted={() => setSessionId(null)}
        />
      </Popover>
    </>
  );
}
