import { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Loader2, Send, Sparkles, Square } from 'lucide-react';
import { invokeAiAgent } from '../lib/api.js';

export function AiChatPanel({ sandboxId, sandboxReady, onWorkspaceUpdated }) {
  const [messages, setMessages] = useState([]);
  const [prompt, setPrompt] = useState('');
  const [running, setRunning] = useState(false);
  const abortRef = useRef(null);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleStop = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setRunning(false);
  };

  const handleSend = async (e) => {
    e?.preventDefault();
    const trimmed = prompt.trim();
    if (!trimmed || !sandboxId || running) return;

    const assistantId = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    setPrompt('');
    setRunning(true);

    setMessages((prev) => [
      ...prev,
      { id: `${assistantId}-user`, role: 'user', text: trimmed },
      { id: assistantId, role: 'assistant', text: '', logs: [], status: 'Starting...' },
    ]);

    const controller = new AbortController();
    abortRef.current = controller;

    const updateAssistant = (updater) => {
      setMessages((prev) =>
        prev.map((msg) => (msg.id === assistantId ? updater(msg) : msg))
      );
    };

    try {
      await invokeAiAgent({
        message: trimmed,
        projectId: sandboxId,
        signal: controller.signal,
        onEvent: (evt) => {
          if (evt.type === 'status') {
            updateAssistant((m) => ({ ...m, status: evt.message }));
          } else if (evt.type === 'tool_log') {
            const logText = String(evt.data ?? '').trim();
            if (!logText) return;
            updateAssistant((m) => ({ ...m, logs: [...m.logs, logText] }));
            if (logText.startsWith('Files written:')) {
              onWorkspaceUpdated?.();
            }
          } else if (evt.type === 'message') {
            updateAssistant((m) => ({
              ...m,
              text: m.text ? `${m.text}\n\n${evt.content}` : evt.content,
            }));
          } else if (evt.type === 'error') {
            updateAssistant((m) => ({
              ...m,
              isError: true,
              text: evt.error || 'Agent invocation failed',
            }));
          } else if (evt.type === 'done') {
            updateAssistant((m) => ({ ...m, status: null }));
            onWorkspaceUpdated?.();
          }
        },
      });
    } catch (err) {
      if (err.name !== 'AbortError') {
        updateAssistant((m) => ({
          ...m,
          isError: true,
          status: null,
          text: err.message || 'Failed to invoke AI agent',
        }));
      }
    } finally {
      abortRef.current = null;
      setRunning(false);
    }
  };

  return (
    <div className="pane-slot">
      <div className="chat-messages">
        {messages.length === 0 ? (
          <div className="empty-state">
            <Sparkles size={28} color="var(--accent)" />
            <h3>AI Coding Agent</h3>
            <p>
              Ask FrontendForge to build components, update themes, or refactor your
              sandbox project. Changes sync directly to the Explorer and Preview.
            </p>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`chat-bubble ${msg.role} ${msg.isError ? 'error' : ''}`}
            >
              {msg.logs?.length > 0 && (
                <details className="tool-logs-details" open={!msg.text}>
                  <summary className="tool-logs-summary">
                    Tool activity ({msg.logs.length})
                  </summary>
                  <div className="tool-logs">
                    {msg.logs.map((line, i) => (
                      <div key={i} className="tool-log-chip" title={line}>
                        {line}
                      </div>
                    ))}
                  </div>
                </details>
              )}
              {msg.role === 'assistant' && !msg.isError ? (
                msg.text ? (
                  <div className="chat-markdown">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {msg.text}
                    </ReactMarkdown>
                  </div>
                ) : (
                  <span className="chat-status-text">{msg.status || '...'}</span>
                )
              ) : (
                msg.text || msg.status || '...'
              )}
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>

      <form className="chat-composer" onSubmit={handleSend}>
        <textarea
          className="chat-textarea"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              handleSend();
            }
          }}
          placeholder={
            sandboxReady
              ? 'Ask AI to build or edit your project... (Enter to send)'
              : 'Connect or create a sandbox first...'
          }
          disabled={!sandboxId || !sandboxReady || running}
        />
        <div className="chat-composer-footer">
          <span>Shift+Enter for new line</span>
          {running ? (
            <button type="button" className="btn" onClick={handleStop}>
              <Square size={12} />
              <span>Stop</span>
            </button>
          ) : (
            <button
              type="submit"
              className="btn btn-primary"
              disabled={!sandboxId || !sandboxReady || !prompt.trim()}
            >
              {running ? <Loader2 size={13} /> : <Send size={13} />}
              <span>Send</span>
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
