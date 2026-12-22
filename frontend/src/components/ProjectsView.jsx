import { useState } from 'react';
import {
  ArrowLeft,
  FolderGit2,
  Loader2,
  LogIn,
  Play,
  Plus,
  RefreshCw,
} from 'lucide-react';

export function ProjectsView({
  projects,
  loading,
  authRequired,
  activeProjectId,
  launchingProjectId,
  hasActiveSandbox,
  onRefresh,
  onCreateProject,
  onOpenProject,
  onBackToIde,
}) {
  const [title, setTitle] = useState('');
  const [creating, setCreating] = useState(false);

  const handleCreate = async (e) => {
    e.preventDefault();
    const cleaned = title.trim();
    if (!cleaned || creating) return;
    setCreating(true);
    try {
      const created = await onCreateProject(cleaned);
      if (created) {
        setTitle('');
      }
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="projects-view">
      <div className="projects-container">
        <div className="projects-header">
          <div>
            <h2>Your Projects</h2>
            <p>
              Create a project or launch a sandbox container for any existing project.
            </p>
          </div>

          <div className="projects-header-actions">
            {hasActiveSandbox && (
              <button type="button" className="btn" onClick={onBackToIde}>
                <ArrowLeft size={14} />
                <span>Back to IDE</span>
              </button>
            )}
            <button
              type="button"
              className="btn"
              onClick={onRefresh}
              disabled={loading}
            >
              <RefreshCw size={13} className={loading ? 'spin' : ''} />
              <span>{loading ? 'Refreshing...' : 'Refresh'}</span>
            </button>
          </div>
        </div>

        {authRequired ? (
          <div className="projects-empty-card">
            <LogIn size={28} color="var(--accent)" />
            <h3>Sign in to view your projects</h3>
            <p>
              Authenticate with Google to load your saved projects and start sandboxes.
            </p>
            <a href="/api/auth/google" className="btn btn-primary">
              <LogIn size={14} />
              <span>Sign in with Google</span>
            </a>
          </div>
        ) : (
          <>
            <form className="project-create-bar" onSubmit={handleCreate}>
              <input
                className="project-title-input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="New project title (e.g. Portfolio Site)"
                disabled={creating}
              />
              <button
                type="submit"
                className="btn btn-primary"
                disabled={!title.trim() || creating}
              >
                {creating ? <Loader2 size={14} className="spin" /> : <Plus size={14} />}
                <span>{creating ? 'Creating...' : 'Create Project'}</span>
              </button>
            </form>

            {loading && projects.length === 0 ? (
              <div className="projects-empty-card">
                <Loader2 size={24} className="spin" color="var(--accent)" />
                <p>Loading your projects...</p>
              </div>
            ) : projects.length === 0 ? (
              <div className="projects-empty-card">
                <FolderGit2 size={28} color="var(--text-muted)" />
                <h3>No projects yet</h3>
                <p>Create your first project above to start coding in a sandbox.</p>
              </div>
            ) : (
              <div className="projects-grid">
                {projects.map((proj) => {
                  const isActive = proj._id === activeProjectId;
                  const isLaunching = proj._id === launchingProjectId;
                  return (
                    <div
                      key={proj._id}
                      className={`project-card ${isActive ? 'active' : ''}`}
                    >
                      <div className="project-card-top">
                        <div className="project-card-icon">
                          <FolderGit2 size={16} color="var(--accent)" />
                        </div>
                        <div className="project-card-meta">
                          <div className="project-card-title" title={proj.title}>
                            {proj.title || 'Untitled Project'}
                          </div>
                          <div className="project-card-id" title={proj._id}>
                            {proj._id}
                          </div>
                        </div>
                      </div>

                      <div className="project-card-actions">
                        {isActive && (
                          <span className="status-pill">
                            <span className="status-dot ready" />
                            <span>Selected</span>
                          </span>
                        )}
                        <button
                          type="button"
                          className="btn btn-primary"
                          disabled={Boolean(launchingProjectId)}
                          onClick={() => onOpenProject(proj._id)}
                        >
                          {isLaunching ? (
                            <Loader2 size={13} className="spin" />
                          ) : (
                            <Play size={13} />
                          )}
                          <span>{isLaunching ? 'Starting...' : 'Open Sandbox'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
