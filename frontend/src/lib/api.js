import { io } from 'socket.io-client';

const agentBase = (sandboxId) => `/sandbox-agent/${encodeURIComponent(sandboxId)}`;

async function parseJsonResponse(res, fallbackMessage) {
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error(data?.error || data?.message || `${fallbackMessage} (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export async function fetchProjects() {
  const res = await fetch('/api/projects', { credentials: 'include' });
  const data = await parseJsonResponse(res, 'Failed to fetch projects');
  return Array.isArray(data?.project) ? data.project : [];
}

export async function createProject(title = 'Untitled Project') {
  const res = await fetch('/api/project', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title }),
  });
  const data = await parseJsonResponse(res, 'Failed to create project');
  return data?.project;
}

export async function startSandbox(projectId) {
  const res = await fetch('/api/sandbox/start', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ projectId }),
  });
  return parseJsonResponse(res, 'Failed to start sandbox');
}

export async function listSandboxFiles(sandboxId) {
  const res = await fetch(`${agentBase(sandboxId)}/list-files`);
  const data = await parseJsonResponse(res, 'Failed to list files');
  return Array.isArray(data?.files) ? data.files : [];
}

export async function readSandboxFiles(sandboxId, files) {
  const list = Array.isArray(files) ? files : [files];
  if (list.length === 0) return {};

  const query = encodeURIComponent(list.join(','));
  const res = await fetch(`${agentBase(sandboxId)}/read-files?files=${query}`);
  const data = await parseJsonResponse(res, 'Failed to read files');

  const merged = {};
  for (const entry of data?.files || []) {
    if (entry && typeof entry === 'object') {
      for (const [key, value] of Object.entries(entry)) {
        merged[key.replace(/\\/g, '/').replace(/^\/+/, '')] = value;
      }
    }
  }
  return merged;
}

export async function updateSandboxFiles(sandboxId, updates) {
  const res = await fetch(`${agentBase(sandboxId)}/update-files`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ updates }),
  });
  return parseJsonResponse(res, 'Failed to update files');
}

export async function createSandboxFiles(sandboxId, files) {
  const res = await fetch(`${agentBase(sandboxId)}/create-files`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ files }),
  });
  return parseJsonResponse(res, 'Failed to create files');
}

export async function waitForSandboxReady(sandboxId, { attempts = 30, intervalMs = 1500, signal } = {}) {
  for (let i = 0; i < attempts; i += 1) {
    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    try {
      const files = await listSandboxFiles(sandboxId);
      return files;
    } catch {
      await new Promise((resolve, reject) => {
        const timer = setTimeout(resolve, intervalMs);
        signal?.addEventListener(
          'abort',
          () => {
            clearTimeout(timer);
            reject(new DOMException('Aborted', 'AbortError'));
          },
          { once: true }
        );
      });
    }
  }
  throw new Error('Timed out waiting for sandbox container to become ready');
}

export function createTerminalSocket(sandboxId) {
  return io({
    path: `${agentBase(sandboxId)}/socket.io`,
    transports: ['websocket', 'polling'],
    reconnectionAttempts: 10,
    reconnectionDelay: 1000,
  });
}

export async function invokeAiAgent({ message, projectId, onEvent, signal }) {
  const res = await fetch('/api/ai/agent/invoke', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, projectId }),
    signal,
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => null);
    throw new Error(errData?.error || `Agent request failed (${res.status})`);
  }

  if (!res.body) {
    throw new Error('Streaming response body is unavailable');
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  const processFrame = (frame) => {
    const dataLines = frame
      .split(/\r?\n/)
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice(5).trimStart());

    if (dataLines.length === 0) return;

    const raw = dataLines.join('\n');
    try {
      const parsed = JSON.parse(raw);
      onEvent?.(parsed);
    } catch {
      onEvent?.({ type: 'tool_log', data: raw });
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const frames = buffer.split(/\r?\n\r?\n/);
    buffer = frames.pop() ?? '';

    for (const frame of frames) {
      if (frame.trim()) {
        processFrame(frame);
      }
    }
  }

  if (buffer.trim()) {
    processFrame(buffer);
  }
}

export function getPreviewUrl(sandboxId) {
  if (!sandboxId) return '';
  return `http://${sandboxId}.preview.localhost`;
}
