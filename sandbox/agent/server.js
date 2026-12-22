import http from "node:http";
import app from "./src/app.js";

const httpServer = http.createServer(app);

const PORT = process.env.PORT || process.env.PORT_NAME || 3000;

httpServer.listen(PORT, () => {
    console.log(`Sandbox Agent Server is running on ${PORT}`)
});