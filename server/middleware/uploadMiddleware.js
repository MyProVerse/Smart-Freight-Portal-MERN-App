import multer from "multer";
import { ApiError } from "../utils/apiError.js";

// Configure multer for file uploads using memory storage
const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  // Allow only images
  const allowedTypes = /jpeg|jpg|png|gif/;
  const mimetype = allowedTypes.test(file.mimetype.toLowerCase());

  if (mimetype) {
    return cb(null, true);
  } else {
    cb(new ApiError("Only images (JPEG, PNG, GIF) are allowed", 400));
  }
};

export const upload = multer({
  storage,
  limits: {
    fileSize: 500 * 1024, // 500KB limit
    files: 3, // Maximum 3 files
    parts: 15, // Increased to handle all fields and files (8 location + 3 dimensions + 1 weight + 1 customer_phone + 2 optional + 3 files)
  },
  fileFilter,
});

// Middleware for handling upload errors
export const handleUploadError = (err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      return next(new ApiError("File too large. Maximum size is 500KB", 400));
    }
    if (err.code === "LIMIT_FILE_COUNT") {
      return next(new ApiError("Too many files. Maximum 3 files allowed", 400));
    }
    if (err.code === "LIMIT_UNEXPECTED_FILE") {
      return next(new ApiError("Unexpected file field", 400));
    }
    if (err.code === "LIMIT_PART_COUNT") {
      return next(new ApiError("Too many form parts", 400));
    }
    return next(new ApiError(`Upload error: ${err.message}`, 400));
  }
  next(err);
};

// Multiple file upload middleware
export const uploadMultiple = (fieldName, maxCount = 3) => {
  return upload.array(fieldName, maxCount);
};

// Single file upload middleware
export const uploadSingle = (fieldName) => {
  return upload.single(fieldName);
};