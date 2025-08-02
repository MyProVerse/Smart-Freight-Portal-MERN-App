import Joi from "joi"

export const driverValidation = {
  updateStatus: {
    body: Joi.object({
      status: Joi.string().valid("available", "unavailable", "in_transit").required(),
    }),
  },

  shareLocation: {
    body: Joi.object({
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
      accuracy: Joi.number().min(0).optional(),
      timestamp: Joi.date().optional(),
    }),
  },
}
