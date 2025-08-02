import mongoose from "mongoose";
import { User, OTP, Referral, UserRole } from "../models/index.js";
import { ApiError } from "../utils/apiError.js";
import { sendResponse } from "../utils/apiResponse.js";
import {
  hashPassword,
  comparePassword,
  generateOTP,
  sendTokenResponse,
  normalizePhoneNumber,
  generateResetToken,
} from "../utils/authUtils.js";
import { SMSService } from "../services/smsService.js";
import { logger } from "../utils/logger.js";
import {
  userRegistrationSchema,
  otpVerificationSchema,
  loginSchema,
  sendResetOTPSchema,
  passwordResetSchema,
} from "../utils/validators.js";

export class AuthController {
  static async sendRegistrationOTP(req, res, next) {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const { error } = userRegistrationSchema.validate(req.body, { abortEarly: false });
      if (error) {
        throw new ApiError(
          `Validation error: ${error.details.map((d) => d.message).join(", ")}`,
          400
        );
      }

      const { phone_number, role, email, ntn, licence_no, ...registrationData } = req.body;
      const normalizedPhone = normalizePhoneNumber(phone_number);

      const existingUser = await User.findOne({
        $or: [{ email }, { phone_number: normalizedPhone }],
      }).session(session);
      if (existingUser) {
        throw new ApiError("User already exists with this email or phone number", 400);
      }

      if (["shipper", "carrier"].includes(role) && ntn) {
        const existingNTN = await User.findOne({ ntn }).session(session);
        if (existingNTN) {
          throw new ApiError("NTN is already in use", 400);
        }
      }

      if (role === "driver" && licence_no) {
        const { Driver } = await import("../models/index.js");
        const existingLicence = await Driver.findOne({ licence_no }).session(session);
        if (existingLicence) {
          throw new ApiError("Licence number is already in use", 400);
        }
      }

      if (role === "carrier" && registrationData.vehicle?.licence_plate) {
        const { Vehicle } = await import("../models/index.js");
        const existingPlate = await Vehicle.findOne({
          licence_plate: registrationData.vehicle.licence_plate,
        }).session(session);
        if (existingPlate) {
          throw new ApiError("Licence plate is already in use", 400);
        }
      }

      const existingOTP = await OTP.findOne({
        phone_number: normalizedPhone,
        role,
        purpose: "registration",
      }).session(session);

      if (existingOTP) {
        const timeSinceLastRequest = Date.now() - existingOTP.lastRequestTime.getTime();
        if (existingOTP.requestCount >= 5 && timeSinceLastRequest < 3600 * 1000) {
          throw new ApiError("Too many OTP attempts. Please wait 1 hour before trying again.", 429);
        }

        const otpCode = generateOTP();
        existingOTP.otpCode = String(otpCode);
        existingOTP.expiresAt = new Date(Date.now() + 5 * 60 * 1000);
        existingOTP.requestCount = timeSinceLastRequest < 3600 * 1000 ? existingOTP.requestCount + 1 : 1;
        existingOTP.lastRequestTime = new Date();
        existingOTP.verified = false;
        existingOTP.registrationData = {
          ...registrationData,
          email,
          ntn,
          licence_no,
          phone_number: normalizedPhone,
          role,
          password: await hashPassword(registrationData.password),
        };

        await existingOTP.save({ session });
        await SMSService.sendOTP(normalizedPhone, otpCode);
        logger.info(`Registration OTP sent to ${normalizedPhone}: ${otpCode}`);
      } else {
        const otpCode = generateOTP();
        const newOTP = new OTP({
          phone_number: normalizedPhone,
          otpCode: String(otpCode),
          role,
          purpose: "registration",
          expiresAt: new Date(Date.now() + 5 * 60 * 1000),
          requestCount: 1,
          lastRequestTime: new Date(),
          registrationData: {
            ...registrationData,
            email,
            ntn,
            licence_no,
            phone_number: normalizedPhone,
            role,
            password: await hashPassword(registrationData.password),
          },
        });

        await newOTP.save({ session });
        await SMSService.sendOTP(normalizedPhone, otpCode);
        logger.info(`New registration OTP sent to ${normalizedPhone}: ${otpCode}`);
      }

      await session.commitTransaction();
      sendResponse(res, 200, null, "OTP sent successfully");
    } catch (error) {
      await session.abortTransaction();
      next(error);
    } finally {
      session.endSession();
    }
  }

  static async verifyRegistrationOTP(req, res, next) {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const { error } = otpVerificationSchema.validate(req.body, { abortEarly: false });
      if (error) {
        throw new ApiError(
          `Validation error: ${error.details.map((d) => d.message).join(", ")}`,
          400
        );
      }

      const { phone_number, otpCode } = req.body;
      const normalizedPhone = normalizePhoneNumber(phone_number);

      const otpRecord = await OTP.findOne({
        phone_number: normalizedPhone,
        otpCode: String(otpCode),
        purpose: "registration",
        expiresAt: { $gt: new Date() },
      }).session(session);

      if (!otpRecord) {
        logger.warn(`Registration OTP not found or expired for phone: ${normalizedPhone}, OTP: ${otpCode}`);
        throw new ApiError("Invalid or expired OTP", 400);
      }

      otpRecord.attemptCount = (otpRecord.attemptCount || 0) + 1;
      if (otpRecord.attemptCount > 5) {
        otpRecord.isBlocked = true;
        otpRecord.blockUntil = new Date(Date.now() + 15 * 60 * 1000);
        await otpRecord.save({ session });
        throw new ApiError("Too many OTP attempts. Please wait 15 minutes.", 429);
      }

      if (otpRecord.isBlocked && otpRecord.blockUntil > new Date()) {
        throw new ApiError("OTP verification blocked. Please wait before trying again.", 429);
      }

      otpRecord.verified = true;
      await otpRecord.save({ session });

      const userData = { ...otpRecord.registrationData };
      delete userData.password;
      const newUser = new User(userData);
      newUser.set("password", otpRecord.registrationData.password, { modify: false });

      if (userData.referralCode) {
        const normalizedReferralCode = userData.referralCode.toLowerCase();
        const referrer = await User.findOne({
          referralCode: normalizedReferralCode,
        }).session(session);

        if (referrer) {
          if (referrer.phone_number === normalizedPhone) {
            throw new ApiError("Cannot refer yourself", 400);
          }

          newUser.referredBy = referrer._id;
          const referral = new Referral({
            referrer: referrer._id,
            referredUser: newUser._id,
            rewardAmount: 100,
            status: "completed",
          });
          await referral.save({ session });

          referrer.xpPoints += 100;
          await referrer.save({ session });

          logger.info(`Referral reward awarded: 100 XP to user ${referrer._id}`);
        }
      }

      await newUser.save({ session });

      if (userData.role === UserRole.DRIVER) {
        const { Driver } = await import("../models/index.js");
        const driver = new Driver({
          user: newUser._id,
          licence_no: userData.licence_no,
        });
        await driver.save({ session });

        newUser.driver = driver._id;
        await newUser.save({ session });
      }

      if (userData.role === UserRole.CARRIER && userData.vehicle) {
        const { Vehicle } = await import("../models/index.js");
        try {
          const vehicle = new Vehicle({
            ...userData.vehicle,
            owner: newUser._id,
          });
          await vehicle.save({ session });
          logger.info(`Vehicle created for user ${newUser._id}: ${vehicle._id}`);
        } catch (vehicleError) {
          logger.error(`Vehicle creation failed for user ${newUser._id}: ${vehicleError.message}`);
          if (vehicleError.name === "ValidationError") {
            const errors = Object.values(vehicleError.errors).map(err => err.message).join(", ");
            throw new ApiError(`Vehicle validation failed: ${errors}`, 400);
          }
          throw vehicleError;
        }
      } else if (userData.role === UserRole.CARRIER && !userData.vehicle) {
        logger.warn(`No vehicle data provided for carrier registration: ${newUser._id}`);
        throw new ApiError("Vehicle information is required for carrier registration", 400);
      }

      await OTP.deleteOne({ _id: otpRecord._id }).session(session);

      await session.commitTransaction();
      sendTokenResponse(newUser, 201, res);
    } catch (error) {
      await session.abortTransaction();
      logger.error(`Error in verifyRegistrationOTP: ${error.message}`, {
        phone_number: req.body.phone_number,
        otpCode: req.body.otpCode,
        stack: error.stack,
      });
      next(error);
    } finally {
      session.endSession();
    }
  }

  static async sendPasswordResetOTP(req, res, next) {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const { error } = sendResetOTPSchema.validate(req.body, { abortEarly: false });
      if (error) {
        throw new ApiError(
          `Validation error: ${error.details.map((d) => d.message).join(", ")}`,
          400
        );
      }

      const { identifier } = req.body;
      const normalizedIdentifier = normalizePhoneNumber(identifier);

      const user = await User.findOne({
        phone_number: normalizedIdentifier,
      }).session(session);

      if (!user) {
        throw new ApiError("User not found", 404);
      }

      const existingOTP = await OTP.findOne({
        phone_number: normalizedIdentifier,
        purpose: "password_reset",
      }).session(session);

      if (existingOTP) {
        const timeSinceLastRequest = Date.now() - existingOTP.lastRequestTime.getTime();
        if (existingOTP.requestCount >= 5 && timeSinceLastRequest < 3600 * 1000) {
          throw new ApiError("Too many OTP attempts. Please wait 1 hour before trying again.", 429);
        }

        const otpCode = generateOTP();
        existingOTP.otpCode = String(otpCode);
        existingOTP.expiresAt = new Date(Date.now() + 5 * 60 * 1000);
        existingOTP.requestCount = timeSinceLastRequest < 3600 * 1000 ? existingOTP.requestCount + 1 : 1;
        existingOTP.lastRequestTime = new Date();
        existingOTP.verified = false;
        existingOTP.attemptCount = 0;
        existingOTP.isBlocked = false;
        existingOTP.blockUntil = null;

        await existingOTP.save({ session });
        await SMSService.sendOTP(normalizedIdentifier, otpCode);
        logger.info(`Password reset OTP sent to ${normalizedIdentifier}: ${otpCode}`);
      } else {
        const otpCode = generateOTP();
        const newOTP = new OTP({
          phone_number: normalizedIdentifier,
          otpCode: String(otpCode),
          purpose: "password_reset",
          expiresAt: new Date(Date.now() + 5 * 60 * 1000),
          requestCount: 1,
          lastRequestTime: new Date(),
        });

        await newOTP.save({ session });
        await SMSService.sendOTP(normalizedIdentifier, otpCode);
        logger.info(`New password reset OTP sent to ${normalizedIdentifier}: ${otpCode}`);
      }

      await session.commitTransaction();
      sendResponse(res, 200, null, "Password reset OTP sent successfully");
    } catch (error) {
      await session.abortTransaction();
      next(error);
    } finally {
      session.endSession();
    }
  }

  static async verifyPasswordResetOTP(req, res, next) {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const { error } = otpVerificationSchema.validate(req.body, { abortEarly: false });
      if (error) {
        throw new ApiError(
          `Validation error: ${error.details.map((d) => d.message).join(", ")}`,
          400
        );
      }

      const { phone_number, otpCode } = req.body;
      const normalizedPhone = normalizePhoneNumber(phone_number);
      const trimmedOtpCode = String(otpCode).trim();

      logger.info(`Verifying password reset OTP for phone: ${normalizedPhone}, OTP: ${trimmedOtpCode}`);

      const allOTPs = await OTP.find({ phone_number: normalizedPhone, purpose: "password_reset" }).session(session);
      logger.debug(`All OTP records for ${normalizedPhone}: ${JSON.stringify(allOTPs, null, 2)}`);

      const otpRecord = await OTP.findOne({
        phone_number: normalizedPhone,
        otpCode: trimmedOtpCode,
        purpose: "password_reset",
        expiresAt: { $gt: new Date(Date.now() - 10000) },
      }).session(session);

      if (!otpRecord) {
        logger.warn(`OTP not found or expired for phone: ${normalizedPhone}, OTP: ${trimmedOtpCode}`);
        throw new ApiError("Invalid or expired OTP", 400);
      }

      otpRecord.attemptCount = (otpRecord.attemptCount || 0) + 1;
      if (otpRecord.attemptCount > 5) {
        otpRecord.isBlocked = true;
        otpRecord.blockUntil = new Date(Date.now() + 15 * 60 * 1000);
        await otpRecord.save({ session });
        logger.warn(`Too many OTP attempts for phone: ${normalizedPhone}. Blocked until: ${otpRecord.blockUntil}`);
        throw new ApiError("Too many OTP attempts. Please wait 15 minutes.", 429);
      }

      if (otpRecord.isBlocked && otpRecord.blockUntil > new Date()) {
        logger.warn(`OTP verification blocked for phone: ${normalizedPhone}. Blocked until: ${otpRecord.blockUntil}`);
        throw new ApiError("OTP verification blocked. Please wait before trying again.", 429);
      }

      otpRecord.verified = true;
      await otpRecord.save({ session });
      logger.info(`OTP verified successfully for phone: ${normalizedPhone}`);

      const resetToken = generateResetToken(otpRecord._id);

      res.cookie("resetToken", resetToken, {
        expires: new Date(Date.now() + 5 * 60 * 1000),
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
      });

      await session.commitTransaction();
      sendResponse(res, 200, { resetToken }, "OTP verified successfully");
    } catch (error) {
      await session.abortTransaction();
      logger.error(`Error in verifyPasswordResetOTP: ${error.message}`, {
        phone_number: req.body.phone_number,
        otpCode: req.body.otpCode,
        stack: error.stack,
      });
      next(error);
    } finally {
      session.endSession();
    }
  }

  static async resetPassword(req, res, next) {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const { error } = passwordResetSchema.validate(req.body, { abortEarly: false });
      if (error) {
        throw new ApiError(
          `Validation error: ${error.details.map((d) => d.message).join(", ")}`,
          400
        );
      }

      const { password } = req.body;
      const otpId = req.otpId;

      const otpRecord = await OTP.findById(otpId).session(session);
      if (!otpRecord || !otpRecord.verified) {
        throw new ApiError("Invalid or unverified reset token", 401);
      }

      const user = await User.findOne({ phone_number: otpRecord.phone_number })
        .select("+password")
        .session(session);

      if (!user) {
        throw new ApiError("User not found", 404);
      }

      const isSamePassword = await comparePassword(password, user.password);
      if (isSamePassword) {
        throw new ApiError("New password cannot be the same as the old password", 400);
      }

      user.password = await hashPassword(password);
      await user.save({ session });

      await OTP.deleteOne({ _id: otpRecord._id }).session(session);

      res.cookie("resetToken", "none", {
        expires: new Date(Date.now() + 10 * 1000),
        httpOnly: true,
      });

      await session.commitTransaction();
      sendResponse(res, 200, null, "Password reset successfully");
    } catch (error) {
      await session.abortTransaction();
      next(error);
    } finally {
      session.endSession();
    }
  }

  static async login(req, res, next) {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const { error } = loginSchema.validate(req.body, { abortEarly: false });
      if (error) {
        throw new ApiError(
          `Validation error: ${error.details.map((d) => d.message).join(", ")}`,
          400
        );
      }

      const { identifier, password } = req.body;

      const user = await User.findOne({
        $or: [{ email: identifier }, { phone_number: normalizePhoneNumber(identifier) }],
      })
        .select("+password")
        .session(session);

      if (!user) {
        throw new ApiError("Invalid credentials", 401);
      }

      if (user.isBlocked) {
        throw new ApiError("User is blocked. Please contact support.", 403);
      }

      const isPasswordValid = await comparePassword(password, user.password);
      if (!isPasswordValid) {
        throw new ApiError("Invalid credentials", 401);
      }

      await session.commitTransaction();
      sendTokenResponse(user, 200, res);
    } catch (error) {
      await session.abortTransaction();
      next(error);
    } finally {
      session.endSession();
    }
  }

  static async logout(req, res, next) {
    try {
      res.cookie("token", "none", {
        expires: new Date(Date.now() + 10 * 1000),
        httpOnly: true,
      });
      sendResponse(res, 200, null, "User logged out successfully");
    } catch (error) {
      next(error);
    }
  }

  static async getMe(req, res, next) {
    try {
      const user = await User.findById(req.user._id)
        .populate("driver")
        .populate("referredBy", "full_name email");
      sendResponse(res, 200, { user }, "User profile retrieved successfully");
    } catch (error) {
      next(error);
    }
  }
}