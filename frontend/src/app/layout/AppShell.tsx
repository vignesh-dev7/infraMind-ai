import Box from '@mui/material/Box';
import Drawer from '@mui/material/Drawer';
import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';

import { NavRail } from '@/app/layout/NavRail';
import { PageProgress } from '@/app/layout/PageProgress';
import { TopBar } from '@/app/layout/TopBar';
import { isChatPath } from '@/app/paths';
import { AssistantDrawer } from '@/features/assistant/components/AssistantDrawer';
import { AssistantLauncher } from '@/features/assistant/components/AssistantLauncher';
import { usePersistentState } from '@/hooks/usePersistentState';
import { layout } from '@/theme';

export function AppShell() {
  const [navCollapsed, setNavCollapsed] = usePersistentState('inframind.navCollapsed', false);

  const [menuOpen, setMenuOpen] = useState(false);

  // The Conversations page is the chat itself, so the side assistant stays out of the way.
  const onChatPage = isChatPath(useLocation().pathname);

  return (
    <Box
      sx={{ display: 'flex', height: '100dvh', overflow: 'hidden', bgcolor: 'background.default' }}
    >
      <NavRail collapsed={navCollapsed} onToggle={() => setNavCollapsed((c) => !c)} />

      <Drawer open={menuOpen} onClose={() => setMenuOpen(false)} sx={{ display: { md: 'none' } }}>
        <NavRail collapsed={false} onToggle={() => setMenuOpen(false)} mobile />
      </Drawer>

      <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <TopBar onMenu={() => setMenuOpen(true)} />
        <PageProgress />
        <Box component="main" sx={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
          <Box
            sx={{
              maxWidth: layout.contentMaxWidth,
              mx: 'auto',
              px: { xs: 3, sm: 4, md: 6 },
              pt: { xs: 4, md: 6 },
              pb: { xs: onChatPage ? 4 : 20, md: 6 },
            }}
          >
            <Outlet />
          </Box>
        </Box>
      </Box>

      {!onChatPage && (
        <>
          <AssistantDrawer />
          <AssistantLauncher />
        </>
      )}
    </Box>
  );
}
