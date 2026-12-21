import { verifyToken } from "../utils.js";


export const authMiddleware = (req, res, next) => {
    const token = req.cookies?.token || req.headers['authorization']?.split(' ')[1];

    if (!token) {
        return res.status(401).json({
            message: "Authentication token is missing",
        });
    }

    const decoded = verifyToken(token);

    if (!decoded) {
        return res.status(401).json({
            message: "Invalid or expire token"
        });
    }

    req.user = decoded;
    next();
};