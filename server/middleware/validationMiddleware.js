import { ApiError } from "../utils/apiError.js";

export const validate = (schema) => {
  return (req, res, next) => {
    const { error } = schema.validate(req.body, { abortEarly: false });
    if (error) {
      const errors = error.details.map((detail) => detail.message);
      return next(new ApiError(errors.join(", "), 400));
    }
    next();
  };
};