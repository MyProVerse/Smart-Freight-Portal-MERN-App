import express from "express";
import { SearchController } from "../controllers/searchController.js";
import { protect, restrictTo } from "../middleware/authMiddleware.js";
import { searchSchema } from "../utils/validators.js";
import { validate } from "../middleware/validationMiddleware.js";

const router = express.Router();

// All routes require authentication
router.use(protect);

// Global search (REST endpoint with validation)
router.get("/", validate(searchSchema), SearchController.globalSearch);

// Search suggestions
router.get("/suggestions", validate(searchSchema), SearchController.getSearchSuggestions);

// Specific model searches
router.get("/users", restrictTo("admin"), validate(searchSchema), SearchController.searchUsers);
router.get("/orders", validate(searchSchema), SearchController.searchOrders);
router.get("/vehicles", restrictTo("admin", "carrier"), validate(searchSchema), SearchController.searchVehicles);

export default router;