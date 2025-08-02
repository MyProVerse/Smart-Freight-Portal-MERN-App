import rateLimit from "express-rate-limit"

// Global rate limiting
export const globalRateLimit = rateLimit({
  windowMs: Number.parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000, // 15 minutes
  max: Number.parseInt(process.env.RATE_LIMIT_MAX) || 10000, // limit each IP to 100 requests per windowMs
  message: {
    success: false,
    message: "Too many requests from this IP, please try again later.",
  },
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => {
    // Skip rate limiting for health checks
    return req.path === "/health"
  },
})

// Auth rate limiting
export const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 200, // limit each IP to 5 requests per windowMs
  message: {
    success: false,
    message: "Too many authentication attempts, please try again later.",
  },
  standardHeaders: true,
  legacyHeaders: false,
})

// Search rate limiting
export const searchRateLimit = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 300, // limit each IP to 30 search requests per minute
  message: {
    success: false,
    message: "Too many search requests, please try again later.",
  },
  standardHeaders: true,
  legacyHeaders: false,
})

// Location update rate limiting
export const locationUpdateRateLimit = rateLimit({
  windowMs: Number.parseInt(process.env.LOCATION_UPDATE_RATE_LIMIT_WINDOW_MS) || 60 * 1000, // 1 minute
  max: Number.parseInt(process.env.LOCATION_UPDATE_RATE_LIMIT_MAX) || 1200, // 120 updates per minute
  message: {
    success: false,
    message: "Too many location updates, please slow down.",
  },
  standardHeaders: true,
  legacyHeaders: false,
})
