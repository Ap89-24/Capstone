<<<<<<< HEAD
import { server } from "./src/app.js";
=======
import app, { handleUpgrade } from "./src/app.js";
>>>>>>> dd6b15e (fix: resolve SSE streaming, agent tool routing, proxy upgrades, and k8s config issues)

const PORT = process.env.PORT || process.env.PORT_NAME || 3000;

<<<<<<< HEAD
server.listen(PORT, () => {
    console.log(`Sandbox Router Server is running on ${PORT}`)
})
=======
const server = app.listen(PORT, () => {
    console.log(`Sandbox Router Server is running on ${PORT}`);
});

server.on("upgrade", handleUpgrade);
>>>>>>> dd6b15e (fix: resolve SSE streaming, agent tool routing, proxy upgrades, and k8s config issues)
