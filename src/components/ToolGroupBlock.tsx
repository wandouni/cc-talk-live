import React, { useState } from 'react';
import type { ToolCall } from './ConversationView';

function getToolIcon(name: string): string {
  const n = name.toLowerCase();
  if (n === 'bash') return '⌨';
  if (n === 'read') return '📄';
  if (n === 'write') return '✏';
  if (n === 'edit') return '✏';
  if (n === 'glob') return '🔍';
  if (n === 'grep') return '🔍';
  if (n === 'webbrowser' || n === 'webfetch' || n === 'websearch') return '🌐';
  if (n === 'agent') return '🤖';
  return '⚙';
}

function summarizeCalls(calls: ToolCall[]): string {
  const counts: Record<string, number> = {};
  for (const c of calls) {
    counts[c.name] = (counts[c.name] || 0) + 1;
  }
  return Object.entries(counts)
    .map(([name, n]) => (n > 1 ? `${name} ×${n}` : name))
    .join('  ·  ');
}

function renderResult(result: unknown): string {
  if (result === null || result === undefined) return '(no output)';
  if (typeof result === 'string') return result;
  if (Array.isArray(result)) {
    return result
      .map((c: { type?: string; text?: string }) => {
        if (c.type === 'text') return c.text || '';
        return JSON.stringify(c);
      })
      .join('\n');
  }
  return JSON.stringify(result, null, 2);
}

function renderInput(input: unknown): string {
  if (!input) return '';
  if (typeof input === 'object') {
    const obj = input as Record<string, unknown>;
    // For Bash, show command prominently
    if (typeof obj.command === 'string') return obj.command;
    // For Read/Write, show path
    if (typeof obj.file_path === 'string') return obj.file_path;
    return JSON.stringify(obj, null, 2);
  }
  return String(input);
}

interface SingleToolCallProps {
  call: ToolCall;
  index: number;
}

function SingleToolCall({ call, index }: SingleToolCallProps) {
  const [open, setOpen] = useState(false);
  const inputStr = renderInput(call.input);
  const resultStr = renderResult(call.result);

  return (
    <div className="tg-call">
      <div className="tg-call-header" onClick={() => setOpen(!open)}>
        <span className="tg-call-icon">{getToolIcon(call.name)}</span>
        <span className="tg-call-name">{call.name}</span>
        <span className="tg-call-preview">{inputStr.slice(0, 80)}{inputStr.length > 80 ? '…' : ''}</span>
        {call.isError && <span className="tg-call-error-badge">error</span>}
        <span className={`tg-call-toggle ${open ? 'open' : ''}`}>▶</span>
      </div>
      {open && (
        <div className="tg-call-body">
          {inputStr && (
            <div className="tg-call-section">
              <div className="tg-call-section-label">Input</div>
              <pre className="tg-call-code">{inputStr}</pre>
            </div>
          )}
          {resultStr && (
            <div className="tg-call-section">
              <div className="tg-call-section-label">Output</div>
              <pre className={`tg-call-code ${call.isError ? 'tg-call-code-error' : ''}`}>{resultStr}</pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

interface ToolGroupBlockProps {
  calls: ToolCall[];
}

export default function ToolGroupBlock({ calls }: ToolGroupBlockProps) {
  const [open, setOpen] = useState(false);
  const summary = summarizeCalls(calls);

  return (
    <div className="tool-group">
      <div className="tool-group-header" onClick={() => setOpen(!open)}>
        <span className="tool-group-icon">⚙</span>
        <span className="tool-group-summary">{summary}</span>
        <span className="tool-group-count">{calls.length} step{calls.length > 1 ? 's' : ''}</span>
        <span className={`tool-group-toggle ${open ? 'open' : ''}`}>▶</span>
      </div>
      {open && (
        <div className="tool-group-body">
          {calls.map((call, i) => (
            <SingleToolCall key={i} call={call} index={i} />
          ))}
        </div>
      )}
    </div>
  );
}
