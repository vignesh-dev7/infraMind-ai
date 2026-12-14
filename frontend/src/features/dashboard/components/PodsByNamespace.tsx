import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import Link from '@mui/material/Link';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { useState, type ReactNode } from 'react';
import { Link as RouterLink } from 'react-router-dom';

import type { Pod } from '@/api/types';
import { Panel } from '@/components/Panel';
import { StatusDot, type Status } from '@/components/StatusChip';
import { PodWeb } from '@/features/dashboard/components/PodWeb';
import { useSelectedCluster } from '@/features/clusters/selection';
import { LogDrawer } from '@/features/pods/components/LogDrawer';
import {
  groupByNamespace,
  isProblem,
  podHealth,
  podLink,
  type NamespacePods,
} from '@/features/pods/podHealth';
import { usePersistentState } from '@/hooks/usePersistentState';

/** Problem pods named on a card before the rest are summed up. */
const NAMED_PROBLEMS = 3;

const LEGEND: { status: Status; label: string }[] = [
  { status: 'healthy', label: 'Running' },
  { status: 'warning', label: 'Pending or not ready' },
  { status: 'critical', label: 'Failing' },
  { status: 'info', label: 'Completed' },
];

const key = (pod: Pod) => `${pod.namespace}/${pod.name}`;

function restarts(count: number) {
  return `${count} ${count === 1 ? 'restart' : 'restarts'}`;
}

/** One square per pod. The tooltip and label say what the colour means. */
function PodSquare({ pod, onOpen }: { pod: Pod; onOpen: () => void }) {
  const health = podHealth(pod);
  return (
    <Tooltip
      enterDelay={100}
      title={
        <>
          {pod.name}
          <br />
          {health.label} · {restarts(pod.restart_count)}
        </>
      }
    >
      <ButtonBase
        onClick={onOpen}
        focusRipple
        aria-label={`${pod.name}, ${health.label}. Open logs`}
        sx={{
          // Larger on phones, where a finger does the pointing.
          width: { xs: 28, sm: 20 },
          height: { xs: 28, sm: 20 },
          borderRadius: 1,
          bgcolor: `status.${health.status}`,
          // Problems are also marked by shape, not by colour alone.
          ...(isProblem(pod) && {
            '&::after': { content: '"!"', color: 'background.paper', fontWeight: 800 },
          }),
          opacity: 0.85,
          transition: (t) => t.transitions.create(['transform', 'opacity']),
          '&:hover, &.Mui-focusVisible': { opacity: 1, transform: 'scale(1.2)' },
          '&.Mui-focusVisible': { outline: 2, outlineColor: 'primary.main', outlineOffset: 2 },
        }}
      />
    </Tooltip>
  );
}

function NamespaceCard({ group, onOpen }: { group: NamespacePods; onOpen: (pod: Pod) => void }) {
  const problems = group.pods.filter(isProblem);
  const restartTotal = group.pods.reduce((sum, pod) => sum + pod.restart_count, 0);
  const worst: Status = problems.some((pod) => podHealth(pod).status === 'critical')
    ? 'critical'
    : problems.length
      ? 'warning'
      : 'healthy';

  return (
    <Box
      component="section"
      aria-label={`Namespace ${group.namespace}`}
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: 3,
        p: 3.5,
        borderRadius: 2,
        border: 1,
        borderColor: worst === 'healthy' ? 'border.subtle' : `status.${worst}`,
        bgcolor: 'surface.sunken',
        minWidth: 0,
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 2 }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Link
            component={RouterLink}
            to={podLink(group.namespace)}
            variant="body2"
            underline="hover"
            title={group.namespace}
            noWrap
            sx={{ fontWeight: 600, display: 'block', color: 'text.primary' }}
          >
            {group.namespace}
          </Link>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <StatusDot status={worst} size={7} />
            <Typography variant="caption" color="text.secondary">
              {problems.length ? `${problems.length} need attention` : 'All healthy'}
              {restartTotal > 0 && ` · ${restarts(restartTotal)}`}
            </Typography>
          </Box>
        </Box>
        <Box sx={{ textAlign: 'right' }}>
          <Typography variant="h2" component="p" sx={{ lineHeight: 1 }}>
            {group.pods.length}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {group.pods.length === 1 ? 'pod' : 'pods'}
          </Typography>
        </Box>
      </Box>

      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5 }}>
        {group.pods.map((pod) => (
          <PodSquare key={pod.name} pod={pod} onOpen={() => onOpen(pod)} />
        ))}
      </Box>

      {problems.length > 0 && (
        <Box sx={{ display: 'grid', gap: 0.5, borderTop: 1, borderColor: 'border.subtle', pt: 2 }}>
          {problems.slice(0, NAMED_PROBLEMS).map((pod) => (
            <Button
              key={pod.name}
              onClick={() => onOpen(pod)}
              color="inherit"
              sx={{ justifyContent: 'flex-start', gap: 2, px: 1, minWidth: 0 }}
            >
              <StatusDot status={podHealth(pod).status} size={7} />
              <Typography variant="caption" noWrap sx={{ flex: 1, textAlign: 'left' }}>
                {pod.name}
              </Typography>
              <Typography variant="caption" color="text.secondary" noWrap>
                {podHealth(pod).label}
              </Typography>
            </Button>
          ))}
          {problems.length > NAMED_PROBLEMS && (
            <Link component={RouterLink} to={podLink(group.namespace)} variant="caption">
              {problems.length - NAMED_PROBLEMS} more
            </Link>
          )}
        </Box>
      )}
    </Box>
  );
}

