import ChatBubbleOutlineRounded from '@mui/icons-material/ChatBubbleOutlineRounded';
import ButtonBase from '@mui/material/ButtonBase';
import Grow from '@mui/material/Grow';
import Typography from '@mui/material/Typography';
import { useLocation } from 'react-router-dom';

import { paths } from '@/app/paths';

import { useAssistant } from '@/features/assistant/assistantContext';

/**
 * Quiet floating entry point, bottom right. Hidden while the drawer is open and
 * on the full-page conversations view, which has its own composer.
 */
export function AssistantLauncher() {
  const { open, openAssistant } = useAssistant();
  const { pathname } = useLocation();
  const onChatPage = pathname === paths.chat || pathname.startsWith(`${paths.chat}/`);

  return (
    <Grow in={!open && !onChatPage} unmountOnExit>
      <ButtonBase
        onClick={openAssistant}
        aria-label="Open InfraMind assistant"
        sx={(theme) => ({
          position: 'fixed',
          right: 24,
          bottom: 24,
          zIndex: theme.zIndex.speedDial,
          display: 'flex',
          alignItems: 'center',
          gap: 2,
          height: 40,
          pl: 3.5,
          pr: 4,
          borderRadius: 5,
          bgcolor: 'primary.main',
          color: 'primary.contrastText',
          boxShadow:
            theme.palette.mode === 'dark'
              ? '0 6px 20px rgba(0,0,0,0.5)'
              : '0 6px 20px rgba(16,24,40,0.18)',
          transition: theme.transitions.create(['background-color', 'transform']),
          '&:hover': { bgcolor: 'primary.dark', transform: 'translateY(-1px)' },
          '&:focus-visible': { outline: 2, outlineColor: 'primary.main', outlineOffset: 3 },
        })}
      >
        <ChatBubbleOutlineRounded sx={{ fontSize: 18 }} />
        <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
          Ask InfraMind
        </Typography>
      </ButtonBase>
    </Grow>
  );
}
