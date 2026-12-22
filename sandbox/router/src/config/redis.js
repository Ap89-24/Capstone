import Redis from "ioredis";

const redis = new Redis(process.env.REDIS_URL);

redis.on("connect", () => {
    console.log("Connected to Redis");
});

redis.on("error", (err) => {
    console.error("Redis connection error: ", err);
});


export const refreshTTL = async (sandboxId) => {
    await redis.expire(`sandbox:${sandboxId}`, 60 * 20); // Refresh expiration time to 20 minutes
};