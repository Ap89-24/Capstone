import express from "express";
import morgan from "morgan";

const app = express();

app.use(morgan("combined"));


app.get("/", (req, res) => {
    res.send("Hello from Notification Service!");
});


export default app;

