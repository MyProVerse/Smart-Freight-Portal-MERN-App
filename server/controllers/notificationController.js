import { Notification } from "../models/index.js";
import { ApiError } from "../utils/apiError.js";
import { sendResponse } from "../utils/apiResponse.js";
import { NotificationService } from "../services/notificationService.js";

export class NotificationController {
  // Get user notifications
  static async getNotifications(req, res, next) {
    try {
      const { page = 1, limit = 20, read } = req.query;
      const skip = (page - 1) * limit;

      const query = { userId: req.user._id };

      if (read !== undefined) {
        query.read = read === "true";
      }

      const notifications = await Notification.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Number.parseInt(limit));

      const total = await Notification.countDocuments(query);
      const unreadCount = await NotificationService.getUnreadCount(req.user._id);

      sendResponse(
        res,
        200,
        {
          notifications,
          unreadCount,
          pagination: {
            page: Number.parseInt(page),
            limit: Number.parseInt(limit),
            total,
            pages: Math.ceil(total / limit),
          },
        },
        "Notifications retrieved successfully"
      );
    } catch (error) {
      next(error);
    }
  }

  // Mark all notifications as read
  static async markAllAsRead(req, res, next) {
    try {
      const { read } = req.body; // Expecting { read: true }

      if (!read) {
        throw new ApiError("Request body must include read: true", 400);
      }

      await NotificationService.markAllAsRead(req.user._id);

      sendResponse(res, 200, null, "All notifications marked as read");
    } catch (error) {
      next(error);
    }
  }

  // Get unread count
  static async getUnreadCount(req, res, next) {
    try {
      const count = await NotificationService.getUnreadCount(req.user._id);

      sendResponse(res, 200, { count }, "Unread count retrieved successfully");
    } catch (error) {
      next(error);
    }
  }

  // Delete notification
  static async deleteNotification(req, res, next) {
    try {
      const { id } = req.params;

      const notification = await Notification.findOneAndDelete({
        _id: id,
        userId: req.user._id,
      });

      if (!notification) {
        throw new ApiError("Notification not found or not authorized", 404);
      }

      sendResponse(res, 200, null, "Notification deleted successfully");
    } catch (error) {
      next(error);
    }
  }

  // Send admin notification (Admin only)
  static async sendAdminNotification(req, res, next) {
    try {
      const { userIds, role, type, message, metadata } = req.body;

      let notifications = [];

      if (userIds && userIds.length > 0) {
        // Send to specific users
        notifications = await Promise.all(
          userIds.map((userId) =>
            NotificationService.createNotification({
              userId,
              type,
              message,
              role: null,
              metadata,
            })
          )
        );
      } else if (role) {
        // Send to all users of a specific role
        notifications = await NotificationService.createRoleNotification(role, {
          type,
          message,
          metadata,
        });
      } else {
        throw new ApiError("Either userIds or role must be specified", 400);
      }

      // Send real-time notifications
      const io = req.app.get("io");
      notifications.forEach((notification) => {
        io.to(`user_${notification.userId}`).emit("new_notification", notification);
      });

      sendResponse(
        res,
        201,
        {
          notifications: notifications.length,
        },
        "Notifications sent successfully"
      );
    } catch (error) {
      next(error);
    }
  }
}