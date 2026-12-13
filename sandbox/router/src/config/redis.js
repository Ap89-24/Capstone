import Redis from "ioredis";

const redis = new Redis(process.env.Redis_URL);

redis.on("connect", () => {
    console.log("Connected to Redis");
});

redis.on("error", (err) => {
    console.error("Redis connection error: ", err);
});


export const refreshTTL = async (sandboxId) => {
    await redis.expire(`sandbox:${sandboxId}`, 120); // Refresh expiration time to 120 seconds
};