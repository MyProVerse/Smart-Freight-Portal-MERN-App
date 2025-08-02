import Joi from "joi";

// User validation schemas
export const userRegistrationSchema = Joi.object({
  full_name: Joi.string().min(2).max(100).required().messages({
    "string.base": "Full name must be a string",
    "string.min": "Full name must be at least 2 characters",
    "string.max": "Full name cannot exceed 100 characters",
    "any.required": "Full name is required",
  }),
  email: Joi.string().email().required().messages({
    "string.email": "Please enter a valid email address",
    "any.required": "Email is required",
  }),
  phone_number: Joi.string()
    .pattern(/^\+92[0-9]{10}$/)
    .required()
    .messages({
      "string.pattern.base": "Phone number must be in format +923001234567",
      "any.required": "Phone number is required",
    }),
  password: Joi.string().min(8).required().messages({
    "string.min": "Password must be at least 8 characters",
    "any.required": "Password is required",
  }),
  role: Joi.string().valid("shipper", "carrier", "driver", "customer").required().messages({
    "any.only": "Please select a valid role (shipper, carrier, driver, or customer)",
    "any.required": "Role is required",
  }),
  ntn: Joi.when("role", {
    is: Joi.string().valid("shipper", "carrier"),
    then: Joi.string()
      .pattern(/^\d{7}-\d$/)
      .required()
      .messages({
        "string.pattern.base": "NTN must be in format 1234567-8",
        "any.required": "NTN is required for shipper or carrier",
      }),
    otherwise: Joi.forbidden(),
  }),
  referralCode: Joi.string().allow('').optional().messages({
    "string.base": "Referral code must be a string",
  }),
  licence_no: Joi.when("role", {
    is: "driver",
    then: Joi.string().required().messages({
      "any.required": "License number is required for driver",
      "string.base": "License number must be a string",
    }),
    otherwise: Joi.forbidden(),
  }),
  vehicle: Joi.when("role", {
    is: "carrier",
    then: Joi.object({
      licence_plate: Joi.string().required().messages({
        "any.required": "Vehicle license plate is required",
        "string.base": "License plate must be a string",
      }),
      vehicle_model: Joi.string().required().messages({
        "any.required": "Vehicle model is required",
        "string.base": "Vehicle model must be a string",
      }),
      capacity: Joi.number().positive().integer().required().messages({
        "any.required": "Vehicle capacity is required",
        "number.positive": "Vehicle capacity must be a positive integer",
        "number.integer": "Vehicle capacity must be an integer",
      }),
      max_weight: Joi.number().positive().required().messages({
        "any.required": "Vehicle max weight is required",
        "number.positive": "Vehicle max weight must be a positive number",
      }),
      maxDimensions: Joi.object({
        length: Joi.number().positive().required().messages({
          "any.required": "Vehicle length is required",
          "number.positive": "Vehicle length must be a positive number",
        }),
        width: Joi.number().positive().required().messages({
          "any.required": "Vehicle width is required",
          "number.positive": "Vehicle width must be a positive number",
        }),
        height: Joi.number().positive().required().messages({
          "any.required": "Vehicle height is required",
          "number.positive": "Vehicle height must be a positive number",
        }),
      }).required(),
      avg_fuel_consumption: Joi.number().positive().required().messages({
        "any.required": "Vehicle fuel consumption is required",
        "number.positive": "Vehicle fuel consumption must be a positive number",
      }),
      notes: Joi.string().optional().messages({
        "string.base": "Vehicle notes must be a string",
      }),
    }).required().messages({
      "any.required": "Vehicle information is required for carrier",
    }),
    otherwise: Joi.forbidden(),
  }),
});

// Password reset schema
export const passwordResetSchema = Joi.object({
  password: Joi.string().min(8).required().messages({
    "string.min": "Password must be at least 8 characters",
    "any.required": "Password is required",
  }),
});

// OTP verification schema
export const otpVerificationSchema = Joi.object({
  phone_number: Joi.string()
    .pattern(/^\+92[0-9]{10}$/)
    .required()
    .messages({
      "string.pattern.base": "Phone number must be in format +923001234567",
      "any.required": "Phone number is required",
    }),
  otpCode: Joi.string().pattern(/^\d{6}$/).required().messages({
    "string.pattern.base": "OTP must be a 6-digit code",
    "any.required": "OTP code is required",
  }),
});

// Login schema
export const loginSchema = Joi.object({
  identifier: Joi.alternatives()
    .try(
      Joi.string().email({ tlds: { allow: false } }).message("Invalid email format"),
      Joi.string()
        .pattern(/^\+92[0-9]{10}$/)
        .message("Phone number must be in format +923001234567")
    )
    .required()
    .messages({
      "any.required": "Email or phone number is required",
    }),
  password: Joi.string().min(8).required().messages({
    "string.min": "Password must be at least 8 characters",
    "any.required": "Password is required",
  }),
});

