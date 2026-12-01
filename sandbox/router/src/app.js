import express from "express";
import http from "http";
import { createProxyMiddleware } from "http-proxy-middleware";
import morgan from "morgan";

const app = express();

app.use(morgan("combined"));

app.get("/api/status/healthz", (req, res) => {
    res.status(200).json({ status: "ok" });
});

app.get("/api/status/readyz", (req, res) => {
    res.status(200).json({ status: "ready" });
});

// Cache proxies
const proxies = new Map();
const agentProxies = new Map();

// Extract ID from hostname
const resolveHostname = (host) => {
    const hostname = host?.split(":")[0]?.toLowerCase();

    if (!hostname) return null;

    const parts = hostname.split(".");

    if (parts.length !== 3) return null;

    const [id, type, domain] = parts;

    if (domain !== "localhost") return null;

    if (!["agent", "preview"].includes(type)) return null;

    return { id, type };
};

// Sandbox proxy
const getProxy = (sandboxId) => {

    if (!proxies.has(sandboxId)) {

        const proxy = createProxyMiddleware({
            target: `http://sandbox-service-${sandboxId}`,
            changeOrigin: true,
            ws: true,

            onError: (err, req, res) => {
                console.error("Sandbox proxy error:", err.message);

                if (res && !res.headersSent) {
                    res.status(502).json({
                        error: "Sandbox unavailable"
                    });
                }
            }
        });

        proxies.set(sandboxId, proxy);
    }

    return proxies.get(sandboxId);
};

// Agent proxy
const getAgentProxy = (sandboxId) => {

    if (!agentProxies.has(sandboxId)) {

        const proxy = createProxyMiddleware({
            target: `http://sandbox-service-${sandboxId}:3000`,
            changeOrigin: true,
            ws: true,

            onError: (err, req, res) => {
                console.error("Agent proxy error:", err.message);

                if (res && !res.headersSent) {
                    res.status(502).json({
                        error: "Agent unavailable"
                    });
                }
            }
        });

        agentProxies.set(sandboxId, proxy);
    }

    return agentProxies.get(sandboxId);
};

// HTTP routing
app.use((req, res, next) => {

    const resolved = resolveHostname(req.headers.host);

    if (!resolved) {
        return res.status(400).json({
            error: "Invalid hostname"
        });
    }

    const { id, type } = resolved;

    console.log(`[ROUTER] ${type} request for ${id} ${req.url}`);

    if (type === "agent") {
        return getAgentProxy(id)(req, res, next);
    }

    if (type === "preview") {
        return getProxy(id)(req, res, next);
    }

    next();
});

// Create HTTP server
const server = http.createServer(app);

// Explicit WebSocket upgrade handling
server.on("upgrade", (req, socket, head) => {

    const resolved = resolveHostname(req.headers.host);

    if (!resolved) {
        socket.destroy();
        return;
    }

    const { id, type } = resolved;

    console.log(`[WS] Upgrade request: ${type} ${id} ${req.url}`);

    const proxy = type === "agent"
        ? getAgentProxy(id)
        : getProxy(id);

    proxy.upgrade(req, socket, head);
});

export { app, server };

export default app;