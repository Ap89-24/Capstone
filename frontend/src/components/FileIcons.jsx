const FOLDER_COLORS = {
  src: '#58a6ff',
  components: '#3fb950',
  sections: '#3fb950',
  pages: '#a371f7',
  hooks: '#a371f7',
  lib: '#38bdf8',
  utils: '#38bdf8',
  styles: '#c084fc',
  public: '#2dd4bf',
  assets: '#f59e0b',
};

export function FolderIcon({ name, open }) {
  const color = FOLDER_COLORS[name?.toLowerCase()] || '#dcb67a';

  if (open) {
    return (
      <svg width="15" height="15" viewBox="0 0 16 16" fill="none" className="tree-icon">
        <path
          d="M1.5 3.25C1.5 2.56 2.06 2 2.75 2H6.1c.35 0 .68.15.92.41l.73.84h5.5c.69 0 1.25.56 1.25 1.25v1H5.2c-.63 0-1.19.4-1.4.99L1.5 13V3.25Z"
          fill={color}
          fillOpacity="0.85"
        />
        <path
          d="M4.2 6.5h10.25c.54 0 .93.52.78 1.04l-1.56 5.42c-.14.48-.58.81-1.08.81H2.35c-.54 0-.93-.52-.78-1.04l1.55-5.42c.14-.48.58-.81 1.08-.81Z"
          fill={color}
        />
      </svg>
    );
  }

  return (
    <svg width="15" height="15" viewBox="0 0 16 16" fill="none" className="tree-icon">
      <path
        d="M1.5 3.25C1.5 2.56 2.06 2 2.75 2H6.1c.35 0 .68.15.92.41l.73.84h5.5c.69 0 1.25.56 1.25 1.25v7.25c0 .69-.56 1.25-1.25 1.25H2.75c-.69 0-1.25-.56-1.25-1.25V3.25Z"
        fill={color}
      />
    </svg>
  );
}

function Badge({ bg, fg = '#fff', text, fontSize = '7.5' }) {
  return (
    <svg width="15" height="15" viewBox="0 0 16 16" className="tree-icon">
      <rect x="1.5" y="1.5" width="13" height="13" rx="2.5" fill={bg} />
      <text
        x="8"
        y="10.7"
        textAnchor="middle"
        fill={fg}
        fontSize={fontSize}
        fontWeight="700"
        fontFamily="Inter, system-ui, sans-serif"
      >
        {text}
      </text>
    </svg>
  );
}

