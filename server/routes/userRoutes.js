import express from "express";
import { protect, adminOnly } from "../middleware/authMiddleware.js";
import { UserController } from "../controllers/userController.js";

const router = express.Router();

// Get user statistics (Admin only)
router.get(
  "/stats",
  protect,
  adminOnly,
  UserController.getUserStats
);

// Get all users (Admin only, with pagination)
router.get(
  "/",
  protect,
  adminOnly,
  UserController.getAllUsers
);

// Get user by ID (Admin only)
router.get(
  "/:id",
  protect,
  adminOnly,
  UserController.getUserById
);

// Block/Unblock user (Admin only)
router.put(
  "/:id/block",
  protect,
  adminOnly,
  UserController.toggleUserBlock
);

// Delete user (Admin only)
router.delete(
  "/:id",
  protect,
  adminOnly,
  UserController.deleteUser
);

export default router;