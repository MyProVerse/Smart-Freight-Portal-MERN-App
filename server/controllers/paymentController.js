// paymentController.js
import mongoose from "mongoose";
import { Order, Payment, PaymentStatus } from "../models/index.js";
import { ApiError } from "../utils/apiError.js";
import { sendResponse } from "../utils/apiResponse.js";
import { NotificationService } from "../services/notificationService.js";
import { DocumentController } from "../controllers/documentController.js";

export class PaymentController {
  static async processPayment(req, res, next) {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const { orderId } = req.params;
      const { payment_method, phone_number } = req.body;

      const order = await Order.findById(orderId)
        .select("shipper price customer")
        .session(session);

      if (!order) {
        throw new ApiError("Order not found", 404);
      }

      if (order.shipper.toString() !== req.user._id.toString()) {
        throw new ApiError("Only the shipper can pay for this order", 403);
      }

      const existingPayment = await Payment.findOne({
        order: orderId,
        status: { $in: [PaymentStatus.SUCCEEDED, PaymentStatus.PAID] },
      }).session(session);

      if (existingPayment) {
        throw new ApiError("Order is already paid", 400);
      }

      const paymentResult = {
        transaction_id: `TXN_${Date.now()}`,
        status: PaymentStatus.SUCCEEDED,
        metadata: { mock: true, processed_at: new Date().toISOString() },
      };

      const payment = new Payment({
        order: orderId,
        amount: order.price,
        payment_method,
        transaction_id: paymentResult.transaction_id,
        status: paymentResult.status,
        metadata: {
          phone_number,
          order_id: orderId,
          processed_at: new Date().toISOString(),
        },
      });

      await payment.save({ session });

      order.payments.push(payment._id);
      await order.save({ session });

      const generateInvoiceReq = {
        ...req,
        params: { orderId },
        user: req.user,
      };
      const generateInvoiceRes = {
        status: (code) => ({
          json: (data) => data,
        }),
      };
      const invoiceResult = await DocumentController.generateInvoice(generateInvoiceReq, generateInvoiceRes, (err) => {
        if (err) throw err;
      });

      const document = invoiceResult.document;

      order.documents.push(document._id);
      await order.save({ session });

      await session.commitTransaction();

      await NotificationService.createNotification({
        userId: req.user._id,
        type: "payment_success",
        message: `Payment of PKR ${order.price} processed successfully for order ${orderId}`,
        metadata: { orderId, paymentId: payment._id },
        role: req.user.role,
      });

      const io = req.app.get("io");
      io.to(`order_${orderId}`).emit("payment_processed", {
        orderId,
        paymentId: payment._id,
        amount: order.price,
        status: paymentResult.status,
      });

      sendResponse(
        res,
        200,
        {
          payment,
          invoice: document,
          amount: order.price,
          status: paymentResult.status,
        },
        "Payment processed successfully"
      );
    } catch (error) {
      await session.abortTransaction();

      await NotificationService.createNotification({
        userId: req.user._id,
        type: "payment_failure",
        message: `Payment failed for order ${req.body.orderId || orderId}. Please try again.`,
        metadata: { orderId: req.body.orderId || orderId },
        role: req.user.role,
      });

      next(error);
    } finally {
      session.endSession();
    }
  }

  static async handleJazzCashCallback(req, res, next) {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const { pp_TxnRefNo, pp_ResponseCode, pp_Amount, pp_BillReference } = req.body;

      if (!pp_TxnRefNo || !pp_ResponseCode) {
        throw new ApiError("Invalid callback data", 400);
      }

      const orderId = pp_BillReference.replace("ORDER_", "");
      const order = await Order.findById(orderId).session(session);
      if (!order) {
        throw new ApiError("Order not found", 404);
      }

      const payment = await Payment.findOne({ transaction_id: pp_TxnRefNo }).session(session);
      if (!payment) {
        throw new ApiError("Payment not found", 404);
      }

      if (payment.status === PaymentStatus.SUCCEEDED || payment.status === PaymentStatus.PAID) {
        throw new ApiError("Payment already processed", 400);
      }

      if (payment.metadata.mock) {
        await session.commitTransaction();
        sendResponse(res, 200, { payment }, "Payment callback processed");
        return;
      }

      let newStatus;
      if (pp_ResponseCode === "000") {
        newStatus = PaymentStatus.SUCCEEDED;
      } else if (pp_ResponseCode === "121") {
        newStatus = PaymentStatus.PENDING;
      } else {
        newStatus = PaymentStatus.FAILED;
      }

      payment.status = newStatus;
      payment.callback_data = req.body;
      payment.metadata.callback_received_at = new Date().toISOString();
      await payment.save({ session });

      if (newStatus === PaymentStatus.SUCCEEDED) {
        order.payments.push(payment._id);
        await order.save({ session });

        const generateInvoiceReq = {
          ...req,
          params: { orderId },
          user: await User.findById(order.shipper).session(session),
        };
        const generateInvoiceRes = {
          status: (code) => ({
            json: (data) => data,
          }),
        };
        const invoiceResult = await DocumentController.generateInvoice(generateInvoiceReq, generateInvoiceRes, (err) => {
          if (err) throw err;
        });

        const document = invoiceResult.document;

        order.documents.push(document._id);
        await order.save({ session });

        await NotificationService.createNotification({
          userId: order.shipper,
          type: "payment_success",
          message: `Payment of PKR ${pp_Amount / 100} processed successfully for order ${orderId}`,
          metadata: { orderId, paymentId: payment._id },
          role: "shipper",
        });

        const io = req.app.get("io");
        io.to(`order_${orderId}`).emit("payment_processed", {
          orderId,
          paymentId: payment._id,
          amount: pp_Amount / 100,
          status: "succeeded",
        });
      } else if (newStatus === PaymentStatus.FAILED) {
        await NotificationService.createNotification({
          userId: order.shipper,
          type: "payment_failure",
          message: `Payment failed for order ${orderId}. Please try again.`,
          metadata: { orderId, paymentId: payment._id },
          role: "shipper",
        });
      }

      await session.commitTransaction();
      sendResponse(res, 200, { payment }, `Payment callback processed: ${newStatus}`);
    } catch (error) {
      await session.abortTransaction();
      next(error);
    } finally {
      session.endSession();
    }
  }

  static async getPaymentHistory(req, res, next) {
    try {
      const { page = 1, limit = 10, status } = req.query;
      const skip = (page - 1) * limit;

      const query = {};

      if (req.user.role === "shipper") {
        const orders = await Order.find({ shipper: req.user._id }).select("_id");
        const orderIds = orders.map((order) => order._id);
        query.order = { $in: orderIds };
      } else if (req.user.role !== "admin") {
        throw new ApiError("Access denied", 403);
      }

      if (status) {
        query.status = status;
      }

      const payments = await Payment.find(query)
        .select("order amount payment_method status createdAt transaction_id")
        .populate({
          path: "order",
          select: "shipper customer price status",
          populate: [
            { path: "shipper", select: "full_name email" },
            { path: "customer", select: "full_name email" },
          ],
        })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Number.parseInt(limit));

      const total = await Payment.countDocuments(query);

      sendResponse(
        res,
        200,
        {
          payments,
          pagination: {
            page: Number.parseInt(page),
            limit: Number.parseInt(limit),
            total,
            pages: Math.ceil(total / limit),
          },
        },
        "Payment history retrieved successfully"
      );
    } catch (error) {
      next(error);
    }
  }

  static async getPayment(req, res, next) {
    try {
      const { id } = req.params;

      const payment = await Payment.findById(id)
        .select("order amount payment_method status createdAt transaction_id metadata callback_data")
        .populate({
          path: "order",
          select: "shipper customer price status",
          populate: [
            { path: "shipper", select: "full_name email phone_number" },
            { path: "customer", select: "full_name email phone_number" },
          ],
        });

      if (!payment) {
        throw new ApiError("Payment not found", 404);
      }

      const hasAccess = req.user.role === "admin" || payment.order.shipper._id.toString() === req.user._id.toString();

      if (!hasAccess) {
        throw new ApiError("Access denied", 403);
      }

      sendResponse(res, 200, { payment }, "Payment retrieved successfully");
    } catch (error) {
      next(error);
    }
  }
}