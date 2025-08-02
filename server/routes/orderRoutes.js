import express from "express"
import { OrderController } from "../controllers/orderController.js"
import { protect, shipperOnly, adminAndCarrier, shipperAndAdmin, driverOnly, customerOnly } from "../middleware/authMiddleware.js"
import { validateOrder, validateQuote, validateAssignment, validateConfirmDelivery } from "../validators/orderValidator.js"
import { upload } from "../middleware/uploadMiddleware.js"

const router = express.Router()

router.use(protect)

router.post("/quote", validateQuote, OrderController.getQuote)

router.post(
  "/",
  shipperOnly,
  upload.array("consigner_attachments", 5),
  validateOrder,
  OrderController.createOrder
)

router.get("/", protect, OrderController.getAllOrders)

router.get("/:id",protect, OrderController.getOrderById)

router.get("/:id/tracking", OrderController.getOrderTracking)

router.get("/:id/find-assignments", adminAndCarrier, OrderController.findAssignments)

router.patch("/:id/assign", adminAndCarrier, validateAssignment, OrderController.assignOrder)

router.patch("/:id/pickup", driverOnly, OrderController.markPickedUp)

router.patch("/:id/complete", driverOnly, OrderController.markCompleted)

router.patch("/:id/cancel", shipperAndAdmin, OrderController.cancelOrder)

router.patch("/:id/confirm-delivery", customerOnly, validateConfirmDelivery, OrderController.confirmDelivery)

router.get("/locations/autocomplete", OrderController.getLocationAutocomplete)

export default router