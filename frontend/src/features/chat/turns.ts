import type { ChatMessage } from '@/api/types';

export interface ToolUse {
  name: string;
  failed: boolean;
}

export const toolLabel = (name: string) => name.replace(/_tool$/, '').replaceAll('_', ' ');

export type Turn =
  { role: 'user'; content: string } | { role: 'assistant'; content: string; tools: ToolUse[] };

/** Tool failures come back as JSON with `"error": true` (backend errors.py). */
function isToolError(content: string): boolean {
  try {
    const data: unknown = JSON.parse(content);
    return typeof data === 'object' && data !== null && 'error' in data && data.error === true;
  } catch {
    return false;
  }
}

/** Group the stored messages so each answer carries the tools called to produce it. */
export function toTurns(messages: ChatMessage[]): Turn[] {
  const turns: Turn[] = [];
  let tools: ToolUse[] = [];
  let pending: ToolUse[] = [];

  for (const message of messages) {
    if (message.role === 'user') {
      tools = [];
      pending = [];
      turns.push({ role: 'user', content: message.content });
    } else if (message.role === 'tool') {
      const index = pending.findIndex((tool) => tool.name === message.tool_name);
      const [call] = index >= 0 ? pending.splice(index, 1) : [];
      if (call) call.failed = isToolError(message.content);
    } else if (message.tool_calls?.length) {
      const calls = message.tool_calls.map((name) => ({ name, failed: false }));
      tools.push(...calls);
      pending.push(...calls);
    } else if (message.content.trim()) {
      turns.push({ role: 'assistant', content: message.content, tools });
      tools = [];
      pending = [];
    }
  }

  return turns;
}
