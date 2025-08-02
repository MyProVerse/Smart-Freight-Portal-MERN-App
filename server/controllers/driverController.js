import mongoose from "mongoose";
import { Driver, DriverTour, Order, UserRole, DriverStatus } from "../models/index.js";
import { ApiError } from "../utils/apiError.js";
import { sendResponse } from "../utils/apiResponse.js";
import { NotificationService } from "../services/notificationService.js";
import { TrackingService } from "../services/trackingService.js";
import { logger } from "../utils/logger.js";
import { GeoService } from "../services/geoService.js";

export class DriverController {
  // Get driver details
  static async getDriver(req, res, next) {
    try {
      const id = req.params.id || req.user.driver;

      if (!mongoose.isValidObjectId(id)) {
        throw new ApiError("Invalid driver ID format", 400);
      }

      const driver = await Driver.findById(id)
        .populate("user", "full_name email phone_number profile_picture")
        .populate("current_location")
        .populate("activeTour")
        .populate({
          path: "orders",
          populate: ["pickup_location", "dropoff_location"],
        });

      if (!driver) {
        throw new ApiError("Driver not found", 404);
      }

      // Check access permissions
      const hasAccess =
        req.user.role === UserRole.ADMIN ||
        (req.user.role === UserRole.DRIVER && driver.user._id.toString() === req.user._id.toString()) ||
        (req.user.role === UserRole.CARRIER && driver.orders.some((order) => order.vehicle?.owner?.toString() === req.user._id.toString()));

      if (!hasAccess) {
        throw new ApiError("Access denied", 403);
      }

      sendResponse(res, 200, { driver }, "Driver retrieved successfully");
    } catch (error) {
      logger.error(`Error retrieving driver ${req.params.id}: ${error.message}`, { error });
      next(error);
    }
  }

