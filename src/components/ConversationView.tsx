import React, { useEffect, useRef, useState } from 'react';
import MessageContent, { ContentItem } from './MessageContent';
import ToolGroupBlock from './ToolGroupBlock';

interface Turn {
  type: 'user' | 'assistant';
  role: string;
  content: string | ContentItem[];
  timestamp?: string;
}

interface ConversationData {
  turns: Turn[];
}

export interface ToolCall {
  id: string;
  name: string;
  input: unknown;
  result: unknown;
  isError: boolean;
}

type DisplayItem =
  | { kind: 'turn'; turn: Turn }
  | { kind: 'tool-group'; calls: ToolCall[] };

function isOnlyToolResults(content: string | ContentItem[]): boolean {
  if (typeof content === 'string') return false;
  return content.length > 0 && content.every(c => c.type === 'tool_result');
}

function groupTurns(turns: Turn[]): DisplayItem[] {
  const items: DisplayItem[] = [];
  let i = 0;

  while (i < turns.length) {
    const turn = turns[i];
    const content = Array.isArray(turn.content) ? (turn.content as ContentItem[]) : null;

    // Skip standalone user turns that only have tool_results (orphaned)
    if (turn.role === 'user' && content && isOnlyToolResults(turn.content)) {
      i++;
      continue;
    }

    // Assistant turn with tool_use items → start a tool group
    if (turn.role === 'assistant' && content) {
      const toolUses = content.filter(c => c.type === 'tool_use');

      if (toolUses.length > 0) {
        // Emit any preceding text content as a separate turn first
        const textItems = content.filter(c => c.type === 'text' && c.text?.trim());
        if (textItems.length > 0) {
          items.push({ kind: 'turn', turn: { ...turn, content: textItems } });
        }

        // Build the initial tool calls
        const calls: ToolCall[] = toolUses.map(t => ({
          id: t.id || '',
          name: t.name || '',
          input: t.input,
          result: null,
          isError: false,
        }));

        // Consume the matching user tool_result turn
        if (i + 1 < turns.length && isOnlyToolResults(turns[i + 1].content)) {
          i++;
          const resultContent = turns[i].content as ContentItem[];
          for (const r of resultContent) {
            const call = calls.find(c => c.id === r.tool_use_id);
            if (call) { call.result = r.content; call.isError = !!r.is_error; }
          }
        }

        // Keep collecting consecutive tool-use rounds into the same group
        while (i + 1 < turns.length) {
          const next = turns[i + 1];
          const nextContent = Array.isArray(next.content) ? (next.content as ContentItem[]) : null;
          if (!nextContent || next.role !== 'assistant') break;

          const nextToolUses = nextContent.filter(c => c.type === 'tool_use');
          if (nextToolUses.length === 0) break;

          i++;
          const moreCalls: ToolCall[] = nextToolUses.map(t => ({
            id: t.id || '',
            name: t.name || '',
            input: t.input,
            result: null,
            isError: false,
          }));

          if (i + 1 < turns.length && isOnlyToolResults(turns[i + 1].content)) {
            i++;
            const resultContent = turns[i].content as ContentItem[];
            for (const r of resultContent) {
              const call = moreCalls.find(c => c.id === r.tool_use_id);
              if (call) { call.result = r.content; call.isError = !!r.is_error; }
            }
          }
          calls.push(...moreCalls);
        }

        items.push({ kind: 'tool-group', calls });
        i++;
        continue;
      }
    }

    items.push({ kind: 'turn', turn });
    i++;
  }

  return items;
}

interface ConversationViewProps {
  projectName: string;
  sessionId: string;
  sessionPreview?: string;
  sessionTimestamp?: string;
}

export default function ConversationView({
  projectName,
  sessionId,
  sessionPreview,
  sessionTimestamp,
}: ConversationViewProps) {
  const [data, setData] = useState<ConversationData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    setData(null);

    fetch(`/api/sessions/${encodeURIComponent(projectName)}/${encodeURIComponent(sessionId)}`)
      .then(r => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then(json => { setData(json); setLoading(false); })
      .catch(err => { setError(err.message); setLoading(false); });
  }, [projectName, sessionId]);

  useEffect(() => {
    if (data && bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [data]);

  if (loading) return <div className="conversation-loading"><div className="spinner" />Loading…</div>;
  if (error) return <div className="error-state">Error: {error}</div>;
  if (!data || data.turns.length === 0) return <div className="error-state">No messages in this conversation.</div>;

  const displayItems = groupTurns(data.turns);

  return (
    <div className="conversation-container">
      <div className="conversation-header">
        <h2>{sessionPreview || sessionId}</h2>
        {sessionTimestamp && <div className="session-meta">{sessionTimestamp}</div>}
      </div>

      <div className="conversation-messages">
        <div className="messages-inner">
          {displayItems.map((item, idx) => {
            if (item.kind === 'tool-group') {
              return <ToolGroupBlock key={idx} calls={item.calls} />;
            }
            const { turn } = item;
            const isUser = turn.role === 'user';
            return (
              <div key={idx} className={`turn ${isUser ? 'turn-user' : 'turn-assistant'}`}>
                <div className="message-bubble">
                  <MessageContent content={turn.content} role={isUser ? 'user' : 'assistant'} />
                </div>
              </div>
            );
          })}
          <div ref={bottomRef} />
        </div>
      </div>
    </div>
  );
}
