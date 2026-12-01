import { server } from "./src/app.js";

const PORT = process.env.PORT_NAME || 3000

server.listen(PORT, () => {
    console.log(`Sandbox Router Server is running on ${PORT}`)
})