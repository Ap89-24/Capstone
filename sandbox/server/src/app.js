import express from "express";
import morgan from "morgan";
import { createPod } from "./kubernetes/pod.js";
import { createService } from "./kubernetes/service.js";
import { v7 as uuid } from "uuid";
import { createSandboxId } from "./config/redis.js";



const app = express();

app.use(morgan("dev"));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get("/api/sandbox/health", (req, res) => {
    res.status(200).json({
        message: "Sandbox api is healthy",
        status: "ok"
    });
});

app.post("/api/sandbox/start", async (req, res) => {
    const sandboxId = uuid();

    try {
        await Promise.all([
            createPod(sandboxId),
            createService(sandboxId),
            createSandboxId(sandboxId)
        ]);

        return res.status(201).json({
            message: "sandbox environment created successfully",
            sandboxId,
            previewUrl: `http://${sandboxId}.preview.localhost`
        });
    } catch (error) {
        console.error("Failed to start sandbox environment:", error);
        return res.status(500).json({
            message: "Failed to create sandbox environment",
            error: error.message
        });
    }
});

export default app;