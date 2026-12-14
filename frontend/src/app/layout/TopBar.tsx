import DarkModeOutlined from '@mui/icons-material/DarkModeOutlined';
import LightModeOutlined from '@mui/icons-material/LightModeOutlined';
import MenuRounded from '@mui/icons-material/MenuRounded';
import SearchRounded from '@mui/icons-material/SearchRounded';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { useLocation, useMatches } from 'react-router-dom';

import { isChatPath } from '@/app/paths';
import type { RouteHandle } from '@/app/routes';
import { BrandMark } from '@/components/BrandMark';
import { Kbd } from '@/components/Kbd';
import { useAssistant } from '@/features/assistant/assistantContext';
import { ClusterSelect } from '@/features/clusters/ClusterSelect';
import { layout } from '@/theme';
import { useColorMode } from '@/theme/colorModeContext';

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

function usePageTitle(): string {
  const matches = useMatches();
  const handle = [...matches].reverse().find((m) => (m.handle as RouteHandle | undefined)?.title)
    ?.handle as RouteHandle | undefined;
  return handle?.title ?? 'Kubrion';
}

export function TopBar({ onMenu }: { onMenu: () => void }) {
  const title = usePageTitle();
  const { mode, toggleMode } = useColorMode();
  const assistant = useAssistant();
  const onChatPage = isChatPath(useLocation().pathname);

  return (
    <Box
      component="header"
      sx={{
        height: layout.topBarHeight,
        flexShrink: 0,
        display: 'flex',
        alignItems: 'center',
        gap: 3,
        px: { xs: 4, md: 6 },
        borderBottom: 1,
        borderColor: 'border.subtle',
        bgcolor: 'background.default',
      }}
    >
      <IconButton
        onClick={onMenu}
        aria-label="Open menu"
        sx={{ display: { md: 'none' }, ml: -1.5 }}
      >
        <MenuRounded fontSize="small" />
      </IconButton>
      <Box sx={{ display: { xs: 'flex', md: 'none' } }}>
        <BrandMark size={22} />
      </Box>
      <Typography variant="h5" component="div" noWrap sx={{ minWidth: 0 }}>
        {title}
      </Typography>

      <Box sx={{ flex: 1 }} />

      <ClusterSelect />

      {!onChatPage && (
        <ButtonBase
          onClick={() => assistant.openAssistant()}
          aria-label="Ask Kubrion"
          sx={{
            display: { xs: 'none', sm: 'flex' },
            alignItems: 'center',
            gap: 2,
            width: 280,
            height: 32,
            px: 3,
            borderRadius: 1.5,
            border: 1,
            borderColor: 'border.subtle',
            bgcolor: 'surface.sunken',
            color: 'text.secondary',
            justifyContent: 'flex-start',
            transition: (t) => t.transitions.create(['border-color', 'color']),
            '&:hover': { borderColor: 'border.strong', color: 'text.primary' },
            '&:focus-visible': { outline: 2, outlineColor: 'primary.main', outlineOffset: 1 },
          }}
        >
          <SearchRounded sx={{ fontSize: 16 }} />
          <Typography variant="body2" sx={{ flex: 1, textAlign: 'left' }}>
            Ask Kubrion…
          </Typography>
          <Kbd>{isMac ? '⌘' : 'Ctrl'}</Kbd>
          <Kbd>K</Kbd>
        </ButtonBase>
      )}

      <Tooltip title={mode === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}>
        <IconButton onClick={toggleMode} aria-label="Toggle colour theme">
          {mode === 'dark' ? (
            <LightModeOutlined fontSize="small" />
          ) : (
            <DarkModeOutlined fontSize="small" />
          )}
        </IconButton>
      </Tooltip>
    </Box>
  );
}
