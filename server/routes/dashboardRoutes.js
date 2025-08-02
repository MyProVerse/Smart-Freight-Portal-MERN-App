import express from "express"
import { DashboardController } from "../controllers/dashboardController.js"
import { protect, restrictTo } from "../middleware/authMiddleware.js"
import { globalRateLimit } from "../middleware/rateLimitMiddleware.js"

const router = express.Router()

router.get(
  "/",
  globalRateLimit,
  protect,
  restrictTo("admin", "shipper", "carrier", "driver", "customer"),
  DashboardController.getDashboardData
)

export default router