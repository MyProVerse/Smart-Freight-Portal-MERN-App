// server.js
import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { createServer } from "http";
import { Server } from "socket.io";
import mongoose from "mongoose";
import connectDB from "./config/database.js";
import { logger } from "./utils/logger.js";
import DOMPurify from "dompurify";
import { JSDOM } from "jsdom";
import { Order, Message, User, Notification, UserRole, OrderStatus, Driver } from "./models/index.js";
import { ApiError } from "./utils/apiError.js";
import { SearchController } from "./controllers/searchController.js";

import { errorHandler } from "./middleware/errorMiddleware.js";
import { globalRateLimit } from "./middleware/rateLimitMiddleware.js";

import authRoutes from "./routes/authRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import orderRoutes from "./routes/orderRoutes.js";
import vehicleRoutes from "./routes/vehicleRoutes.js";
import driverRoutes from "./routes/driverRoutes.js";
import paymentRoutes from "./routes/paymentRoutes.js";
import documentRoutes from "./routes/documentRoutes.js";
import messageRoutes from "./routes/messageRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
import searchRoutes from "./routes/searchRoutes.js";
import referralRoutes from "./routes/referralRoutes.js";
import dashboardRoutes from "./routes/dashboardRoutes.js";

import { CapacityService } from "./services/capacityService.js";
import { TrackingService } from "./services/trackingService.js";
import { NotificationService } from "./services/notificationService.js";

dotenv.config();

const app = express();
const server = createServer(app);

const io = new Server(server, {
  cors: {
    origin: process.env.FRONTEND_URL || "http://localhost:3000",
    methods: ["GET", "POST"],
    credentials: true,
  },
  transports: ["websocket", "polling"],
});

global.io = io;
global.socketIO = io;

app.use(
  helmet({
    crossOriginEmbedderPolicy: false,
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        scriptSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", "data:", "https:"],
        frameSrc: ["'self'", "data:"], // Allow iframes with data: URLs for document previews
      },
    },
  }),
);

app.use(
  cors({
    origin: process.env.FRONTEND_URL || "http://localhost:3000",
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "Cookie"],
  }),
);

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));
app.use(cookieParser());

app.use(globalRateLimit);

app.use((req, res, next) => {
  logger.info(`${req.method} ${req.path} - ${req.ip}`);
  next();
});

