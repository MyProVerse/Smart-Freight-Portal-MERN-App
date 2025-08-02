import Joi from "joi"
import { ApiError } from "../utils/apiError.js"

const quoteSchema = Joi.object({
  pickupPlaceId: Joi.string().required().messages({
    "string.empty": "Pickup place ID is required",
    "any.required": "Pickup place ID is required",
  }),
  dropoffPlaceId: Joi.string().required().messages({
    "string.empty": "Dropoff place ID is required",
    "any.required": "Dropoff place ID is required",
  }),
  weight: Joi.number().positive().required().messages({
    "number.positive": "Weight must be a positive number",
    "any.required": "Weight is required",
  }),
  dimensions: Joi.object({
    length: Joi.number().positive().required(),
    width: Joi.number().positive().required(),
    height: Joi.number().positive().required(),
  }).required(),
  priority: Joi.string().valid("low", "medium", "high").default("medium"),
  deadline: Joi.date().greater("now").optional(),
})

const orderSchema = Joi.object({
  customerPhone: Joi.string().required().messages({
    "string.empty": "Customer phone number is required",
    "any.required": "Customer phone number is required",
  }),
  pickupPlaceId: Joi.string().required().messages({
    "string.empty": "Pickup place ID is required",
    "any.required": "Pickup place ID is required",
  }),
  dropoffPlaceId: Joi.string().required().messages({
    "string.empty": "Dropoff place ID is required",
    "any.required": "Dropoff place ID is required",
  }),
  weight: Joi.number().positive().required().messages({
    "number.positive": "Weight must be a positive number",
    "any.required": "Weight is required",
  }),
  dimensions: Joi.object({
    length: Joi.number().positive().required(),
    width: Joi.number().positive().required(),
    height: Joi.number().positive().required(),
  }).required(),
  priority: Joi.string().valid("low", "medium", "high").default("medium"),
  deadline: Joi.date().greater("now").optional(),
  consigner_attachments: Joi.array()
    .items(
      Joi.object({
        file_name: Joi.string().required(),
        url: Joi.string().uri().required(),
        type: Joi.string().required(),
        size: Joi.number().positive().required(),
      }),
    )
    .optional(),
})

const assignmentSchema = Joi.object({
  driverId: Joi.string().required().messages({
    "string.empty": "Driver ID is required",
    "any.required": "Driver ID is required",
  }),
  vehicleId: Joi.string().required().messages({
    "string.empty": "Vehicle ID is required",
    "any.required": "Vehicle ID is required",
  }),
})

const confirmDeliverySchema = Joi.object({
  confirmation: Joi.boolean().required().messages({
    "boolean.base": "Confirmation must be a boolean",
    "any.required": "Confirmation is required",
  }),
})

export const validateQuote = (req, res, next) => {
  const { error } = quoteSchema.validate(req.body)
  if (error) {
    throw new ApiError(error.details[0].message, 400)
  }
  next()
}

export const validateOrder = (req, res, next) => {
  const { error } = orderSchema.validate(req.body)
  if (error) {
    throw new ApiError(error.details[0].message, 400)
  }
  next()
}

export const validateAssignment = (req, res, next) => {
  const { error } = assignmentSchema.validate(req.body)
  if (error) {
    throw new ApiError(error.details[0].message, 400)
  }
  next()
}

export const validateConfirmDelivery = (req, res, next) => {
  const { error } = confirmDeliverySchema.validate(req.body)
  if (error) {
    throw new ApiError(error.details[0].message, 400)
  }
  next()
}