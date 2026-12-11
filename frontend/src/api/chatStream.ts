/** POST /chat/stream: the agent's answer as server-sent events. */

import { API_BASE, ApiError, readDetail } from '@/api/client';
import type { ChatResponse } from '@/api/types';

export type ChatStreamEvent =
  | { type: 'session'; session_id: string }
  | { type: 'tool_start'; name: string }
  | { type: 'tool_end'; name: string; failed: boolean }
  | { type: 'token'; text: string };

/** The backend sends a keep-alive every 15 s, so a longer silence means it is gone. */
const IDLE_TIMEOUT_MS = 60_000;

function parseBlock(block: string): { event: string; data: unknown } | null {
  const event = /^event: (.*)$/m.exec(block)?.[1];
  const data = /^data: (.*)$/m.exec(block)?.[1];
  return event && data ? { event, data: JSON.parse(data) as unknown } : null;
}

export function streamChat(
  message: string,
  sessionId: string | undefined,
  cluster: string | undefined,
  onEvent: (event: ChatStreamEvent) => void,
): Promise<ChatResponse> {
  const query = cluster ? `?cluster=${encodeURIComponent(cluster)}` : '';
  return readStream(`/chat/stream${query}`, { message, session_id: sessionId }, onEvent);
}

/** Approve or reject the waiting action. The backend uses the cluster that was shown. */
export function confirmAction(
  sessionId: string,
  actionId: string,
  approved: boolean,
  onEvent: (event: ChatStreamEvent) => void,
): Promise<ChatResponse> {
  const body = { session_id: sessionId, action_id: actionId, approved };
  return readStream('/chat/confirm', body, onEvent);
}

async function readStream(
  path: string,
  payload: object,
  onEvent: (event: ChatStreamEvent) => void,
): Promise<ChatResponse> {
  const abort = new AbortController();
  let idle = window.setTimeout(() => abort.abort(), IDLE_TIMEOUT_MS);

  try {
    const response = await fetch(`${API_BASE}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: abort.signal,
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
      idle = window.setTimeout(() => abort.abort(), IDLE_TIMEOUT_MS);

      const blocks = (buffer + value).split('\n\n');
      buffer = blocks.pop() ?? '';
      for (const block of blocks) {
        const parsed = parseBlock(block);
        if (!parsed) continue; // keep-alive comment
        if (parsed.event === 'done') return parsed.data as ChatResponse;
        if (parsed.event === 'error') {
          const { status, detail } = parsed.data as { status: number; detail: string };
          throw new ApiError(status, detail, detail);
        }
        onEvent({ type: parsed.event, ...(parsed.data as object) } as ChatStreamEvent);
      }
    }
    throw new ApiError(0, 'The answer was cut off.');
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(0, abort.signal.aborted ? 'The request timed out.' : 'Network error');
  } finally {
    window.clearTimeout(idle);
  }
}
