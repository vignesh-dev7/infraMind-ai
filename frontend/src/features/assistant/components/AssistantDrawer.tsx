import CloseRounded from '@mui/icons-material/CloseRounded';
import OpenInFullRounded from '@mui/icons-material/OpenInFullRounded';
import TipsAndUpdatesOutlined from '@mui/icons-material/TipsAndUpdatesOutlined';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import { useTheme } from '@mui/material/styles';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useCallback, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { useNavigate } from 'react-router-dom';

import { paths } from '@/app/paths';
import { useAssistant } from '@/features/assistant/assistantContext';
import { SessionSwitcher } from '@/features/assistant/components/SessionSwitcher';
import { suggestedQuestions } from '@/features/assistant/suggestions';
import { Composer } from '@/features/chat/components/Composer';
import { layout } from '@/theme';

function DrawerContent({ onExpand }: { onExpand: () => void }) {
  const { draft, setDraft, closeAssistant } = useAssistant();

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', minWidth: 0 }}>
      <Box
        sx={{
          height: layout.topBarHeight,
          flexShrink: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 2,
          px: 4,
          borderBottom: 1,
          borderColor: 'border.subtle',
        }}
      >
        <SessionSwitcher title="New conversation" />
        <Stack direction="row" spacing={0.5}>
          <Tooltip title="Open full page">
            <IconButton onClick={onExpand} aria-label="Open conversation in full page">
              <OpenInFullRounded sx={{ fontSize: 16 }} />
            </IconButton>
          </Tooltip>
          <Tooltip title="Close">
            <IconButton onClick={closeAssistant} aria-label="Close assistant">
              <CloseRounded sx={{ fontSize: 18 }} />
            </IconButton>
          </Tooltip>
        </Stack>
      </Box>

      <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', px: 5, py: 8 }}>
        <Box
          sx={{
            width: 36,
            height: 36,
            display: 'grid',
            placeItems: 'center',
            borderRadius: 2,
            border: 1,
            borderColor: 'border.subtle',
            bgcolor: 'surface.raised',
            color: 'primary.main',
            mb: 4,
          }}
        >
          <TipsAndUpdatesOutlined sx={{ fontSize: 18 }} />
        </Box>
        <Typography variant="h3" sx={{ mb: 1.5 }}>
          Ask about your cluster
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 6 }}>
          InfraMind reads live cluster state, checks events and metrics, and explains causes using
          your internal runbooks. It never changes the cluster.
        </Typography>

        <Typography variant="label" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
          Try asking
        </Typography>
        <Stack spacing={1.5}>
          {suggestedQuestions.map((question) => (
            <ButtonBase
              key={question}
              onClick={() => setDraft(question)}
              sx={{
                justifyContent: 'flex-start',
                textAlign: 'left',
                px: 3.5,
                py: 2.5,
                borderRadius: 1.5,
                border: 1,
                borderColor: 'border.subtle',
                color: 'text.primary',
                transition: (t) => t.transitions.create(['border-color', 'background-color']),
                '&:hover': { borderColor: 'border.strong', bgcolor: 'action.hover' },
              }}
            >
              <Typography variant="body2">{question}</Typography>
            </ButtonBase>
          ))}
        </Stack>
      </Box>

      <Box sx={{ flexShrink: 0, px: 4, pt: 3, pb: 4, borderTop: 1, borderColor: 'border.subtle' }}>
        <Composer
          value={draft}
          onChange={setDraft}
          disabled
          disabledReason="Chat is not connected yet"
          autoFocus
        />
      </Box>
    </Box>
  );
}

/**
 * Right-side assistant. On wide screens it sits beside the page (resizable);
 * on small screens it becomes a full-screen overlay.
 */
export function AssistantDrawer() {
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up('md'));
  const { open, width, setWidth, closeAssistant } = useAssistant();
  const navigate = useNavigate();
  const [dragging, setDragging] = useState(false);

  const expand = useCallback(() => {
    closeAssistant();
    navigate(paths.chat);
  }, [closeAssistant, navigate]);

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    setDragging(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (dragging) setWidth(window.innerWidth - event.clientX);
  };
  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    setDragging(false);
    event.currentTarget.releasePointerCapture(event.pointerId);
  };

  if (!isDesktop) {
    return (
      <Drawer
        anchor="right"
        open={open}
        onClose={closeAssistant}
        slotProps={{ paper: { sx: { width: '100%' } } }}
      >
        <DrawerContent onExpand={expand} />
      </Drawer>
    );
  }

  return (
    <Box
      component="aside"
      aria-label="InfraMind assistant"
      aria-hidden={!open}
      sx={{
        position: 'relative',
        flexShrink: 0,
        width: open ? width : 0,
        overflow: 'hidden',
        bgcolor: 'background.paper',
        borderLeft: open ? 1 : 0,
        borderColor: 'border.subtle',
        transition: dragging
          ? 'none'
          : theme.transitions.create('width', { duration: theme.transitions.duration.shorter }),
      }}
    >
      {open && (
        <>
          <Box
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize assistant"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onDoubleClick={() => setWidth(layout.assistantWidth)}
            sx={{
              position: 'absolute',
              left: 0,
              top: 0,
              bottom: 0,
              width: 6,
              cursor: 'col-resize',
              zIndex: 1,
              '&:hover, &:active': { bgcolor: 'primary.main', opacity: 0.5 },
            }}
          />
          <Box sx={{ width, height: '100%' }}>
            <DrawerContent onExpand={expand} />
          </Box>
        </>
      )}
    </Box>
  );
}
