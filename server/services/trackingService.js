import { Driver, Order, Location, OrderStatus, DriverTour } from "../models/index.js"
import { GeoService } from "./geoService.js"
import { NotificationService } from "./notificationService.js"
import { logger } from "../utils/logger.js"

export class TrackingService {
  static trackingIntervals = new Map()

  static async startLocationSharing(driverId) {
    try {
      // Check if driver exists and has a current location
      const driver = await Driver.findById(driverId).populate("current_location").populate("activeTour")
      
      if (!driver) {
        throw new Error("Driver not found")
      }

      if (!driver.current_location) {
        throw new Error("Driver location not initialized")
      }

      // Clear any existing interval for this driver
      if (this.trackingIntervals.has(driverId)) {
        clearInterval(this.trackingIntervals.get(driverId))
      }

      // Set up interval for location updates
      const interval = setInterval(async () => {
        const updatedDriver = await Driver.findById(driverId).populate("current_location").populate("activeTour")
        if (!updatedDriver || !updatedDriver.current_location) return

        const location = updatedDriver.current_location

        // If driver has an active tour, broadcast location to all orders in the tour
        if (updatedDriver.activeTour) {
          const tour = await DriverTour.findById(updatedDriver.activeTour).populate("orders")
          if (tour) {
            tour.orders.forEach(order => {
              global.io.to(`order_${order._id}`).emit("driver_location_update", {
                orderId: order._id,
                driverId,
                location: {
                  latitude: location.latitude,
                  longitude: location.longitude,
                  address: location.address,
                  timestamp: new Date(),
                },
              })
            })
          }
        }

        // Broadcast to driver's room
        global.io.to(`driver_${driverId}`).emit("location_updated", {
          driverId,
          location,
          timestamp: new Date(),
        })
      }, 30000) // 30 seconds interval

      // Store the interval reference
      this.trackingIntervals.set(driverId, interval)

      logger.info(`Location sharing started for driver ${driverId}`)
      return { success: true, message: "Location sharing started" }
    } catch (error) {
      logger.error(`Error starting location sharing for driver ${driverId}: ${error.message}`)
      throw error
    }
  }

  static async stopLocationSharing(driverId) {
    try {
      // Check if tracking interval exists for this driver
      if (!this.trackingIntervals.has(driverId)) {
        return { success: false, message: "No active location sharing found for this driver" }
      }

      // Clear the interval
      clearInterval(this.trackingIntervals.get(driverId))
      this.trackingIntervals.delete(driverId)

      logger.info(`Location sharing stopped for driver ${driverId}`)
      return { success: true, message: "Location sharing stopped" }
    } catch (error) {
      logger.error(`Error stopping location sharing for driver ${driverId}: ${error.message}`)
      throw error
    }
  }

  static async updateDriverLocation(driverId, locationData) {
    try {
      const { latitude, longitude, accuracy, timestamp } = locationData

      // Validate location data
      if (!latitude || !longitude) {
        throw new Error("Latitude and longitude are required")
      }

      // Reverse geocode to get address
      const addressData = await GeoService.reverseGeocode(latitude, longitude)

      // Create or get location
      const location = await GeoService.createOrGetLocation(addressData.placeId)
      if (!location) {
        throw new Error("Failed to create or retrieve location")
      }

      // Update driver's current location
      const driver = await Driver.findByIdAndUpdate(
        driverId,
        {
          current_location: location._id,
          $push: {
            location_history: {
              location: location._id,
              timestamp: timestamp || new Date(),
            },
          },
        },
        { new: true },
      ).populate("current_location")

      if (!driver) {
        throw new Error("Driver not found")
      }

      // Get driver's active orders
      const activeOrders = await Order.find({
        driver: driverId,
        status: { $in: [OrderStatus.IN_PROGRESS, OrderStatus.PICKED_UP] },
      })

      // Emit location updates to all relevant order rooms
      for (const order of activeOrders) {
        global.io.to(`order_${order._id}`).emit("driver_location_update", {
          orderId: order._id,
          driverId,
          location: {
            latitude: location.latitude,
            longitude: location.longitude,
            address: location.address,
            timestamp: new Date(),
          },
        })

        // Check if driver is near pickup/dropoff locations
        await this.checkProximityAlerts(order, location)
      }

      // Emit to driver's personal room
      global.io.to(`driver_${driverId}`).emit("location_updated", {
        location: driver.current_location,
        timestamp: new Date(),
      })

      logger.info(`Driver location updated for driver ${driverId} at placeId ${location.place_id}`)
      return driver.current_location
    } catch (error) {
      logger.error(`Error updating driver location for driver ${driverId}: ${error.message}`)
      throw error
    }
  }

