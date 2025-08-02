import express from "express";
import { VehicleController } from "../controllers/vehicleController.js";
import { protect, carrierOnly } from "../middleware/authMiddleware.js";

const router = express.Router();

// All routes require authentication
router.use(protect);

// Vehicle management
router.post("/", carrierOnly, VehicleController.createVehicle);
router.get("/", VehicleController.getVehicles);
router.get("/available", VehicleController.getAvailableVehicles);
router.get("/:id", VehicleController.getVehicle);
router.patch("/:id", carrierOnly, VehicleController.updateVehicle);
router.delete("/:id", carrierOnly, VehicleController.deleteVehicle);
router.get("/:id/available-drivers", carrierOnly, VehicleController.getAvailableDriversForVehicle);
router.patch("/:id/assign-driver", carrierOnly, VehicleController.assignDriver);
router.patch("/:id/unassign-driver", carrierOnly, VehicleController.unassignDriver);

export default router;