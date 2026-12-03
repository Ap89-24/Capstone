import { useEffect, useMemo } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { javascript } from '@codemirror/lang-javascript';
import { css } from '@codemirror/lang-css';
import { html } from '@codemirror/lang-html';
import { json } from '@codemirror/lang-json';
import { oneDark } from '@codemirror/theme-one-dark';
import { Code2, Save, X } from 'lucide-react';
import { FileIcon } from './FileIcons.jsx';

function getLanguageExtension(filePath) {
  if (!filePath) return [];
  const lower = filePath.toLowerCase();
  if (lower.endsWith('.jsx') || lower.endsWith('.tsx')) {
    return [javascript({ jsx: true, typescript: lower.endsWith('.tsx') })];
  }
  if (lower.endsWith('.js') || lower.endsWith('.mjs') || lower.endsWith('.ts')) {
    return [javascript({ typescript: lower.endsWith('.ts') })];
  }
  if (lower.endsWith('.css')) return [css()];
  if (lower.endsWith('.html')) return [html()];
  if (lower.endsWith('.json')) return [json()];
  return [];
}

export function CodeEditor({
  openTabs,
  activeFile,
  fileContents,
  dirtyFiles,
  saving,
  onSelectTab,
  onCloseTab,
  onChangeContent,
  onSaveFile,
}) {
  const activeContent = activeFile ? fileContents[activeFile] ?? '' : '';
  const isDirty = Boolean(activeFile && dirtyFiles[activeFile]);
  const extensions = useMemo(() => getLanguageExtension(activeFile), [activeFile]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (activeFile && dirtyFiles[activeFile]) {
          onSaveFile(activeFile);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeFile, dirtyFiles, onSaveFile]);

  return (
    <section className="editor-section">
      <div className="tab-bar">
        <div className="tab-list">
          {openTabs.map((filePath) => {
            const fileName = filePath.split('/').pop();
            const active = filePath === activeFile;
            const dirty = Boolean(dirtyFiles[filePath]);
            return (
              <div
                key={filePath}
                role="tab"
                tabIndex={0}
                aria-selected={active}
                className={`editor-tab ${active ? 'active' : ''}`}
                onClick={() => onSelectTab(filePath)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') onSelectTab(filePath);
                }}
                title={filePath}
              >
                <FileIcon name={fileName} />
                <span>{fileName}</span>
                {dirty && <span className="dirty-dot" title="Unsaved changes" />}
                <span
                  role="button"
                  tabIndex={0}
                  className="tab-close"
                  onClick={(e) => {
                    e.stopPropagation();
                    onCloseTab(filePath);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.stopPropagation();
                      onCloseTab(filePath);
                    }
                  }}
                  aria-label={`Close ${fileName}`}
                >
                  <X size={12} />
                </span>
              </div>
            );
          })}
        </div>

        {activeFile && (
          <button
            type="button"
            className="btn"
            style={{ height: 26, padding: '0 9px' }}
            disabled={!isDirty || saving}
            onClick={() => onSaveFile(activeFile)}
            title="Save file (Ctrl+S)"
          >
            <Save size={13} />
            <span>{saving ? 'Saving...' : 'Save'}</span>
          </button>
        )}
      </div>

      <div className="editor-container">
        {!activeFile ? (
          <div className="empty-state">
            <Code2 size={32} color="#388bfd" />
            <h3>Workspace Editor</h3>
            <p>
              Select a file from the Explorer to inspect or edit code, use the terminal
              below, or ask the AI agent to build changes for you.
            </p>
          </div>
        ) : (
          <CodeMirror
            value={activeContent}
            height="100%"
            theme={oneDark}
            extensions={extensions}
            onChange={(val) => onChangeContent(activeFile, val)}
          />
        )}
      </div>
    </section>
  );
}