  static async checkProximityAlerts(order, driverLocation) {
    try {
      const proximityThreshold = 0.5 // 500 meters in kilometers

      if (order.status === OrderStatus.IN_PROGRESS) {
        const pickupLocation = await Location.findById(order.pickup_location)
        const distanceData = await GeoService.getDistanceMatrix([driverLocation], [pickupLocation])
        const element = distanceData.rows[0].elements[0]
        if (element.status === "OK" && element.distance.value <= proximityThreshold) {
          await NotificationService.sendProximityAlert(order, "pickup", element.distance.value)
        }
      }

      if (order.status === OrderStatus.PICKED_UP) {
        const dropoffLocation = await Location.findById(order.dropoff_location)
        const distanceData = await GeoService.getDistanceMatrix([driverLocation], [dropoffLocation])
        const element = distanceData.rows[0].elements[0]
        if (element.status === "OK" && element.distance.value <= proximityThreshold) {
          await NotificationService.sendProximityAlert(order, "dropoff", element.distance.value)
        }
      }
    } catch (error) {
      logger.error(`Error checking proximity alerts for order ${order._id}: ${error.message}`)
    }
  }

  static calculateDistance(lat1, lon1, lat2, lon2) {
    const R = 6371000 // Earth's radius in meters
    const dLat = this.toRadians(lat2 - lat1)
    const dLon = this.toRadians(lon2 - lon1)

    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(this.toRadians(lat1)) * Math.cos(this.toRadians(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2)

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
    return R * c
  }

  static toRadians(degrees) {
    return degrees * (Math.PI / 180)
  }

  static setupRealTimeTracking(io) {
    setInterval(async () => {
      try {
        const activeDrivers = await Driver.find({
          status: { $in: ["available", "in_transit"] },
        }).populate("current_location")

        for (const driver of activeDrivers) {
          if (driver.current_location) {
            io.to(`driver_${driver._id}`).emit("driver_heartbeat", {
              driverId: driver._id,
              location: driver.current_location,
              status: driver.status,
              timestamp: new Date(),
            })
          }
        }

        const activeOrders = await Order.find({
          status: { $in: [OrderStatus.IN_PROGRESS, OrderStatus.PICKED_UP] },
        }).populate(["driver", "pickup_location", "dropoff_location"])

        for (const order of activeOrders) {
          if (order.driver?.current_location) {
            const etaData = await this.estimateArrivalTime(order._id)
            io.to(`order_${order._id}`).emit("eta_update", {
              orderId: order._id,
              estimatedArrival: etaData.estimatedArrival,
              distance: etaData.distance,
              duration: etaData.duration,
            })
          }
        }
      } catch (error) {
        logger.error(`Error in real-time tracking setup: ${error.message}`)
      }
    }, 30000) // 30 seconds interval
  }

  static async getDriverLocationHistory(driverId, timeRange = 24) {
    try {
      const driver = await Driver.findById(driverId).populate({
        path: "location_history.location",
        select: "latitude longitude address",
      })

      if (!driver) {
        throw new Error("Driver not found")
      }

      const cutoffTime = new Date(Date.now() - timeRange * 60 * 60 * 1000)
      const recentHistory = driver.location_history.filter((entry) => entry.timestamp >= cutoffTime)

      return recentHistory
    } catch (error) {
      logger.error(`Error getting driver location history for driver ${driverId}: ${error.message}`)
      throw error
    }
  }

  static async estimateArrivalTime(orderId) {
    try {
      const order = await Order.findById(orderId)
        .populate(["driver", "pickup_location", "dropoff_location"])
        .populate({
          path: "driver",
          populate: {
            path: "current_location",
          },
        })

      if (!order || !order.driver?.current_location) {
        throw new Error("Order or driver location not found")
      }

      let targetLocation
      if (order.status === OrderStatus.IN_PROGRESS) {
        targetLocation = order.pickup_location
      } else if (order.status === OrderStatus.PICKED_UP) {
        targetLocation = order.dropoff_location
      } else {
        throw new Error("Order is not in trackable status")
      }

      const routeData = await GeoService.calculateSimpleRoute(
        order.driver.current_location.place_id,
        targetLocation.place_id,
      )

      const estimatedArrival = new Date(Date.now() + routeData.duration * 1000)

      return {
        estimatedArrival,
        distance: routeData.distance,
        duration: routeData.duration,
        targetLocation: targetLocation.address,
      }
    } catch (error) {
      logger.error(`Error estimating arrival time for order ${orderId}: ${error.message}`)
      throw error
    }
  }
}