import express from "express";
import { NotificationController } from "../controllers/notificationController.js";
import { protect, adminOnly } from "../middleware/authMiddleware.js";
import { validateRequest } from "../middleware/validateRequest.js";
import { notificationReadSchema } from "../utils/validators.js";

const router = express.Router();

// Middleware to enforce JSON content type
const enforceJsonContentType = (req, res, next) => {
  const contentType = req.get("Content-Type");
  if (req.method !== "GET" && (!contentType || !contentType.includes("application/json"))) {
    return res.status(415).json({
      success: false,
      message: "Content-Type must be application/json",
    });
  }
  next();
};

// All routes require authentication
router.use(protect);

// Apply enforceJsonContentType to routes that expect a body
router.use(["/mark-all-read"], enforceJsonContentType);

// User notification routes
router.get("/", NotificationController.getNotifications);
router.get("/unread-count", NotificationController.getUnreadCount);
router.patch("/mark-all-read", validateRequest(notificationReadSchema), NotificationController.markAllAsRead);
router.delete("/:id", NotificationController.deleteNotification);

// Admin routes
router.post("/send", adminOnly, NotificationController.sendAdminNotification);

export default router;