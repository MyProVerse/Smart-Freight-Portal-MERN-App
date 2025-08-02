import express from "express";
import { AuthController } from "../controllers/authController.js";
import { protect, protectReset } from "../middleware/authMiddleware.js";
import { authRateLimit } from "../middleware/rateLimitMiddleware.js";

const router = express.Router();

// Public routes
router.post("/send-otp", authRateLimit, AuthController.sendRegistrationOTP);
router.post("/verify-otp", AuthController.verifyRegistrationOTP);
router.post("/login", AuthController.login);
router.post("/send-reset-otp", authRateLimit, AuthController.sendPasswordResetOTP);
router.post("/verify-reset-otp", AuthController.verifyPasswordResetOTP);
router.post("/reset-password", protectReset, AuthController.resetPassword);

// Protected routes
router.use(protect);
router.post("/logout", AuthController.logout);
router.get("/me", AuthController.getMe);

export default router;