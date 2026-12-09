import Box from '@mui/material/Box';
import { Outlet } from 'react-router-dom';

import { NavRail } from '@/app/layout/NavRail';
import { TopBar } from '@/app/layout/TopBar';
import { AssistantDrawer } from '@/features/assistant/components/AssistantDrawer';
import { AssistantLauncher } from '@/features/assistant/components/AssistantLauncher';
import { usePersistentState } from '@/hooks/usePersistentState';
import { layout } from '@/theme';

export function AppShell() {
  const [navCollapsed, setNavCollapsed] = usePersistentState('inframind.navCollapsed', false);

  return (
    <Box
      sx={{ display: 'flex', height: '100vh', overflow: 'hidden', bgcolor: 'background.default' }}
    >
      <NavRail collapsed={navCollapsed} onToggle={() => setNavCollapsed((c) => !c)} />

      <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <TopBar />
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

      <AssistantDrawer />
      <AssistantLauncher />
    </Box>
  );
}
