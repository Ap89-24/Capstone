import { useEffect, useRef, useState } from 'react';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import '@xterm/xterm/css/xterm.css';
import { RotateCw, Terminal as TerminalIcon, Trash2 } from 'lucide-react';
import { createTerminalSocket } from '../lib/api.js';

export function TerminalPanel({ sandboxId, sandboxReady }) {
  const containerRef = useRef(null);
  const termRef = useRef(null);
  const socketRef = useRef(null);
  const [connState, setConnState] = useState('disconnected');
  const [reconnectTick, setReconnectTick] = useState(0);
  const [termReady, setTermReady] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let disposed = false;
    let observer = null;
    const term = new Terminal({
      cursorBlink: true,
      fontFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
      fontSize: 12.5,
      lineHeight: 1.3,
      theme: {
        background: '#0b0f14',
        foreground: '#e6edf3',
        cursor: '#58a6ff',
        selectionBackground: 'rgba(88, 166, 255, 0.28)',
      },
    });

    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);

    const safeFit = () => {
      if (disposed || !container.clientWidth || !container.clientHeight) return;
      try {
        fitAddon.fit();
        if (socketRef.current?.connected) {
          socketRef.current.emit('terminal-resize', {
            cols: term.cols,
            rows: term.rows,
          });
        }
      } catch {
        // Ignore transient resize errors while unmounting
      }
    };

    const rafId = requestAnimationFrame(() => {
      if (disposed) return;
      term.open(container);
      termRef.current = term;
      setTermReady(true);
      safeFit();

      observer = new ResizeObserver(safeFit);
      observer.observe(container);
    });

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      observer?.disconnect();
      setTermReady(false);
      if (termRef.current === term) {
        termRef.current = null;
      }
      term.dispose();
    };
  }, []);

  useEffect(() => {
    const term = termRef.current;
    if (!term || !termReady) return;

    if (!sandboxId || !sandboxReady) {
      setConnState('disconnected');
      return;
    }

    setConnState('connecting');
    const socket = createTerminalSocket(sandboxId);
    socketRef.current = socket;

    const inputDisposable = term.onData((data) => {
      if (socket.connected) {
        socket.emit('terminal-input', data);
      }
    });

    socket.on('connect', () => {
      setConnState('connected');
      socket.emit('terminal-resize', { cols: term.cols, rows: term.rows });
      term.focus();
    });

    socket.on('terminal-output', (data) => {
      if (typeof data === 'string') {
        term.write(data);
      }
    });

    socket.on('disconnect', () => {
      setConnState('disconnected');
    });

    socket.on('connect_error', (err) => {
      setConnState('error');
      term.writeln(`\r\n[terminal connection error: ${err.message}]`);
    });

    return () => {
      inputDisposable.dispose();
      socket.disconnect();
      if (socketRef.current === socket) {
        socketRef.current = null;
      }
    };
  }, [sandboxId, sandboxReady, reconnectTick, termReady]);

  const handleClear = () => {
    termRef.current?.clear();
  };

  return (
    <section className="terminal-section">
      <div className="panel-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <TerminalIcon size={13} />
          <span>Terminal</span>
          <span
            className="status-pill"
            style={{ padding: '1px 7px', fontSize: 10.5, textTransform: 'none' }}
          >
            <span
              className={`status-dot ${
                connState === 'connected'
                  ? 'ready'
                  : connState === 'connecting'
                    ? 'booting'
                    : connState === 'error'
                      ? 'error'
                      : ''
              }`}
            />
            <span>{connState}</span>
          </span>
        </div>

        <div className="panel-actions">
          <button
            type="button"
            className="btn btn-icon"
            onClick={() => setReconnectTick((n) => n + 1)}
            disabled={!sandboxId || !sandboxReady}
            title="Reconnect Terminal"
          >
            <RotateCw size={13} />
          </button>
          <button
            type="button"
            className="btn btn-icon"
            onClick={handleClear}
            title="Clear Terminal"
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>

      <div ref={containerRef} className="terminal-canvas" />
    </section>
  );
}
