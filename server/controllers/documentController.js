// documentController.js
import mongoose from "mongoose";
import { Order, Document, DocumentType } from "../models/index.js";
import { ApiError } from "../utils/apiError.js";
import { sendResponse } from "../utils/apiResponse.js";
import { logger } from "../utils/logger.js";
import DOMPurify from "dompurify";
import { JSDOM } from "jsdom";

const { window } = new JSDOM("");
const dompurify = DOMPurify(window);

export class DocumentController {
  static async generateInvoice(req, res, next) {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const { orderId } = req.params;

      const order = await Order.findById(orderId)
        .populate("shipper", "full_name email phone_number ntn")
        .populate("pickup_location", "address")
        .populate("dropoff_location", "address")
        .session(session);

      if (!order) {
        throw new ApiError("Order not found", 404);
      }

      const hasAccess = req.user.role === "admin" || order.shipper._id.toString() === req.user._id.toString();
      if (!hasAccess) {
        throw new ApiError("Access denied", 403);
      }

      const invoiceHtml = `
        <html>
          <head>
            <title>Invoice for Order #${orderId}</title>
            <style>
              body { font-family: Arial, sans-serif; }
              .header { color: #1E88E5; font-size: 20px; }
              .details { margin-top: 20px; }
              .total { font-weight: bold; }
            </style>
          </head>
          <body>
            <div class="header">SMART FREIGHT PORTAL - INVOICE</div>
            <div class="details">
              <p>Invoice #: INV-${orderId.slice(-8)}</p>
              <p>Date: ${new Date().toLocaleDateString()}</p>
              <p>Order #: ${orderId}</p>
            </div>
            <div class="details">
              <h3>Bill To:</h3>
              <p>${order.shipper.full_name}</p>
              <p>${order.shipper.email}</p>
              <p>${order.shipper.phone_number}</p>
              <p>NTN: ${order.shipper.ntn || "N/A"}</p>
            </div>
            <div class="details">
              <h3>Service Details:</h3>
              <p>Freight Transportation</p>
              <p>Weight: ${order.weight} kg</p>
              <p>Distance: N/A</p>
              <p>Amount: PKR ${order.price.toFixed(2)}</p>
            </div>
            <div class="total">
              <p>Platform Fee (5%): PKR ${(order.price * 0.05).toFixed(2)}</p>
              <p>Total Amount: PKR ${(order.price + order.price * 0.05).toFixed(2)}</p>
            </div>
          </body>
        </html>
      `;

      const sanitizedHtml = dompurify.sanitize(invoiceHtml);

      const document = new Document({
        order: orderId,
        type: DocumentType.INVOICE,
        content: sanitizedHtml,
        ntn: order.shipper.ntn || "1234567-8",
      });

      await document.save({ session });

      order.documents.push(document._id);
      await order.save({ session });

      await session.commitTransaction();

      logger.info(`Invoice generated for order: ${orderId}`);
      sendResponse(res, 200, { document, invoiceHtml: sanitizedHtml }, "Invoice generated successfully");
    } catch (error) {
      await session.abortTransaction();
      logger.error(`Invoice generation failed: ${error.message}`);
      next(error);
    } finally {
      session.endSession();
    }
  }

  static async generateManifest(req, res, next) {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const { orderId } = req.params;

      const order = await Order.findById(orderId)
        .populate("shipper", "full_name email phone_number ntn")
        .populate("customer", "full_name email phone_number")
        .populate("driver", "licence_no user")
        .populate("vehicle", "vehicle_model licence_plate owner")
        .populate("pickup_location", "address")
        .populate("dropoff_location", "address")
        .session(session);

      if (!order) {
        throw new ApiError("Order not found", 404);
      }

      const hasAccess =
        req.user.role === "admin" ||
        order.shipper._id.toString() === req.user._id.toString() ||
        (order.driver && order.driver.user.toString() === req.user._id.toString()) ||
        (order.vehicle && order.vehicle.owner.toString() === req.user._id.toString());

      if (!hasAccess) {
        throw new ApiError("Access denied", 403);
      }

      const manifestHtml = `
        <html>
          <head>
            <title>Manifest for Order #${orderId}</title>
            <style>
              body { font-family: Arial, sans-serif; }
              .header { color: #1E88E5; font-size: 20px; }
              .details { margin-top: 20px; }
            </style>
          </head>
          <body>
            <div class="header">DELIVERY MANIFEST</div>
            <div class="details">
              <p>Manifest #: MAN-${orderId.slice(-8)}</p>
              <p>Date: ${new Date().toLocaleDateString()}</p>
              <p>Order #: ${orderId}</p>
            </div>
            <div class="details">
              <h3>Shipper Details:</h3>
              <p>${order.shipper.full_name}</p>
              <p>${order.shipper.email}</p>
              <p>${order.shipper.phone_number}</p>
              <p>NTN: ${order.shipper.ntn || "N/A"}</p>
            </div>
            <div class="details">
              <h3>Consignee Details:</h3>
              <p>${order.customer.full_name}</p>
              <p>${order.customer.email}</p>
              <p>${order.customer.phone_number}</p>
            </div>
            <div class="details">
              <h3>Route Information:</h3>
              <p>Pickup Location: ${order.pickup_location.address}</p>
              <p>Dropoff Location: ${order.dropoff_location.address}</p>
            </div>
            <div class="details">
              <h3>Cargo Details:</h3>
              <p>Weight: ${order.weight} kg</p>
              <p>Dimensions: ${order.dimensions.length} x ${order.dimensions.width} x ${order.dimensions.height} cm</p>
            </div>
          </body>
        </html>
      `;

      const sanitizedHtml = dompurify.sanitize(manifestHtml);

      const document = new Document({
        order: orderId,
        type: DocumentType.MANIFEST,
        content: sanitizedHtml,
        ntn: order.shipper.ntn || "1234567-8",
      });

      await document.save({ session });

      order.documents.push(document._id);
      await order.save({ session });

      await session.commitTransaction();

      logger.info(`Manifest generated for order: ${orderId}`);
      sendResponse(res, 200, { document, manifestHtml: sanitizedHtml }, "Manifest generated successfully");
    } catch (error) {
      await session.abortTransaction();
      logger.error(`Manifest generation failed: ${error.message}`);
      next(error);
    } finally {
      session.endSession();
    }
  }

  static async generateOrderDetails(req, res, next) {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const { orderId } = req.params;

      const order = await Order.findById(orderId)
        .populate("shipper", "full_name email phone_number ntn")
        .populate("customer", "full_name email phone_number")
        .populate("driver", "licence_no user")
        .populate("vehicle", "vehicle_model licence_plate owner")
        .populate("pickup_location", "address latitude longitude")
        .populate("dropoff_location", "address latitude longitude")
        .session(session);

      if (!order) {
        throw new ApiError("Order not found", 404);
      }

      const hasAccess =
        req.user.role === "admin" ||
        order.shipper._id.toString() === req.user._id.toString() ||
        (order.driver && order.driver.user.toString() === req.user._id.toString()) ||
        (order.vehicle && order.vehicle.owner.toString() === req.user._id.toString()) ||
        order.customer.toString() === req.user._id.toString();

      if (!hasAccess) {
        throw new ApiError("Access denied", 403);
      }

      const orderDetailsHtml = `
        <html>
          <head>
            <title>Order Details for Order #${orderId}</title>
            <style>
              body { font-family: Arial, sans-serif; margin: 20px; }
              .header { color: #1E88E5; font-size: 24px; text-align: center; }
              .details { margin-top: 20px; }
              .section-title { font-size: 18px; font-weight: bold; margin-top: 20px; }
              .table { width: 100%; border-collapse: collapse; margin-top: 10px; }
              .table th, .table td { border: 1px solid #ddd; padding: 8px; text-align: left; }
              .table th { background-color: #f2f2f2; }
            </style>
          </head>
          <body>
            <div class="header">SMART FREIGHT PORTAL - ORDER DETAILS</div>
            <div class="details">
              <p><strong>Order #:</strong> ${orderId}</p>
              <p><strong>Date:</strong> ${new Date().toLocaleDateString()}</p>
              <p><strong>Status:</strong> ${order.status}</p>
            </div>
            <div class="section-title">Shipper Details</div>
            <div class="details">
              <p><strong>Name:</strong> ${order.shipper.full_name}</p>
              <p><strong>Email:</strong> ${order.shipper.email}</p>
              <p><strong>Phone:</strong> ${order.shipper.phone_number}</p>
              <p><strong>NTN:</strong> ${order.shipper.ntn || "N/A"}</p>
            </div>
            <div class="section-title">Consignee Details</div>
            <div class="details">
              <p><strong>Name:</strong> ${order.customer.full_name}</p>
              <p><strong>Email:</strong> ${order.customer.email}</p>
              <p><strong>Phone:</strong> ${order.customer.phone_number}</p>
            </div>
            <div class="section-title">Route Information</div>
            <div class="details">
              <p><strong>Pickup Location:</strong> ${order.pickup_location.address} (Lat: ${order.pickup_location.latitude}, Long: ${order.pickup_location.longitude})</p>
              <p><strong>Dropoff Location:</strong> ${order.dropoff_location.address} (Lat: ${order.dropoff_location.latitude}, Long: ${order.dropoff_location.longitude})</p>
              <p><strong>Distance:</strong> N/A</p>
            </div>
            <div class="section-title">Cargo Details</div>
            <div class="details">
              <table class="table">
                <tr><th>Weight</th><td>${order.weight} kg</td></tr>
                <tr><th>Dimensions</th><td>${order.dimensions.length} x ${order.dimensions.width} x ${order.dimensions.height} cm</td></tr>
                <tr><th>Price</th><td>PKR ${order.price.toFixed(2)}</td></tr>
                <tr><th>Priority</th><td>${order.priority}</td></tr>
                <tr><th>Pickup Time</th><td>${order.pickup_time ? new Date(order.pickup_time).toLocaleString() : "N/A"}</td></tr>
                <tr><th>Dropoff Time</th><td>${order.dropoff_time ? new Date(order.dropoff_time).toLocaleString() : "N/A"}</td></tr>
                <tr><th>Estimated Pickup Time</th><td>${order.estimatedPickupTime ? new Date(order.estimatedPickupTime).toLocaleString() : "N/A"}</td></tr>
                <tr><th>Estimated Delivery Time</th><td>${order.estimatedDeliveryTime ? new Date(order.estimatedDeliveryTime).toLocaleString() : "N/A"}</td></tr>
              </table>
            </div>
            <div class="section-title">Driver & Vehicle</div>
            <div class="details">
              <p><strong>Driver:</strong> ${order.driver ? order.driver.user.full_name + " (Licence: " + order.driver.licence_no + ")" : "Not Assigned"}</p>
              <p><strong>Vehicle:</strong> ${order.vehicle ? `${order.vehicle.vehicle_model} (Plate: ${order.vehicle.licence_plate})` : "Not Assigned"}</p>
            </div>
            <div class="section-title">Attachments</div>
            <div class="details">
              ${
                order.consigner_attachments.length > 0
                  ? `<ul>${order.consigner_attachments
                      .map((att) => `<li><a href="${att.url}" target="_blank">${att.file_name} (${att.type}, ${att.size} bytes)</a></li>`)
                      .join("")}</ul>`
                  : "<p>No attachments</p>"
              }
            </div>
          </body>
        </html>
      `;

      const sanitizedHtml = dompurify.sanitize(orderDetailsHtml);

      const document = new Document({
        order: orderId,
        type: DocumentType.COMPLIANCE,
        content: sanitizedHtml,
        ntn: order.shipper.ntn || "1234567-8",
      });

      await document.save({ session });

      order.documents.push(document._id);
      await order.save({ session });

      await session.commitTransaction();

      logger.info(`Order details generated for order: ${orderId}`);
      sendResponse(res, 200, { document, orderDetailsHtml: sanitizedHtml }, "Order details generated successfully");
    } catch (error) {
      await session.abortTransaction();
      logger.error(`Order details generation failed: ${error.message}`);
      next(error);
    } finally {
      session.endSession();
    }
  }

  static async viewDocument(req, res, next) {
    try {
      const { id } = req.params;

      if (!mongoose.isValidObjectId(id)) {
        throw new ApiError("Invalid document ID", 400);
      }

      const document = await Document.findById(id).populate({
        path: "order",
        select: "shipper driver vehicle",
        populate: [
          { path: "shipper", select: "full_name email" },
          { path: "driver", select: "user" },
          { path: "vehicle", select: "owner" },
        ],
      });

      if (!document) {
        throw new ApiError("Document not found", 404);
      }

      const order = document.order;
      const hasAccess =
        req.user.role === "admin" ||
        order.shipper._id.toString() === req.user._id.toString() ||
        (order.driver && order.driver.user.toString() === req.user._id.toString()) ||
        (order.vehicle && order.vehicle.owner.toString() === req.user._id.toString());

      if (!hasAccess) {
        throw new ApiError("Access denied", 403);
      }

      const sanitizedHtml = dompurify.sanitize(document.content);

      res.setHeader("Content-Type", "text/html");
      res.send(sanitizedHtml);
    } catch (error) {
      logger.error(`View document failed: ${error.message}`);
      next(error);
    }
  }

  static async downloadDocument(req, res, next) {
    try {
      const { id } = req.params;

      if (!mongoose.isValidObjectId(id)) {
        throw new ApiError("Invalid document ID", 400);
      }

      const document = await Document.findById(id).populate({
        path: "order",
        select: "shipper driver vehicle",
        populate: [
          { path: "shipper", select: "full_name email" },
          { path: "driver", select: "user" },
          { path: "vehicle", select: "owner" },
        ],
      });

      if (!document) {
        throw new ApiError("Document not found", 404);
      }

      const order = document.order;
      const hasAccess =
        req.user.role === "admin" ||
        order.shipper._id.toString() === req.user._id.toString() ||
        (order.driver && order.driver.user.toString() === req.user._id.toString()) ||
        (order.vehicle && order.vehicle.owner.toString() === req.user._id.toString());

      if (!hasAccess) {
        throw new ApiError("Access denied", 403);
      }

      const sanitizedHtml = dompurify.sanitize(document.content);

      res.setHeader("Content-Disposition", `attachment; filename=${document.type}_${document.order}.html`);
      res.setHeader("Content-Type", "text/html");
      res.send(sanitizedHtml);
    } catch (error) {
      logger.error(`Download document failed: ${error.message}`);
      next(error);
    }
  }

  static async getOrderDocuments(req, res, next) {
    try {
      const { orderId } = req.params;

      if (!mongoose.isValidObjectId(orderId)) {
        throw new ApiError("Invalid order ID", 400);
      }

      const order = await Order.findById(orderId)
        .select("shipper driver vehicle")
        .populate("shipper", "full_name email")
        .populate("driver", "user")
        .populate("vehicle", "owner");

      if (!order) {
        throw new ApiError("Order not found", 404);
      }

      const hasAccess =
        req.user.role === "admin" ||
        order.shipper._id.toString() === req.user._id.toString() ||
        (order.driver && order.driver.user.toString() === req.user._id.toString()) ||
        (order.vehicle && order.vehicle.owner.toString() === req.user._id.toString());

      if (!hasAccess) {
        throw new ApiError("Access denied", 403);
      }

      const documents = await Document.find({ order: orderId })
        .select("_id type content ntn createdAt")
        .sort({ createdAt: -1 });

      sendResponse(res, 200, { documents }, "Order documents retrieved successfully");
    } catch (error) {
      logger.error(`Get order documents failed: ${error.message}`);
      next(error);
    }
  }

  static async getDocument(req, res, next) {
    try {
      const { id } = req.params;

      if (!mongoose.isValidObjectId(id)) {
        throw new ApiError("Invalid document ID", 400);
      }

      const document = await Document.findById(id)
        .select("_id type content ntn createdAt")
        .populate({
          path: "order",
          select: "shipper driver vehicle",
          populate: [
            { path: "shipper", select: "full_name email" },
            { path: "driver", select: "user" },
            { path: "vehicle", select: "owner" },
          ],
        });

      if (!document) {
        throw new ApiError("Document not found", 404);
      }

      const order = document.order;
      const hasAccess =
        req.user.role === "admin" ||
        order.shipper._id.toString() === req.user._id.toString() ||
        (order.driver && order.driver.user.toString() === req.user._id.toString()) ||
        (order.vehicle && order.vehicle.owner.toString() === req.user._id.toString());

      if (!hasAccess) {
        throw new ApiError("Access denied", 403);
      }

      sendResponse(res, 200, { document }, "Document retrieved successfully");
    } catch (error) {
      logger.error(`Get document failed: ${error.message}`);
      next(error);
    }
  }

  static async getAllDocuments(req, res, next) {
    try {
      const { page = 1, limit = 10, type, orderId } = req.query;
      const skip = (page - 1) * limit;

      if (req.user.role !== "admin") {
        throw new ApiError("Access denied", 403);
      }

      const query = {};
      if (type) {
        query.type = type;
      }
      if (orderId) {
        query.order = orderId;
      }

      const documents = await Document.find(query)
        .select("_id type content ntn createdAt")
        .populate({
          path: "order",
          select: "shipper pickup_location dropoff_location",
          populate: [
            { path: "shipper", select: "full_name email" },
            { path: "pickup_location", select: "address" },
            { path: "dropoff_location", select: "address" },
          ],
        })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Number.parseInt(limit));

      const total = await Document.countDocuments(query);

      sendResponse(
        res,
        200,
        {
          documents,
          pagination: {
            page: Number.parseInt(page),
            limit: Number.parseInt(limit),
            total,
            pages: Math.ceil(total / limit),
          },
        },
        "Documents retrieved successfully"
      );
    } catch (error) {
      logger.error(`Get all documents failed: ${error.message}`);
      next(error);
    }
  }
}