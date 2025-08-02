import express from "express"
import { ReferralController } from "../controllers/referralController.js"
import { protect } from "../middleware/authMiddleware.js"

const router = express.Router()

// All routes require authentication
router.use(protect)

// Send referral invitation
router.post(
  "/invite",
  ReferralController.sendInvitation
)

export default router