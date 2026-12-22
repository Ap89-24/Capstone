import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import chokidar from "chokidar";
import {
    DeleteObjectCommand,
    DeleteObjectsCommand,
    GetObjectCommand,
    ListObjectsV2Command,
    PutObjectCommand,
    S3Client,
} from "@aws-sdk/client-s3";

const projectId = process.env.PROJECT_ID;
const bucket_name = process.env.S3_BUCKET_NAME || "cohort-forgeide-bucket";
const localDirectory = process.env.LOCAL_DIRECTORY || "/workspace";

const IGNORED_DIRS = new Set([
    "node_modules",
    ".git",
    "dist",
    "build",
    ".vite",
    ".next",
    ".turbo",
    "coverage",
    ".cache",
]);

const IGNORED_FILES = new Set([
    ".DS_Store",
    "Thumbs.db",
]);

const isIgnoredSegment = (segment) => {
    if (IGNORED_DIRS.has(segment) || IGNORED_FILES.has(segment)) {
        return true;
    }
    if (segment === ".env" || (segment.startsWith(".env.") && segment !== ".env.example")) {
        return true;
    }
    if (segment.endsWith(".log")) {
        return true;
    }
    return false;
};

const CONTENT_TYPES = {
    ".css": "text/css; charset=utf-8",
    ".gif": "image/gif",
    ".html": "text/html; charset=utf-8",
    ".ico": "image/x-icon",
    ".jpeg": "image/jpeg",
    ".jpg": "image/jpeg",
    ".js": "application/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".jsx": "application/javascript; charset=utf-8",
    ".md": "text/markdown; charset=utf-8",
    ".mjs": "application/javascript; charset=utf-8",
    ".png": "image/png",
    ".svg": "image/svg+xml",
    ".ts": "application/typescript; charset=utf-8",
    ".tsx": "application/typescript; charset=utf-8",
    ".txt": "text/plain; charset=utf-8",
    ".webp": "image/webp",
};

export const createS3Client = () => {
    const config = { region: process.env.AWS_REGION };
    if (process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY) {
        config.credentials = {
            accessKeyId: process.env.AWS_ACCESS_KEY_ID,
            secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
        };
    }
    return new S3Client(config);
};

export const shouldIgnorePath = (targetPath, rootDir = localDirectory) => {
    const relative = path.relative(path.resolve(rootDir), path.resolve(targetPath));
    if (!relative || relative === ".") return false;
    const segments = relative.split(path.sep);
    return segments.some(isIgnoredSegment);
};

export const buildS3Key = (projId, rootDir, filePath) => {
    const cleanPrefix = String(projId || "").replace(/^\/+|\/+$/g, "");
    const relativePosix = path
        .relative(path.resolve(rootDir), path.resolve(filePath))
        .split(path.sep)
        .join("/")
        .replace(/^\/+/, "");

    if (!cleanPrefix) {
        throw new Error("PROJECT_ID is required to build S3 key prefix");
    }
    if (!relativePosix || relativePosix.startsWith("..")) {
        throw new Error(`Path "${filePath}" is outside localDirectory "${rootDir}"`);
    }
    return `${cleanPrefix}/${relativePosix}`;
};

const getContentType = (filePath) =>
    CONTENT_TYPES[path.extname(filePath).toLowerCase()] || "application/octet-stream";

const listS3Keys = async (s3Client, bucketName, prefix) => {
    const keys = [];
    let continuationToken;
    do {
        const listed = await s3Client.send(
            new ListObjectsV2Command({
                Bucket: bucketName,
                Prefix: prefix,
                ContinuationToken: continuationToken,
            })
        );
        for (const obj of listed.Contents || []) {
            if (obj?.Key) keys.push(obj.Key);
        }
        continuationToken = listed.IsTruncated ? listed.NextContinuationToken : undefined;
    } while (continuationToken);
    return keys;
};

