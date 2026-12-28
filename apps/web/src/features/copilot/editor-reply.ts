// The one rule for offering a copilot reply to the editor: only a finished answer sent in the active editor
// session. Kept free of React and the app, so the rule can be checked on its own.
export interface ReplyCandidate {
  role: 'user' | 'assistant';
  state: 'streaming' | 'done' | 'stopped' | 'failed';
  content: string;
  session?: string | null;
}

export function latestEditorReply<T extends ReplyCandidate>(
  turns: readonly T[],
  session: string | null,
): { text: string; session: string } | null {
  if (!session) return null;
  for (let i = turns.length - 1; i >= 0; i -= 1) {
    const turn = turns[i]!;
    if (turn.role === 'assistant' && turn.state === 'done' && turn.session === session && turn.content.trim()) {
      return { text: turn.content.trim(), session };
    }
  }
  return null;
}
