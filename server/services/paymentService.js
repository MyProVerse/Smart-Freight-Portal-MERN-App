import { v4 as uuidv4 } from "uuid";
import { logger } from "../utils/logger.js";
import { ApiError } from "../utils/apiError.js";
import { createJazzCashPayment } from "./jazzCashService.js";

export class PaymentService {
  static async processJazzCashPayment(paymentData) {
    try {
      const { amount, phone_number, order_id, customer_id } = paymentData;

      const isProduction = process.env.NODE_ENV === "production";
      const hasJazzCashCredentials = process.env.JAZZCASH_API_KEY && process.env.JAZZCASH_SECRET;

      let paymentResult;

      if (!isProduction || !hasJazzCashCredentials) {
        // Mock payment for sandbox environment
        const mockSuccess = process.env.MOCK_PAYMENT_SUCCESS === "true" || Math.random() > 0.05; // Configurable success rate
        await new Promise((resolve) => setTimeout(resolve, 1000)); // Simulate API delay

        const transactionId = `JC_${uuidv4().replace(/-/g, "").substring(0, 12)}`;
        if (!mockSuccess) {
          logger.warn(`Mock JazzCash payment failed for order ${order_id}`);
          throw new ApiError("Mock payment failed. Please try again.", 400);
        }

        logger.info(`Mock JazzCash payment processed: ${transactionId} for amount: ${amount}`, {
          order_id,
          amount,
          phone_number,
        });

        paymentResult = {
          success: true,
          transaction_id: transactionId,
          amount,
          currency: "PKR",
          payment_method: "jazzcash",
          status: "succeeded",
          metadata: {
            phone_number,
            order_id,
            customer_id,
            processed_at: new Date().toISOString(),
            is_mock: true,
          },
        };
      } else {
        // Real JazzCash payment in production with retry logic
        const maxRetries = 3;
        let attempt = 0;
        let lastError;

        while (attempt < maxRetries) {
          try {
            paymentResult = await createJazzCashPayment({
              amount,
              billReference: `ORDER_${order_id}`,
              description: `Payment for order ${order_id}`,
              customerMobile: phone_number,
              orderId: order_id,
              userId: customer_id,
            });

            if (["000", "121"].includes(paymentResult.pp_ResponseCode)) {
              // Success or pending
              paymentResult = {
                success: true,
                transaction_id: paymentResult.pp_TxnRefNo,
                amount: paymentResult.pp_Amount / 100, // Convert paisa to PKR
                currency: "PKR",
                payment_method: "jazzcash",
                status: paymentResult.pp_ResponseCode === "000" ? "succeeded" : "pending",
                metadata: {
                  phone_number,
                  order_id,
                  customer_id,
                  processed_at: new Date().toISOString(),
                  jazzcash_response: {
                    responseCode: paymentResult.pp_ResponseCode,
                    responseMessage: paymentResult.pp_ResponseMessage,
                    txnRefNo: paymentResult.pp_TxnRefNo,
                  },
                },
              };
              break;
            } else {
              throw new ApiError(`JazzCash payment failed: ${paymentResult.pp_ResponseMessage || "Unknown error"}`, 400);
            }
          } catch (error) {
            lastError = error;
            attempt++;
            if (attempt < maxRetries) {
              logger.warn(`Retrying JazzCash payment for order ${order_id}, attempt ${attempt + 1}`);
              await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
            }
          }
        }

        if (!paymentResult) {
          logger.error(`JazzCash payment failed after ${maxRetries} attempts for order ${order_id}`);
          throw lastError || new ApiError("Payment processing failed after retries", 500);
        }
      }

      logger.info(`Payment processed successfully for order ${order_id}`, {
        transaction_id: paymentResult.transaction_id,
        status: paymentResult.status,
        amount: paymentResult.amount,
      });

      return paymentResult;
    } catch (error) {
      logger.error(`JazzCash payment failed for order ${order_id}: ${error.message}`, { error });
      throw error instanceof ApiError ? error : new ApiError(`Payment processing failed: ${error.message}`, 500);
    }
  }
}