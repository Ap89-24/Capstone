import "dotenv/config";
import express from "express";
import morgan from "morgan";
import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import cookies from "cookie-parser";
import authRouter from "../routes/auth.route.js";


const app = express();
app.use(morgan("combined"));
app.use(cookies());
app.use(passport.initialize());

/**
 * @description : Configure Passport.js with Google OAuth strategy...
 */

passport.use(
    new GoogleStrategy({
        clientID: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        callbackURL: "http://localhost:5173/api/auth/google/callback",
    },
        (accessToken, refreshToken, profile, done) => {
            return done(null, profile);
        })
);


app.get("/api/status/healthz", (req, res) => {
    res.status(200).json({ status: "ok" });
});

app.get("/api/status/readyz", (req, res) => {
    res.status(200).json({ status: "ready" });
});


app.use("/api/auth", authRouter);

export default app;