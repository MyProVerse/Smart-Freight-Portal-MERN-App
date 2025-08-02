import mongoose from "mongoose"
import { Vehicle, Order, OrderStatus } from "../models/index.js"
import { ApiError } from "../utils/apiError.js"
import { logger } from "../utils/logger.js"

export class CapacityService {
  static async getVehicleCapacity(vehicleId) {
    try {
      if (!mongoose.isValidObjectId(vehicleId)) throw new ApiError("Invalid vehicle ID", 400)

      const vehicle = await Vehicle.findById(vehicleId)
      if (!vehicle) throw new ApiError("Vehicle not found", 404)

      const capacityResult = await Order.aggregate([
        {
          $match: {
            vehicle: new mongoose.Types.ObjectId(vehicleId),
            status: { $in: [OrderStatus.IN_PROGRESS, OrderStatus.PICKED_UP] },
          },
        },
        {
          $group: {
            _id: null,
            totalWeight: { $sum: "$weight" },
            totalLength: { $sum: "$dimensions.length" },
            totalWidth: { $sum: "$dimensions.width" },
            totalHeight: { $sum: "$dimensions.height" },
            orderCount: { $sum: 1 },
          },
        },
      ])

      const usedCapacity = capacityResult.length > 0 ? capacityResult[0].totalWeight : 0
      const usedLength = capacityResult.length > 0 ? capacityResult[0].totalLength : 0
      const usedWidth = capacityResult.length > 0 ? capacityResult[0].totalWidth : 0
      const usedHeight = capacityResult.length > 0 ? capacityResult[0].totalHeight : 0
      const orderCount = capacityResult.length > 0 ? capacityResult[0].orderCount : 0
      const totalCapacity = vehicle.max_weight
      const remainingCapacity = totalCapacity - usedCapacity
      const totalDimensions = vehicle.maxDimensions || { length: Infinity, width: Infinity, height: Infinity }
      const remainingDimensions = {
        length: totalDimensions.length - usedLength,
        width: totalDimensions.width - usedWidth,
        height: totalDimensions.height - usedHeight,
      }

      return {
        vehicleId,
        totalCapacity,
        remainingCapacity,
        usedCapacity,
        totalDimensions,
        remainingDimensions,
        usedDimensions: { length: usedLength, width: usedWidth, height: usedHeight },
        orderCount,
        usagePercentage: (usedCapacity / totalCapacity) * 100,
        isOverloaded: usedCapacity > totalCapacity || 
                      usedLength > totalDimensions.length || 
                      usedWidth > totalDimensions.width || 
                      usedHeight > totalDimensions.height,
      }
    } catch (error) {
      logger.error(`Error getting vehicle capacity for vehicle ${vehicleId}: ${error.message}`)
      if (error instanceof ApiError) throw error
      throw new ApiError(`Error getting vehicle capacity: ${error.message}`, 500)
    }
  }

  static async updateCapacityRealTime(vehicleId) {
    try {
      const capacity = await this.getVehicleCapacity(vehicleId)
      const io = global.io || global.socketIO
      if (io) {
        io.emit("capacity_update", capacity)
        io.to(`vehicle_${vehicleId}`).emit("vehicle_capacity_update", capacity)
      }
      return capacity
    } catch (error) {
      logger.error(`Error updating capacity in real-time for vehicle ${vehicleId}: ${error.message}`)
      if (error instanceof ApiError) throw error
      throw new ApiError(`Error updating capacity in real-time: ${error.message}`, 500)
    }
  }

  static async hasEnoughCapacity(vehicleId, weight, dimensions) {
    const session = await mongoose.startSession()
    session.startTransaction()

    try {
      const capacity = await this.getVehicleCapacity(vehicleId)
      const hasWeightCapacity = capacity.remainingCapacity >= weight
      const hasDimensionCapacity = 
        capacity.remainingDimensions.length >= dimensions.length &&
        capacity.remainingDimensions.width >= dimensions.width &&
        capacity.remainingDimensions.height >= dimensions.height

      const hasCapacity = hasWeightCapacity && hasDimensionCapacity

      await session.commitTransaction()
      session.endSession()

      return {
        hasCapacity,
        remainingCapacity: capacity.remainingCapacity,
        requiredCapacity: weight,
        weightDeficit: hasWeightCapacity ? 0 : weight - capacity.remainingCapacity,
        remainingDimensions: capacity.remainingDimensions,
        requiredDimensions: dimensions,
        dimensionDeficit: hasDimensionCapacity ? { length: 0, width: 0, height: 0 } : {
          length: dimensions.length - capacity.remainingDimensions.length,
          width: dimensions.width - capacity.remainingDimensions.width,
          height: dimensions.height - capacity.remainingDimensions.height,
        },
      }
    } catch (error) {
      await session.abortTransaction()
      session.endSession()
      logger.error(`Error checking vehicle capacity for vehicle ${vehicleId}: ${error.message}`)
      if (error instanceof ApiError) throw error
      throw new ApiError(`Error checking vehicle capacity: ${error.message}`, 500)
    }
  }

  static async getAllVehiclesCapacity() {
    try {
      const vehicles = await Vehicle.find().select("_id licence_plate max_weight maxDimensions")
      const vehiclesWithCapacity = []

      for (const vehicle of vehicles) {
        try {
          const capacity = await this.getVehicleCapacity(vehicle._id)
          vehiclesWithCapacity.push({ vehicle, capacity })
        } catch (error) {
          logger.warn(`Skipping vehicle ${vehicle._id} due to capacity error: ${error.message}`)
        }
      }

      return vehiclesWithCapacity
    } catch (error) {
      logger.error(`Error getting all vehicles capacity: ${error.message}`)
      throw new ApiError(`Error getting all vehicles capacity: ${error.message}`, 500)
    }
  }

  static setupCapacityMonitoring(io) {
    if (!io) return
    global.socketIO = io

    io.on("connection", (socket) => {
      logger.info(`Client connected for capacity monitoring: ${socket.id}`)

      socket.on("subscribe_vehicle_capacity", (vehicleId) => {
        socket.join(`vehicle_${vehicleId}`)
        logger.info(`Client ${socket.id} subscribed to capacity updates for vehicle ${vehicleId}`)
      })

      socket.on("unsubscribe_vehicle_capacity", (vehicleId) => {
        socket.leave(`vehicle_${vehicleId}`)
        logger.info(`Client ${socket.id} unsubscribed from capacity updates for vehicle ${vehicleId}`)
      })

      socket.on("get_capacity", async (vehicleId) => {
        try {
          const capacity = await this.getVehicleCapacity(vehicleId)
          socket.emit("capacity_data", capacity)
        } catch (error) {
          logger.error(`Error handling get_capacity event for vehicle ${vehicleId}: ${error.message}`)
          socket.emit("capacity_error", { message: error.message })
        }
      })

      socket.on("disconnect", () => {
        logger.info(`Client disconnected from capacity monitoring: ${socket.id}`)
      })
    })
  }
}