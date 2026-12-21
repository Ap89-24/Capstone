import { Router } from "express";
import passport from "passport";
import User from "../models/user.model.js";
import jwt from "jsonwebtoken";
import { sendAuthNotification } from "../config/mq.js";

const authRouter = Router();

/**
 * @description : Initiates Google OAuth 2.0 authentication using Passport.js.
 * Requests access to the user's Google profile and email.
 * Redirects the user to Google's authentication page.
 */

authRouter.get("/google", passport.authenticate("google", {
    session: false,
    scope: ["profile", "email"]
}));

/**
 * @description : Handles Google OAuth callback after successful authentication.
 * Retrieves the user's Google profile and checks whether the user already exists in MongoDB.
 * Creates a new user if no existing account is found.
 * Generates a JWT token with a 1-hour expiration and stores it in an HTTP-only cookie.
 * Redirects the authenticated user to the home page.
 * Redirects to the login page if authentication or user creation fails.
 */

authRouter.get("/google/callback", passport.authenticate("google", {
    session: false,
    failureRedirect: "/"
}), async (req, res) => {
    
    try {
        const { id, displayName, emails, photos } = req.user;
        let user = await User.findOne({ googleId: id });

        if (!user) {
            user = new User({
                googleId: id,
                email: emails[0].value,
                name: displayName,
                avatar: photos[0].value,
            });
            await user.save();
        }

        await sendAuthNotification({
            userId: user._id,
            action: "google_login",
            timestamp: new Date(),
            email: emails[0].value,
        });

        // Generate jwt token...
        const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: "1h" });
        
        //Set token in cookies...
        res.cookie("token", token, { httpOnly: true });
        res.redirect("http://localhost:5173");
    } catch (error) {
        console.error("Error during google authentication", error);
        res.redirect("/");
    }
});

export default authRouter;