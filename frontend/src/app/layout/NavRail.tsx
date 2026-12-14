import ForumOutlined from '@mui/icons-material/ForumOutlined';
import MenuBookOutlined from '@mui/icons-material/MenuBookOutlined';
import SpaceDashboardOutlined from '@mui/icons-material/SpaceDashboardOutlined';
import ViewInArOutlined from '@mui/icons-material/ViewInArOutlined';
import Box from '@mui/material/Box';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import type { ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';

import { SidebarFooter } from '@/app/layout/SidebarFooter';
import { paths } from '@/app/paths';
import { APP_VERSION } from '@/app/version';
import { BrandMark } from '@/components/BrandMark';
import { layout } from '@/theme';

interface NavItem {
  label: string;
  to: string;
  icon: ReactNode;
}

const sections: { label: string; items: NavItem[] }[] = [
  {
    label: 'Monitor',
    items: [
      { label: 'Overview', to: paths.dashboard, icon: <SpaceDashboardOutlined /> },
      { label: 'Pods', to: paths.pods, icon: <ViewInArOutlined /> },
    ],
  },
  {
    label: 'Assist',
    items: [
      { label: 'Conversations', to: paths.chat, icon: <ForumOutlined /> },
      { label: 'Knowledge', to: paths.knowledge, icon: <MenuBookOutlined /> },
    ],
  },
];

interface NavRailProps {
  collapsed: boolean;
  onToggle: () => void;
  /** Inside the phone menu: always shown, and `onToggle` closes it. */
  mobile?: boolean;
}

export function NavRail({ collapsed, onToggle, mobile }: NavRailProps) {
  const { pathname } = useLocation();
  const width = collapsed ? layout.navWidthCollapsed : layout.navWidth;

  return (
    <Box
      component="nav"
      aria-label="Main navigation"
      sx={{
        width,
        flexShrink: 0,
        height: mobile ? '100%' : undefined,
        display: mobile ? 'flex' : { xs: 'none', md: 'flex' },
        flexDirection: 'column',
        bgcolor: 'background.paper',
        borderRight: 1,
        borderColor: 'border.subtle',
        transition: (t) =>
          t.transitions.create('width', { duration: t.transitions.duration.shorter }),
        overflow: 'hidden',
      }}
    >
      <Tooltip title="Kubernetes operations" placement="bottom-start">
        <Box
          tabIndex={0}
          aria-label={`Kubrion version ${APP_VERSION}, Kubernetes operations`}
          sx={{
            height: layout.topBarHeight,
            display: 'flex',
            alignItems: 'center',
            gap: 2.5,
            px: collapsed ? 4.5 : 4,
            borderBottom: 1,
            borderColor: 'border.subtle',
            flexShrink: 0,
          }}
        >
          <BrandMark size={24} />
          {!collapsed && (
            <Box sx={{ minWidth: 0 }}>
              <Typography
                variant="h4"
                component="div"
                sx={{ fontWeight: 700, lineHeight: 1.2 }}
                noWrap
              >
                Kubrion
              </Typography>
              <Typography
                variant="caption"
                color="text.secondary"
                component="div"
                sx={{ fontSize: '0.6875rem', lineHeight: 1.3 }}
              >
                v{APP_VERSION}
              </Typography>
            </Box>
          )}
        </Box>
      </Tooltip>

      <Box sx={{ flex: 1, overflowY: 'auto', px: 2, py: 3 }}>
        {sections.map((section) => (
          <Box key={section.label} sx={{ mb: 4 }}>
            {!collapsed && (
              <Typography
                variant="label"
                color="text.secondary"
                sx={{ display: 'block', px: 2.5, mb: 1 }}
              >
                {section.label}
              </Typography>
            )}
            <List disablePadding sx={{ display: 'grid', gap: 0.5 }}>
              {section.items.map((item) => {
                const selected = pathname === item.to || pathname.startsWith(`${item.to}/`);
                const button = (
                  <ListItemButton
                    component={NavLink}
                    to={item.to}
                    onClick={mobile ? onToggle : undefined}
                    selected={selected}
                    sx={{
                      height: 34,
                      px: collapsed ? 0 : 2.5,
                      justifyContent: collapsed ? 'center' : 'flex-start',
                      color: selected ? 'primary.main' : 'text.secondary',
                      '&:hover': { color: 'text.primary' },
                      '& svg': { fontSize: 18 },
                    }}
                  >
                    <ListItemIcon sx={{ minWidth: collapsed ? 0 : 30 }}>{item.icon}</ListItemIcon>
                    {!collapsed && (
                      <ListItemText
                        primary={item.label}
                        slotProps={{ primary: { variant: 'body2', sx: { fontWeight: 500 } } }}
                      />
                    )}
                  </ListItemButton>
                );
                return collapsed ? (
                  <Tooltip key={item.to} title={item.label} placement="right">
                    {button}
                  </Tooltip>
                ) : (
                  <Box key={item.to}>{button}</Box>
                );
              })}
            </List>
          </Box>
        ))}
      </Box>

      <SidebarFooter collapsed={collapsed} onToggle={onToggle} />
    </Box>
  );
}
