import mongoose from "mongoose";
import { Vehicle, Order, VehicleStatus, OrderStatus, Driver, DriverStatus, UserRole } from "../models/index.js";
import { ApiError } from "../utils/apiError.js";
import { sendResponse } from "../utils/apiResponse.js";
import { NotificationService } from "../services/notificationService.js";
import axios from "axios";
import { vehicleSchema, driverAssignmentSchema } from "../utils/validators.js";
import { logger } from "../utils/logger.js";

export class VehicleController {
  // Create new vehicle (Carrier only)
  static async createVehicle(req, res, next) {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      // Validate input using Joi schema
      const { error, value } = vehicleSchema.validate(req.body, { abortEarly: false });
      if (error) {
        throw new ApiError(`Validation error: ${error.details.map((d) => d.message).join(", ")}`, 400);
      }

      const { licence_plate, vehicle_model, capacity, max_weight, avg_fuel_consumption, notes, current_location, maxDimensions } = value;

      // Validate maxDimensions explicitly
      if (!maxDimensions || !maxDimensions.length || !maxDimensions.width || !maxDimensions.height) {
        throw new ApiError("All maxDimensions fields (length, width, height) are required and must be positive numbers", 400);
      }

      // Validate location coordinates if provided
      if (current_location && current_location.latitude && current_location.longitude && current_location.address && current_location.place_id) {
        // Verify coordinates using Google Maps Geocoding API
        const geocodeResponse = await axios.get("https://maps.googleapis.com/maps/api/geocode/json", {
          params: {
            latlng: `${current_location.latitude},${current_location.longitude}`,
            key: process.env.GOOGLE_MAPS_API_KEY,
          },
        });

        if (geocodeResponse.data.status !== "OK") {
          throw new ApiError(`Invalid coordinates provided: ${geocodeResponse.data.error_message || "Unknown error"}`, 400);
        }

        const geocodedPlaceId = geocodeResponse.data.results[0]?.place_id;
        if (geocodedPlaceId !== current_location.place_id) {
          throw new ApiError("Place ID does not match provided coordinates", 400);
        }
      }

      const vehicleData = {
        licence_plate,
        vehicle_model,
        capacity,
        max_weight,
        avg_fuel_consumption,
        notes,
        owner: req.user._id,
        current_location,
        maxDimensions,
      };

      const vehicle = new Vehicle(vehicleData);
      await vehicle.save({ session });

      await session.commitTransaction();

      sendResponse(res, 201, { vehicle }, "Vehicle created successfully");
    } catch (error) {
      await session.abortTransaction();
      logger.error(`Error creating vehicle: ${error.message}`, { error });
      next(error);
    } finally {
      session.endSession();
    }
  }

  // Get vehicles (role-based) with real-time remaining capacity
  static async getVehicles(req, res, next) {
    try {
      const { page = 1, limit = 10, status, sortBy = "createdAt" } = req.query;
      const skip = (page - 1) * limit;

      const query = {};

      // Role-based filtering
      switch (req.user.role) {
        case UserRole.CARRIER:
          query.owner = req.user._id;
          break;
        case UserRole.ADMIN:
          // Admin can see all vehicles
          break;
        default:
          // Other roles can see available vehicles
          query.status = VehicleStatus.AVAILABLE;
      }

      if (status) {
        query.status = status;
      }

      const vehicles = await Vehicle.find(query)
        .populate("owner", "full_name email phone_number")
        .populate("currentDriver", "licence_no status user")
        .populate("current_location")
        .sort({ [sortBy]: -1 })
        .skip(skip)
        .limit(Number.parseInt(limit));

      // Calculate remaining capacity for each vehicle
      const vehiclesWithCapacity = await Promise.all(
        vehicles.map(async (vehicle) => {
          const remainingCapacity = await vehicle.remaining_capacity;
          return {
            ...vehicle.toObject(),
            remaining_capacity: remainingCapacity,
          };
        })
      );

      const total = await Vehicle.countDocuments(query);

      sendResponse(
        res,
        200,
        {
          vehicles: vehiclesWithCapacity,
          pagination: {
            page: Number.parseInt(page),
            limit: Number.parseInt(limit),
            total,
            pages: Math.ceil(total / limit),
          },
        },
        "Vehicles retrieved successfully"
      );
    } catch (error) {
      logger.error(`Error retrieving vehicles: ${error.message}`, { error });
      next(error);
    }
  }

  // Get single vehicle with real-time remaining capacity
  static async getVehicle(req, res, next) {
    try {
      const { id } = req.params;

      if (!mongoose.isValidObjectId(id)) {
        throw new ApiError("Invalid vehicle ID format", 400);
      }

      const vehicle = await Vehicle.findById(id)
        .populate("owner", "full_name email phone_number")
        .populate("currentDriver", "licence_no status user")
        .populate("current_location")
        .populate("orders");

      if (!vehicle) {
        throw new ApiError("Vehicle not found", 404);
      }

      // Check access permissions
      const hasAccess = req.user.role === UserRole.ADMIN || vehicle.owner._id.toString() === req.user._id.toString();

      if (!hasAccess && req.user.role !== UserRole.SHIPPER) {
        throw new ApiError("Access denied", 403);
      }

      // Calculate remaining capacity
      const remainingCapacity = await vehicle.remaining_capacity;

      sendResponse(
        res,
        200,
        {
          vehicle: {
            ...vehicle.toObject(),
            remaining_capacity: remainingCapacity,
          },
        },
        "Vehicle retrieved successfully"
      );
    } catch (error) {
      logger.error(`Error retrieving vehicle ${req.params.id}: ${error.message}`, { error });
      next(error);
    }
  }

  // Update vehicle (Carrier only)
  static async updateVehicle(req, res, next) {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const { id } = req.params;
      // Validate input using Joi schema
      const { error, value } = vehicleSchema.validate(req.body, { abortEarly: false, allowUnknown: true });
      if (error) {
        throw new ApiError(`Validation error: ${error.details.map((d) => d.message).join(", ")}`, 400);
      }

      const { status, current_location, maxDimensions, ...updates } = value;

      // Validate maxDimensions explicitly
      if (maxDimensions && (!maxDimensions.length || !maxDimensions.width || !maxDimensions.height)) {
        throw new ApiError("All maxDimensions fields (length, width, height) are required and must be positive numbers", 400);
      }

      if (!mongoose.isValidObjectId(id)) {
        throw new ApiError("Invalid vehicle ID format", 400);
      }

      const vehicle = await Vehicle.findById(id).session(session);
      if (!vehicle) {
        throw new ApiError("Vehicle not found", 404);
      }

      // Check ownership
      if (vehicle.owner.toString() !== req.user._id.toString()) {
        throw new ApiError("You can only update your own vehicles", 403);
      }

      // Validate status change
      if (status && status !== vehicle.status) {
        // Check for active orders
        const activeOrders = await Order.find({
          vehicle: vehicle._id,
          status: { $in: [OrderStatus.PENDING, OrderStatus.IN_PROGRESS] },
        }).session(session);

        if (activeOrders.length > 0) {
          throw new ApiError("Cannot change status of vehicle with active orders", 400);
        }

        // Check if driver is assigned
        if (vehicle.currentDriver && status !== VehicleStatus.IN_TRANSIT) {
          throw new ApiError("Cannot change status of vehicle with assigned driver unless setting to in_transit", 400);
        }

        // Validate status value
        if (!Object.values(VehicleStatus).includes(status)) {
          throw new ApiError("Invalid vehicle status", 400);
        }
      }

      // Validate location update if provided
      if (current_location && current_location.latitude && current_location.longitude && current_location.address && current_location.place_id) {
        // Verify coordinates using Google Maps Geocoding API
        const geocodeResponse = await axios.get("https://maps.googleapis.com/maps/api/geocode/json", {
          params: {
            latlng: `${current_location.latitude},${current_location.longitude}`,
            key: process.env.GOOGLE_MAPS_API_KEY,
          },
        });

        if (geocodeResponse.data.status !== "OK") {
          throw new ApiError(`Invalid coordinates provided: ${geocodeResponse.data.error_message || "Unknown error"}`, 400);
        }

        const geocodedPlaceId = geocodeResponse.data.results[0]?.place_id;
        if (geocodedPlaceId !== current_location.place_id) {
          throw new ApiError("Place ID does not match provided coordinates", 400);
        }

        vehicle.current_location = current_location;
      } else if (current_location === null) {
        vehicle.current_location = null;
      }

      // Validate capacity/max_weight changes against active orders
      if (updates.capacity || updates.max_weight) {
        const activeOrders = await Order.find({
          vehicle: vehicle._id,
          status: { $in: [OrderStatus.PENDING, OrderStatus.IN_PROGRESS] },
        }).session(session);

        const totalWeight = activeOrders.reduce((sum, order) => sum + (order.weight || 0), 0);

        if (updates.capacity && updates.capacity < totalWeight) {
          throw new ApiError("New capacity cannot be less than current order weights", 400);
        }

        if (updates.max_weight && updates.max_weight < totalWeight) {
          throw new ApiError("New max weight cannot be less than current order weights", 400);
        }
      }

      // Update vehicle
      if (status) vehicle.status = status;
      if (maxDimensions) vehicle.maxDimensions = maxDimensions;
      Object.assign(vehicle, updates);
      await vehicle.save({ session });

      // Emit real-time capacity update
      const remainingCapacity = await vehicle.remaining_capacity;
      global.io.to(`vehicle_${vehicle._id}`).emit("capacity_update", {
        vehicleId: vehicle._id,
        remaining_capacity: remainingCapacity,
      });

      await session.commitTransaction();

      sendResponse(res, 200, { vehicle, remaining_capacity: remainingCapacity }, "Vehicle updated successfully");
    } catch (error) {
      await session.abortTransaction();
      logger.error(`Error updating vehicle ${req.params.id}: ${error.message}`, { error });
      next(error);
    } finally {
      session.endSession();
    }
  }

  // Delete vehicle (Carrier only)
  static async deleteVehicle(req, res, next) {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const { id } = req.params;

      if (!mongoose.isValidObjectId(id)) {
        throw new ApiError("Invalid vehicle ID format", 400);
      }

      const vehicle = await Vehicle.findById(id).session(session);
      if (!vehicle) {
        throw new ApiError("Vehicle not found", 404);
      }

      // Check ownership
      if (vehicle.owner.toString() !== req.user._id.toString()) {
        throw new ApiError("You can only delete your own vehicles", 403);
      }

      // Check if vehicle has active orders
      const activeOrders = await Order.find({
        vehicle: vehicle._id,
        status: { $in: [OrderStatus.PENDING, OrderStatus.IN_PROGRESS] },
      }).session(session);

      if (activeOrders.length > 0) {
        throw new ApiError("Cannot delete vehicle with active orders", 400);
      }

      // Check if driver is assigned
      if (vehicle.currentDriver) {
        throw new ApiError("Cannot delete vehicle with assigned driver", 400);
      }

      await Vehicle.findByIdAndDelete(id).session(session);
      await session.commitTransaction();

      sendResponse(res, 200, null, "Vehicle deleted successfully");
    } catch (error) {
      await session.abortTransaction();
      logger.error(`Error deleting vehicle ${req.params.id}: ${error.message}`, { error });
      next(error);
    } finally {
      session.endSession();
    }
  }

  // Get available vehicles for order matching
  static async getAvailableVehicles(req, res, next) {
    try {
      const { weight } = req.query;

      if (!weight || isNaN(Number.parseFloat(weight))) {
        throw new ApiError("Valid weight is required", 400);
      }

      // Find vehicles with sufficient capacity
      const vehicles = await Vehicle.find({
        status: VehicleStatus.AVAILABLE,
        max_weight: { $gte: Number.parseFloat(weight) },
      })
        .populate("owner", "full_name phone_number")
        .populate("current_location");

      // Calculate remaining capacity for each vehicle
      const vehiclesWithCapacity = await Promise.all(
        vehicles.map(async (vehicle) => {
          const remainingCapacity = await vehicle.remaining_capacity;
          return {
            ...vehicle.toObject(),
            remaining_capacity: remainingCapacity,
          };
        })
      );

      // Sort by remaining capacity (descending)
      vehiclesWithCapacity.sort((a, b) => b.remaining_capacity - a.remaining_capacity);

      sendResponse(res, 200, { vehicles: vehiclesWithCapacity }, "Available vehicles retrieved successfully");
    } catch (error) {
      logger.error(`Error retrieving available vehicles: ${error.message}`, { error });
      next(error);
    }
  }

  // Get available drivers for a vehicle
  static async getAvailableDriversForVehicle(req, res, next) {
    try {
      const { id } = req.params;

      const vehicle = await Vehicle.findById(id)
        .populate("owner", "full_name email phone_number")
        .populate("currentDriver");

      if (!vehicle) {
        throw new ApiError("Vehicle not found", 404);
      }

      // Check ownership
      if (vehicle.owner._id.toString() !== req.user._id.toString()) {
        throw new ApiError("You can only view drivers for your own vehicles", 403);
      }

      // Get available and unassigned drivers with no active orders
      const drivers = await Driver.find({
        status: DriverStatus.AVAILABLE,
        _id: { $nin: await Vehicle.distinct("currentDriver") }, // Exclude drivers assigned to any vehicle
        orders: { $size: 0 }, // Exclude drivers with active orders
      })
        .populate("user", "full_name email phone_number profile_picture")
        .populate("current_location");

      const driversWithDetails = drivers.map((driver) => ({
        ...driver.toObject(),
        user: {
          ...driver.user.toObject(),
          profile: {
            full_name: driver.user.full_name,
            email: driver.user.email,
            phone_number: driver.user.phone_number,
            profile_picture: driver.user.profile_picture,
          },
        },
      }));

      sendResponse(res, 200, { vehicle, drivers: driversWithDetails }, "Available drivers retrieved successfully");
    } catch (error) {
      logger.error(`Error retrieving available drivers for vehicle ${req.params.id}: ${error.message}`, { error });
      next(error);
    }
  }

  // Assign driver to vehicle (Carrier only)
  static async assignDriver(req, res, next) {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const { id } = req.params;
      // Validate input using Joi schema
      const { error, value } = driverAssignmentSchema.validate(req.body, { abortEarly: false });
      if (error) {
        throw new ApiError(`Validation error: ${error.details.map((d) => d.message).join(", ")}`, 400);
      }

      const { driverId } = value;

      // Validate vehicle
      if (!mongoose.isValidObjectId(id)) {
        throw new ApiError("Invalid vehicle ID format", 400);
      }

      if (!mongoose.isValidObjectId(driverId)) {
        throw new ApiError("Invalid driver ID format", 400);
      }

      const vehicle = await Vehicle.findById(id).session(session);
      if (!vehicle) {
        throw new ApiError("Vehicle not found", 404);
      }

      // Check ownership
      if (vehicle.owner.toString() !== req.user._id.toString()) {
        throw new ApiError("You can only assign drivers to your own vehicles", 403);
      }

      // Validate vehicle status
      if (vehicle.status === VehicleStatus.IN_TRANSIT) {
        throw new ApiError("Cannot assign driver to vehicle in transit", 400);
      }

      // Validate driver
      const driver = await Driver.findById(driverId).populate("user").session(session);
      if (!driver) {
        throw new ApiError("Driver not found", 404);
      }

      if (driver.user.role !== UserRole.DRIVER) {
        throw new ApiError("User is not a driver", 400);
      }

      if (driver.status !== DriverStatus.AVAILABLE) {
        throw new ApiError("Driver is not available", 400);
      }

      // Check if driver is already assigned to another vehicle
      const existingAssignment = await Vehicle.findOne({
        currentDriver: driverId,
        _id: { $ne: id },
      }).session(session);

      if (existingAssignment) {
        throw new ApiError("Driver is already assigned to another vehicle", 400);
      }

      // Check if driver has active orders
      if (driver.orders.length > 0) {
        throw new ApiError("Driver has active orders and cannot be assigned", 400);
      }

      // Assign driver
      vehicle.currentDriver = driverId;
      vehicle.status = VehicleStatus.IN_TRANSIT;
      driver.status = DriverStatus.IN_TRANSIT;
      await vehicle.save({ session });
      await driver.save({ session });

      // Send notification
      await NotificationService.sendDriverAssignmentNotification(id, driverId);

      // Emit real-time capacity update
      const remainingCapacity = await vehicle.remaining_capacity;
      global.io.to(`vehicle_${vehicle._id}`).emit("capacity_update", {
        vehicleId: vehicle._id,
        remaining_capacity: remainingCapacity,
      });

      await session.commitTransaction();

      sendResponse(res, 200, { vehicle, driver }, "Driver assigned successfully");
    } catch (error) {
      await session.abortTransaction();
      logger.error(`Error assigning driver to vehicle ${req.params.id}: ${error.message}`, { error });
      next(error);
    } finally {
      session.endSession();
    }
  }

  // Unassign driver from vehicle (Carrier only)
  static async unassignDriver(req, res, next) {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const { id } = req.params;

      if (!mongoose.isValidObjectId(id)) {
        throw new ApiError("Invalid vehicle ID format", 400);
      }

      // Validate vehicle
      const vehicle = await Vehicle.findById(id).session(session);
      if (!vehicle) {
        throw new ApiError("Vehicle not found", 404);
      }

      // Check ownership
      if (vehicle.owner.toString() !== req.user._id.toString()) {
        throw new ApiError("You can only unassign drivers from your own vehicles", 403);
      }

      // Check if driver is assigned
      if (!vehicle.currentDriver) {
        throw new ApiError("No driver assigned to this vehicle", 400);
      }

      // Check for active orders
      const activeOrders = await Order.find({
        vehicle: vehicle._id,
        status: { $in: [OrderStatus.PENDING, OrderStatus.IN_PROGRESS] },
      }).session(session);

      if (activeOrders.length > 0) {
        throw new ApiError("Cannot unassign driver from vehicle with active orders", 400);
      }

      // Get driver
      const driver = await Driver.findById(vehicle.currentDriver).session(session);
      if (!driver) {
        throw new ApiError("Assigned driver not found", 404);
      }

      // Unassign driver
      const driverId = vehicle.currentDriver;
      vehicle.currentDriver = null;
      vehicle.status = VehicleStatus.AVAILABLE;
      driver.status = DriverStatus.AVAILABLE;
      await vehicle.save({ session });
      await driver.save({ session });

      // Send notification
      await NotificationService.sendDriverUnassignmentNotification(id, driverId);

      // Emit real-time capacity update
      const remainingCapacity = await vehicle.remaining_capacity;
      global.io.to(`vehicle_${vehicle._id}`).emit("capacity_update", {
        vehicleId: vehicle._id,
        remaining_capacity: remainingCapacity,
      });

      await session.commitTransaction();

      sendResponse(res, 200, { vehicle }, "Driver unassigned successfully");
    } catch (error) {
      await session.abortTransaction();
      logger.error(`Error unassigning driver from vehicle ${req.params.id}: ${error.message}`, { error });
      next(error);
    } finally {
      session.endSession();
    }
  }
}