import { createContext, useContext } from 'react';

export interface AssistantContextValue {
  open: boolean;
  width: number;
  /** Text waiting in the composer, e.g. a question prepared by a dashboard action. */
  draft: string;
  /** Conversation shown in the drawer; null starts a new one. Remembered across reloads. */
  sessionId: string | null;
  openAssistant: () => void;
  closeAssistant: () => void;
  toggleAssistant: () => void;
  setWidth: (width: number) => void;
  setDraft: (draft: string) => void;
  setSessionId: (sessionId: string | null) => void;
  /** Open the drawer with a prepared question. */
  ask: (question: string) => void;
}

export const AssistantContext = createContext<AssistantContextValue | null>(null);

export function useAssistant(): AssistantContextValue {
  const context = useContext(AssistantContext);
  if (!context) {
    throw new Error('useAssistant must be used inside AssistantProvider');
  }
  return context;
}
