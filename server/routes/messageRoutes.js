import express from "express"
import { MessageController } from "../controllers/messageController.js"
import { protect } from "../middleware/authMiddleware.js"

const router = express.Router()

// All routes require authentication
router.use(protect)

// Message operations
router.post("/", MessageController.sendMessage)
router.post("/by-identifier", MessageController.sendMessageByIdentifier)
router.get("/conversations", MessageController.getConversations)
router.get("/conversation/:userId", MessageController.getConversation)
router.get("/order/:orderId", MessageController.getOrderMessages)

export default router