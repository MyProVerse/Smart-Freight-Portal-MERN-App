import mongoose from "mongoose"
import { User, Referral, ReferralStatus } from "../models/index.js"
import { ApiError } from "../utils/apiError.js"
import { logger } from "../utils/logger.js"
import { SMSService } from "./smsService.js"
import { normalizePhoneNumber } from "../utils/authUtils.js"

export class ReferralService {
  // Send referral invitation
  static async sendReferralInvitation({ referrerId, phoneNumber, message }) {
    try {
      const referrer = await User.findById(referrerId)
      if (!referrer) {
        throw new ApiError("Referrer not found", 404)
      }

      const normalizedPhone = normalizePhoneNumber(phoneNumber)
      const existingUser = await User.findOne({ phone_number: normalizedPhone })
      if (existingUser) {
        throw new ApiError("User already exists with this phone number", 400)
      }

      const invitationMessage =
        message ||
        `${referrer.full_name} invited you to join Smart Freight Portal! Use referral code: ${referrer.referralCode} to earn 100 XP points. Download now!`

      await SMSService.sendReferralInvite(normalizedPhone, referrer.referralCode, referrer.full_name)

      logger.info(`Referral invitation sent from ${referrerId} to ${phoneNumber}`)

      return {
        success: true,
        referralCode: referrer.referralCode,
        message: "Referral invitation sent successfully",
      }
    } catch (error) {
      logger.error(`Error sending referral invitation: ${error.message}`)
      if (error instanceof ApiError) {
        throw error
      }
      throw new ApiError(`Error sending referral invitation: ${error.message}`, 500)
    }
  }

  // Process referral when new user registers
  static async processReferral({ referralCode, newUserId }) {
    const session = await mongoose.startSession()
    session.startTransaction()

    try {
      if (!referralCode) {
        return { processed: false, message: "No referral code provided" }
      }

      // Find referrer
      const referrer = await User.findOne({ referralCode }).session(session)
      if (!referrer) {
        logger.warn(`Invalid referral code used: ${referralCode}`)
        return { processed: false, message: "Invalid referral code" }
      }

      // Check if user already has a referrer
      const newUser = await User.findById(newUserId).session(session)
      if (newUser.referredBy) {
        return { processed: false, message: "User already has a referrer" }
      }

      // Update new user with referrer
      newUser.referredBy = referrer._id
      await newUser.save({ session })

      // Create referral record
      const referral = new Referral({
        referrer: referrer._id,
        referredUser: newUserId,
        rewardAmount: 100,
        status: ReferralStatus.PENDING,
      })
      await referral.save({ session })

      await session.commitTransaction()
      session.endSession()

      return {
        processed: true,
        referrer: {
          id: referrer._id,
          name: referrer.full_name,
        },
        rewardAmount: 100,
        message: "Referral processed successfully",
      }
    } catch (error) {
      await session.abortTransaction()
      session.endSession()
      logger.error(`Error processing referral: ${error.message}`)
      throw new ApiError(`Error processing referral: ${error.message}`, 500)
    }
  }
}