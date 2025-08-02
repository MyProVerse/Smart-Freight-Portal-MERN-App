import twilio from "twilio";
import { logger } from "../utils/logger.js";

const client = twilio(process.env.TWILIO_SID, process.env.TWILIO_AUTH_TOKEN);

// Retry logic with exponential backoff
const retry = async (fn, retries = 3, delays = [200, 400, 800]) => {
  let lastError;
  for (let i = 0; i < retries; i++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (i < retries - 1) {
        const delay = delays[i];
        logger.warn(`Retry attempt ${i + 1} failed. Retrying after ${delay}ms...`);
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }
  throw lastError;
};

export class SMSService {
  static async sendOTP(phoneNumber, otpCode) {
    try {
      const messageBody = `Your Smart Freight Portal verification code is: ${otpCode}. This code expires in 5 minutes.`;

      if (process.env.NODE_ENV === "development") {
        console.log(`Mock SMS to ${phoneNumber}: ${messageBody}`);
        logger.info(`Mock OTP sent to ${phoneNumber}`);
        return { success: true, messageId: "mock-message-id" };
      }

      const message = await retry(() =>
        client.messages.create({
          body: messageBody,
          from: process.env.TWILIO_PHONE,
          to: phoneNumber,
        })
      );

      logger.info(`OTP sent to ${phoneNumber}: ${message.sid}`);
      return { success: true, messageId: message.sid };
    } catch (error) {
      logger.error(`Failed to send OTP to ${phoneNumber}: ${error.message}`, {
        errorCode: error.code,
        errorDetails: error,
      });
      throw new Error(`Failed to send OTP: ${error.message}`);
    }
  }

  static async sendReferralInvite(phoneNumber, referralCode, referrerName) {
    try {
      const messageBody = `${referrerName} invited you to join Smart Freight Portal! Use referral code: ${referralCode} to earn 100 XP points. Download now!`;

      if (process.env.NODE_ENV === "development") {
        console.log(`Mock SMS to ${phoneNumber}: ${messageBody}`);
        logger.info(`Mock referral invite sent to ${phoneNumber}`);
        return { success: true, messageId: "mock-message-id" };
      }

      const message = await retry(() =>
        client.messages.create({
          body: messageBody,
          from: process.env.TWILIO_PHONE,
          to: phoneNumber,
        })
      );

      logger.info(`Referral invite sent to ${phoneNumber}: ${message.sid}`);
      return { success: true, messageId: message.sid };
    } catch (error) {
      logger.error(`Failed to send referral invite to ${phoneNumber}: ${error.message}`, {
        errorCode: error.code,
        errorDetails: error,
      });
      throw new Error(`Failed to send referral invite: ${error.message}`);
    }
  }

  static async sendNotification(phoneNumber, message) {
    try {
      const messageBody = `Smart Freight Portal: ${message}`;

      if (process.env.NODE_ENV === "development") {
        console.log(`Mock SMS to ${phoneNumber}: ${messageBody}`);
        logger.info(`Mock notification sent to ${phoneNumber}`);
        return { success: true, messageId: "mock-message-id" };
      }

      const smsMessage = await retry(() =>
        client.messages.create({
          body: messageBody,
          from: process.env.TWILIO_PHONE,
          to: phoneNumber,
        })
      );

      logger.info(`Notification sent to ${phoneNumber}: ${smsMessage.sid}`);
      return { success: true, messageId: smsMessage.sid };
    } catch (error) {
      logger.error(`Failed to send notification to ${phoneNumber}: ${error.message}`, {
        errorCode: error.code,
        errorDetails: error,
      });
      throw new Error(`Failed to send notification: ${error.message}`);
    }
  }
}