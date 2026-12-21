import jwt from "jsonwebtoken";


export const verifyToken = (token) => {
    try {
        return jwt.verify(token, process.env.JWT_SECRET);
    } catch (error) {
        console.error("Error in verifying JWT", error);
        return null;
    }
};