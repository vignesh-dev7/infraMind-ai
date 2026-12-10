import type { ChatStreamEvent } from '@/api/chatStream';
import type { ToolUse } from '@/features/chat/turns';

/** An answer while it is still arriving. */
export interface LiveAnswer {
  text: string;
  tools: (ToolUse & { done: boolean })[];
}

export const emptyAnswer: LiveAnswer = { text: '', tools: [] };

export function applyEvent(answer: LiveAnswer, event: ChatStreamEvent): LiveAnswer {
  switch (event.type) {
    case 'token':
      return { ...answer, text: answer.text + event.text };
    case 'tool_start':
      // Anything said before a tool call is not the answer.
      return {
        text: '',
        tools: [...answer.tools, { name: event.name, failed: false, done: false }],
      };
    case 'tool_end': {
      const index = answer.tools.findIndex((t) => !t.done && t.name === event.name);
      const tools = answer.tools.map((t, i) =>
        i === index ? { ...t, done: true, failed: event.failed } : t,
      );
      return { ...answer, tools };
    }
    default:
      return answer;
  }
}
