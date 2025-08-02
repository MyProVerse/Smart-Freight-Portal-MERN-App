import jwt from "jsonwebtoken";
import { User, UserRole, OTP } from "../models/index.js";
import { ApiError } from "../utils/apiError.js";
import { logger } from "../utils/logger.js";

// Protect routes
export const protect = async (req, res, next) => {
  try {
    let token;

    if (req.headers.authorization && req.headers.authorization.startsWith("Bearer")) {
      token = req.headers.authorization.split(" ")[1];
    } else if (req.cookies.token) {
      token = req.cookies.token;
    }

    if (!token) {
      return next(new ApiError("Not authorized to access this route", 401));
    }

    try {
      const decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);
      const user = await User.findById(decoded.id).select("-password");

      if (!user) {
        return next(new ApiError("User not found", 404));
      }

      req.user = user;
      next();
    } catch (error) {
      logger.error(`JWT verification error: ${error.message}`);
      return next(new ApiError("Not authorized to access this route", 401));
    }
  } catch (error) {
    next(error);
  }
};

// Protect reset token routes
export const protectReset = async (req, res, next) => {
  try {
    let token;

    if (req.cookies.resetToken) {
      token = req.cookies.resetToken;
    }

    if (!token) {
      return next(new ApiError("No reset token provided", 401));
    }

    try {
      const decoded = jwt.verify(token, process.env.RESET_TOKEN_SECRET);
      const otpRecord = await OTP.findById(decoded.id);

      if (!otpRecord || !otpRecord.verified || otpRecord.expiresAt < new Date()) {
        return next(new ApiError("Invalid or expired reset token", 401));
      }

      req.otpId = decoded.id;
      next();
    } catch (error) {
      logger.error(`Reset token verification error: ${error.message}`);
      return next(new ApiError("Invalid reset token", 401));
    }
  } catch (error) {
    next(error);
  }
};

// Restrict to specific roles
export const restrictTo = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return next(new ApiError("User not found", 404));
    }

    if (!roles.includes(req.user.role)) {
      return next(new ApiError(`Role ${req.user.role} is not authorized to access this route`, 403));
    }

    next();
  };
};

// Admin-only middleware with self-action restriction
export const adminOnly = (req, res, next) => {
  if (!req.user || req.user.role !== UserRole.ADMIN) {
    return next(new ApiError("Not authorized as an admin", 403));
  }

  // Prevent admin from modifying themselves in block/delete routes
  if (["PUT", "DELETE"].includes(req.method) && req.params.id && req.user._id.toString() === req.params.id) {
    return next(new ApiError("Admins cannot block or delete themselves", 403));
  }

  next();
};

export const shipperOnly = (req, res, next) => {
  if (req.user && req.user.role === UserRole.SHIPPER) {
    next();
  } else {
    return next(new ApiError("Not authorized as a shipper", 403));
  }
};

export const carrierOnly = (req, res, next) => {
  if (req.user && req.user.role === UserRole.CARRIER) {
    next();
  } else {
    return next(new ApiError("Not authorized as a carrier", 403));
  }
};

export const driverOnly = (req, res, next) => {
  if (req.user && req.user.role === UserRole.DRIVER) {
    next();
  } else {
    return next(new ApiError("Not authorized as a driver", 403));
  }
};

export const customerOnly = (req, res, next) => {
  if (req.user && req.user.role === UserRole.CUSTOMER) {
    next();
  } else {
    return next(new ApiError("Not authorized as a customer", 403));
  }
};

export const adminAndCarrier = (req, res, next) => {
  if (req.user && (req.user.role === UserRole.ADMIN || req.user.role === UserRole.CARRIER)) {
    next();
  } else {
    return next(new ApiError("Not authorized as an admin or carrier", 403));
  }
};

export const shipperAndAdmin = (req, res, next) => {
  if (req.user && (req.user.role === UserRole.SHIPPER || req.user.role === UserRole.ADMIN)) {
    next();
  } else {
    return next(new ApiError("Not authorized as a shipper or admin", 403));
  }
};

export const carrierAndAdmin = (req, res, next) => {
  if (req.user && (req.user.role === UserRole.CARRIER || req.user.role === UserRole.ADMIN)) {
    next();
  } else {
    return next(new ApiError("Not authorized as a carrier or admin", 403));
  }
};

export const shipperAndCarrier = (req, res, next) => {
  if (req.user && (req.user.role === UserRole.SHIPPER || req.user.role === UserRole.CARRIER)) {
    next();
  } else {
    return next(new ApiError("Not authorized as a shipper or carrier", 403));
  }
};