// Send reset OTP schema
export const sendResetOTPSchema = Joi.object({
  identifier: Joi.string().required().messages({
    "any.required": "Email or phone number is required",
  }),
});

// Order validation schemas
export const orderCreationSchema = Joi.object({
  pickup_location: Joi.object({
    latitude: Joi.number().min(-90).max(90).required().messages({
      "number.min": "Latitude must be between -90 and 90",
      "number.max": "Latitude must be between -90 and 90",
      "any.required": "Pickup latitude is required",
    }),
    longitude: Joi.number().min(-180).max(180).required().messages({
      "number.min": "Longitude must be between -180 and 180",
      "number.max": "Longitude must be between -180 and 180",
      "any.required": "Pickup longitude is required",
    }),
    address: Joi.string().required().messages({
      "any.required": "Pickup address is required",
    }),
    place_id: Joi.string().required().messages({
      "any.required": "Pickup place ID is required",
    }),
  }).required().messages({
    "any.required": "Pickup location is required",
  }),
  dropoff_location: Joi.object({
    latitude: Joi.number().min(-90).max(90).required().messages({
      "number.min": "Latitude must be between -90 and 90",
      "number.max": "Latitude must be between -90 and 90",
      "any.required": "Dropoff latitude is required",
    }),
    longitude: Joi.number().min(-180).max(180).required().messages({
      "number.min": "Longitude must be between -180 and 180",
      "number.max": "Longitude must be between -180 and 180",
      "any.required": "Dropoff longitude is required",
    }),
    address: Joi.string().required().messages({
      "any.required": "Dropoff address is required",
    }),
    place_id: Joi.string().required().messages({
      "any.required": "Dropoff place ID is required",
    }),
  }).required().messages({
    "any.required": "Dropoff location is required",
  }),
  weight: Joi.number().positive().required().messages({
    "number.positive": "Weight must be a positive number",
    "any.required": "Weight is required",
  }),
  dimensions: Joi.object({
    length: Joi.number().positive().required().messages({
      "number.positive": "Length must be a positive number",
      "any.required": "Length is required",
    }),
    width: Joi.number().positive().required().messages({
      "number.positive": "Width must be a positive number",
      "any.required": "Width is required",
    }),
    height: Joi.number().positive().required().messages({
      "number.positive": "Height must be a positive number",
      "any.required": "Height is required",
    }),
  }).required().messages({
    "any.required": "Dimensions are required",
  }),
  priority: Joi.string().valid("low", "medium", "high").optional().messages({
    "any.only": "Priority must be low, medium, or high",
  }),
  deadline: Joi.date().greater("now").optional().messages({
    "date.greater": "Deadline must be in the future",
  }),
  customer_phone: Joi.string()
    .pattern(/^\+92[0-9]{10}$/)
    .required()
    .messages({ "string.pattern.base": "Phone number must be in format +923001234567" }),
  attachments: Joi.array()
    .items(
      Joi.object({
        originalname: Joi.string().required().messages({
          "any.required": "Attachment name is required",
        }),
        mimetype: Joi.string().pattern(/image\/.*/).required().messages({
          "string.pattern.base": "Attachment must be an image",
          "any.required": "Attachment type is required",
        }),
        size: Joi.number().max(500 * 1024).required().messages({
          "number.max": "Attachment size must not exceed 500KB",
          "any.required": "Attachment size is required",
        }),
      })
    )
    .max(3)
    .optional(),
});

