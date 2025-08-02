import { v2 as cloudinary } from "cloudinary";
import { logger } from "../utils/logger.js";
import dotenv from "dotenv";
dotenv.config();


// Validate Cloudinary environment variables
const requiredCloudinaryVars = [
  "CLOUDINARY_CLOUD_NAME",
  "CLOUDINARY_API_KEY",
  "CLOUDINARY_API_SECRET",
];

const missingCloudinaryVars = requiredCloudinaryVars.filter((varName) => !process.env[varName]);

if (missingCloudinaryVars.length > 0) {
  throw new Error(`Missing Cloudinary environment variables: ${missingCloudinaryVars.join(", ")}`);
}

// Configure Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  timeout: 60000, // 60-second timeout
});

export default cloudinary;