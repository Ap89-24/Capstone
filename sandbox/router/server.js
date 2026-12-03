import app, { handleUpgrade } from "./src/app.js";

const PORT = process.env.PORT || process.env.PORT_NAME || 3000;

const server = app.listen(PORT, () => {
    console.log(`Sandbox Router Server is running on ${PORT}`);
});

server.on("upgrade", handleUpgrade);

