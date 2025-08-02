import mongoose from "mongoose";
import { User, UserRole, Driver, Vehicle } from "../models/index.js";
import { ApiError } from "../utils/apiError.js";
import { sendResponse } from "../utils/apiResponse.js";
import { NotificationService } from "../services/notificationService.js";

export class UserController {
  // Get all users (Admin only, with pagination and search)
  static async getAllUsers(req, res, next) {
    try {
      const { page = 1, limit = 5, afterId, search } = req.query;

      const query = {};
      if (afterId) {
        query._id = { $gt: afterId };
      }

      // Add search functionality
      if (search && search.trim()) {
        query.$or = [
          { full_name: { $regex: search, $options: "i" } },
          { email: { $regex: search, $options: "i" } },
          { phone_number: { $regex: search, $options: "i" } },
        ];
      }

      // Count total documents matching the query
      const total = await User.countDocuments(query);

      // Fetch users with pagination and search
      const result = await User.find(query)
        .select("full_name email phone_number role isBlocked createdAt")
        .populate([
          { path: "driver", select: "licence_no status" },
          { path: "referredBy", select: "full_name email" },
        ])
        .limit(parseInt(limit))
        .skip((parseInt(page) - 1) * parseInt(limit)) // Add skip for proper pagination
        .sort({ _id: 1 })
        .lean();

      sendResponse(
        res,
        200,
        {
          users: result,
          total,
          page: parseInt(page),
          limit: parseInt(limit),
          totalPages: Math.ceil(total / parseInt(limit)),
          lastId: result.length > 0 ? result[result.length - 1]._id : null,
        },
        "Users retrieved successfully"
      );
    } catch (error) {
      next(error);
    }
  }

  // Get user by ID
  static async getUserById(req, res, next) {
    try {
      const { id } = req.params;

      if (!mongoose.isValidObjectId(id)) {
        throw new ApiError("Invalid user ID", 400);
      }

      const user = await User.findById(id)
        .select("full_name email phone_number role isBlocked createdAt")
        .populate("driver", "licence_no status")
        .populate("referredBy", " Feed full_name email");

      if (!user) {
        throw new ApiError("User not found", 404);
      }

      sendResponse(res, 200, { user }, "User retrieved successfully");
    } catch (error) {
      next(error);
    }
  }

  // Block/Unblock user (Admin only)
  static async toggleUserBlock(req, res, next) {
    try {
      const { id } = req.params;
      const { isBlocked } = req.body;

      if (!mongoose.isValidObjectId(id)) {
        throw new ApiError("Invalid user ID", 400);
      }

      const user = await User.findByIdAndUpdate(
        id,
        { isBlocked },
        { new: true }
      ).select("full_name email phone_number role isBlocked");

      if (!user) {
        throw new ApiError("User not found", 404);
      }

      // Create notification
      await NotificationService.createNotification({
        userId: user._id,
        type: isBlocked ? "account_suspension" : "account_reactivation",
        message: isBlocked
          ? "Your account has been suspended. Please contact support."
          : "Your account has been reactivated.",
        role: user.role,
      });

      // Emit real-time notification
      const io = req.app.get("io");
      if (io) {
        io.to(`user_${user._id}`).emit("account_status_change", {
          isBlocked,
          message: isBlocked ? "Account suspended" : "Account reactivated",
        });
      }

      sendResponse(res, 200, { user }, `User ${isBlocked ? "blocked" : "unblocked"} successfully`);
    } catch (error) {
      next(error);
    }
  }

  // Delete user (Admin only)
  static async deleteUser(req, res, next) {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const { id } = req.params;

      if (!mongoose.isValidObjectId(id)) {
        throw new ApiError("Invalid user ID", 400);
      }

      const user = await User.findById(id).session(session);
      if (!user) {
        throw new ApiError("User not found", 404);
      }

      // Check if user has active orders or vehicles
      if (user.role === UserRole.CARRIER) {
        const activeVehicles = await Vehicle.countDocuments({
          owner: id,
          status: { $ne: "maintenance" },
        }).session(session);

        if (activeVehicles > 0) {
          throw new ApiError("Cannot delete user with active vehicles", 400);
        }
      }

      // Delete associated driver record if exists
      if (user.driver) {
        await Driver.findByIdAndDelete(user.driver).session(session);
      }

      await User.findByIdAndDelete(id).session(session);

      await session.commitTransaction();
      session.endSession();

      sendResponse(res, 200, null, "User deleted successfully");
    } catch (error) {
      await session.abortTransaction();
      session.endSession();
      next(error);
    }
  }

  // Get user statistics (Admin only)
  static async getUserStats(req, res, next) {
    try {
      const stats = await User.aggregate([
        {
          $group: {
            _id: "$role",
            count: { $sum: 1 },
            blocked: {
              $sum: { $cond: [{ $eq: ["$isBlocked", true] }, 1, 0] },
            },
          },
        },
      ]);

      const totalUsers = await User.countDocuments();
      const totalBlocked = await User.countDocuments({ isBlocked: true });

      sendResponse(
        res,
        200,
        {
          totalUsers,
          totalBlocked,
          roleStats: stats,
        },
        "User statistics retrieved successfully"
      );
    } catch (error) {
      next(error);
    }
  }
}