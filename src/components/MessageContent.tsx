import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';
import 'highlight.js/styles/github-dark.css';

export interface ContentItem {
  type: string;
  text?: string;
  thinking?: string;
  id?: string;
  name?: string;
  input?: unknown;
  tool_use_id?: string;
  content?: unknown;
  is_error?: boolean;
}

interface ToolUseBlockProps {
  name: string;
  input: unknown;
}

export function ToolUseBlock({ name, input }: ToolUseBlockProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="tool-block">
      <div className="tool-block-header" onClick={() => setOpen(!open)}>
        <span className={`tool-block-toggle ${open ? 'open' : ''}`}>▶</span>
        <span className="tool-block-icon">⚙️</span>
        <span className="tool-block-name">{name}</span>
        <span className="tool-block-label">Tool call</span>
      </div>
      {open && (
        <div className="tool-block-body">
          <pre>{JSON.stringify(input, null, 2)}</pre>
        </div>
      )}
    </div>
  );
}

interface ToolResultBlockProps {
  toolUseId: string;
  content: unknown;
}

export function ToolResultBlock({ toolUseId, content }: ToolResultBlockProps) {
  const [open, setOpen] = useState(false);

  const renderContent = () => {
    if (typeof content === 'string') return content;
    if (Array.isArray(content)) {
      return content
        .map((c: ContentItem) => {
          if (c.type === 'text') return c.text || '';
          return JSON.stringify(c, null, 2);
        })
        .join('\n');
    }
    return JSON.stringify(content, null, 2);
  };

  return (
    <div className="tool-result-block">
      <div className="tool-result-header" onClick={() => setOpen(!open)}>
        <span className={`tool-result-toggle ${open ? 'open' : ''}`}>▶</span>
        <span className="tool-result-label">Tool result: {toolUseId.slice(0, 12)}…</span>
      </div>
      {open && (
        <div className="tool-result-body">
          {renderContent()}
        </div>
      )}
    </div>
  );
}

interface ThinkingBlockProps {
  thinking: string;
}

export function ThinkingBlock({ thinking }: ThinkingBlockProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="thinking-block">
      <div className="thinking-block-header" onClick={() => setOpen(!open)}>
        <span className={`thinking-block-toggle ${open ? 'open' : ''}`}>▶</span>
        <span className="thinking-block-label">Thinking…</span>
      </div>
      {open && (
        <div className="thinking-block-body">
          {thinking}
        </div>
      )}
    </div>
  );
}

interface MarkdownProps {
  text: string;
}

export function MarkdownText({ text }: MarkdownProps) {
  return (
    <div className="markdown-content">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeHighlight]}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}

interface MessageContentProps {
  content: string | ContentItem[];
  role: 'user' | 'assistant';
}

export default function MessageContent({ content, role }: MessageContentProps) {
  if (typeof content === 'string') {
    if (role === 'user') {
      return <div style={{ whiteSpace: 'pre-wrap' }}>{content}</div>;
    }
    return <MarkdownText text={content} />;
  }

  if (!Array.isArray(content)) {
    return <div>{String(content)}</div>;
  }

  return (
    <>
      {content.map((item, idx) => {
        if (item.type === 'text' && item.text) {
          if (role === 'user') {
            return <div key={idx} style={{ whiteSpace: 'pre-wrap' }}>{item.text}</div>;
          }
          return <MarkdownText key={idx} text={item.text} />;
        }

        if (item.type === 'thinking' && item.thinking) {
          return <ThinkingBlock key={idx} thinking={item.thinking} />;
        }

        if (item.type === 'tool_use' && item.name) {
          return <ToolUseBlock key={idx} name={item.name} input={item.input} />;
        }

        if (item.type === 'tool_result') {
          return (
            <ToolResultBlock
              key={idx}
              toolUseId={item.tool_use_id || ''}
              content={item.content}
            />
          );
        }

        return null;
      })}
    </>
  );
}
