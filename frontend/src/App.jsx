import { useCallback, useEffect, useRef, useState } from 'react';
import { Columns2, Eye, Sparkles } from 'lucide-react';
import {
  createProject,
  createSandboxFiles,
  fetchProjects,
  getPreviewUrl,
  listSandboxFiles,
  readSandboxFiles,
  startSandbox,
  updateSandboxFiles,
  waitForSandboxReady,
} from './lib/api.js';
import { TopBar } from './components/TopBar.jsx';
import { FileExplorer } from './components/FileExplorer.jsx';
import { CodeEditor } from './components/CodeEditor.jsx';
import { TerminalPanel } from './components/TerminalPanel.jsx';
import { PreviewPane } from './components/PreviewPane.jsx';
import { AiChatPanel } from './components/AiChatPanel.jsx';
import { ProjectsView } from './components/ProjectsView.jsx';

const STORAGE_KEY = 'frontendforge_sandbox_id';

export default function App() {
  const [sandboxId, setSandboxId] = useState(() => {
    const fromQuery = new URLSearchParams(window.location.search).get('sandboxId');
    return fromQuery || localStorage.getItem(STORAGE_KEY) || '';
  });
  const [sandboxStatus, setSandboxStatus] = useState('idle');
  const [isCreating, setIsCreating] = useState(false);
  const [view, setView] = useState(() =>
    window.location.pathname === '/projects' ? 'projects' : 'ide'
  );
  const [projects, setProjects] = useState([]);
  const [loadingProjects, setLoadingProjects] = useState(false);
  const [launchingProjectId, setLaunchingProjectId] = useState('');
  const [activeProjectId, setActiveProjectId] = useState('');
  const [authRequired, setAuthRequired] = useState(false);

  const [files, setFiles] = useState([]);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [openTabs, setOpenTabs] = useState([]);
  const [activeFile, setActiveFile] = useState('');
  const [fileContents, setFileContents] = useState({});
  const [dirtyFiles, setDirtyFiles] = useState({});
  const [savingFile, setSavingFile] = useState(false);

  const [panels, setPanels] = useState({ explorer: true, terminal: true, right: true });
  const [rightMode, setRightMode] = useState('split');
  const [previewReloadKey, setPreviewReloadKey] = useState(0);
  const [toast, setToast] = useState('');

  const dirtyRef = useRef(dirtyFiles);
  dirtyRef.current = dirtyFiles;
  const openTabsRef = useRef(openTabs);
  openTabsRef.current = openTabs;

  const showToast = useCallback((msg) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const refreshWorkspace = useCallback(
    async (targetId = sandboxId) => {
      if (!targetId) return;
      setLoadingFiles(true);
      try {
        const listed = await listSandboxFiles(targetId);
        const normalizedList = listed.map((p) => String(p).replace(/\\/g, '/'));
        setFiles(normalizedList);

        const tabsToReload = openTabsRef.current.filter((f) => !dirtyRef.current[f]);
        if (tabsToReload.length > 0) {
          const fresh = await readSandboxFiles(targetId, tabsToReload);
          setFileContents((prev) => ({ ...prev, ...fresh }));
        }
      } catch (err) {
        showToast(err.message);
      } finally {
        setLoadingFiles(false);
      }
    },
    [sandboxId, showToast]
  );

  const handleSelectFile = useCallback(
    async (filePath) => {
      const normalized = filePath.replace(/\\/g, '/');
      setOpenTabs((prev) => (prev.includes(normalized) ? prev : [...prev, normalized]));
      setActiveFile(normalized);

      if (fileContents[normalized] === undefined && sandboxId) {
        try {
          const result = await readSandboxFiles(sandboxId, [normalized]);
          setFileContents((prev) => ({ ...prev, ...result }));
        } catch (err) {
          showToast(`Failed to open ${normalized}: ${err.message}`);
        }
      }
    },
    [fileContents, sandboxId, showToast]
  );

  useEffect(() => {
    if (!sandboxId) {
      setSandboxStatus('idle');
      return;
    }

    localStorage.setItem(STORAGE_KEY, sandboxId);
    const controller = new AbortController();
    setSandboxStatus('booting');
    setFiles([]);
    setOpenTabs([]);
    setActiveFile('');
    setFileContents({});
    setDirtyFiles({});

    waitForSandboxReady(sandboxId, { signal: controller.signal })
      .then(async (listed) => {
        if (controller.signal.aborted) return;
        const normalized = listed.map((p) => String(p).replace(/\\/g, '/'));
        setFiles(normalized);
        setSandboxStatus('ready');

        const defaultFile = normalized.includes('src/App.jsx')
          ? 'src/App.jsx'
          : normalized[0];
        if (defaultFile) {
          const contents = await readSandboxFiles(sandboxId, [defaultFile]);
          if (!controller.signal.aborted) {
            setOpenTabs([defaultFile]);
            setActiveFile(defaultFile);
            setFileContents(contents);
          }
        }
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          localStorage.removeItem(STORAGE_KEY);
          setSandboxStatus('error');
          showToast(err.message);
        }
      });

    return () => controller.abort();
  }, [sandboxId, showToast]);

  const navigateView = useCallback((nextView) => {
    setView(nextView);
    const targetPath = nextView === 'projects' ? '/projects' : '/';
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setView(window.location.pathname === '/projects' ? 'projects' : 'ide');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const loadProjects = useCallback(async () => {
    setLoadingProjects(true);
    try {
      const list = await fetchProjects();
      setAuthRequired(false);
      setProjects(list);
      setActiveProjectId((prev) => prev || list[0]?._id || '');
    } catch (err) {
      if (err.status === 401) {
        setAuthRequired(true);
        setProjects([]);
      } else {
        showToast(err.message);
      }
    } finally {
      setLoadingProjects(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  const handleCreateProject = async (title) => {
    try {
      const created = await createProject(title);
      if (created?._id) {
        setProjects((prev) => [created, ...prev]);
        setActiveProjectId(created._id);
        showToast(`Created project "${created.title}"`);
      }
      return created;
    } catch (err) {
      if (err.status === 401) {
        setAuthRequired(true);
        showToast('Please sign in first');
      } else {
        showToast(err.message);
      }
      return null;
    }
  };

  const handleOpenProject = async (projectId) => {
    setLaunchingProjectId(projectId);
    setActiveProjectId(projectId);
    try {
      const data = await startSandbox(projectId);
      setAuthRequired(false);
      setSandboxId(data.sandboxId);
      navigateView('ide');
      showToast(`Sandbox ${data.sandboxId.slice(0, 8)} created`);
    } catch (err) {
      if (err.status === 401) {
        setAuthRequired(true);
        showToast('Please sign in first before starting a sandbox');
      } else {
        showToast(err.message);
      }
    } finally {
      setLaunchingProjectId('');
    }
  };

  const handleStartSandbox = async () => {
    setIsCreating(true);
    try {
      let projectId = activeProjectId;
      if (!projectId) {
        const project = await createProject('Untitled Project');
        projectId = project?._id || '';
        if (projectId) {
          setProjects((prev) => [project, ...prev]);
          setActiveProjectId(projectId);
        }
      }
      const data = await startSandbox(projectId);
      setAuthRequired(false);
      setSandboxId(data.sandboxId);
      navigateView('ide');
      showToast(`Sandbox ${data.sandboxId.slice(0, 8)} created`);
      return data.sandboxId;
    } catch (err) {
      if (err.status === 401) {
        setAuthRequired(true);
        showToast('Please sign in first before starting a sandbox');
      } else {
        showToast(err.message);
      }
      return '';
    } finally {
      setIsCreating(false);
    }
  };

  const handleAttachSandbox = (id) => {
    setSandboxId(id);
  };

  const handleCloseTab = (filePath) => {
    setOpenTabs((prev) => {
      const next = prev.filter((f) => f !== filePath);
      if (activeFile === filePath) {
        setActiveFile(next[next.length - 1] || '');
      }
      return next;
    });
  };

  const handleChangeContent = (filePath, nextValue) => {
    setFileContents((prev) => ({ ...prev, [filePath]: nextValue }));
    setDirtyFiles((prev) => ({ ...prev, [filePath]: true }));
  };

  const handleSaveFile = useCallback(
    async (filePath) => {
      if (!sandboxId || !filePath) return;
      setSavingFile(true);
      try {
        await updateSandboxFiles(sandboxId, [
          { file: filePath, content: fileContents[filePath] ?? '' },
        ]);
        setDirtyFiles((prev) => ({ ...prev, [filePath]: false }));
        showToast(`Saved ${filePath}`);
      } catch (err) {
        showToast(`Save failed: ${err.message}`);
      } finally {
        setSavingFile(false);
      }
    },
    [fileContents, sandboxId, showToast]
  );

  const handleCreateFile = async (filePath) => {
    if (!sandboxId) return;
    try {
      await createSandboxFiles(sandboxId, [{ file: filePath, content: '' }]);
      const listed = await listSandboxFiles(sandboxId);
      setFiles(listed.map((p) => String(p).replace(/\\/g, '/')));
      setFileContents((prev) => ({ ...prev, [filePath]: '' }));
      setOpenTabs((prev) => (prev.includes(filePath) ? prev : [...prev, filePath]));
      setActiveFile(filePath);
      showToast(`Created ${filePath}`);
    } catch (err) {
      showToast(`Create failed: ${err.message}`);
    }
  };

  const handleTogglePanel = (key) => {
    setPanels((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const sandboxReady = sandboxStatus === 'ready';
  const previewUrl = getPreviewUrl(sandboxId);
  const activeProject = projects.find((p) => p._id === activeProjectId);

  return (
    <div className="ide-shell">
      <TopBar
        sandboxId={sandboxId}
        sandboxStatus={sandboxStatus}
        isCreating={isCreating}
        authRequired={authRequired}
        view={view}
        projectsCount={projects.length}
        activeProjectTitle={activeProject?.title}
        onToggleProjects={() => navigateView(view === 'projects' ? 'ide' : 'projects')}
        onStartSandbox={handleStartSandbox}
        onAttachSandbox={(id) => {
          handleAttachSandbox(id);
          navigateView('ide');
        }}
        panels={panels}
        onTogglePanel={handleTogglePanel}
      />

      {view === 'projects' ? (
        <ProjectsView
          projects={projects}
          loading={loadingProjects}
          authRequired={authRequired}
          activeProjectId={activeProjectId}
          launchingProjectId={launchingProjectId}
          hasActiveSandbox={Boolean(sandboxId)}
          onRefresh={loadProjects}
          onCreateProject={handleCreateProject}
          onOpenProject={handleOpenProject}
          onBackToIde={() => navigateView('ide')}
        />
      ) : (
        <main className="ide-workspace">
        {panels.explorer && (
          <FileExplorer
            files={files}
            activeFile={activeFile}
            loading={loadingFiles}
            disabled={!sandboxReady}
            onSelectFile={handleSelectFile}
            onRefresh={() => refreshWorkspace(sandboxId)}
            onCreateFile={handleCreateFile}
          />
        )}

        <div className="center-column">
          <CodeEditor
            openTabs={openTabs}
            activeFile={activeFile}
            fileContents={fileContents}
            dirtyFiles={dirtyFiles}
            saving={savingFile}
            onSelectTab={setActiveFile}
            onCloseTab={handleCloseTab}
            onChangeContent={handleChangeContent}
            onSaveFile={handleSaveFile}
          />

          {panels.terminal && (
            <TerminalPanel sandboxId={sandboxId} sandboxReady={sandboxReady} />
          )}
        </div>

        {panels.right && (
          <section className="right-column">
            <div className="right-tabs">
              <div className="segmented">
                <button
                  type="button"
                  className={rightMode === 'split' ? 'active' : ''}
                  onClick={() => setRightMode('split')}
                >
                  <Columns2 size={12} />
                  <span>Split</span>
                </button>
                <button
                  type="button"
                  className={rightMode === 'preview' ? 'active' : ''}
                  onClick={() => setRightMode('preview')}
                >
                  <Eye size={12} />
                  <span>Preview</span>
                </button>
                <button
                  type="button"
                  className={rightMode === 'ai' ? 'active' : ''}
                  onClick={() => setRightMode('ai')}
                >
                  <Sparkles size={12} />
                  <span>AI Agent</span>
                </button>
              </div>
            </div>

            <div className={`right-body ${rightMode === 'split' ? 'split' : ''}`}>
              {(rightMode === 'split' || rightMode === 'preview') && (
                <PreviewPane
                  previewUrl={previewUrl}
                  sandboxReady={sandboxReady}
                  reloadKey={previewReloadKey}
                  onReload={() => setPreviewReloadKey((k) => k + 1)}
                />
              )}
              {(rightMode === 'split' || rightMode === 'ai') && (
                <AiChatPanel
                  sandboxId={sandboxId}
                  sandboxReady={sandboxReady}
                  onWorkspaceUpdated={() => refreshWorkspace(sandboxId)}
                />
              )}
            </div>
          </section>
        )}
        </main>
      )}

      {toast && <div className="toast-banner">{toast}</div>}
    </div>
  );
}