  // Update driver status
  static async updateDriverStatus(req, res, next) {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const { id } = req.params;
      const { status } = req.body;

      if (!mongoose.isValidObjectId(id)) {
        throw new ApiError("Invalid driver ID format", 400);
      }

      if (!Object.values(DriverStatus).includes(status)) {
        throw new ApiError("Invalid driver status", 400);
      }

      const driver = await Driver.findById(id).session(session);
      if (!driver) {
        throw new ApiError("Driver not found", 404);
      }

      // Check ownership
      if (driver.user.toString() !== req.user._id.toString() && req.user.role !== UserRole.ADMIN) {
        throw new ApiError("You can only update your own status", 403);
      }

      // Validate status change
      if (status === DriverStatus.IN_TRANSIT && !driver.activeTour) {
        throw new ApiError("Cannot set status to IN_TRANSIT without an active tour", 400);
      }

      if (status === DriverStatus.AVAILABLE) {
        const activeOrders = await Order.find({
          driver: id,
          status: { $in: ["in_progress", "picked_up"] },
        }).session(session);

        if (activeOrders.length > 0) {
          throw new ApiError("Cannot set status to AVAILABLE with active orders", 400);
        }
      }

      driver.status = status;
      await driver.save({ session });

      global.io.to(`driver_${driver._id}`).emit("driver_status_changed", {
        driverId: driver._id,
        status,
        timestamp: new Date(),
      });

      await NotificationService.sendDriverStatusUpdateNotification(driver, status);

      await session.commitTransaction();

      sendResponse(res, 200, { driver }, "Driver status updated successfully");
    } catch (error) {
      await session.abortTransaction();
      logger.error(`Error updating driver status ${req.params.id}: ${error.message}`, { error });
      next(error);
    } finally {
      session.endSession();
    }
  }

  // Get driver's active tour
  static async getActiveTour(req, res, next) {
    try {
      const { id } = req.params;

      if (!mongoose.isValidObjectId(id)) {
        throw new ApiError("Invalid driver ID format", 400);
      }

      const driver = await Driver.findById(id).populate({
        path: "activeTour",
        populate: [
          { path: "orders", populate: ["pickup_location", "dropoff_location"] },
          { path: "vehicle" },
          { path: "waypoints.location" },
        ],
      });

      if (!driver) {
        throw new ApiError("Driver not found", 404);
      }

      // Check access permissions
      const hasAccess =
        req.user.role === UserRole.ADMIN ||
        (req.user.role === UserRole.DRIVER && driver.user._id.toString() === req.user._id.toString()) ||
        (req.user.role === UserRole.CARRIER && driver.activeTour?.vehicle?.owner?.toString() === req.user._id.toString());

      if (!hasAccess) {
        throw new ApiError("Access denied", 403);
      }

      if (!driver.activeTour) {
        return sendResponse(res, 200, { tour: null }, "No active tour found");
      }

      const tour = {
        ...driver.activeTour.toObject(),
        waypoints: driver.activeTour.waypoints.map((wp) => ({
          orderId: wp.orderId.toString(),
          type: wp.type,
          sequence: wp.sequence,
          completed: wp.completed,
          estimatedArrival: wp.estimatedArrival,
          actualArrival: wp.actualArrival,
          location: {
            latitude: wp.location.latitude,
            longitude: wp.location.longitude,
            address: wp.location.address,
          },
        })),
      };

      sendResponse(res, 200, { tour }, "Active tour retrieved successfully");
    } catch (error) {
      logger.error(`Error retrieving active tour for driver ${req.params.id}: ${error.message}`, { error });
      next(error);
    }
  }

  // Get driver's location history
  static async getLocationHistory(req, res, next) {
    try {
      const { id } = req.params;
      const { timeRange = 24 } = req.query; // Default to last 24 hours

      if (!mongoose.isValidObjectId(id)) {
        throw new ApiError("Invalid driver ID format", 400);
      }

      const driver = await Driver.findById(id)
        .populate("user")
        .populate({
          path: "location_history.location",
          select: "latitude longitude address place_id",
        });

      if (!driver) {
        throw new ApiError("Driver not found", 404);
      }

      // Check access permissions
      const hasAccess =
        req.user.role === UserRole.ADMIN ||
        req.user.role === UserRole.CARRIER ||
        (req.user.role === UserRole.DRIVER && driver.user._id.toString() === req.user._id.toString());

      if (!hasAccess) {
        throw new ApiError("You do not have permission to view this driver's location history", 403);
      }

      // Validate and parse timeRange
      const parsedTimeRange = parseInt(timeRange);
      if (isNaN(parsedTimeRange) || parsedTimeRange <= 0) {
        throw new ApiError("Invalid time range. Must be a positive number", 400);
      }

      // Filter location history based on time range
      const cutoffTime = new Date(Date.now() - parsedTimeRange * 60 * 60 * 1000);
      const filteredHistory = (driver.location_history || [])
        .filter((entry) => {
          if (!entry || !entry.location || !entry.timestamp) return false;
          return new Date(entry.timestamp) > cutoffTime;
        })
        .map((entry) => ({
          timestamp: entry.timestamp,
          location: {
            latitude: entry.location.latitude,
            longitude: entry.location.longitude,
            address: entry.location.address || "Address not available",
          },
        }));

      sendResponse(res, 200, { history: filteredHistory }, "Location history retrieved successfully");
    } catch (error) {
      logger.error(`Error retrieving location history for driver ${req.params.id}: ${error.message}`, { error });
      next(error);
    }
  }

  // Share driver location
  static async shareLocation(req, res, next) {
    try {
      const { id } = req.params;
      const { location } = req.body;

      if (!mongoose.isValidObjectId(id)) {
        throw new ApiError("Invalid driver ID format", 400);
      }

      const driver = await Driver.findById(id);
      if (!driver) {
        throw new ApiError("Driver not found", 404);
      }

      // Check ownership
      if (driver.user.toString() !== req.user._id.toString() && req.user.role !== UserRole.ADMIN) {
        throw new ApiError("You can only share your own location", 403);
      }

      if (!location || !location.latitude || !location.longitude) {
        throw new ApiError("Valid location coordinates are required", 400);
      }

      // Reverse geocode to ensure placeId is obtained
      const addressData = await GeoService.reverseGeocode(location.latitude, location.longitude);
      if (!addressData.placeId) {
        throw new ApiError("Failed to obtain placeId from coordinates", 400);
      }

      // Update driver location
      const updatedLocation = await TrackingService.updateDriverLocation(id, {
        latitude: location.latitude,
        longitude: location.longitude,
        accuracy: location.accuracy,
        timestamp: location.timestamp || new Date().toISOString(),
      });

      // Start automatic location sharing
      await TrackingService.startLocationSharing(id);

      logger.info(`Location shared for driver ${id} at placeId ${addressData.placeId}`);
      sendResponse(res, 200, { location: updatedLocation }, "Location shared and automatic updates started");
    } catch (error) {
      logger.error(`Error sharing location for driver ${req.params.id}: ${error.message}`, { error });
      next(error);
    }
  }

  // Stop location sharing
  static async stopLocationSharing(req, res, next) {
    try {
      const { id } = req.params;

      if (!mongoose.isValidObjectId(id)) {
        throw new ApiError("Invalid driver ID format", 400);
      }

      const driver = await Driver.findById(id);
      if (!driver) {
        throw new ApiError("Driver not found", 404);
      }

      // Check ownership
      if (driver.user.toString() !== req.user._id.toString() && req.user.role !== UserRole.ADMIN) {
        throw new ApiError("You can only stop your own location sharing", 403);
      }

      const result = await TrackingService.stopLocationSharing(id);

      logger.info(`Location sharing stopped for driver ${id}`);
      sendResponse(res, 200, result, "Location sharing stopped successfully");
    } catch (error) {
      logger.error(`Error stopping location sharing for driver ${req.params.id}: ${error.message}`, { error });
      next(error);
    }
  }
}