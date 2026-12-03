import { useState } from 'react';
import { ExternalLink, Globe, Monitor, RefreshCw, Smartphone } from 'lucide-react';

export function PreviewPane({ previewUrl, sandboxReady, reloadKey, onReload }) {
  const [viewport, setViewport] = useState('desktop');

  return (
    <div className="pane-slot">
      <div className="preview-toolbar">
        <Globe size={13} color="var(--text-muted)" />
        <div className="preview-url" title={previewUrl || 'No active preview URL'}>
          {previewUrl || 'Start or connect a sandbox to preview'}
        </div>
        <button
          type="button"
          className={`btn btn-icon ${viewport === 'desktop' ? 'active' : ''}`}
          onClick={() => setViewport('desktop')}
          title="Desktop View"
        >
          <Monitor size={13} />
        </button>
        <button
          type="button"
          className={`btn btn-icon ${viewport === 'mobile' ? 'active' : ''}`}
          onClick={() => setViewport('mobile')}
          title="Mobile View"
        >
          <Smartphone size={13} />
        </button>
        <button
          type="button"
          className="btn btn-icon"
          onClick={onReload}
          disabled={!previewUrl}
          title="Reload Preview"
        >
          <RefreshCw size={13} />
        </button>
        <a
          className="btn btn-icon"
          href={previewUrl || undefined}
          target="_blank"
          rel="noreferrer"
          title="Open Preview in New Tab"
          style={{
            pointerEvents: previewUrl ? 'auto' : 'none',
            opacity: previewUrl ? 1 : 0.45,
          }}
        >
          <ExternalLink size={13} />
        </a>
      </div>

      <div className="preview-stage">
        {previewUrl && sandboxReady ? (
          <iframe
            key={`${previewUrl}-${reloadKey}`}
            src={previewUrl}
            title="Sandbox Live Preview"
            className={`preview-frame ${viewport === 'mobile' ? 'mobile' : ''}`}
          />
        ) : (
          <div className="empty-state">
            <Globe size={30} color="var(--text-dim)" />
            <h3>Live App Preview</h3>
            <p>
              {previewUrl
                ? 'Waiting for sandbox container to finish starting...'
                : 'Your running React + Vite app preview will render here.'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
