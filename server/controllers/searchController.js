import mongoose from "mongoose";
import { User, Order, Vehicle, Driver, Payment, Route, Document, Notification, UserRole } from "../models/index.js";
import { ApiError } from "../utils/apiError.js";
import { sendResponse } from "../utils/apiResponse.js";

export class SearchController {
  // Valid search types
  static validSearchTypes = [
    "users",
    "orders",
    "vehicles",
    "drivers",
    "payments",
    "routes",
    "documents",
    "notifications",
  ];

  // Global search across multiple models (REST and WebSocket)
  static async globalSearch(req, res, next, socket = null) {
    try {
      const { q: searchTerm, page = 1, limit = 10, type, role, status } = req.query;
      const user = req.user;
      const searchResults = {
        users: [],
        orders: [],
        vehicles: [],
        drivers: [],
        payments: [],
        routes: [],
        documents: [],
        notifications: [],
      };
      const pageNum = parseInt(page);
      const limitNum = parseInt(limit);
      const skip = (pageNum - 1) * limitNum;

      // Enhanced search term validation
      if (!searchTerm || searchTerm.trim().length < 2) {
        throw new ApiError("Search term must be at least 2 characters", 400);
      }
      const sanitizedTerm = searchTerm.trim();

      // Validate search type
      if (type && !SearchController.validSearchTypes.includes(type)) {
        throw new ApiError("Invalid search type", 400);
      }

      // Admin: Search all data
      if (user.role === UserRole.ADMIN && (!type || type === "users")) {
        const userFilters = role ? { role } : {};
        const users = await User.find({
          ...userFilters,
          $or: [
            { full_name: { $regex: sanitizedTerm, $options: "i" } },
            { email: { $regex: sanitizedTerm, $options: "i" } },
            { phone_number: { $regex: sanitizedTerm, $options: "i" } },
          ],
        })
          .select("full_name email phone_number role isBlocked")
          .skip(skip)
          .limit(limitNum)
          .lean();
        const totalUsers = await User.countDocuments({
          ...userFilters,
          $or: [
            { full_name: { $regex: sanitizedTerm, $options: "i" } },
            { email: { $regex: sanitizedTerm, $options: "i" } },
            { phone_number: { $regex: sanitizedTerm, $options: "i" } },
          ],
        });
        searchResults.users = users;
        searchResults.pagination = searchResults.pagination || {};
        searchResults.pagination.users = { page: pageNum, limit: limitNum, total: totalUsers, totalPages: Math.ceil(totalUsers / limitNum) };
      }

      // Orders: Role-based filtering
      const orderFilters = {};
      if (status) {
        orderFilters.status = status;
      }
      if (user.role === UserRole.SHIPPER) {
        orderFilters.shipper = user._id;
      } else if (user.role === UserRole.CARRIER) {
        const userVehicles = await Vehicle.find({ owner: user._id }).select("_id");
        const vehicleIds = userVehicles.map((v) => v._id);
        orderFilters.vehicle = { $in: vehicleIds };
      } else if (user.role === UserRole.DRIVER) {
        const driver = await Driver.findOne({ user: user._id }).select("_id");
        if (driver) {
          orderFilters.driver = driver._id;
        }
      } else if (user.role === UserRole.CUSTOMER) {
        orderFilters.customer = user._id;
      }

      if (!type || type === "orders") {
        const orders = await Order.find({
          ...orderFilters,
          $or: [
            { "pickup_location.address": { $regex: sanitizedTerm, $options: "i" } },
            { "dropoff_location.address": { $regex: sanitizedTerm, $options: "i" } },
          ],
        })
          .populate([
            { path: "shipper", select: "full_name email" },
            { path: "customer", select: "full_name email" },
            { path: "driver", select: "licence_no" },
            { path: "vehicle", select: "licence_plate vehicle_model" },
            { path: "pickup_location", select: "address" },
            { path: "dropoff_location", select: "address" },
          ])
          .skip(skip)
          .limit(limitNum)
          .lean();
        const totalOrders = await Order.countDocuments({
          ...orderFilters,
          $or: [
            { "pickup_location.address": { $regex: sanitizedTerm, $options: "i" } },
            { "dropoff_location.address": { $regex: sanitizedTerm, $options: "i" } },
          ],
        });
        searchResults.orders = orders;
        searchResults.pagination = searchResults.pagination || {};
        searchResults.pagination.orders = { page: pageNum, limit: limitNum, total: totalOrders, totalPages: Math.ceil(totalOrders / limitNum) };

        // Carrier: Include unassigned orders (deduplicated)
        if (user.role === UserRole.CARRIER && (!type || type === "orders")) {
          const unassignedOrders = await Order.find({
            driver: null,
            vehicle: null,
            $or: [
              { "pickup_location.address": { $regex: sanitizedTerm, $options: "i" } },
              { "dropoff_location.address": { $regex: sanitizedTerm, $options: "i" } },
            ],
          })
            .populate([
              { path: "shipper", select: "full_name email" },
              { path: "customer", select: "full_name email" },
              { path: "pickup_location", select: "address" },
              { path: "dropoff_location", select: "address" },
            ])
            .skip(skip)
            .limit(limitNum)
            .lean();
          const existingOrderIds = new Set(orders.map(o => o._id.toString()));
          searchResults.orders = [...orders, ...unassignedOrders.filter(o => !existingOrderIds.has(o._id.toString()))];
          const totalUnassigned = await Order.countDocuments({
            driver: null,
            vehicle: null,
            $or: [
              { "pickup_location.address": { $regex: sanitizedTerm, $options: "i" } },
              { "dropoff_location.address": { $regex: sanitizedTerm, $options: "i" } },
            ],
          });
          searchResults.pagination.orders.total += totalUnassigned;
          searchResults.pagination.orders.totalPages = Math.ceil(searchResults.pagination.orders.total / limitNum);
        }
      }

      // Vehicles: Admin and Carrier
      if ([UserRole.ADMIN, UserRole.CARRIER].includes(user.role) && (!type || type === "vehicles")) {
        const vehicleFilters = user.role === UserRole.CARRIER ? { owner: user._id } : {};
        if (status) {
          vehicleFilters.status = status;
        }
        const vehicles = await Vehicle.find({
          ...vehicleFilters,
          $or: [
            { licence_plate: { $regex: sanitizedTerm, $options: "i" } },
            { vehicle_model: { $regex: sanitizedTerm, $options: "i" } },
          ],
        })
          .populate({ path: "owner", select: "full_name email" })
          .skip(skip)
          .limit(limitNum)
          .lean();
        const totalVehicles = await Vehicle.countDocuments({
          ...vehicleFilters,
          $or: [
            { licence_plate: { $regex: sanitizedTerm, $options: "i" } },
            { vehicle_model: { $regex: sanitizedTerm, $options: "i" } },
          ],
        });
        searchResults.vehicles = vehicles;
        searchResults.pagination = searchResults.pagination || {};
        searchResults.pagination.vehicles = { page: pageNum, limit: limitNum, total: totalVehicles, totalPages: Math.ceil(totalVehicles / limitNum) };
      }

      // Drivers: Admin and Carrier
      if ([UserRole.ADMIN, UserRole.CARRIER].includes(user.role) && (!type || type === "drivers")) {
        let driverFilters = {};
        if (status) {
          driverFilters.status = status;
        }
        if (user.role === UserRole.CARRIER) {
          const vehicleDriverIds = await Vehicle.find({ owner: user._id }).distinct("currentDriver");
          const userIds = await Driver.find({ _id: { $in: vehicleDriverIds } }).distinct("user");
          driverFilters = { user: { $in: userIds } };
        }
        const drivers = await Driver.find({
          ...driverFilters,
          $or: [{ licence_no: { $regex: sanitizedTerm, $options: "i" } }],
        })
          .populate({ path: "user", select: "full_name email phone_number" })
          .skip(skip)
          .limit(limitNum)
          .lean();
        const totalDrivers = await Driver.countDocuments({
          ...driverFilters,
          $or: [{ licence_no: { $regex: sanitizedTerm, $options: "i" } }],
        });
        searchResults.drivers = drivers;
        searchResults.pagination = searchResults.pagination || {};
        searchResults.pagination.drivers = { page: pageNum, limit: limitNum, total: totalDrivers, totalPages: Math.ceil(totalDrivers / limitNum) };
      }

      // Payments: Admin, Shipper, Carrier
      if ([UserRole.ADMIN, UserRole.SHIPPER, UserRole.CARRIER].includes(user.role) && (!type || type === "payments")) {
        const paymentFilters = {};
        if (status) {
          paymentFilters.status = status;
        }
        if (user.role === UserRole.SHIPPER) {
          const shipperOrders = await Order.find({ shipper: user._id }).select("_id");
          paymentFilters.order = { $in: shipperOrders.map((o) => o._id) };
        } else if (user.role === UserRole.CARRIER) {
          const userVehicles = await Vehicle.find({ owner: user._id }).select("_id");
          const carrierOrders = await Order.find({ vehicle: { $in: userVehicles.map((v) => v._id) } }).select("_id");
          paymentFilters.order = { $in: carrierOrders.map((o) => o._id) };
        }
        const payments = await Payment.find({
          ...paymentFilters,
          $or: [{ transaction_id: { $regex: sanitizedTerm, $options: "i" } }],
        })
          .populate({ path: "order", select: "shipper customer" })
          .skip(skip)
          .limit(limitNum)
          .lean();
        const totalPayments = await Payment.countDocuments({
          ...paymentFilters,
          $or: [{ transaction_id: { $regex: sanitizedTerm, $options: "i" } }],
        });
        searchResults.payments = payments;
        searchResults.pagination = searchResults.pagination || {};
        searchResults.pagination.payments = { page: pageNum, limit: limitNum, total: totalPayments, totalPages: Math.ceil(totalPayments / limitNum) };
      }

      // Routes: All roles (filtered by order access)
      if (!type || type === "routes") {
        const routeOrders = await Order.find(orderFilters).select("_id");
        const routes = await Route.find({
          _id: { $in: await Order.find({ _id: { $in: routeOrders.map((o) => o._id) } }).distinct("route") },
        })
          .select("distance duration")
          .skip(skip)
          .limit(limitNum)
          .lean();
        const totalRoutes = await Route.countDocuments({
          _id: { $in: await Order.find({ _id: { $in: routeOrders.map((o) => o._id) } }).distinct("route") },
        });
        searchResults.routes = routes;
        searchResults.pagination = searchResults.pagination || {};
        searchResults.pagination.routes = { page: pageNum, limit: limitNum, total: totalRoutes, totalPages: Math.ceil(totalRoutes / limitNum) };
      }

      // Documents: All roles (filtered by order access)
      if (!type || type === "documents") {
        const docOrders = await Order.find(orderFilters).select("_id");
        const documents = await Document.find({
          order: { $in: docOrders.map((o) => o._id) },
          $or: [{ ntn: { $regex: sanitizedTerm, $options: "i" } }],
        })
          .populate({ path: "order", select: "shipper customer" })
          .skip(skip)
          .limit(limitNum)
          .lean();
        const totalDocuments = await Document.countDocuments({
          order: { $in: docOrders.map((o) => o._id) },
          $or: [{ ntn: { $regex: sanitizedTerm, $options: "i" } }],
        });
        searchResults.documents = documents;
        searchResults.pagination = searchResults.pagination || {};
        searchResults.pagination.documents = { page: pageNum, limit: limitNum, total: totalDocuments, totalPages: Math.ceil(totalDocuments / limitNum) };
      }

      // Notifications: All roles (own notifications)
      if (!type || type === "notifications") {
        const notifications = await Notification.find({
          userId: user._id,
          $or: [{ message: { $regex: sanitizedTerm, $options: "i" } }],
        })
          .select("type message read")
          .skip(skip)
          .limit(limitNum)
          .lean();
        const totalNotifications = await Notification.countDocuments({
          userId: user._id,
          $or: [{ message: { $regex: sanitizedTerm, $options: "i" } }],
        });
        searchResults.notifications = notifications;
        searchResults.pagination = searchResults.pagination || {};
        searchResults.pagination.notifications = { page: pageNum, limit: limitNum, total: totalNotifications, totalPages: Math.ceil(totalNotifications / limitNum) };
      }

      const response = {
        success: true,
        results: searchResults,
        pagination: searchResults.pagination,
      };

      if (socket) {
        socket.emit("search_results", response);
      } else {
        sendResponse(res, 200, response, "Search completed successfully");
      }
    } catch (error) {
      const errorResponse = {
        success: false,
        message: error.message || "An error occurred during search",
        statusCode: error.statusCode || 500,
      };
      if (socket) {
        socket.emit("search_error", errorResponse);
      } else {
        next(error);
      }
    }
  }

