/** GET /pods/{ns}/{pod}/logs/stream: a followed pod log as server-sent events. */

import { API_BASE, ApiError, readDetail } from '@/api/client';

interface LogTarget {
  cluster: string | undefined;
  namespace: string;
  pod: string;
  container: string;
}

/** The backend sends a keep-alive every 15 s, so a longer silence means it is gone. */
const IDLE_TIMEOUT_MS = 60_000;

/** Resolves when the container stops; aborting `signal` ends the stream. */
export async function streamPodLogs(
  { cluster, namespace, pod, container }: LogTarget,
  onLines: (lines: string[]) => void,
  signal: AbortSignal,
): Promise<void> {
  const query = new URLSearchParams({ container, tail_lines: '200' });
  if (cluster) query.set('cluster', cluster);
  const path = `/pods/${encodeURIComponent(namespace)}/${encodeURIComponent(pod)}/logs/stream`;

  const silence = new AbortController();
  let idle = window.setTimeout(() => silence.abort(), IDLE_TIMEOUT_MS);
  try {
    const response = await fetch(`${API_BASE}${path}?${query}`, {
      signal: AbortSignal.any([signal, silence.signal]),
    });
    if (!response.ok || !response.body) {
      const detail = await readDetail(response);
      const { status } = response;
      throw new ApiError(status, detail ?? `Request failed with status ${status}`, detail);
    }

    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
    let buffer = '';
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      window.clearTimeout(idle);
      idle = window.setTimeout(() => silence.abort(), IDLE_TIMEOUT_MS);

      const blocks = (buffer + value).split('\n\n');
      buffer = blocks.pop() ?? '';
      for (const block of blocks) {
        const event = /^event: (.*)$/m.exec(block)?.[1];
        const data = /^data: (.*)$/m.exec(block)?.[1];
        if (!event || !data) continue; // keep-alive comment
        if (event === 'end') return;
        if (event === 'error') {
          throw new ApiError(0, (JSON.parse(data) as { detail: string }).detail);
        }
        onLines((JSON.parse(data) as { lines: string[] }).lines);
      }
    }
    throw new ApiError(0, 'The log stream was cut off.');
  } catch (error) {
    if (signal.aborted || error instanceof ApiError) throw error;
    throw new ApiError(0, 'The connection to the log stream was lost.');
  } finally {
    window.clearTimeout(idle);
  }
}
