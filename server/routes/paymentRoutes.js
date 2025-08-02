import express from "express";
import { PaymentController } from "../controllers/paymentController.js";
import { protect, shipperOnly, restrictTo } from "../middleware/authMiddleware.js";
// import { validate } from "../middleware/validateMiddleware.js";
// import { paymentSchema } from "../utils/validators.js";

const router = express.Router();

// All routes require authentication
router.use(protect);

// Payment processing and history
router.post("/:orderId/process", shipperOnly, PaymentController.processPayment);
router.get("/history", restrictTo("shipper", "admin"), PaymentController.getPaymentHistory);
router.get("/:id", restrictTo("shipper", "admin"), PaymentController.getPayment);
router.post("/callback", PaymentController.handleJazzCashCallback);

export default router;