// Vehicle validation schemas
export const vehicleSchema = Joi.object({
  licence_plate: Joi.string().required().messages({
    "any.required": "License plate is required",
  }),
  vehicle_model: Joi.string().required().messages({
    "any.required": "Vehicle model is required",
  }),
  capacity: Joi.number().positive().integer().required().messages({
    "number.positive": "Capacity must be a positive integer",
    "any.required": "Capacity is required",
    "number.integer": "Capacity must be an integer",
  }),
  max_weight: Joi.number().positive().required().messages({
    "number.positive": "Max weight must be a positive number",
    "any.required": "Max weight is required",
  }),
  maxDimensions: Joi.object({
    length: Joi.number().positive().required().messages({
      "number.positive": "Length must be a positive number",
      "any.required": "Length is required",
    }),
    width: Joi.number().positive().required().messages({
      "number.positive": "Width must be a positive number",
      "any.required": "Width is required",
    }),
    height: Joi.number().positive().required().messages({
      "number.positive": "Height must be a positive number",
      "any.required": "Height is required",
    }),
  }).required().messages({
    "any.required": "Dimensions are required",
  }),
  avg_fuel_consumption: Joi.number().positive().required().messages({
    "number.positive": "Fuel consumption must be a positive number",
    "any.required": "Fuel consumption is required",
  }),
  notes: Joi.string().optional(),
  current_location: Joi.object({
    latitude: Joi.number().min(-90).max(90).optional().messages({
      "number.min": "Latitude must be between -90 and 90",
      "number.max": "Latitude must be between -90 and 90",
    }),
    longitude: Joi.number().min(-180).max(180).optional().messages({
      "number.min": "Longitude must be between -180 and 180",
      "number.max": "Longitude must be between -180 and 180",
    }),
    address: Joi.string().optional(),
    place_id: Joi.string().optional(),
  }).optional(),
  status: Joi.string().valid("available", "in_transit", "maintenance").optional().messages({
    "any.only": "Status must be available, in_transit, or maintenance",
  }),
});

// Driver assignment schema
export const driverAssignmentSchema = Joi.object({
  driverId: Joi.string().required().messages({
    "any.required": "Driver ID is required",
  }),
});

// Payment validation schemas
export const paymentSchema = Joi.object({
  payment_method: Joi.string().valid("jazzcash").required().messages({
    "any.only": "Payment method must be jazzcash",
    "any.required": "Payment method is required",
  }),
  amount: Joi.number().positive().required().messages({
    "number.positive": "Amount must be a positive number",
    "any.required": "Amount is required",
  }),
  phone_number: Joi.string()
    .pattern(/^\+92[0-9]{10}$/)
    .required()
    .messages({ "string.pattern.base": "Phone number must be in format +923001234567" }),
});

// Search validation schemas
export const searchSchema = Joi.object({
  q: Joi.string().min(2).required().messages({
    "string.min": "Search query must be at least 2 characters",
    "any.required": "Search query is required",
  }),
  page: Joi.number().integer().min(1).default(1).messages({
    "number.min": "Page must be at least 1",
  }),
  limit: Joi.number().integer().min(1).max(100).default(10).messages({
    "number.min": "Limit must be at least 1",
    "number.max": "Limit cannot exceed 100",
  }),
  type: Joi.string()
    .valid("users", "orders", "vehicles", "drivers", "payments", "routes", "documents", "notifications")
    .optional()
    .messages({
      "any.only": "Invalid search type",
    }),
});

// Dashboard query schema
export const dashboardQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1).messages({
    "number.min": "Page must be at least 1",
  }),
  limit: Joi.number().integer().min(1).max(50).default(5).messages({
    "number.min": "Limit must be at least 1",
    "number.max": "Limit cannot exceed 50",
  }),
});

// Driver status schema
export const driverStatusSchema = Joi.object({
  status: Joi.string().valid("available", "unavailable", "in_transit").required().messages({
    "any.only": "Status must be available, unavailable, or in_transit",
    "any.required": "Status is required",
  }),
});

// Driver location schema
export const driverLocationSchema = Joi.object({
  driverId: Joi.string().required().messages({
    "any.required": "Driver ID is required",
  }),
  latitude: Joi.number().min(-90).max(90).required().messages({
    "number.min": "Latitude must be between -90 and 90",
    "number.max": "Latitude must be between -90 and 90",
    "any.required": "Latitude is required",
  }),
  longitude: Joi.number().min(-180).max(180).required().messages({
    "number.min": "Longitude must be between -180 and 180",
    "number.max": "Longitude must be between -180 and 180",
    "any.required": "Longitude is required",
  }),
  address: Joi.string().optional(),
  place_id: Joi.string().pattern(/^[A-Za-z0-9_-]{10,}$/).optional()
    .messages({ "string.pattern.base": "Invalid place_id format" }),
});

// Available drivers schema
export const availableDriversSchema = Joi.object({
  pickup_lat: Joi.number().min(-90).max(90).optional().messages({
    "number.min": "Latitude must be between -90 and 90",
    "number.max": "Latitude must be between -90 and 90",
  }),
  pickup_lng: Joi.number().min(-180).max(180).optional().messages({
    "number.min": "Longitude must be between -180 and 180",
    "number.max": "Longitude must be between -180 and 180",
  }),
  radius: Joi.number().positive().default(50000).optional().messages({
    "number.positive": "Radius must be a positive number",
  }),
});

// Notification read schema
export const notificationReadSchema = Joi.object({
  read: Joi.boolean().valid(true).required().messages({
    "boolean.base": "read must be a boolean value",
    "any.only": "read must be true",
  }),
});