export function PodsByNamespace({ pods, state }: { pods: Pod[]; state?: ReactNode }) {
  const cluster = useSelectedCluster();
  const [onlyProblems, setOnlyProblems] = useState(false);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [view, setView] = usePersistentState<'cards' | 'web'>(
    'inframind.dashboard.podView',
    'cards',
  );
  const openPod = pods.find((pod) => key(pod) === openKey);

  // Namespaces with problems come first, then the busiest.
  const groups = groupByNamespace(pods).sort(
    (a, b) => b.problems - a.problems || b.pods.length - a.pods.length,
  );
  const troubled = groups.filter((group) => group.problems > 0);
  const shown = onlyProblems ? troubled : groups;

  return (
    <Panel
      title="Pods by namespace"
      description={
        state
          ? undefined
          : `${pods.length} pods in ${groups.length} namespaces · ${
              view === 'web' ? 'drag to play, select a pod' : 'select a square'
            } for live logs`
      }
      actions={
        !state && (
          <>
            <ToggleButtonGroup
              size="small"
              exclusive
              value={view}
              onChange={(_event, value: 'cards' | 'web' | null) => {
                if (value) setView(value);
              }}
              aria-label="View"
            >
              <ToggleButton value="cards">Cards</ToggleButton>
              <ToggleButton value="web">Web</ToggleButton>
            </ToggleButtonGroup>
            <ToggleButtonGroup
              size="small"
              exclusive
              value={onlyProblems ? 'problems' : 'all'}
              onChange={(_event, value: string | null) => {
                if (value) setOnlyProblems(value === 'problems');
              }}
              aria-label="Which namespaces to show"
            >
              <ToggleButton value="all">All</ToggleButton>
              <ToggleButton value="problems">Needs attention ({troubled.length})</ToggleButton>
            </ToggleButtonGroup>
          </>
        )
      }
    >
      {state ?? (
        <>
          {shown.length === 0 ? (
            <Typography variant="body2" color="text.secondary" sx={{ py: 6, textAlign: 'center' }}>
              {onlyProblems ? 'No namespace needs attention.' : 'No pods found.'}
            </Typography>
          ) : view === 'web' ? (
            <PodWeb
              groups={shown}
              clusterName={cluster ?? 'Cluster'}
              onOpen={(pod) => setOpenKey(key(pod))}
            />
          ) : (
            <Box
              sx={{
                display: 'grid',
                gap: 3,
                pt: 2,
                gridTemplateColumns: 'repeat(auto-fill, minmax(min(240px, 100%), 1fr))',
              }}
            >
              {shown.map((group) => (
                <NamespaceCard
                  key={group.namespace}
                  group={group}
                  onOpen={(pod) => setOpenKey(key(pod))}
                />
              ))}
            </Box>
          )}
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 4, mt: 3 }}>
            {LEGEND.map((item) => (
              <Box key={item.status} sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <Box
                  sx={{
                    width: 10,
                    height: 10,
                    borderRadius: 0.5,
                    bgcolor: `status.${item.status}`,
                  }}
                />
                <Typography variant="caption" color="text.secondary">
                  {item.label}
                </Typography>
              </Box>
            ))}
          </Box>
          <LogDrawer cluster={cluster} pod={openPod ?? null} onClose={() => setOpenKey(null)} />
        </>
      )}
    </Panel>
  );
}
