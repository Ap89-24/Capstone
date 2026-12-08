import "dotenv/config";
import app from "./src/app.js";
import { connectDB } from "./config/db.js";

connectDB();

app.listen(3000, () => {
    console.log("Auth Server is running on http://localhost:3000");
})