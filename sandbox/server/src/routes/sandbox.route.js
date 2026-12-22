import { Router } from "express";
import { createPod } from "../kubernetes/pod.js";
import { createService } from "../kubernetes/service.js";
import { createSandboxId } from "../config/redis.js";
import { v7 as uuid } from "uuid";
import { authMiddleware } from "../middleware/auth.middleware.js";
import Project from "../models/project.model.js";

const sandboxRouter = Router();


/**
 * @description -> Creates a new project for the authenticated user by accepting the project title, associating it with the user's ID, and saving it to the database. Returns the newly created project details.
 *
 * @route POST /project
 * @body { title: string }
 */

sandboxRouter.post("/project", authMiddleware, async (req, res) => {
    try {
        const { title } = req.body ?? {};

        const newProject = new Project({
            user: req.user.id,
            title
        });

        await newProject.save();

        return res.status(201).json({
            message: "Project created successfully",
            project: newProject
        });
    } catch (error) {
        console.error("Failed to create project:", error);
        return res.status(500).json({
            message: "Failed to create project",
            error: error.message
        });
    }
});

/**
 * @description -> Creates an isolated sandbox environment for an authenticated user by validating project ownership, generating a unique sandbox ID, and provisioning the Kubernetes Pod, Service, and sandbox ID. Returns the sandbox ID and preview URL upon successful creation.
 *
 * @route POST /sandbox/start
 * @middleware authMiddleware
 * @body { projectId: string }
 */

sandboxRouter.post("/sandbox/start", authMiddleware, async (req, res) => {
    const projectId = req.body?.projectId;

    if (!projectId) {
        return res.status(400).json({
            message: "projectId is required"
        });
    }

    try {
        const project = await Project.findOne({ _id: projectId, user: req.user.id });

        if (!project) {
            return res.status(401).json({
                message: "Project not found or Access denied"
            });
        }

        const sandboxId = uuid();

        await Promise.all([
            createPod(sandboxId, projectId),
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

/**
 * @description -> Fetches all projects created by the authenticated user by filtering projects using their user ID. Returns the list of projects associated with the user.
 *
 * @route GET /projects
 * @middleware authMiddleware
 * @returns { project: Array }
 */

sandboxRouter.get("/projects", authMiddleware, async (req, res) => {
    try {
        const project = await Project.find({ user: req.user.id });

        return res.status(200).json({
            message: "Project fetched successfully",
            project
        });
    } catch (error) {
        console.error("Failed to fetch projects:", error);
        return res.status(500).json({
            message: "Failed to fetch projects",
            error: error.message
        });
    }
});


export default sandboxRouter;