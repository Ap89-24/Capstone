import express from "express";
import { createProxyMiddleware } from "http-proxy-middleware";
import morgan from "morgan";
import { refreshTTL } from "./config/redis.js";

const app = express();

app.use(morgan("combined"));

app.get("/api/status/healthz", (req, res) => {
    res.status(200).json({ status: "ok" });
});

app.get("/api/status/readyz", (req, res) => {
    res.status(200).json({ status: "ready" });
});

const resolveTargetForHost = async (rawHost) => {
    if (!rawHost || typeof rawHost !== "string") {
        return null;
    }

    const hostname = rawHost.split(":")[0].toLowerCase();
    const [sandboxId, routeType] = hostname.split(".");
    if (!sandboxId || !routeType) {
        return null;
    }

    await refreshTTL(sandboxId);
    if (routeType === "agent") {
        return `http://sandbox-service-${sandboxId}:3000`;
    }
    if (routeType === "preview") {
        return `http://sandbox-service-${sandboxId}`;
    }
    return null;
};

const sandboxProxy = createProxyMiddleware({
    router: (req) => resolveTargetForHost(req.headers.host),
    changeOrigin: true,
    ws: false,
    on: {
        error: (err, req, res) => {
            console.error("Proxy error:", err.code || err.message);

            if (res && typeof res.status === "function" && !res.headersSent) {
                res.status(502).json({
                    error: "Sandbox unavailable"
                });
            } else if (res && typeof res.destroy === "function") {
                res.destroy();
            }
        }
    }
});

export const handleUpgrade = (req, socket, head) => {
    if (!resolveTargetForHost(req.headers.host)) {
        socket.destroy();
        return;
    }
    sandboxProxy.upgrade(req, socket, head);
};

// HTTP routing
app.use((req, res, next) => {
    if (!resolveTargetForHost(req.headers.host)) {
        return res.status(404).json({ error: "Unknown sandbox host" });
    }
    return sandboxProxy(req, res, next);
});


export default app;