export function FileIcon({ name = '' }) {
  const lower = name.toLowerCase();

  // Special config / project files
  if (lower === 'dockerfile' || lower.endsWith('.dockerfile') || lower === '.dockerignore') {
    return (
      <svg width="15" height="15" viewBox="0 0 16 16" fill="none" className="tree-icon">
        <path
          d="M6.5 4h2v2h-2V4Zm2.5 0h2v2H9V4ZM4 6.5h2v2H4v-2Zm2.5 0h2v2h-2v-2Zm2.5 0h2v2H9v-2ZM1.5 9.2h11.3c.6 0 1.1-.35 1.45-.85.35.42.65 1.05.45 1.95-.4 1.85-2.1 3.45-5.6 3.45-4.3 0-7.2-1.85-7.6-4.55Z"
          fill="#2496ed"
        />
      </svg>
    );
  }

  if (lower === '.gitignore' || lower === '.gitattributes' || lower === '.gitmodules') {
    return (
      <svg width="15" height="15" viewBox="0 0 16 16" fill="none" className="tree-icon">
        <path
          d="M14.3 7.3 8.7 1.7a1 1 0 0 0-1.4 0L6.1 2.9l1.5 1.5a1.2 1.2 0 0 1 1.5 1.5l1.45 1.45a1.2 1.2 0 1 1-.72.72L8.45 6.7v3.6a1.2 1.2 0 1 1-1-.02V6.6a1.2 1.2 0 0 1-.65-1.57L5.35 3.58 1.7 7.23a1 1 0 0 0 0 1.42l5.6 5.6a1 1 0 0 0 1.4 0l5.6-5.53a1 1 0 0 0 0-1.42Z"
          fill="#f05032"
        />
      </svg>
    );
  }

  if (lower.startsWith('vite.config.')) {
    return (
      <svg width="15" height="15" viewBox="0 0 16 16" fill="none" className="tree-icon">
        <path d="M14.2 3.1 8.4 13.7a.5.5 0 0 1-.88 0L1.8 3.1a.5.5 0 0 1 .53-.73L8 3.4l5.67-1.03a.5.5 0 0 1 .53.73Z" fill="#7c3aed" />
        <path d="m10.7 2-3.4.7-.5 4.2 1.7-.4-.6 3 2.8-4.5-1.7.4L10.7 2Z" fill="#facc15" />
      </svg>
    );
  }

  if (lower.startsWith('eslint.config.') || lower === '.eslintrc' || lower.startsWith('.eslintrc.')) {
    return (
      <svg width="15" height="15" viewBox="0 0 16 16" fill="none" className="tree-icon">
        <path d="M8 1.5 13.8 4.8v6.4L8 14.5 2.2 11.2V4.8L8 1.5Z" stroke="#8080f2" strokeWidth="1.4" />
        <path d="M8 4.4 11.2 6.2v3.6L8 11.6 4.8 9.8V6.2L8 4.4Z" fill="#8080f2" />
      </svg>
    );
  }

  if (lower === 'package.json') {
    return <Badge bg="#cb3837" text="npm" fontSize="6" />;
  }

  if (lower === 'package-lock.json') {
    return <Badge bg="#6b7280" text="lock" fontSize="5.4" />;
  }

  // Extensions
  if (lower.endsWith('.jsx') || lower.endsWith('.tsx')) {
    const color = lower.endsWith('.tsx') ? '#38bdf8' : '#61dafb';
    return (
      <svg width="15" height="15" viewBox="0 0 16 16" fill="none" className="tree-icon">
        <circle cx="8" cy="8" r="1.4" fill={color} />
        <ellipse cx="8" cy="8" rx="6.2" ry="2.4" stroke={color} strokeWidth="1.1" />
        <ellipse cx="8" cy="8" rx="6.2" ry="2.4" transform="rotate(60 8 8)" stroke={color} strokeWidth="1.1" />
        <ellipse cx="8" cy="8" rx="6.2" ry="2.4" transform="rotate(120 8 8)" stroke={color} strokeWidth="1.1" />
      </svg>
    );
  }

  if (lower.endsWith('.js') || lower.endsWith('.mjs') || lower.endsWith('.cjs')) {
    return <Badge bg="#f7df1e" fg="#111" text="JS" />;
  }

  if (lower.endsWith('.ts')) {
    return <Badge bg="#3178c6" text="TS" />;
  }

  if (lower.endsWith('.css') || lower.endsWith('.scss')) {
    return <Badge bg="#264de4" text="#" fontSize="9.5" />;
  }

  if (lower.endsWith('.html') || lower.endsWith('.htm')) {
    return <Badge bg="#e34c26" text="<>" fontSize="7" />;
  }

  if (lower.endsWith('.json')) {
    return <Badge bg="#eab308" fg="#111" text="{}" fontSize="7.5" />;
  }

  if (lower.endsWith('.svg')) {
    return (
      <svg width="15" height="15" viewBox="0 0 16 16" fill="none" className="tree-icon">
        <rect x="2" y="2" width="12" height="12" rx="2" stroke="#f59e0b" strokeWidth="1.2" />
        <path d="M4.5 11.5 8 4.5l3.5 7H4.5Z" fill="#f59e0b" />
      </svg>
    );
  }

  if (/\.(png|jpe?g|gif|webp|ico|bmp)$/.test(lower)) {
    return (
      <svg width="15" height="15" viewBox="0 0 16 16" fill="none" className="tree-icon">
        <rect x="1.8" y="2.5" width="12.4" height="11" rx="1.8" stroke="#a78bfa" strokeWidth="1.2" />
        <circle cx="5.5" cy="6" r="1.1" fill="#a78bfa" />
        <path d="m3 12 3.4-3.4 2.3 2.2 2-2 2.3 3.2H3Z" fill="#a78bfa" />
      </svg>
    );
  }

  if (lower.endsWith('.md') || lower.endsWith('.mdx')) {
    return <Badge bg="#2563eb" text="M" fontSize="8.5" />;
  }

  if (lower.startsWith('.env')) {
    return <Badge bg="#ca8a04" fg="#111" text="ENV" fontSize="5.5" />;
  }

  return (
    <svg width="15" height="15" viewBox="0 0 16 16" fill="none" className="tree-icon">
      <path
        d="M3.5 1.8h5.8L12.5 5v9.2a.8.8 0 0 1-.8.8H3.5a.8.8 0 0 1-.8-.8V2.6a.8.8 0 0 1 .8-.8Z"
        stroke="#8b949e"
        strokeWidth="1.2"
      />
      <path d="M9 1.8V5h3.5" stroke="#8b949e" strokeWidth="1.2" />
    </svg>
  );
}
