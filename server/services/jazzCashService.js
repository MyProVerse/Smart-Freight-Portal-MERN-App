import axios from "axios";
import crypto from "crypto";
import { v4 as uuidv4 } from "uuid";
import { logger } from "../utils/logger.js";
import { ApiError } from "../utils/apiError.js";

const JAZZCASH_SANDBOX_URL = "https://api.jazzcash.com.pk/CustomerPortal/transactionmanagement/merchantform/";
const JAZZCASH_PRODUCTION_URL = "https://payments.jazzcash.com.pk/CustomerPortal/transactionmanagement/merchantform/";

const generateSecureHash = (payload, secret) => {
  const sortedPayload = Object.keys(payload)
    .sort()
    .reduce((obj, key) => {
      if (payload[key]) {
        obj[key] = payload[key];
      }
      return obj;
    }, {});
  const hashString = Object.values(sortedPayload).join("&") + "&" + secret;
  return crypto.createHmac("sha256", secret).update(hashString).digest("hex");
};

export const createJazzCashPayment = async ({
  amount,
  billReference,
  description,
  customerMobile,
  orderId,
  userId,
}) => {
  try {
    const isProduction = process.env.NODE_ENV === "production";
    const merchantId = process.env.JAZZCASH_API_KEY;
    const password = process.env.JAZZCASH_SECRET;

    if (!merchantId || !password) {
      throw new ApiError("JazzCash credentials missing", 500);
    }

    const txnRefNo = `T${Date.now()}${uuidv4().slice(0, 8)}`;
    const txnDateTime = new Date()
      .toISOString()
      .replace(/[-:T.]/g, "")
      .slice(0, 14);
    const expiryDateTime = new Date(Date.now() + 24 * 60 * 60 * 1000)
      .toISOString()
      .replace(/[-:T.]/g, "")
      .slice(0, 14);
    const amountInPaisa = Math.round(amount * 100);

    const payload = {
      pp_Version: "2.0",
      pp_TxnType: "MWALLET",
      pp_MerchantID: merchantId,
      pp_Password: password,
      pp_TxnRefNo: txnRefNo,
      pp_Amount: amountInPaisa,
      pp_TxnCurrency: "PKR",
      pp_TxnDateTime: txnDateTime,
      pp_TxnExpiryDateTime: expiryDateTime,
      pp_BillReference: billReference,
      pp_Description: description,
      pp_ReturnURL: `${process.env.API_URL}/api/payments/callback`,
      pp_CustomerMobile: customerMobile,
      pp_CustomerID: userId,
      pp_SecureHash: "",
    };

    payload.pp_SecureHash = generateSecureHash(payload, password);

    const response = await axios.post(
      isProduction ? JAZZCASH_PRODUCTION_URL : JAZZCASH_SANDBOX_URL,
      payload,
      {
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        timeout: 10000, // 10-second timeout
      }
    );

    logger.info(`JazzCash payment created: ${txnRefNo}`, {
      payload: { ...payload, pp_Password: "[REDACTED]" },
      response: response.data,
    });

    return response.data;
  } catch (error) {
    logger.error(`Error creating JazzCash payment: ${error.message}`, { error });
    throw error instanceof ApiError ? error : new ApiError(`Error creating JazzCash payment: ${error.message}`, 500);
  }
};