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

const proxies = new Map();
const agentProxies = new Map();

const getOrCreateProxy = (cache, sandboxId, target) => {
    if (!cache.has(sandboxId)) {
        cache.set(sandboxId, createProxyMiddleware({
            target,
            changeOrigin: true,
            ws: true,
            on: {
                error: (err, req, res) => {
                    console.error("Proxy error:", err);

                    if (res && typeof res.status === "function" && !res.headersSent) {
                        res.status(502).json({
                            error: "Sandbox unavailable"
                        });
                    } else if (res && typeof res.destroy === "function") {
                        res.destroy();
                    }
                }
            }
        }));
    }

    return cache.get(sandboxId);
};

const resolveProxyForHost = (rawHost) => {
    if (!rawHost || typeof rawHost !== "string") {
        return null;
    }

    const hostname = rawHost.split(":")[0].toLowerCase();
    const [sandboxId, routeType] = hostname.split(".");
    if (!sandboxId || !routeType) {
        return null;
    }

    if (routeType === "agent") {
        return getOrCreateProxy(agentProxies, sandboxId, `http://sandbox-service-${sandboxId}:3000`);
    }
    if (routeType === "preview") {
        return getOrCreateProxy(proxies, sandboxId, `http://sandbox-service-${sandboxId}`);
    }
    return null;
};

export const handleUpgrade = (req, socket, head) => {
    const proxy = resolveProxyForHost(req.headers.host);
    if (!proxy) {
        socket.destroy();
        return;
    }
    proxy.upgrade(req, socket, head);
};

// HTTP routing
app.use((req, res, next) => {

    const proxy = resolveProxyForHost(req.headers.host);
    if (!proxy) {
        return res.status(404).json({ error: "Unknown sandbox host" });
    }
    return proxy(req, res, next);
});


export default app;