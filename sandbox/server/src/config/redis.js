import Redis from "ioredis";
import { deletePod } from "../kubernetes/pod.js";
import { deleteService } from "../kubernetes/service.js";

const redis = new Redis(process.env.REDIS_URL);

const subscriber = new Redis(process.env.REDIS_URL);

export const createSandboxId = async (sandboxId) => { 
    await redis.set(`sandbox:${sandboxId}`, JSON.stringify({
        status: "active",
    }), "EX", 120); // Set expiration time to 120 seconds
};


subscriber.config("SET", "notify-keyspace-events", "Ex"); // Enable keyspace notifications for expired events

subscriber.subscribe("__keyevent@0__:expired");

/** 
 * @description-> Listens for expiration notifications from the Redis Pub/Sub channel. When a sandbox ID expires, the subscriber receives the message and logs the expired sandbox ID to the console.
 */

subscriber.on("message", async (channel, key) => {
    console.log(`Sandbox ID ${key} has expired.`);

    const sandboxId = key.split(":")[1]; // Extract the sandbox ID from the key
    await deletePod(sandboxId); // Delete the corresponding pod
    await deleteService(sandboxId); // Delete the corresponding service
});


export { redis , subscriber };