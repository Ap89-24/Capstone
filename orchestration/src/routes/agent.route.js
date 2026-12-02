import Router from "express";
import agent from "../agents/code.agent.js";

const agentRouter = Router();

const extractAiText = (content) => {
    if (typeof content === "string") {
        return content;
    }
    if (Array.isArray(content)) {
        return content
            .filter((part) => part?.type === "text" && typeof part.text === "string")
            .map((part) => part.text)
            .join("");
    }
    return "";
};

agentRouter.post("/invoke", async (req, res) => {
    const abortController = new AbortController();
    res.on("close", () => {
        if (!res.writableEnded) {
            abortController.abort();
        }
    });

    const sendEvent = (payload) => {
        if (!res.writableEnded) {
            res.write(`data: ${JSON.stringify(payload)}\n\n`);
        }
    };

    try {
        const { message, projectId } = req.body ?? {};

        if (typeof message !== "string" || !message.trim() || typeof projectId !== "string" || !projectId.trim()) {
            return res.status(400).json({ error: "Both 'message' and 'projectId' must be non-empty strings" });
        }

        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Connection', 'keep-alive');
        res.setHeader('X-Accel-Buffering', 'no');
        res.flushHeaders(); // flush the headers to establish SSE with client

        sendEvent({ type: "status", message: "Invoking agent..." });

        const response = await agent.stream(
            { messages: [{ role: "user", content: message }] },
            {
                context: { projectId },
                streamMode: ["custom", "updates"],
                signal: abortController.signal,
            }
        );

        for await (const [mode, data] of response) {
            if (mode === "custom") {
                sendEvent({ type: "tool_log", data });
            } else if (mode === "updates") {
                for (const nodeUpdate of Object.values(data ?? {})) {
                    const msgs = nodeUpdate?.messages;
                    if (!Array.isArray(msgs)) continue;
                    for (const msg of msgs) {
                        const msgType = msg?._getType?.() ?? msg?.type ?? msg?.getType?.();
                        if (msgType === "ai") {
                            const text = extractAiText(msg.content);
                            if (text) {
                                sendEvent({ type: "message", content: text });
                            }
                        }
                    }
                }
            }
        }

        sendEvent({ type: "done", status: "completed" });
        return res.end();
    } catch (error) {
        if (error?.name === "AbortError" || abortController.signal.aborted) {
            return res.end();
        }
        console.error("Error invoking agent:", error);
        if (!res.headersSent) {
            return res.status(500).json({ error: error?.message || "Failed to invoke agent" });
        }
        sendEvent({ type: "error", error: error?.message || "Failed to invoke agent" });
        return res.end();
    }
});

export default agentRouter;