const readS3Body = async (body) => {
    if (!body) return Buffer.alloc(0);
    if (typeof body.transformToByteArray === "function") {
        return Buffer.from(await body.transformToByteArray());
    }
    if (Buffer.isBuffer(body) || body instanceof Uint8Array || typeof body === "string") {
        return Buffer.from(body);
    }
    const chunks = [];
    for await (const chunk of body) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    return Buffer.concat(chunks);
};

const collectLocalFiles = async (dir, rootDir = dir) => {
    const entries = await fs.promises.readdir(dir, { withFileTypes: true });
    const files = [];
    for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        if (shouldIgnorePath(fullPath, rootDir)) {
            continue;
        }
        if (entry.isDirectory()) {
            files.push(...await collectLocalFiles(fullPath, rootDir));
        } else if (entry.isFile()) {
            files.push(fullPath);
        }
    }
    return files;
};

const resolveLocalPathFromS3Key = (projId, rootDir, key) => {
    const prefix = `${String(projId).replace(/^\/+|\/+$/g, "")}/`;
    if (!key.startsWith(prefix)) {
        return null;
    }
    const relativePosix = key.slice(prefix.length);
    if (!relativePosix || relativePosix.endsWith("/")) {
        return null;
    }
    const root = path.resolve(rootDir);
    const resolved = path.resolve(root, ...relativePosix.split("/"));
    if (resolved !== root && !resolved.startsWith(root + path.sep)) {
        throw new Error(`Unsafe S3 key path outside localDirectory: ${key}`);
    }
    return resolved;
};

const runInBatches = async (items, worker, concurrency = 8) => {
    for (let i = 0; i < items.length; i += concurrency) {
        await Promise.all(items.slice(i, i + concurrency).map(worker));
    }
};

export const createSyncHandlers = ({
    s3Client,
    bucketName,
    projId,
    rootDir,
}) => {
    // Serialize operations per S3 key so rapid add/change/unlink events stay ordered.
    const keyQueues = new Map();

    const enqueue = (key, task) => {
        const previous = keyQueues.get(key) || Promise.resolve();
        const next = previous
            .catch(() => {})
            .then(task)
            .finally(() => {
                if (keyQueues.get(key) === next) {
                    keyQueues.delete(key);
                }
            });
        keyQueues.set(key, next);
        return next;
    };

    const uploadFile = async (filePath) => {
        const key = buildS3Key(projId, rootDir, filePath);
        return enqueue(key, async () => {
            const body = await fs.promises.readFile(filePath);
            await s3Client.send(
                new PutObjectCommand({
                    Bucket: bucketName,
                    Key: key,
                    Body: body,
                    ContentType: getContentType(filePath),
                })
            );
            console.log(`[sync-agent] Uploaded s3://${bucketName}/${key}`);
            return key;
        });
    };

    const deleteFile = async (filePath) => {
        const key = buildS3Key(projId, rootDir, filePath);
        return enqueue(key, async () => {
            await s3Client.send(
                new DeleteObjectCommand({
                    Bucket: bucketName,
                    Key: key,
                })
            );
            console.log(`[sync-agent] Deleted s3://${bucketName}/${key}`);
            return key;
        });
    };

    const deleteDirectory = async (dirPath) => {
        const dirKey = buildS3Key(projId, rootDir, dirPath);
        const prefix = `${dirKey.replace(/\/+$/, "")}/`;

        return enqueue(prefix, async () => {
            const keys = await listS3Keys(s3Client, bucketName, prefix);
            for (let i = 0; i < keys.length; i += 1000) {
                const batch = keys.slice(i, i + 1000).map((Key) => ({ Key }));
                await s3Client.send(
                    new DeleteObjectsCommand({
                        Bucket: bucketName,
                        Delete: { Objects: batch, Quiet: true },
                    })
                );
            }
            if (keys.length > 0) {
                console.log(`[sync-agent] Deleted ${keys.length} object(s) under s3://${bucketName}/${prefix}`);
            }
        });
    };

    const downloadFile = async (key) => {
        const destPath = resolveLocalPathFromS3Key(projId, rootDir, key);
        if (!destPath || shouldIgnorePath(destPath, rootDir)) {
            return null;
        }
        return enqueue(key, async () => {
            const obj = await s3Client.send(
                new GetObjectCommand({
                    Bucket: bucketName,
                    Key: key,
                })
            );
            const data = await readS3Body(obj.Body);
            await fs.promises.mkdir(path.dirname(destPath), { recursive: true });
            await fs.promises.writeFile(destPath, data);
            console.log(`[sync-agent] Downloaded s3://${bucketName}/${key} -> ${destPath}`);
            return destPath;
        });
    };

    const initialSync = async () => {
        const cleanPrefix = String(projId || "").replace(/^\/+|\/+$/g, "");
        if (!cleanPrefix) {
            throw new Error("PROJECT_ID is required for initial S3 sync");
        }
        const prefix = `${cleanPrefix}/`;
        const remoteKeys = (await listS3Keys(s3Client, bucketName, prefix)).filter(
            (key) => !key.endsWith("/")
        );

        if (remoteKeys.length === 0) {
            const localFiles = await collectLocalFiles(rootDir);
            console.log(
                `[sync-agent] No files found in s3://${bucketName}/${prefix}; uploading ${localFiles.length} local file(s)...`
            );
            await runInBatches(localFiles, uploadFile);
            return { direction: "upload", count: localFiles.length };
        }

        console.log(
            `[sync-agent] Found ${remoteKeys.length} file(s) in s3://${bucketName}/${prefix}; syncing to "${rootDir}"...`
        );
        await runInBatches(remoteKeys, downloadFile);
        return { direction: "download", count: remoteKeys.length };
    };

    return { uploadFile, deleteFile, deleteDirectory, downloadFile, initialSync };
};

