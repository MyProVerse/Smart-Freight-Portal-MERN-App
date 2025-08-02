import { ReferralService } from "../services/referralService.js";
import { ApiError } from "../utils/apiError.js";
import { sendResponse } from "../utils/apiResponse.js";

export class ReferralController {
  // Send referral invitation
  static async sendInvitation(req, res, next) {
    try {
      const { phoneNumber, message } = req.body;
      const referrerId = req.user._id;

      if (!phoneNumber) {
        throw new ApiError("Phone number is required", 400);
      }

      const result = await ReferralService.sendReferralInvitation({
        referrerId,
        phoneNumber,
        message,
      });

      res.set("Cache-Control", "no-store");
      sendResponse(res, 200, result, "Referral invitation sent successfully");
    } catch (error) {
      next(error);
    }
  }
}