import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  FileCode2,
  FileJson,
  FilePlus2,
  FileText,
  Folder,
  FolderOpen,
  RefreshCw,
} from 'lucide-react';
import { buildFileTree } from '../lib/fileTree.js';

function getFileIcon(name) {
  if (name.endsWith('.jsx') || name.endsWith('.js') || name.endsWith('.ts') || name.endsWith('.tsx')) {
    return <FileCode2 size={14} color="#58a6ff" />;
  }
  if (name.endsWith('.css')) {
    return <FileCode2 size={14} color="#a371f7" />;
  }
  if (name.endsWith('.json')) {
    return <FileJson size={14} color="#d29922" />;
  }
  return <FileText size={14} color="#8b949e" />;
}

function TreeNode({ node, depth, activeFile, expanded, onToggleDir, onSelectFile }) {
  if (node.type === 'dir') {
    const isOpen = Boolean(expanded[node.path]);
    return (
      <div>
        <button
          type="button"
          className="tree-row"
          style={{ paddingLeft: `${depth * 14 + 6}px` }}
          onClick={() => onToggleDir(node.path)}
        >
          {isOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
          {isOpen ? (
            <FolderOpen size={14} color="#e3b341" />
          ) : (
            <Folder size={14} color="#e3b341" />
          )}
          <span className="tree-label">{node.name}</span>
        </button>
        {isOpen &&
          node.children?.map((child) => (
            <TreeNode
              key={child.path}
              node={child}
              depth={depth + 1}
              activeFile={activeFile}
              expanded={expanded}
              onToggleDir={onToggleDir}
              onSelectFile={onSelectFile}
            />
          ))}
      </div>
    );
  }

  return (
    <button
      type="button"
      className={`tree-row ${activeFile === node.path ? 'active' : ''}`}
      style={{ paddingLeft: `${depth * 14 + 22}px` }}
      onClick={() => onSelectFile(node.path)}
      title={node.path}
    >
      {getFileIcon(node.name)}
      <span className="tree-label">{node.name}</span>
    </button>
  );
}

export function FileExplorer({
  files,
  activeFile,
  loading,
  disabled,
  onSelectFile,
  onRefresh,
  onCreateFile,
}) {
  const [expanded, setExpanded] = useState({ src: true, 'src/components': true, public: true });
  const [creating, setCreating] = useState(false);
  const [newPath, setNewPath] = useState('');

  const tree = useMemo(() => buildFileTree(files), [files]);

  const toggleDir = (dirPath) => {
    setExpanded((prev) => ({ ...prev, [dirPath]: !prev[dirPath] }));
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    const cleaned = newPath.trim().replace(/^\/+/, '');
    if (!cleaned) return;
    await onCreateFile(cleaned);
    setNewPath('');
    setCreating(false);
  };

  return (
    <aside className="sidebar-explorer">
      <div className="panel-header">
        <span>Explorer</span>
        <div className="panel-actions">
          <button
            type="button"
            className="btn btn-icon"
            onClick={() => setCreating((v) => !v)}
            disabled={disabled}
            title="New File"
          >
            <FilePlus2 size={14} />
          </button>
          <button
            type="button"
            className="btn btn-icon"
            onClick={onRefresh}
            disabled={disabled || loading}
            title="Refresh Files"
          >
            <RefreshCw size={13} />
          </button>
        </div>
      </div>

      {creating && (
        <form className="new-file-bar" onSubmit={handleCreateSubmit}>
          <input
            className="new-file-input"
            value={newPath}
            onChange={(e) => setNewPath(e.target.value)}
            placeholder="src/components/Card.jsx"
            autoFocus
          />
          <button type="submit" className="btn" style={{ height: 26, padding: '0 8px' }}>
            Add
          </button>
        </form>
      )}

      <div className="explorer-body">
        {disabled ? (
          <div className="empty-state" style={{ padding: 16 }}>
            <p>Start or connect a sandbox to browse workspace files.</p>
          </div>
        ) : files.length === 0 ? (
          <div className="empty-state" style={{ padding: 16 }}>
            <p>{loading ? 'Loading workspace files...' : 'No files found in workspace.'}</p>
          </div>
        ) : (
          tree.map((node) => (
            <TreeNode
              key={node.path}
              node={node}
              depth={0}
              activeFile={activeFile}
              expanded={expanded}
              onToggleDir={toggleDir}
              onSelectFile={onSelectFile}
            />
          ))
        )}
      </div>
    </aside>
  );
}
