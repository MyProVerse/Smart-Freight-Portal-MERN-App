
import express from "express"
import { DocumentController } from "../controllers/documentController.js"
import { protect, restrictTo, adminOnly } from "../middleware/authMiddleware.js"

const router = express.Router()

// All routes require authentication
router.use(protect)

// Generate documents
router.post("/:orderId/invoice", restrictTo("shipper", "admin"), DocumentController.generateInvoice)
router.post("/:orderId/manifest", restrictTo("shipper", "driver", "carrier", "admin"), DocumentController.generateManifest)
router.post("/:orderId/details", restrictTo("shipper", "driver", "carrier", "admin", "customer"), DocumentController.generateOrderDetails)

// View and download documents
router.get("/:id/view", restrictTo("shipper", "driver", "carrier", "admin"), DocumentController.viewDocument)
router.get("/:id/download", restrictTo("shipper", "driver", "carrier", "admin"), DocumentController.downloadDocument)

// Retrieve documents
router.get("/:orderId", restrictTo("shipper", "driver", "carrier", "admin"), DocumentController.getOrderDocuments)
router.get("/single/:id", restrictTo("shipper", "driver", "carrier", "admin"), DocumentController.getDocument)
router.get("/", adminOnly, DocumentController.getAllDocuments)

export default router
