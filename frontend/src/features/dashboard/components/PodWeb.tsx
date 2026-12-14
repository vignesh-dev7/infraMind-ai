import PauseRounded from '@mui/icons-material/PauseRounded';
import PlayArrowRounded from '@mui/icons-material/PlayArrowRounded';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import { useTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import Tooltip from '@mui/material/Tooltip';
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { useNavigate } from 'react-router-dom';

import type { Pod } from '@/api/types';
import { step, type WebNode } from '@/features/dashboard/components/webPhysics';
import { isProblem, podHealth, podLink, type NamespacePods } from '@/features/pods/podHealth';

const HUB = 'hub';
const namespaceId = (namespace: string) => `ns:${namespace}`;
const podId = (pod: Pod) => `pod:${pod.namespace}/${pod.name}`;

interface Drag {
  id: string;
  startX: number;
  startY: number;
  moved: boolean;
}

/** Add new nodes and drop vanished ones, keeping the positions of the rest. */
function sync(nodes: Map<string, WebNode>, groups: NamespacePods[], width: number, height: number) {
  const seen = new Set<string>();
  const put = (node: Omit<WebNode, 'x' | 'y' | 'vx' | 'vy'>, x: number, y: number) => {
    seen.add(node.id);
    const old = nodes.get(node.id);
    if (old) Object.assign(old, node);
    else nodes.set(node.id, { ...node, x, y, vx: 0, vy: 0 });
  };

  const centre = { x: width / 2, y: height / 2 };
  put({ id: HUB, parent: null, kind: 'hub', length: 0, home: centre }, centre.x, centre.y);
  groups.forEach((group, i) => {
    const angle = (i / groups.length) * Math.PI * 2 - Math.PI / 2;
    const rx = Math.cos(angle) * width * (width < 600 ? 0.31 : 0.36);
    const ry = Math.sin(angle) * height * 0.34;
    const home = { x: centre.x + rx, y: centre.y + ry };
    const id = namespaceId(group.namespace);
    put({ id, parent: HUB, kind: 'namespace', length: Math.hypot(rx, ry), home }, home.x, home.y);
    group.pods.forEach((pod, k) => {
      const turn = (k / group.pods.length) * Math.PI * 2;
      const length = group.pods.length > 8 ? (k % 2 ? 58 : 40) : 36;
      put(
        { id: podId(pod), parent: id, kind: 'pod', length },
        home.x + Math.cos(turn) * length,
        home.y + Math.sin(turn) * length,
      );
    });
  });
  for (const id of nodes.keys()) if (!seen.has(id)) nodes.delete(id);
}

function draw(svg: SVGSVGElement, nodes: Map<string, WebNode>) {
  svg.querySelectorAll<SVGElement>('[data-node]').forEach((element) => {
    const node = nodes.get(element.dataset.node!);
    if (node) element.setAttribute('transform', `translate(${node.x},${node.y})`);
  });
  svg.querySelectorAll<SVGElement>('[data-link]').forEach((element) => {
    const to = nodes.get(element.dataset.link!);
    const from = to?.parent ? nodes.get(to.parent) : undefined;
    if (!to || !from) return;
    element.setAttribute('x1', String(from.x));
    element.setAttribute('y1', String(from.y));
    element.setAttribute('x2', String(to.x));
    element.setAttribute('y2', String(to.y));
  });
}

export function PodWeb({
  groups,
  clusterName,
  onOpen,
}: {
  groups: NamespacePods[];
  clusterName: string;
  onOpen: (pod: Pod) => void;
}) {
  const theme = useTheme();
  const navigate = useNavigate();
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [chosen, setChosen] = useState<boolean | null>(null);
  const paused = chosen ?? reducedMotion;
  const [width, setWidth] = useState(0);
  // A narrow screen has no room sideways, so the web grows downwards.
  const narrow = width > 0 && width < 600;
  const height = narrow || groups.length > 12 ? 720 : 540;
  const short = (name: string) => (narrow && name.length > 11 ? `${name.slice(0, 10)}…` : name);

  const boxRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const nodes = useRef(new Map<string, WebNode>());
  const drag = useRef<Drag | null>(null);
  const tick = useRef(0);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry!.contentRect.width));
    observer.observe(boxRef.current!);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || !width) return;
    const fresh = nodes.current.size === 0;
    sync(nodes.current, groups, width, height);
    const advance = () =>
      step(nodes.current, width, height, (tick.current += 1), drag.current?.id ?? null);
    // Start already spread out rather than unfolding on screen.
    if (fresh) for (let i = 0; i < 200; i += 1) advance();
    draw(svg, nodes.current);
    if (paused) return;
    let frame = window.requestAnimationFrame(function loop() {
      advance();
      draw(svg, nodes.current);
      frame = window.requestAnimationFrame(loop);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [groups, width, height, paused]);

  // A finger on a node drags it; anywhere else it scrolls the page.
  useEffect(() => {
    const svg = svgRef.current!;
    const hold = (event: TouchEvent) => {
      if (drag.current) event.preventDefault();
    };
    svg.addEventListener('touchmove', hold, { passive: false });
    return () => svg.removeEventListener('touchmove', hold);
  }, []);

  function open(id: string) {
    for (const group of groups) {
      if (id === namespaceId(group.namespace)) return void navigate(podLink(group.namespace));
      const pod = group.pods.find((candidate) => podId(candidate) === id);
      if (pod) return onOpen(pod);
    }
  }

  const point = (event: PointerEvent) => {
    const box = svgRef.current!.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  };

  function onPointerDown(event: PointerEvent<SVGSVGElement>) {
    const id = (event.target as Element).closest<SVGElement>('[data-node]')?.dataset.node;
    if (!id || event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const { x, y } = point(event);
    drag.current = { id, startX: x, startY: y, moved: false };
  }

  function onPointerMove(event: PointerEvent) {
    const held = drag.current;
    const node = held && nodes.current.get(held.id);
    if (!held || !node) return;
    const { x, y } = point(event);
    // A small wobble of the hand still counts as a click.
    if (Math.hypot(x - held.startX, y - held.startY) > 4) held.moved = true;
    if (!held.moved) return;
    node.x = x;
    node.y = y;
    if (paused) draw(svgRef.current!, nodes.current);
  }

  function onPointerUp() {
    const held = drag.current;
    drag.current = null;
    if (held && !held.moved) open(held.id);
  }

  const onKey = (id: string) => (event: KeyboardEvent) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    open(id);
  };

  const { status } = theme.palette;
  const label = {
    textAnchor: 'middle' as const,
    fontSize: 12,
    fill: theme.palette.text.primary,
    // A halo in the background colour keeps names readable over threads and pods.
    stroke: theme.palette.background.paper,
    strokeWidth: 3,
    style: { pointerEvents: 'none' as const, paintOrder: 'stroke' },
  };

  return (
    <Box ref={boxRef} sx={{ position: 'relative', height, mt: 2 }}>
      <Tooltip title={paused ? 'Start motion' : 'Pause motion'}>
        <IconButton
          size="small"
          onClick={() => setChosen(!paused)}
          aria-label={paused ? 'Start motion' : 'Pause motion'}
          sx={{ position: 'absolute', right: 0, top: 0 }}
        >
          {paused ? <PlayArrowRounded fontSize="small" /> : <PauseRounded fontSize="small" />}
        </IconButton>
      </Tooltip>
      <Box
        component="svg"
        ref={svgRef}
        width="100%"
        height={height}
        role="group"
        aria-label="Web of namespaces and pods. Drag to move, select to open."
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (drag.current = null)}
        sx={{
          display: 'block',
          userSelect: 'none',
          touchAction: 'pan-y',
          '& [data-node]': { cursor: 'grab' },
          '& [data-node]:focus-visible': { outline: 'none' },
          '& [data-node]:focus-visible circle, & [data-node]:hover circle': {
            stroke: theme.palette.text.primary,
            strokeWidth: 2,
          },
        }}
      >
        {width > 0 && (
          <>
            {groups.map((group) => (
              <g key={group.namespace}>
                <line
                  data-link={namespaceId(group.namespace)}
                  stroke={theme.palette.text.disabled}
                  strokeWidth={1.5}
                />
                {group.pods.map((pod) => (
                  <line key={pod.name} data-link={podId(pod)} stroke={theme.palette.divider} />
                ))}
              </g>
            ))}
            <g data-node={HUB}>
              <circle r={22} fill={theme.palette.primary.main} />
              <text {...label} y={38} fontWeight={600}>
                {clusterName}
              </text>
            </g>
            {groups.flatMap((group) =>
              group.pods.map((pod) => {
                const id = podId(pod);
                const health = podHealth(pod);
                const problem = isProblem(pod);
                const summary = `${pod.name}: ${health.label}, ${pod.restart_count} restarts`;
                return (
                  <g
                    key={id}
                    data-node={id}
                    tabIndex={0}
                    role="button"
                    aria-label={summary}
                    onKeyDown={onKey(id)}
                  >
                    <title>{summary}</title>
                    <circle r={problem ? 9 : 7} fill={status[health.status]} />
                    {problem && (
                      <text
                        textAnchor="middle"
                        dy={4}
                        fontSize={12}
                        fontWeight={800}
                        fill={theme.palette.background.paper}
                        style={{ pointerEvents: 'none' }}
                      >
                        !
                      </text>
                    )}
                  </g>
                );
              }),
            )}
            {groups.map((group) => {
              const id = namespaceId(group.namespace);
              const failing = group.pods.some((pod) => podHealth(pod).status === 'critical');
              const fill = failing
                ? status.critical
                : group.problems
                  ? status.warning
                  : theme.palette.primary.main;
              const summary = `${group.namespace}: ${group.pods.length} pods, ${
                group.problems ? `${group.problems} need attention` : 'all healthy'
              }`;
              return (
                <g
                  key={id}
                  data-node={id}
                  tabIndex={0}
                  role="button"
                  aria-label={summary}
                  onKeyDown={onKey(id)}
                >
                  <title>{summary}</title>
                  <circle r={12} fill={fill} />
                  <text {...label} y={-18}>
                    {short(group.namespace)} · {group.pods.length}
                  </text>
                </g>
              );
            })}
          </>
        )}
      </Box>
    </Box>
  );
}