export const startSyncWatcher = async ({
    s3Client = createS3Client(),
    bucketName = bucket_name,
    projId = projectId,
    rootDir = localDirectory,
    ignoreInitial = true,
} = {}) => {
    if (!projId || !String(projId).trim()) {
        throw new Error("PROJECT_ID environment variable is required");
    }
    if (!fs.existsSync(rootDir)) {
        throw new Error(`localDirectory does not exist: ${rootDir}`);
    }

    const { uploadFile, deleteFile, deleteDirectory, initialSync } = createSyncHandlers({
        s3Client,
        bucketName,
        projId,
        rootDir,
    });

    await initialSync();

    const watcher = chokidar.watch(rootDir, {
        persistent: true,
        ignoreInitial,
        ignored: (targetPath) => shouldIgnorePath(targetPath, rootDir),
        awaitWriteFinish: {
            stabilityThreshold: 200,
            pollInterval: 100,
        },
    });

    watcher
        .on("ready", () => {
            console.log(
                `[sync-agent] Watching "${rootDir}" -> s3://${bucketName}/${projId}/`
            );
        })
        .on("add", (filePath) => {
            uploadFile(filePath).catch((err) =>
                console.error(`[sync-agent] Failed to sync added file ${filePath}:`, err)
            );
        })
        .on("change", (filePath) => {
            uploadFile(filePath).catch((err) =>
                console.error(`[sync-agent] Failed to sync changed file ${filePath}:`, err)
            );
        })
        .on("unlink", (filePath) => {
            deleteFile(filePath).catch((err) =>
                console.error(`[sync-agent] Failed to delete file ${filePath}:`, err)
            );
        })
        .on("unlinkDir", (dirPath) => {
            deleteDirectory(dirPath).catch((err) =>
                console.error(`[sync-agent] Failed to delete directory ${dirPath}:`, err)
            );
        })
        .on("error", (error) => {
            console.error("[sync-agent] Watcher error:", error);
        });

    return watcher;
};

const isDirectRun =
    process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
    const watcher = await startSyncWatcher();

    const shutdown = async (signal) => {
        console.log(`[sync-agent] Received ${signal}, closing watcher...`);
        await watcher.close();
        process.exit(0);
    };

    process.on("SIGINT", () => shutdown("SIGINT"));
    process.on("SIGTERM", () => shutdown("SIGTERM"));
}
