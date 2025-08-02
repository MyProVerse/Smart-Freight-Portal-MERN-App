import mongoose from "mongoose";
import { User, Order, Payment, Referral, Notification, Driver, Vehicle, Location, UserRole } from "../models/index.js";
import { ApiError } from "../utils/apiError.js";
import { sendResponse } from "../utils/apiResponse.js";
import { logger } from "../utils/logger.js";
import { sanitizeOutput } from "../utils/sanitizeOutput.js";

export class DashboardController {
  static async getDashboardData(req, res, next) {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const { user } = req;
      const { page = 1, limit = 5 } = req.query;
      const skip = (page - 1) * limit;
      let dashboardData = {};

      // Common aggregation for order status counts
      const orderStatusAggregation = (match) => [
        { $match: match },
        {
          $group: {
            _id: "$status",
            count: { $sum: 1 },
          },
        },
        {
          $project: {
            status: "$_id",
            count: 1,
            _id: 0,
          },
        },
      ];

      switch (user.role) {
        case UserRole.ADMIN: {
          // Users by role
          const usersByRole = await User.aggregate([
            {
              $group: {
                _id: "$role",
                count: { $sum: 1 },
              },
            },
            {
              $project: {
                role: "$_id",
                count: 1,
                _id: 0,
              },
            },
          ]).session(session);

          // Orders by status
          const ordersByStatus = await Order.aggregate(orderStatusAggregation({})).session(session);

          // Revenue trends (last 30 days)
          const revenueTrends = await Payment.aggregate([
            {
              $match: {
                status: "succeeded",
                createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
              },
            },
            {
              $group: {
                _id: {
                  $dateToString: { format: "%Y-%m-%d", date: "$createdAt" },
                },
                total: { $sum: "$amount" },
              },
            },
            {
              $sort: { _id: 1 },
            },
            {
              $project: {
                date: "$_id",
                total: 1,
                _id: 0,
              },
            },
          ]).session(session);

          // Active drivers and vehicles
          const activeDrivers = await Driver.countDocuments({ status: "in_transit" }).session(session);
          const activeVehicles = await Vehicle.countDocuments({ status: "in_transit" }).session(session);

          // Referral stats
          const referralStats = await Referral.aggregate([
            {
              $group: {
                _id: "$status",
                count: { $sum: 1 },
              },
            },
            {
              $project: {
                status: "$_id",
                count: 1,
                _id: 0,
              },
            },
          ]).session(session);

          // Recent notifications
          const recentNotifications = await Notification.find({ read: false })
            .sort({ createdAt: -1 })
            .limit(limit)
            .skip(skip)
            .select("userId type message read metadata createdAt")
            .populate({
              path: "userId",
              select: "full_name email",
            })
            .lean()
            .session(session);

          // Convert createdAt to ISO string
          recentNotifications.forEach((notification) => {
            if (notification.createdAt) {
              notification.createdAt = new Date(notification.createdAt).toISOString();
            }
          });

          dashboardData = {
            usersByRole,
            ordersByStatus,
            revenueTrends,
            activeDrivers,
            activeVehicles,
            referralStats,
            recentNotifications: sanitizeOutput(recentNotifications),
          };
          break;
        }

        case UserRole.SHIPPER: {
          // Orders by status
          const ordersByStatus = await Order.aggregate(
            orderStatusAggregation({ shipper: user._id })
          ).session(session);

          // Total spending
          const totalSpending = await Payment.aggregate([
            {
              $lookup: {
                from: "orders",
                localField: "order",
                foreignField: "_id",
                as: "order",
              },
            },
            { $unwind: "$order" },
            {
              $match: {
                "order.shipper": user._id,
                status: "succeeded",
              },
            },
            {
              $group: {
                _id: null,
                total: { $sum: "$amount" },
              },
            },
            {
              $project: {
                total: 1,
                _id: 0,
              },
            },
          ]).session(session);

          // Recent orders
          const recentOrders = await Order.find({ shipper: user._id, _id: { $exists: true } })
            .sort({ createdAt: -1 })
            .limit(limit)
            .skip(skip)
            .select("pickup_location dropoff_location driver vehicle status createdAt")
            .populate([
              {
                path: "pickup_location",
                select: "address latitude longitude",
              },
              {
                path: "dropoff_location",
                select: "address latitude",
              },
              {
                path: "driver",
                select: "licence_no status",
              },
              {
                path: "vehicle",
                select: "licence_plate vehicle_model",
              },
            ])
            .lean()
            .session(session);

          // Convert _id and createdAt to string
          recentOrders.forEach((order) => {
            if (order._id && typeof order._id !== "string") {
              order._id = order._id.toString();
            }
            if (order.createdAt) {
              order.createdAt = new Date(order.createdAt).toISOString();
            }
            if (order.driver && order.driver._id && typeof order.driver._id !== "string") {
              order.driver._id = order.driver._id.toString();
            }
            if (order.vehicle && order.vehicle._id && typeof order.vehicle._id !== "string") {
              order.vehicle._id = order.vehicle._id.toString();
            }
            if (order.pickup_location && order.pickup_location._id && typeof order.pickup_location._id !== "string") {
              order.pickup_location._id = order.pickup_location._id.toString();
            }
            if (order.dropoff_location && order.dropoff_location._id && typeof order.dropoff_location._id !== "string") {
              order.dropoff_location._id = order.dropoff_location._id.toString();
            }
          });

          // Unread notifications
          const unreadNotifications = await Notification.find({ userId: user._id, read: false })
            .sort({ createdAt: -1 })
            .limit(limit)
            .skip(skip)
            .select("type message read metadata createdAt")
            .lean()
            .session(session);

          // Convert createdAt to ISO string
          unreadNotifications.forEach((notification) => {
            if (notification.createdAt) {
              notification.createdAt = new Date(notification.createdAt).toISOString();
            }
          });

          dashboardData = {
            ordersByStatus,
            totalSpending: totalSpending[0]?.total || 0,
            recentOrders: sanitizeOutput(recentOrders),
            unreadNotifications: sanitizeOutput(unreadNotifications),
            xpPoints: user.xpPoints,
          };
          break;
        }

        case UserRole.CARRIER: {
          // Orders by status
          const vehicleIds = await Vehicle.find({ owner: user._id }).distinct("_id").session(session);
          const ordersByStatus = await Order.aggregate(
            orderStatusAggregation({ vehicle: { $in: vehicleIds } })
          ).session(session);

          // Driver utilization
          const driverUtilization = await Driver.aggregate([
            {
              $match: { user: user._id },
            },
            {
              $group: {
                _id: "$status",
                count: { $sum: 1 },
              },
            },
            {
              $project: {
                status: "$_id",
                count: 1,
                _id: 0,
              },
            },
          ]).session(session);

          // Revenue
          const revenue = await Payment.aggregate([
            {
              $lookup: {
                from: "orders",
                localField: "order",
                foreignField: "_id",
                as: "order",
              },
            },
            { $unwind: "$order" },
            {
              $match: {
                "order.vehicle": { $in: vehicleIds },
                status: "succeeded",
              },
            },
            {
              $group: {
                _id: null,
                total: { $sum: "$amount" },
              },
            },
            {
              $project: {
                total: 1,
                _id: 0,
              },
            },
          ]).session(session);

          // Recent orders
          const recentOrders = await Order.find({ vehicle: { $in: vehicleIds }, _id: { $exists: true } })
            .sort({ createdAt: -1 })
            .limit(limit)
            .skip(skip)
            .select("pickup_location dropoff_location driver vehicle status createdAt")
            .populate([
              {
                path: "pickup_location",
                select: "address latitude longitude",
              },
              {
                path: "dropoff_location",
                select: "address latitude longitude",
              },
              {
                path: "driver",
                select: "licence_no status",
              },
              {
                path: "vehicle",
                select: "licence_plate vehicle_model",
              },
            ])
            .lean()
            .session(session);

          // Convert _id and createdAt to string
          recentOrders.forEach((order) => {
            if (order._id && typeof order._id !== "string") {
              order._id = order._id.toString();
            }
            if (order.createdAt) {
              order.createdAt = new Date(order.createdAt).toISOString();
            }
            if (order.driver && order.driver._id && typeof order.driver._id !== "string") {
              order.driver._id = order.driver._id.toString();
            }
            if (order.vehicle && order.vehicle._id && typeof order.vehicle._id !== "string") {
              order.vehicle._id = order.vehicle._id.toString();
            }
            if (order.pickup_location && order.pickup_location._id && typeof order.pickup_location._id !== "string") {
              order.pickup_location._id = order.pickup_location._id.toString();
            }
            if (order.dropoff_location && order.dropoff_location._id && typeof order.dropoff_location._id !== "string") {
              order.dropoff_location._id = order.dropoff_location._id.toString();
            }
          });

          // Unread notifications
          const unreadNotifications = await Notification.find({ userId: user._id, read: false })
            .sort({ createdAt: -1 })
            .limit(limit)
            .skip(skip)
            .select("type message read metadata createdAt")
            .lean()
            .session(session);

          // Convert createdAt to ISO string
          unreadNotifications.forEach((notification) => {
            if (notification.createdAt) {
              notification.createdAt = new Date(notification.createdAt).toISOString();
            }
          });

          dashboardData = {
            ordersByStatus,
            driverUtilization,
            revenue: revenue[0]?.total || 0,
            recentOrders: sanitizeOutput(recentOrders),
            unreadNotifications: sanitizeOutput(unreadNotifications),
          };
          break;
        }

        case UserRole.DRIVER: {
          // Orders by status
          const ordersByStatus = await Order.aggregate(
            orderStatusAggregation({ driver: user.driver })
          ).session(session);

          // Current order
          const currentOrder = await Order.findOne({
            driver: user.driver,
            status: "in_progress",
            _id: { $exists: true },
          })
            .select("pickup_location dropoff_location vehicle status createdAt")
            .populate([
              {
                path: "pickup_location",
                select: "address latitude longitude",
              },
              {
                path: "dropoff_location",
                select: "address latitude longitude",
              },
              {
                path: "vehicle",
                select: "licence_plate vehicle_model",
              },
            ])
            .lean()
            .session(session);

          // Convert _id and createdAt to string for currentOrder
          if (currentOrder) {
            if (currentOrder._id && typeof currentOrder._id !== "string") {
              currentOrder._id = currentOrder._id.toString();
            }
            if (currentOrder.createdAt) {
              currentOrder.createdAt = new Date(currentOrder.createdAt).toISOString();
            }
            if (currentOrder.vehicle && currentOrder.vehicle._id && typeof currentOrder.vehicle._id !== "string") {
              currentOrder.vehicle._id = currentOrder.vehicle._id.toString();
            }
            if (
              currentOrder.pickup_location &&
              currentOrder.pickup_location._id &&
              typeof currentOrder.pickup_location._id !== "string"
            ) {
              currentOrder.pickup_location._id = currentOrder.pickup_location._id.toString();
            }
            if (
              currentOrder.dropoff_location &&
              currentOrder.dropoff_location._id &&
              typeof currentOrder.dropoff_location._id !== "string"
            ) {
              currentOrder.dropoff_location._id = currentOrder.dropoff_location._id.toString();
            }
          }

          // Distance traveled
          const distanceTraveled = await Order.aggregate([
            {
              $match: {
                driver: user.driver,
                status: "completed",
              },
            },
            {
              $lookup: {
                from: "routes",
                localField: "route",
                foreignField: "_id",
                as: "route",
              },
            },
            { $unwind: "$route" },
            {
              $group: {
                _id: null,
                totalDistance: { $sum: "$route.distance" },
              },
            },
            {
              $project: {
                totalDistance: 1,
                _id: 0,
              },
            },
          ]).session(session);

          // Unread notifications
          const unreadNotifications = await Notification.find({ userId: user._id, read: false })
            .sort({ createdAt: -1 })
            .limit(limit)
            .skip(skip)
            .select("type message read metadata createdAt")
            .lean()
            .session(session);

          // Convert createdAt to ISO string
          unreadNotifications.forEach((notification) => {
            if (notification.createdAt) {
              notification.createdAt = new Date(notification.createdAt).toISOString();
            }
          });

          // Recent locations
          const recentLocations = await Driver.findById(user.driver)
            .select("location_history")
            .populate({
              path: "location_history.location",
              select: "address latitude longitude",
            })
            .slice("location_history", [skip, limit])
            .lean()
            .session(session);

          // Convert _id and timestamp in recentLocations
          if (recentLocations && recentLocations.location_history) {
            recentLocations.location_history.forEach((history) => {
              if (history.location && history.location._id && typeof history.location._id !== "string") {
                history.location._id = history.location._id.toString();
              }
              if (history.timestamp) {
                history.timestamp = new Date(history.timestamp).toISOString();
              }
            });
          }

          dashboardData = {
            ordersByStatus,
            currentOrder: currentOrder ? sanitizeOutput(currentOrder) : null,
            distanceTraveled: distanceTraveled[0]?.totalDistance || 0,
            unreadNotifications: sanitizeOutput(unreadNotifications),
            recentLocations: sanitizeOutput(recentLocations?.location_history || []),
          };
          break;
        }

        case UserRole.CUSTOMER: {
          // Orders by status
          const ordersByStatus = await Order.aggregate(
            orderStatusAggregation({ customer: user._id })
          ).session(session);

          // Recent orders
          const recentOrders = await Order.find({ customer: user._id, _id: { $exists: true } })
            .sort({ createdAt: -1 })
            .limit(limit)
            .skip(skip)
            .select("pickup_location dropoff_location driver vehicle status createdAt")
            .populate([
              {
                path: "pickup_location",
                select: "address latitude longitude",
              },
              {
                path: "dropoff_location",
                select: "address latitude longitude",
              },
              {
                path: "driver",
                select: "licence_no status",
              },
              {
                path: "vehicle",
                select: "licence_plate vehicle_model",
              },
            ])
            .lean()
            .session(session);

          // Convert _id and createdAt to string
          recentOrders.forEach((order) => {
            if (order._id && typeof order._id !== "string") {
              order._id = order._id.toString();
            }
            if (order.createdAt) {
              order.createdAt = new Date(order.createdAt).toISOString();
            }
            if (order.driver && order.driver._id && typeof order.driver._id !== "string") {
              order.driver._id = order.driver._id.toString();
            }
            if (order.vehicle && order.vehicle._id && typeof order.vehicle._id !== "string") {
              order.vehicle._id = order.vehicle._id.toString();
            }
            if (order.pickup_location && order.pickup_location._id && typeof order.pickup_location._id !== "string") {
              order.pickup_location._id = order.pickup_location._id.toString();
            }
            if (order.dropoff_location && order.dropoff_location._id && typeof order.dropoff_location._id !== "string") {
              order.dropoff_location._id = order.dropoff_location._id.toString();
            }
          });

          // Pending confirmations
          const pendingConfirmations = await Order.countDocuments({
            customer: user._id,
            deliveryConfirmed: false,
            status: "completed",
          }).session(session);

          // Unread notifications
          const unreadNotifications = await Notification.find({ userId: user._id, read: false })
            .sort({ createdAt: -1 })
            .limit(limit)
            .skip(skip)
            .select("type message read metadata createdAt")
            .lean()
            .session(session);

          // Convert createdAt to ISO string
          unreadNotifications.forEach((notification) => {
            if (notification.createdAt) {
              notification.createdAt = new Date(notification.createdAt).toISOString();
            }
          });

          dashboardData = {
            ordersByStatus,
            recentOrders: sanitizeOutput(recentOrders),
            pendingConfirmations,
            unreadNotifications: sanitizeOutput(unreadNotifications),
          };
          break;
        }

        default:
          throw new ApiError("Invalid user role", 403);
      }

      await session.commitTransaction();

      // Set no-cache headers
      res.set("Cache-Control", "no-store");

      sendResponse(res, 200, dashboardData, "Dashboard data retrieved successfully");
    } catch (error) {
      await session.abortTransaction();
      logger.error(`Dashboard data error: ${error.message}`, { stack: error.stack });
      next(error);
    } finally {
      session.endSession();
    }
  }
}

