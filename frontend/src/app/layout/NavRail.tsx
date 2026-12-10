import ForumOutlined from '@mui/icons-material/ForumOutlined';
import KeyboardDoubleArrowLeft from '@mui/icons-material/KeyboardDoubleArrowLeft';
import KeyboardDoubleArrowRight from '@mui/icons-material/KeyboardDoubleArrowRight';
import MenuBookOutlined from '@mui/icons-material/MenuBookOutlined';
import SpaceDashboardOutlined from '@mui/icons-material/SpaceDashboardOutlined';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import type { ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';

import { paths } from '@/app/paths';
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
    items: [{ label: 'Overview', to: paths.dashboard, icon: <SpaceDashboardOutlined /> }],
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
}

export function NavRail({ collapsed, onToggle }: NavRailProps) {
  const { pathname } = useLocation();
  const width = collapsed ? layout.navWidthCollapsed : layout.navWidth;

  return (
    <Box
      component="nav"
      aria-label="Main navigation"
      sx={{
        width,
        flexShrink: 0,
        display: { xs: 'none', md: 'flex' },
        flexDirection: 'column',
        bgcolor: 'background.paper',
        borderRight: 1,
        borderColor: 'border.subtle',
        transition: (t) =>
          t.transitions.create('width', { duration: t.transitions.duration.shorter }),
        overflow: 'hidden',
      }}
    >
      <Box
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
            <Typography variant="h5" sx={{ lineHeight: 1.2 }} noWrap>
              InfraMind
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.2 }} noWrap>
              Kubernetes operations
            </Typography>
          </Box>
        )}
      </Box>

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

      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: collapsed ? 'center' : 'space-between',
          px: collapsed ? 0 : 4,
          py: 2.5,
          borderTop: 1,
          borderColor: 'border.subtle',
        }}
      >
        {!collapsed && (
          <Typography variant="caption" color="text.secondary">
            v0.1.0
          </Typography>
        )}
        <Tooltip title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} placement="right">
          <IconButton
            onClick={onToggle}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? (
              <KeyboardDoubleArrowRight fontSize="small" />
            ) : (
              <KeyboardDoubleArrowLeft fontSize="small" />
            )}
          </IconButton>
        </Tooltip>
      </Box>
    </Box>
  );
}
