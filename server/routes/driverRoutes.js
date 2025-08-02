import express from "express";
import { DriverController } from "../controllers/driverController.js";
import { protect, driverOnly, adminAndCarrier } from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(protect);

router.get("/profile", driverOnly, DriverController.getDriver);
router.get("/:id", adminAndCarrier, DriverController.getDriver);
router.patch("/:id/status", driverOnly, DriverController.updateDriverStatus);
router.get("/:id/tour", protect, DriverController.getActiveTour);
router.get("/:id/location-history", protect, DriverController.getLocationHistory);
router.post("/:id/share-location", protect, DriverController.shareLocation);
router.post("/:id/stop-location-sharing", protect, DriverController.stopLocationSharing);

export default router;