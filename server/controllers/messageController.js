// messageController.js
import mongoose from "mongoose";
import DOMPurify from "dompurify";
import { JSDOM } from "jsdom";
import { Message, Order, User, Notification } from "../models/index.js";
import { ApiError } from "../utils/apiError.js";
import { sendResponse } from "../utils/apiResponse.js";

const { window } = new JSDOM("");
const domPurifyInstance = DOMPurify(window);

export class MessageController {
  static async sendMessage(req, res, next) {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const { content, orderId, recipient_identifier } = req.body;
      const sanitizedContent = domPurifyInstance.sanitize(content, { ALLOWED_TAGS: [] });

      if (!sanitizedContent || sanitizedContent.trim().length === 0) {
        throw new ApiError("Message content cannot be empty", 400);
      }

      // Validate order
      const order = await Order.findById(orderId)
        .populate("shipper")
        .populate("driver")
        .populate("vehicle")
        .populate("customer")
        .session(session);

      if (!order) {
        throw new ApiError("Order not found", 404);
      }

      // Check sender
      const user = await User.findById(req.user._id).session(session);
      if (!user) {
        throw new ApiError("User not found", 404);
      }
      if (user.isBlocked) {
        throw new ApiError("User is blocked", 403);
      }

      // Determine recipient using email directly from the database
      let recipientId = null;
      if (recipient_identifier) {
        const recipient = await User.findOne({ email: recipient_identifier }).session(session);
        if (!recipient) {
          throw new ApiError("Recipient not found", 404);
        }
        recipientId = recipient._id;
      }

      // Create message
      const message = new Message({
        sender: req.user._id,
        order: orderId,
        content: sanitizedContent,
        readBy: [req.user._id],
        ...(recipientId && { receiver: recipientId }),
      });

      await message.save({ session });

      // Notify associated users or specific recipient
      const associatedUsers = new Set([
        order.shipper._id.toString(),
        order.customer.toString(),
        order.vehicle ? order.vehicle.owner.toString() : null,
        order.driver ? order.driver.user.toString() : null,
      ].filter(id => id && id !== req.user._id.toString()));

      if (recipientId) {
        associatedUsers.clear();
        associatedUsers.add(recipientId.toString());
      }

      for (const userId of associatedUsers) {
        const notification = new Notification({
          userId,
          type: "new_message",
          message: `New message in order ${orderId}`,
          role: (await User.findById(userId)).role,
          metadata: { orderId },
        });
        await notification.save({ session });

        req.app.get("io").to(`user_${userId}`).emit("message_notification", {
          orderId,
          senderId: req.user._id,
          content: sanitizedContent.substring(0, 50) + (sanitizedContent.length > 50 ? "..." : ""),
        });
      }

      // Emit to order room
      await message.populate("sender", "full_name profile_picture role");
      req.app.get("io").to(`order_${orderId}`).emit("new_message", message);

      await session.commitTransaction();

      sendResponse(res, 201, { message }, "Message sent successfully");
    } catch (error) {
      await session.abortTransaction();
      next(error);
    } finally {
      session.endSession();
    }
  }

  // Other methods remain unchanged: sendMessageByIdentifier, getOrderMessages, getConversation, getConversations
  static async sendMessageByIdentifier(req, res, next) {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const { content, recipient_identifier, orderId } = req.body;
      const sanitizedContent = dompurify.sanitize(content, { ALLOWED_TAGS: [] });

      if (!sanitizedContent || sanitizedContent.trim().length === 0) {
        throw new ApiError("Message content cannot be empty", 400);
      }

      if (!recipient_identifier) {
        throw new ApiError("Recipient email is required", 400);
      }

      const recipient = await User.findOne({ email: recipient_identifier }).session(session);
      if (!recipient) {
        throw new ApiError("Recipient not found", 404);
      }

      let order = null;
      if (orderId) {
        order = await Order.findById(orderId).session(session);
        if (!order) {
          throw new ApiError("Order not found", 404);
        }
      }

      const user = await User.findById(req.user._id).session(session);
      if (!user) {
        throw new ApiError("User not found", 404);
      }
      if (user.isBlocked) {
        throw new ApiError("User is blocked", 403);
      }

      const message = new Message({
        sender: req.user._id,
        order: orderId || null,
        content: sanitizedContent,
        receiver: recipient._id,
        readBy: [req.user._id],
      });

      await message.save({ session });

      const notification = new Notification({
        userId: recipient._id,
        type: "new_message",
        message: `New message from ${user.full_name}${orderId ? ` in order ${orderId}` : ""}`,
        role: recipient.role,
        metadata: { orderId: orderId || null },
      });
      await notification.save({ session });

      req.app.get("io").to(`user_${recipient._id}`).emit("message_notification", {
        orderId: orderId || null,
        senderId: req.user._id,
        content: sanitizedContent.substring(0, 50) + (sanitizedContent.length > 50 ? "..." : ""),
      });

      if (orderId) {
        await message.populate("sender", "full_name profile_picture role");
        req.app.get("io").to(`order_${orderId}`).emit("new_message", message);
      }

      await session.commitTransaction();

      sendResponse(res, 201, { message }, "Message sent successfully");
    } catch (error) {
      await session.abortTransaction();
      next(error);
    } finally {
      session.endSession();
    }
  }

  static async getOrderMessages(req, res, next) {
    try {
      const { orderId } = req.params;
      const { page = 1, limit = 20, direction = "up", lastMessageId } = req.query;
      const parsedLimit = Math.min(Number.parseInt(limit) || 20, 100);
      const parsedPage = Number.parseInt(page) || 1;

      const order = await Order.findById(orderId)
        .populate("shipper")
        .populate("driver")
        .populate("vehicle")
        .populate("customer");

      if (!order) {
        throw new ApiError("Order not found", 404);
      }

      const user = await User.findById(req.user._id);
      if (!user) {
        throw new ApiError("User not found", 404);
      }
      if (user.isBlocked) {
        throw new ApiError("User is blocked", 403);
      }

      let query = { order: orderId };
      let sort = { createdAt: -1 };
      let skip = (parsedPage - 1) * parsedLimit;

      if (direction === "down" && lastMessageId) {
        const lastMessage = await Message.findById(lastMessageId);
        if (!lastMessage) {
          throw new ApiError("Invalid last message ID", 400);
        }
        query.createdAt = { $gt: lastMessage.createdAt };
        sort = { createdAt: 1 };
        skip = 0;
      } else if (lastMessageId) {
        const lastMessage = await Message.findById(lastMessageId);
        if (!lastMessage) {
          throw new ApiError("Invalid last message ID", 400);
        }
        query.createdAt = { $lt: lastMessage.createdAt };
      }

      let messages = await Message.find(query)
        .populate("sender", "full_name profile_picture role")
        .sort(sort)
        .skip(skip)
        .limit(parsedLimit);

      if (direction !== "down") {
        messages = messages.reverse();
      }

      const messageIds = messages.map(msg => msg._id);
      await Message.updateMany(
        { _id: { $in: messageIds }, readBy: { $ne: req.user._id } },
        { $addToSet: { readBy: req.user._id } }
      );

      const total = await Message.countDocuments({ order: orderId });
      const hasMore = direction === "down"
        ? (await Message.countDocuments({ order: orderId, createdAt: { $gt: messages[messages.length - 1]?.createdAt || new Date() } })) > 0
        : total > parsedPage * parsedLimit;

      sendResponse(
        res,
        200,
        {
          messages,
          order: {
            _id: order._id,
            pickup_location: order.pickup_location,
            dropoff_location: order.dropoff_location,
            status: order.status,
          },
          pagination: {
            page: parsedPage,
            limit: parsedLimit,
            total,
            pages: Math.ceil(total / parsedLimit),
            hasMore,
            direction,
          },
        },
        "Order messages retrieved successfully"
      );
    } catch (error) {
      next(error);
    }
  }

  static async getConversation(req, res, next) {
    try {
      const { userId } = req.params;
      const { page = 1, limit = 50, orderId } = req.query;
      const skip = (page - 1) * limit;

      const query = {
        $or: [
          { sender: req.user._id, receiver: userId },
          { sender: userId, receiver: req.user._id },
        ],
      };

      if (orderId) {
        query.order = orderId;
      }

      const messages = await Message.find(query)
        .populate("sender", "full_name profile_picture")
        .populate("receiver", "full_name profile_picture")
        .populate("order", "pickup_location dropoff_location")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Number.parseInt(limit));

      const total = await Message.countDocuments(query);

      sendResponse(
        res,
        200,
        {
          messages: messages.reverse(),
          pagination: {
            page: Number.parseInt(page),
            limit: Number.parseInt(limit),
            total,
            pages: Math.ceil(total / limit),
          },
        },
        "Conversation retrieved successfully"
      );
    } catch (error) {
      next(error);
    }
  }

  static async getConversations(req, res, next) {
    try {
      const { page = 1, limit = 20 } = req.query;
      const skip = (page - 1) * limit;

      const conversations = await Message.aggregate([
        {
          $match: {
            $or: [
              { sender: new mongoose.Types.ObjectId(req.user._id) },
              { receiver: new mongoose.Types.ObjectId(req.user._id) },
            ],
          },
        },
        {
          $sort: { createdAt: -1 },
        },
        {
          $group: {
            _id: {
              $cond: [{ $eq: ["$sender", new mongoose.Types.ObjectId(req.user._id)] }, "$receiver", "$sender"],
            },
            lastMessage: { $first: "$$ROOT" },
            unreadCount: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $eq: ["$receiver", new mongoose.Types.ObjectId(req.user._id)] },
                      { $eq: ["$read", false] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
          },
        },
        {
          $lookup: {
            from: "users",
            localField: "_id",
            foreignField: "_id",
            as: "user",
          },
        },
        {
          $unwind: "$user",
        },
        {
          $project: {
            user: {
              _id: "$user._id",
              full_name: "$user.full_name",
              profile_picture: "$user.profile_picture",
              role: "$user.role",
            },
            lastMessage: "$lastMessage",
            unreadCount: "$unreadCount",
          },
        },
        {
          $sort: { "lastMessage.createdAt": -1 },
        },
        {
          $skip: skip,
        },
        {
          $limit: Number.parseInt(limit),
        },
      ]);

      sendResponse(res, 200, { conversations }, "Recent conversations retrieved successfully");
    } catch (error) {
      next(error);
    }
  }
}