  // Search users (Admin only)
  static async searchUsers(req, res, next) {
    try {
      const { q: searchTerm, role, page = 1, limit = 10 } = req.query;
      const filters = role ? { role } : {};
      const pageNum = parseInt(page);
      const limitNum = parseInt(limit);
      const skip = (pageNum - 1) * limitNum;

      if (req.user.role !== UserRole.ADMIN) {
        throw new ApiError("Not authorized to search users", 403);
      }

      const sanitizedTerm = searchTerm.trim();
      if (!sanitizedTerm || sanitizedTerm.length < 2) {
        throw new ApiError("Search term must be at least 2 characters", 400);
      }

      const users = await User.find({
        ...filters,
        $or: [
          { full_name: { $regex: sanitizedTerm, $options: "i" } },
          { email: { $regex: sanitizedTerm, $options: "i" } },
          { phone_number: { $regex: sanitizedTerm, $options: "i" } },
        ],
      })
        .select("full_name email phone_number role isBlocked")
        .skip(skip)
        .limit(limitNum)
        .lean();

      const total = await User.countDocuments({
        ...filters,
        $or: [
          { full_name: { $regex: sanitizedTerm, $options: "i" } },
          { email: { $regex: sanitizedTerm, $options: "i" } },
          { phone_number: { $regex: sanitizedTerm, $options: "i" } },
        ],
      });

      sendResponse(
        res,
        200,
        {
          users,
          pagination: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) },
        },
        "Users retrieved successfully"
      );
    } catch (error) {
      next(error);
    }
  }

  // Search orders
  static async searchOrders(req, res, next) {
    try {
      const { q: searchTerm, status, page = 1, limit = 10 } = req.query;
      const filters = {};
      const pageNum = parseInt(page);
      const limitNum = parseInt(limit);
      const skip = (pageNum - 1) * limitNum;

      if (req.user.role === UserRole.SHIPPER) {
        filters.shipper = req.user._id;
      } else if (req.user.role === UserRole.CARRIER) {
        const userVehicles = await Vehicle.find({ owner: req.user._id }).select("_id");
        const vehicleIds = userVehicles.map((v) => v._id);
        // Use $or to include both assigned orders (to carrier's vehicles) and unassigned orders
        filters.$or = [
          { vehicle: { $in: vehicleIds } },
          { driver: null, vehicle: null } // Include unassigned orders
        ];
      } else if (req.user.role === UserRole.DRIVER) {
        const driver = await Driver.findOne({ user: req.user._id }).select("_id");
        if (driver) {
          filters.driver = driver._id;
        }
      } else if (req.user.role === UserRole.CUSTOMER) {
        filters.customer = req.user._id;
      }

      if (status) {
        filters.status = status;
      }

      const sanitizedTerm = searchTerm.trim();
      if (!sanitizedTerm || sanitizedTerm.length < 2) {
        throw new ApiError("Search term must be at least 2 characters", 400);
      }

      const orders = await Order.find({
        ...filters,
        $or: [
          { "pickup_location.address": { $regex: sanitizedTerm, $options: "i" } },
          { "dropoff_location.address": { $regex: sanitizedTerm, $options: "i" } },
        ],
      })
        .populate([
          { path: "shipper", select: "full_name email" },
          { path: "driver", select: "licence_no" },
          { path: "customer", select: "full_name email" },
          { path: "vehicle", select: "licence_plate vehicle_model" },
          { path: "pickup_location", select: "address" },
          { path: "dropoff_location", select: "address" },
        ])
        .skip(skip)
        .limit(limitNum)
        .lean();

      const total = await Order.countDocuments({
        ...filters,
        $or: [
          { "pickup_location.address": { $regex: sanitizedTerm, $options: "i" } },
          { "dropoff_location.address": { $regex: sanitizedTerm, $options: "i" } },
        ],
      });

      sendResponse(
        res,
        200,
        {
          orders,
          pagination: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) },
        },
        "Orders retrieved successfully"
      );
    } catch (error) {
      next(error);
    }
  }

  // Search vehicles
  static async searchVehicles(req, res, next) {
    try {
      const { q: searchTerm, status, page = 1, limit = 10 } = req.query;
      const filters = {};
      const pageNum = parseInt(page);
      const limitNum = parseInt(limit);
      const skip = (pageNum - 1) * limitNum;

      if (req.user.role === UserRole.CARRIER) {
        filters.owner = req.user._id;
      } else if (req.user.role !== UserRole.ADMIN) {
        throw new ApiError("Not authorized to search vehicles", 403);
      }

      if (status) {
        filters.status = status;
      }

      const sanitizedTerm = searchTerm.trim();
      if (!sanitizedTerm || sanitizedTerm.length < 2) {
        throw new ApiError("Search term must be at least 2 characters", 400);
      }

      const vehicles = await Vehicle.find({
        ...filters,
        $or: [
          { licence_plate: { $regex: sanitizedTerm, $options: "i" } },
          { vehicle_model: { $regex: sanitizedTerm, $options: "i" } },
        ],
      })
      .populate({ path: "owner", select: "full_name email" })
      .skip(skip)
      .limit(limitNum)
      .lean();

      const total = await Vehicle.countDocuments({
        ...filters,
        $or: [
          { licence_plate: { $regex: sanitizedTerm, $options: "i" } },
          { vehicle_model: { $regex: sanitizedTerm, $options: "i" } },
        ],
      });

      sendResponse(
        res,
        200,
        {
          vehicles,
          pagination: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) },
        },
        "Vehicles retrieved successfully"
      );
    } catch (error) {
      next(error);
    }
  }

  // Get search suggestions
  static async getSearchSuggestions(req, res, next) {
    try {
      const { q: searchTerm } = req.query;
      const sanitizedTerm = searchTerm.trim();
      let suggestions = [];

      if (!sanitizedTerm || sanitizedTerm.length < 2) {
        sendResponse(res, 200, { suggestions }, "No suggestions");
        return;
      }

      // Admin: User suggestions
      if (req.user.role === UserRole.ADMIN) {
        const users = await User.find({
          $or: [
            { full_name: { $regex: sanitizedTerm, $options: "i" } },
            { email: { $regex: sanitizedTerm, $options: "i" } },
            { phone_number: { $regex: sanitizedTerm, $options: "i" } },
          ],
        })
          .select("full_name email phone_number role _id")
          .limit(5)
          .lean();
        suggestions = suggestions.concat(
          users.map((user) => ({
            type: "user",
            id: user._id,
            text: `${user.full_name} (${user.email || user.phone_number})`,
            role: user.role,
          }))
        );
      }

      // Orders: Role-based suggestions
      const orderFilters = {};
      if (req.user.role === UserRole.SHIPPER) {
        orderFilters.shipper = req.user._id;
      } else if (req.user.role === UserRole.CARRIER) {
        const userVehicles = await Vehicle.find({ owner: req.user._id }).select("_id");
        const vehicleIds = userVehicles.map((v) => v._id);
        // Use $or to include both assigned orders (to carrier's vehicles) and unassigned orders
        orderFilters.$or = [
          { vehicle: { $in: vehicleIds } },
          { driver: null, vehicle: null } // Include unassigned orders
        ];
      } else if (req.user.role === UserRole.DRIVER) {
        const driver = await Driver.findOne({ user: req.user._id }).select("_id");
        if (driver) {
          orderFilters.driver = driver._id;
        }
      } else if (req.user.role === UserRole.CUSTOMER) {
        orderFilters.customer = req.user._id;
      }

      const orders = await Order.find({
        ...orderFilters,
        $or: [
          { "pickup_location.address": { $regex: sanitizedTerm, $options: "i" } },
          { "dropoff_location.address": { $regex: sanitizedTerm, $options: "i" } },
        ],
      })
        .populate({ path: "pickup_location", select: "address" })
        .select("pickup_location dropoff_location")
        .limit(5)
        .lean();
      suggestions = suggestions.concat(
        orders.map((order) => ({
          type: "order",
          id: order._id,
          text: `Order from ${order.pickup_location?.address || "N/A"} to ${order.dropoff_location?.address || "N/A"}`,
        }))
      );

      // Vehicles: Admin and Carrier
      if ([UserRole.ADMIN, UserRole.CARRIER].includes(req.user.role)) {
        const vehicleFilters = req.user.role === UserRole.CARRIER ? { owner: req.user._id } : {};
        const vehicles = await Vehicle.find({
          ...vehicleFilters,
          $or: [
            { licence_plate: { $regex: sanitizedTerm, $options: "i" } },
            { vehicle_model: { $regex: sanitizedTerm, $options: "i" } },
          ],
        })
          .select("licence_plate vehicle_model")
          .limit(5)
          .lean();
        suggestions = suggestions.concat(
          vehicles.map((vehicle) => ({
            type: "vehicle",
            id: vehicle._id,
            text: `${vehicle.licence_plate} - ${vehicle.vehicle_model}`,
          }))
        );
      }

      // Drivers: Admin and Carrier
      if ([UserRole.ADMIN, UserRole.CARRIER].includes(req.user.role)) {
        let driverFilters = {};
        if (req.user.role === UserRole.CARRIER) {
          const vehicleDriverIds = await Vehicle.find({ owner: req.user._id }).distinct("currentDriver");
          const userIds = await Driver.find({ _id: { $in: vehicleDriverIds } }).distinct("user");
          driverFilters = { user: { $in: userIds } };
        }
        const drivers = await Driver.find({
          ...driverFilters,
          $or: [{ licence_no: { $regex: sanitizedTerm, $options: "i" } }],
        })
          .populate({ path: "user", select: "full_name" })
          .select("licence_no")
          .limit(5)
          .lean();
        suggestions = suggestions.concat(
          drivers.map((driver) => ({
            type: "driver",
            id: driver._id,
            text: `${driver.user?.full_name || "N/A"} (${driver.licence_no})`,
          }))
        );
      }

      sendResponse(res, 200, { suggestions }, "Suggestions retrieved successfully");
    } catch (error) {
      next(error);
    }
  }
}