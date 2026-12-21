import react from '@vitejs/plugin-react';
import httpProxy from 'http-proxy';
import { defineConfig } from 'vite';

const INGRESS_TARGET = process.env.VITE_INGRESS_URL || 'http://127.0.0.1:80';
const API_TARGET = process.env.VITE_API_URL || INGRESS_TARGET;


/**
 * Proxies /sandbox-agent/<sandboxId>/... (HTTP and WebSocket) to the Kubernetes
 * Ingress controller with the matching `<sandboxId>.agent.localhost` Host header,
 * avoiding browser CORS restrictions and Windows wildcard DNS issues.
 */
function sandboxAgentProxyPlugin() {
  const proxy = httpProxy.createProxyServer({
    target: INGRESS_TARGET,
    ws: true,
    changeOrigin: false,
  });

  proxy.on('error', (err, req, res) => {
    console.error('[sandbox-agent-proxy]', err.message);
    if (res && typeof res.writeHead === 'function' && !res.headersSent) {
      res.writeHead(502, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Sandbox agent unreachable', detail: err.message }));
    } else if (res && typeof res.destroy === 'function') {
      res.destroy();
    }
  });

  const rewriteRequest = (req) => {
    const match = req.url?.match(/^\/sandbox-agent\/([^/]+)(\/.*)?$/);
    if (!match) return false;
    const [, sandboxId, restPath = '/'] = match;
    req.url = restPath || '/';
    req.headers.host = `${sandboxId}.agent.localhost`;
    return true;
  };

  return {
    name: 'sandbox-agent-proxy',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!req.url?.startsWith('/sandbox-agent/')) {
          return next();
        }
        if (!rewriteRequest(req)) {
          res.statusCode = 400;
          res.end('Invalid sandbox agent URL');
          return;
        }
        proxy.web(req, res);
      });

      server.httpServer?.on('upgrade', (req, socket, head) => {
        if (!req.url?.startsWith('/sandbox-agent/')) {
          return;
        }
        if (!rewriteRequest(req)) {
          socket.destroy();
          return;
        }
        proxy.ws(req, socket, head);
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), sandboxAgentProxyPlugin()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    hmr: {
      clientPort: 5173
    },
    proxy: {
      '/api': {
        target: API_TARGET,
        changeOrigin: true,
      },
    },
  },
});
