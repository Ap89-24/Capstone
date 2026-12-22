import { useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Eye,
  FolderGit2,
  FolderTree,
  Loader2,
  LogIn,
  Plus,
  Sparkles,
  Terminal as TerminalIcon,
} from 'lucide-react';

export function TopBar({
  sandboxId,
  sandboxStatus,
  isCreating,
  authRequired,
  view,
  projectsCount,
  activeProjectTitle,
  onToggleProjects,
  onStartSandbox,
  onAttachSandbox,
  panels,
  onTogglePanel,
}) {
  const [inputId, setInputId] = useState(sandboxId || '');
  const [copied, setCopied] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = inputId.trim();
    if (trimmed) {
      onAttachSandbox(trimmed);
    }
  };

  const handleCopy = async () => {
    if (!sandboxId) return;
    await navigator.clipboard?.writeText(sandboxId);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const statusLabel = {
    idle: 'No Sandbox',
    booting: 'Starting Pod...',
    ready: 'Connected',
    error: 'Unavailable',
  }[sandboxStatus] || 'Idle';

  return (
    <header className="topbar">
      <div className="topbar-left">
        <div className="brand">
          <span className="brand-badge">
            <Code2 size={15} />
          </span>
          <span>FrontendForge IDE</span>
        </div>

        <span className="status-pill" title={sandboxId || 'No active sandbox'}>
          <span className={`status-dot ${sandboxStatus}`} />
          <span>{statusLabel}</span>
        </span>

        {sandboxId && (
          <button
            type="button"
            className="btn"
            onClick={handleCopy}
            title="Copy active Sandbox ID"
          >
            <span style={{ fontFamily: 'var(--font-mono)' }}>
              {sandboxId.slice(0, 8)}...
            </span>
            {copied ? <Check size={13} color="var(--success)" /> : <Copy size={13} />}
          </button>
        )}
      </div>

      <div className="topbar-center">
        <form className="sandbox-form" onSubmit={handleSubmit}>
          <input
            className="sandbox-input"
            value={inputId}
            onChange={(e) => setInputId(e.target.value)}
            placeholder="Paste existing Sandbox ID (e.g. 01a2375c-...)"
            aria-label="Sandbox ID"
          />
          <button type="submit" className="btn" disabled={!inputId.trim()}>
            Connect
          </button>
        </form>

        <button
          type="button"
          className={`btn ${view === 'projects' ? 'btn-primary' : ''}`}
          onClick={onToggleProjects}
          title="View all projects (/projects)"
        >
          <FolderGit2 size={14} />
          <span>
            {activeProjectTitle
              ? activeProjectTitle
              : `Projects${projectsCount > 0 ? ` (${projectsCount})` : ''}`}
          </span>
        </button>

        {authRequired && (
          <a href="/api/auth/google" className="btn">
            <LogIn size={14} />
            <span>Sign in</span>
          </a>
        )}

        <button
          type="button"
          className="btn btn-primary"
          onClick={async () => {
            const id = await onStartSandbox();
            if (id) setInputId(id);
          }}
          disabled={isCreating}
        >
          {isCreating ? <Loader2 size={14} className="spin" /> : <Plus size={14} />}
          <span>{isCreating ? 'Creating...' : 'New Sandbox'}</span>
        </button>
      </div>

      <div className="topbar-right">
        <button
          type="button"
          className={`btn btn-icon ${panels.explorer ? 'active' : ''}`}
          onClick={() => onTogglePanel('explorer')}
          title="Toggle File Explorer"
        >
          <FolderTree size={15} />
        </button>
        <button
          type="button"
          className={`btn btn-icon ${panels.terminal ? 'active' : ''}`}
          onClick={() => onTogglePanel('terminal')}
          title="Toggle Terminal"
        >
          <TerminalIcon size={15} />
        </button>
        <button
          type="button"
          className={`btn btn-icon ${panels.right ? 'active' : ''}`}
          onClick={() => onTogglePanel('right')}
          title="Toggle Preview & AI Panel"
        >
          {panels.right ? <Eye size={15} /> : <Sparkles size={15} />}
        </button>
      </div>
    </header>
  );
}