app.get("/health", (req, res) => {
  res.status(200).json({
    status: "OK",
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV,
    version: "1.0.0",
    connectedClients: io.engine.clientsCount,
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/vehicles", vehicleRoutes);
app.use("/api/drivers", driverRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/documents", documentRoutes);
app.use("/api/messages", messageRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/search", searchRoutes);
app.use("/api/referrals", referralRoutes);
app.use("/api/dashboard", dashboardRoutes);

app.use("*", (req, res) => {
  res.status(404).json({
    success: false,
    message: `Route ${req.originalUrl} not found`,
  });
});

app.use(errorHandler);

const { window } = new JSDOM("");
const dompurify = DOMPurify(window);

const activeTracking = new Map();

io.on("connection", (socket) => {
  logger.info(`Client connected: ${socket.id}`);

  socket.use(async ([event, ...args], next) => {
    try {
      const userId = socket.handshake.query.userId;
      if (!userId) {
        return next(new Error("Authentication required"));
      }

      const user = await User.findById(userId);
      if (!user) {
        return next(new Error("User not found"));
      }

      if (user.isBlocked) {
        return next(new Error("User is blocked"));
      }

      socket.userId = userId;
      socket.user = user;
      next();
    } catch (error) {
      next(new Error("Authentication failed"));
    }
  });

  socket.on("join_user_room", (userId) => {
    if (socket.userId === userId) {
      socket.join(`user_${userId}`);
      logger.info(`User ${userId} joined their room`);
      socket.emit("joined_user_room", { userId });
    } else {
      socket.emit("error", { message: "Unauthorized room access" });
    }
  });

  socket.on("join_order_room", async (orderId) => {
    try {
      const order = await Order.findById(orderId)
        .populate("shipper")
        .populate("driver")
        .populate("vehicle")
        .populate("customer");

      if (!order) {
        socket.emit("error", { message: "Order not found" });
        return;
      }

      const user = socket.user;
      const isShipper = order.shipper._id.toString() === user._id.toString();
      const isDriver = order.driver && order.driver.user.toString() === user._id.toString();
      const isCarrier = order.vehicle && order.vehicle.owner.toString() === user._id.toString();
      const isCustomer = order.customer.toString() === user._id.toString();
      const isAdmin = user.role === UserRole.ADMIN;

      if (!isShipper && !isDriver && !isCarrier && !isCustomer && !isAdmin) {
        socket.emit("error", { message: "Access denied to this order" });
        return;
      }

      socket.join(`order_${orderId}`);
      logger.info(`User ${user._id} joined order room: ${orderId}`);
      socket.emit("joined_order_room", { orderId, orderStatus: order.status });

      socket.emit("order_data", {
        orderId,
        status: order.status,
        pickupLocation: order.pickupLocation,
        dropoffLocation: order.dropoffLocation,
        driver: order.driver
          ? {
              id: order.driver._id,
              name: order.driver.full_name,
              phone: order.driver.phone,
              currentLocation: order.driver.currentLocation,
            }
          : null,
      });
    } catch (error) {
      logger.error(`Error joining order room ${orderId}: ${error.message}`);
      socket.emit("error", { message: error.message });
    }
  });

  socket.on("join_driver_room", async (driverId) => {
    try {
      const driver = await Driver.findById(driverId).populate("user");
      if (!driver) {
        socket.emit("error", { message: "Driver not found" });
        return;
      }

      const user = socket.user;
      const isDriverOwner = driver.user._id.toString() === user._id.toString();
      const isAdmin = user.role === UserRole.ADMIN;

      if (!isDriverOwner && !isAdmin) {
        socket.emit("error", { message: "Access denied to driver room" });
        return;
      }

      socket.join(`driver_${driverId}`);
      logger.info(`User ${user._id} joined driver room: ${driverId}`);
      socket.emit("joined_driver_room", { driverId });
    } catch (error) {
      logger.error(`Error joining driver room: ${error.message}`);
      socket.emit("error", { message: error.message });
    }
  });

  socket.on("start_location_sharing", async (data) => {
    try {
      const { driverId } = data;
      const driver = await Driver.findById(driverId).populate("user").populate("current_location").populate("activeTour");

      if (!driver) {
        socket.emit("error", { message: "Driver not found" });
        return;
      }

      if (!driver.current_location) {
        socket.emit("error", { message: "Driver location not initialized" });
        return;
      }

      if (activeTracking.has(driverId)) {
        clearInterval(activeTracking.get(driverId));
      }

      const interval = setInterval(async () => {
        const updatedDriver = await Driver.findById(driverId).populate("current_location").populate("activeTour");
        if (!updatedDriver || !updatedDriver.current_location) return;

        const location = updatedDriver.current_location;

        if (updatedDriver.activeTour) {
          const tour = await DriverTour.findById(updatedDriver.activeTour).populate("orders");
          if (tour) {
            tour.orders.forEach(order => {
              io.to(`order_${order._id}`).emit("driver_location_update", {
                orderId: order._id,
                driverId,
                location: {
                  latitude: location.latitude,
                  longitude: location.longitude,
                  accuracy: location.accuracy,
                  timestamp: new Date(),
                },
                driverInfo: {
                  name: driver.user.full_name,
                  phone: driver.user.phone_number,
                },
              });
            });
          }
        }

        io.to(`driver_${driverId}`).emit("location_updated", {
          driverId,
          location,
          timestamp: new Date(),
        });
      }, 30000);

      activeTracking.set(driverId, interval);

      socket.emit("location_sharing_started", { driverId });
    } catch (error) {
      logger.error(`Error starting location sharing: ${error.message}`);
      socket.emit("error", { message: error.message });
    }
  });

  socket.on("stop_location_sharing", (driverId) => {
    if (activeTracking.has(driverId)) {
      clearInterval(activeTracking.get(driverId));
      activeTracking.delete(driverId);
      socket.emit("location_sharing_stopped", { driverId });
    }
  });

  socket.on("update_location", async (data) => {
    try {
      const { driverId, location } = data;

      if (!location || typeof location.latitude !== "number" || typeof location.longitude !== "number") {
        socket.emit("error", { message: "Invalid location data" });
        return;
      }

      const driver = await Driver.findById(driverId).populate("user");
      if (!driver) {
        socket.emit("error", { message: "Driver not found" });
        return;
      }

      const user = socket.user;
      const isDriverOwner = driver.user._id.toString() === user._id.toString();
      const isAdmin = user.role === UserRole.ADMIN;

      if (!isDriverOwner && !isAdmin) {
        socket.emit("error", { message: "Unauthorized location update" });
        return;
      }

      const updatedLocation = await TrackingService.updateDriverLocation(driverId, {
        latitude: location.latitude,
        longitude: location.longitude,
        accuracy: location.accuracy || null,
        timestamp: new Date(),
      });

      const activeOrders = await Order.find({
        driver: driverId,
        status: { $in: [OrderStatus.IN_PROGRESS, OrderStatus.PICKED_UP] },
      });

      activeOrders.forEach((order) => {
        io.to(`order_${order._id}`).emit("driver_location_update", {
          orderId: order._id,
          driverId,
          location: {
            latitude: location.latitude,
            longitude: location.longitude,
            accuracy: location.accuracy,
            timestamp: new Date(),
          },
          driverInfo: {
            name: driver.full_name,
            phone: driver.phone,
          },
        });
      });

      io.to(`driver_${driverId}`).emit("location_updated", {
        driverId,
        location: updatedLocation,
        timestamp: new Date(),
      });

      socket.emit("location_update_success", {
        driverId,
        location: updatedLocation,
        broadcastedToOrders: activeOrders.length,
      });

      logger.info(`Location updated for driver ${driverId}, broadcasted to ${activeOrders.length} orders`);
    } catch (error) {
      logger.error(`Error updating location: ${error.message}`);
      socket.emit("error", { message: error.message });
    }
  });

  socket.on("get_capacity", async (vehicleId) => {
    try {
      const capacity = await CapacityService.getVehicleCapacity(vehicleId);
      socket.emit("capacity_data", { vehicleId, capacity });
    } catch (error) {
      logger.error(`Error getting capacity: ${error.message}`);
      socket.emit("error", { message: error.message });
    }
  });

  socket.on("send_message", async (data) => {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const { orderId, content } = data;
      const senderId = socket.userId;
      const sanitizedContent = dompurify.sanitize(content, { ALLOWED_TAGS: [] });

      if (!sanitizedContent || sanitizedContent.trim().length === 0) {
        throw new ApiError("Message content cannot be empty", 400);
      }

      if (sanitizedContent.length > 1000) {
        throw new ApiError("Message too long (max 1000 characters)", 400);
      }

      const order = await Order.findById(orderId)
        .populate("shipper")
        .populate("driver")
        .populate("vehicle")
        .populate("customer")
        .session(session);

      if (!order) {
        throw new ApiError("Order not found", 404);
      }

      if (![OrderStatus.IN_PROGRESS, OrderStatus.PICKED_UP, OrderStatus.COMPLETED].includes(order.status)) {
        throw new ApiError("Messaging is only allowed for active orders", 403);
      }

      const user = socket.user;
      const isShipper = order.shipper._id.toString() === senderId;
      const isDriver = order.driver && order.driver.user.toString() === senderId;
      const isCarrier = order.vehicle && order.vehicle.owner.toString() === senderId;
      const isCustomer = order.customer.toString() === senderId;
      const isAdmin = user.role === UserRole.ADMIN;

      if (!isShipper && !isDriver && !isCarrier && !isCustomer && !isAdmin) {
        throw new ApiError("Sender not authorized for this order's chat", 403);
      }

      const message = new Message({
        sender: senderId,
        order: orderId,
        content: sanitizedContent,
        readBy: [senderId],
        timestamp: new Date(),
      });
      await message.save({ session });

      const associatedUsers = new Set(
        [
          order.shipper._id.toString(),
          order.customer.toString(),
          order.vehicle ? order.vehicle.owner.toString() : null,
          order.driver ? order.driver.user.toString() : null,
        ].filter((id) => id && id !== senderId),
      );

      for (const userId of associatedUsers) {
        const targetUser = await User.findById(userId);
        if (targetUser && !targetUser.isBlocked) {
          const notification = new Notification({
            userId,
            type: "new_message",
            message: `New message in order #${orderId.slice(-6)}`,
            role: targetUser.role,
            metadata: { orderId, senderId, senderName: user.full_name },
          });
          await notification.save({ session });

          io.to(`user_${userId}`).emit("message_notification", {
            orderId,
            senderId,
            senderName: user.full_name,
            content: sanitizedContent.substring(0, 50) + (sanitizedContent.length > 50 ? "..." : ""),
            timestamp: new Date(),
          });
        }
      }

      await message.populate("sender", "full_name profile_picture role");

      io.to(`order_${orderId}`).emit("new_message", {
        _id: message._id,
        sender: {
          _id: message.sender._id,
          full_name: message.sender.full_name,
          profile_picture: message.sender.profile_picture,
          role: message.sender.role,
        },
        content: message.content,
        timestamp: message.timestamp,
        readBy: message.readBy,
      });

      await session.commitTransaction();

      socket.emit("message_sent", { messageId: message._id, timestamp: message.timestamp });
    } catch (error) {
      await session.abortTransaction();
      logger.error(`Error sending message: ${error.message}`);
      socket.emit("error", { message: error.message });
    } finally {
      session.endSession();
    }
  });

  socket.on("search_query", async (data) => {
    try {
      const { q, page = 1, limit = 10, type } = data;
      const user = socket.user;

      if (!q || q.trim().length === 0) {
        socket.emit("search_error", { message: "Search query cannot be empty" });
        return;
      }

      const req = {
        query: { q: q.trim(), page, limit, type },
        user,
      };

      const res = {
        json: (data) => socket.emit("search_results", data),
        status: (code) => ({
          json: (data) => socket.emit("search_error", { ...data, statusCode: code }),
        }),
      };

      await SearchController.globalSearch(req, res);
    } catch (error) {
      logger.error(`Error processing search query: ${error.message}`);
      socket.emit("search_error", { message: error.message });
    }
  });

  socket.on("mark_notification_read", async (notificationId) => {
    try {
      const notification = await Notification.findById(notificationId);
      if (!notification) {
        socket.emit("error", { message: "Notification not found" });
        return;
      }

      if (notification.userId.toString() !== socket.userId) {
        socket.emit("error", { message: "Unauthorized notification access" });
        return;
      }

      await NotificationService.markAsRead(notificationId);
      socket.emit("notification_marked_read", { notificationId });
    } catch (error) {
      logger.error(`Error marking notification as read: ${error.message}`);
      socket.emit("error", { message: error.message });
    }
  });

  socket.on("order_status_update", async (data) => {
    try {
      const { orderId, status } = data;
      const user = socket.user;

      const order = await Order.findById(orderId);
      if (!order) {
        socket.emit("error", { message: "Order not found" });
        return;
      }

      const isShipper = order.shipper.toString() === user._id.toString();
      const isDriver = order.driver && order.driver.user.toString() === user._id.toString();
      const isAdmin = user.role === UserRole.ADMIN;

      if (!isShipper && !isDriver && !isAdmin) {
        socket.emit("error", { message: "Unauthorized to update order status" });
        return;
      }

      io.to(`order_${orderId}`).emit("order_status_changed", {
        orderId,
        status,
        timestamp: new Date(),
        updatedBy: {
          id: user._id,
          name: user.full_name,
          role: user.role,
        },
      });

      logger.info(`Order ${orderId} status updated to ${status} by ${user.full_name}`);
    } catch (error) {
      logger.error(`Error updating order status: ${error.message}`);
      socket.emit("error", { message: error.message });
    }
  });

  socket.on("driver_status_update", async (data) => {
    try {
      const { driverId, status } = data;
      const user = socket.user;

      const driver = await Driver.findById(driverId).populate("user");
      if (!driver) {
        socket.emit("error", { message: "Driver not found" });
        return;
      }

      const isDriverOwner = driver.user._id.toString() === user._id.toString();
      const isAdmin = user.role === UserRole.ADMIN;

      if (!isDriverOwner && !isAdmin) {
        socket.emit("error", { message: "Unauthorized to update driver status" });
        return;
      }

      driver.status = status;
      await driver.save();

      io.to(`driver_${driverId}`).emit("driver_status_changed", {
        driverId,
        status,
        timestamp: new Date(),
      });

      logger.info(`Driver ${driverId} status updated to ${status}`);
    } catch (error) {
      logger.error(`Error updating driver status: ${error.message}`);
      socket.emit("error", { message: error.message });
    }
  });

  socket.on("disconnect", (reason) => {
    logger.info(`Client disconnected: ${socket.id}, reason: ${reason}`);
    if (socket.user?.role === UserRole.DRIVER) {
      const driverId = socket.user.driver;
      if (activeTracking.has(driverId)) {
        clearInterval(activeTracking.get(driverId));
        activeTracking.delete(driverId);
      }
    }
  });

  socket.on("error", (error) => {
    logger.error(`Socket error for ${socket.id}: ${error.message}`);
  });
});

setInterval(() => {
  io.emit("system_status", {
    timestamp: new Date(),
    connectedClients: io.engine.clientsCount,
    uptime: process.uptime(),
    environment: process.env.NODE_ENV || "development",
  });
}, 30000);

try {
  CapacityService.setupCapacityMonitoring(io);
  TrackingService.setupRealTimeTracking(io);
  logger.info("Real-time services initialized successfully");
} catch (error) {
  logger.error(`Error initializing real-time services: ${error.message}`);
}

app.set("server", server);
app.set("io", io);

process.on("uncaughtException", (err) => {
  logger.error("UNCAUGHT EXCEPTION! Shutting down...");
  logger.error(`${err.name}: ${err.message}`);
  logger.error(err.stack);
  process.exit(1);
});

connectDB();

const PORT = process.env.PORT || 8000;

const serverInstance = server.listen(PORT, () => {
  logger.info(`Server running in ${process.env.NODE_ENV || "development"} mode on port ${PORT}`);
  logger.info(`Socket.IO server ready for connections`);
  logger.info(`CORS enabled for: ${process.env.FRONTEND_URL || "http://localhost:3000"}`);
});

process.on("unhandledRejection", (err) => {
  logger.error("UNHANDLED REJECTION! Shutting down...");
  logger.error(`${err.name}: ${err.message}`);
  serverInstance.close(() => {
    process.exit(1);
  });
});

process.on("SIGTERM", () => {
  logger.info("SIGTERM RECEIVED. Shutting down gracefully");
  serverInstance.close(() => {
    logger.info("Process terminated!");
  });
});

process.on("SIGINT", () => {
  logger.info("SIGINT RECEIVED. Shutting down gracefully");
  serverInstance.close(() => {
    logger.info("Process terminated!");
  });
});

export default app;