import Box from '@mui/material/Box';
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

  // The Conversations page is the chat itself, so the side assistant stays out of the way.
  const onChatPage = isChatPath(useLocation().pathname);

  return (
    <Box
      sx={{ display: 'flex', height: '100vh', overflow: 'hidden', bgcolor: 'background.default' }}
    >
      <NavRail collapsed={navCollapsed} onToggle={() => setNavCollapsed((c) => !c)} />

      <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <TopBar />
        <PageProgress />
        <Box component="main" sx={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
          <Box
            sx={{
              maxWidth: layout.contentMaxWidth,
              mx: 'auto',
              px: { xs: 4, md: 6 },
              py: { xs: 4, md: 6 },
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
