import { useEffect, useState } from 'react';

import { clusterApi } from '@/api/endpoints';
import { streamPodLogs } from '@/api/logStream';
import { errorMessage } from '@/components/states/panelState';

/** Older lines are dropped, so a noisy pod cannot exhaust the browser. */
const MAX_LINES = 3000;

export interface Logs {
  lines: string[];
  state: 'loading' | 'live' | 'ended' | 'error';
  error?: string;
}

interface Target {
  cluster: string | undefined;
  namespace: string;
  pod: string;
  container: string;
  /** Logs of the run before the last restart. These cannot be followed. */
  previous: boolean;
}

/** Mount with a key per target, so each starts empty. `attempt` reconnects. */
export function useLogs({ cluster, namespace, pod, container, previous }: Target, attempt: number) {
  const [logs, setLogs] = useState<Logs>({ lines: [], state: 'loading' });

  useEffect(() => {
    const abort = new AbortController();
    const target = { cluster, namespace, pod, container };
    // Lines are gathered and rendered a few times a second, not one by one.
    let pending: string[] = [];
    let first = true;
    const flush = () => {
      if (!pending.length) return;
      const batch = pending;
      const replace = first;
      pending = [];
      first = false;
      setLogs((current) => ({
        state: 'live',
        lines: [...(replace ? [] : current.lines), ...batch].slice(-MAX_LINES),
      }));
    };
    const timer = window.setInterval(flush, 300);
    const fail = (error: unknown) => {
      if (abort.signal.aborted) return;
      flush();
      setLogs((current) => ({ ...current, state: 'error', error: errorMessage(error) }));
    };

    if (previous) {
      clusterApi
        .podLogs(cluster, namespace, pod, container, true, abort.signal)
        .then((data) => {
          setLogs({ state: 'ended', lines: data.logs.split('\n').filter(Boolean) });
        })
        .catch(fail);
    } else {
      // A quiet pod sends nothing: show it as live once the request has settled.
      const opened = window.setTimeout(
        () => setLogs((current) => ({ lines: current.lines, state: 'live' })),
        2000,
      );
      streamPodLogs(
        target,
        (lines) => {
          pending.push(...lines);
          if (pending.length > MAX_LINES) pending = pending.slice(-MAX_LINES);
        },
        abort.signal,
      )
        .then(() => {
          flush();
          setLogs((current) => ({ ...current, state: 'ended' }));
        })
        .catch(fail)
        .finally(() => window.clearTimeout(opened));
      abort.signal.addEventListener('abort', () => window.clearTimeout(opened));
    }

    return () => {
      abort.abort();
      window.clearInterval(timer);
    };
  }, [cluster, namespace, pod, container, previous, attempt]);

  return logs;
}
