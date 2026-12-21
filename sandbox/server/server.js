import "dotenv/config";
import app from "./src/app.js";
import connectDB from "./src/config/db.js";

const PORT = process.env.PORT || 3000;

connectDB();

app.listen(PORT, "0.0.0.0", () => {
    console.log(`Sandbox server is running on port ${PORT}`);
});