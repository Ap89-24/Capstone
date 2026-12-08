import mongoose from "mongoose";

/**
 * @description : User model schema for MongoDB using Mongoose
 * @author : Your Name
 * @date : 2024-06-10
 */

const userSchema = new mongoose.Schema({
    googleId: {
        type: String,
        unique: true,
        required: true
    },
    email: {
        type: String,
        unique: true,
        required: true
    },
    name: {
        type: String,
        required: true
    },
    avatar: {
        type: String,
    },
}, { timestamps: true });

const User = mongoose.model("User", userSchema);

export default User;