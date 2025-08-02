import mongoose from "mongoose"
import {
  Order,
  Driver,
  Vehicle,
  DriverTour,
  OrderStatus,
  DriverStatus,
  VehicleStatus,
  User,
  TourStatus,
} from "../models/index.js"
import { ApiError } from "../utils/apiError.js"
import { GeoService } from "../services/geoService.js"
import { PricingService } from "../services/pricingService.js"
import { NotificationService } from "../services/notificationService.js"
import { TrackingService } from "../services/trackingService.js"
import { CapacityService } from "../services/capacityService.js"

export class OrderController {
  static async getQuote(req, res, next) {
    try {
      const { pickupPlaceId, dropoffPlaceId, weight, dimensions } = req.body

      if (!pickupPlaceId || !dropoffPlaceId || !weight || !dimensions) {
        throw new ApiError("Missing required fields for quote", 400)
      }

      const routeData = await GeoService.calculateSimpleRoute(pickupPlaceId, dropoffPlaceId)
      const pricing = await PricingService.calculatePrice({
        distance: routeData.distance,
        weight,
        dimensions,
        duration: routeData.duration,
      })

      res.status(200).json({
        success: true,
        data: {
          price: pricing.totalPrice,
          breakdown: pricing.breakdown,
          distance: routeData.distance,
          duration: routeData.duration,
          routePolyline: routeData.polyline,
          estimatedPickupTime: new Date(Date.now() + 30 * 60 * 1000),
          estimatedDeliveryTime: new Date(Date.now() + routeData.duration * 1000 + 30 * 60 * 1000),
        },
        message: "Quote calculated successfully",
      })
    } catch (error) {
      next(error)
    }
  }

  static async createOrder(req, res, next) {
    const session = await mongoose.startSession()
    session.startTransaction()

    try {
      const {
        customerPhone,
        pickupPlaceId,
        dropoffPlaceId,
        weight,
        dimensions,
        priority = "medium",
        deadline,
        consigner_attachments = [],
      } = req.body

      if (!customerPhone || !pickupPlaceId || !dropoffPlaceId || !weight || !dimensions) {
        throw new ApiError("Missing required fields", 400)
      }

      const customer = await User.findOne({ phone_number: customerPhone }).session(session)
      if (!customer) {
        throw new ApiError("Customer not found", 404)
      }

      const pickupLocation = await GeoService.createOrGetLocation(pickupPlaceId)
      const dropoffLocation = await GeoService.createOrGetLocation(dropoffPlaceId)

      const routeData = await GeoService.calculateSimpleRoute(pickupPlaceId, dropoffPlaceId)
      const pricing = await PricingService.calculatePrice({
        distance: routeData.distance,
        weight,
        dimensions,
        duration: routeData.duration,
      })

      const order = new Order({
        shipper: req.user._id,
        customer: customer._id,
        pickup_location: pickupLocation._id,
        dropoff_location: dropoffLocation._id,
        weight,
        dimensions,
        priority,
        deadline,
        price: pricing.totalPrice,
        consigner_attachments,
        status: OrderStatus.PENDING,
      })

      await order.save({ session })

      await order.populate([
        { path: "shipper", select: "full_name email phone_number" },
        { path: "customer", select: "full_name email phone_number" },
        { path: "pickup_location" },
        { path: "dropoff_location" },
      ])

      await NotificationService.sendOrderCreatedNotification(order)

      global.io.emit("order_created", {
        orderId: order._id,
        shipper: order.shipper,
        pickupLocation: order.pickup_location,
        dropoffLocation: order.dropoff_location,
        weight: order.weight,
        price: order.price,
      })

      await session.commitTransaction()

      res.status(201).json({
        success: true,
        data: { order },
        message: "Order created successfully",
      })
    } catch (error) {
      await session.abortTransaction()
      next(error)
    } finally {
      session.endSession()
    }
  }

  static async findAssignments(req, res, next) {
    try {
      const { id } = req.params

      const order = await Order.findById(id).populate("pickup_location").populate("dropoff_location")

      if (!order) {
        throw new ApiError("Order not found", 404)
      }

      if (order.status !== OrderStatus.PENDING) {
        throw new ApiError("Order is not available for assignment", 400)
      }

      // Check if carrier has access to this order
      if (req.user.role === "carrier" && order.driver && order.vehicle) {
        const vehicle = await Vehicle.findById(order.vehicle)
        if (!vehicle || vehicle.owner.toString() !== req.user._id.toString()) {
          throw new ApiError("Access denied", 403)
        }
      }

      // Include both AVAILABLE and IN_TRANSIT drivers for all users
      const driverStatuses = [DriverStatus.AVAILABLE, DriverStatus.IN_TRANSIT]
      const vehicleStatuses = [VehicleStatus.AVAILABLE, VehicleStatus.IN_TRANSIT]

      // Get all drivers with both statuses
      const allDrivers = await Driver.find({
        status: { $in: driverStatuses },
      }).populate({
        path: "user",
        select: "full_name email phone_number profile_picture",
      })

      // Get all vehicles with both statuses
      let vehicleQuery = { status: { $in: vehicleStatuses } }
      
      // For carriers, still filter by ownership but include both available and in-transit
      if (req.user.role === "carrier") {
        vehicleQuery.owner = req.user._id
      }

      const allVehicles = await Vehicle.find({
        ...vehicleQuery,
        currentDriver: { $in: allDrivers.map((d) => d._id) },
      }).populate("owner", "full_name email phone_number")

      // Check capacity for all vehicles
      const suitableVehicles = []
      for (const vehicle of allVehicles) {
        const capacityCheck = await CapacityService.hasEnoughCapacity(vehicle._id, order.weight, order.dimensions)
        if (capacityCheck.hasCapacity) {
          suitableVehicles.push(vehicle)
        }
      }

      const assignments = []
      const driverLocations = suitableVehicles.map((v) => v.current_location).filter(Boolean)
      
      if (driverLocations.length > 0) {
        const distanceMatrix = await GeoService.getDistanceMatrix(driverLocations, [order.pickup_location])

        for (let i = 0; i < suitableVehicles.length; i++) {
          const vehicle = suitableVehicles[i]
          const driver = allDrivers.find((d) => d._id.toString() === vehicle.currentDriver.toString())
          const matrixData = distanceMatrix.rows[i]?.elements[0]

          if (matrixData && matrixData.status === "OK") {
            const capacityInfo = await CapacityService.getVehicleCapacity(vehicle._id)
            
            // Get active orders count for the driver
            const activeOrdersCount = await Order.countDocuments({
              driver: driver._id,
              status: { $in: [OrderStatus.IN_PROGRESS, OrderStatus.PICKED_UP] }
            })

            assignments.push({
              driver,
              vehicle,
              travelTimeToPickup: matrixData.duration.value,
              distanceToPickup: matrixData.distance.value / 1000, // Convert to kilometers
              estimatedArrival: new Date(Date.now() + matrixData.duration.value * 1000),
              remainingCapacity: capacityInfo.remainingCapacity,
              remainingDimensions: capacityInfo.remainingDimensions,
              currentStatus: driver.status,
              isInTransit: driver.status === DriverStatus.IN_TRANSIT,
              isAvailable: driver.status === DriverStatus.AVAILABLE,
              activeOrders: activeOrdersCount,
              vehicleStatus: vehicle.status,
            })
          }
        }
      }

      // Sort: Available drivers first, then in-transit, then by travel time
      assignments.sort((a, b) => {
        // First sort by availability (available first)
        if (a.isAvailable !== b.isAvailable) {
          return a.isAvailable ? -1 : 1
        }
        // Then sort by travel time
        return a.travelTimeToPickup - b.travelTimeToPickup
      })

      res.status(200).json({
        success: true,
        data: {
          order,
          assignments: assignments, // Return all assignments, no limit
        },
        message: "Assignment recommendations retrieved successfully",
      })
    } catch (error) {
      next(error)
    }
  }

  static async assignOrder(req, res, next) {
    const session = await mongoose.startSession()
    session.startTransaction()

    try {
      const { id } = req.params
      const { driverId, vehicleId } = req.body

      if (!driverId || !vehicleId) {
        throw new ApiError("Driver ID and Vehicle ID are required", 400)
      }

      const order = await Order.findById(id).session(session)
      if (!order) {
        throw new ApiError("Order not found", 404)
      }

      if (order.status !== OrderStatus.PENDING) {
        throw new ApiError("Order is not available for assignment", 400)
      }

      const driver = await Driver.findById(driverId).populate("user").populate("current_location").session(session)
      const vehicle = await Vehicle.findById(vehicleId).populate("owner").session(session)

      if (!driver || !vehicle) {
        throw new ApiError("Driver or vehicle not found", 404)
      }

      // Allow assignment to both AVAILABLE and IN_TRANSIT drivers for all users
      const allowedStatuses = [DriverStatus.AVAILABLE, DriverStatus.IN_TRANSIT]

      if (!allowedStatuses.includes(driver.status)) {
        throw new ApiError(`Driver is not available for assignment. Current status: ${driver.status}`, 400)
      }

      if (vehicle.currentDriver.toString() !== driver._id.toString()) {
        throw new ApiError("Driver is not assigned to this vehicle", 400)
      }

      // For carriers, still check ownership
      if (req.user.role === "carrier" && vehicle.owner.toString() !== req.user._id.toString()) {
        throw new ApiError("Carrier can only assign their own vehicles", 403)
      }

      const capacityCheck = await CapacityService.hasEnoughCapacity(vehicle._id, order.weight, order.dimensions)
      if (!capacityCheck.hasCapacity) {
        throw new ApiError("Vehicle does not have sufficient capacity or dimensions", 400)
      }

      let optimizedRoute
      if (driver.activeTour) {
        // Driver already has an active tour, add this order to it
        const tour = await DriverTour.findById(driver.activeTour).session(session)
        tour.orders.push(order._id)
        const allOrders = await Order.find({ _id: { $in: tour.orders } })
          .populate("pickup_location dropoff_location")
          .session(session)
        optimizedRoute = await GeoService.optimizeMultiStopRoute(driver.current_location, vehicle, allOrders)
        tour.optimizedGeometry = optimizedRoute.geometry
        tour.waypoints = optimizedRoute.waypoints
        tour.distance = optimizedRoute.distance
        tour.duration = optimizedRoute.duration
        tour.polyline = optimizedRoute.polyline
        await tour.save({ session })
      } else {
        // Create new tour for this driver
        optimizedRoute = await GeoService.optimizeMultiStopRoute(driver.current_location, vehicle, [order])
        const newTour = new DriverTour({
          driver: driver._id,
          vehicle: vehicle._id,
          orders: [order._id],
          optimizedGeometry: optimizedRoute.geometry,
          waypoints: optimizedRoute.waypoints,
          distance: optimizedRoute.distance,
          duration: optimizedRoute.duration,
          polyline: optimizedRoute.polyline,
          status: "active",
        })
        await newTour.save({ session })
        driver.activeTour = newTour._id
      }

      order.driver = driver._id
      order.vehicle = vehicle._id
      order.status = OrderStatus.IN_PROGRESS
      await order.save({ session })

      // Update driver status to IN_TRANSIT if not already
      if (driver.status !== DriverStatus.IN_TRANSIT) {
        driver.status = DriverStatus.IN_TRANSIT
      }
      driver.orders.push(order._id)
      await driver.save({ session })

      // Update vehicle status to IN_TRANSIT if not already
      if (vehicle.status !== VehicleStatus.IN_TRANSIT) {
        vehicle.status = VehicleStatus.IN_TRANSIT
      }
      vehicle.orders.push(order._id)
      await vehicle.save({ session })

      await CapacityService.updateCapacityRealTime(vehicle._id)

      global.io.to(`order_${order._id}`).emit("message_room_initiated", {
        orderId: order._id,
        participants: [order.shipper, order.customer, driver.user._id, vehicle.owner._id],
      })

      await NotificationService.sendOrderAssignedNotification(order, driver, vehicle)

      global.io.to(`driver_${driver._id}`).emit("order_assigned", {
        orderId: order._id,
        optimizedRoute,
      })

      global.io.to(`order_${order._id}`).emit("order_status_changed", {
        orderId: order._id,
        status: OrderStatus.IN_PROGRESS,
        driver: driver.user,
        vehicle,
        estimatedPickupTime: optimizedRoute.waypoints[0]?.estimatedArrival,
      })

      await session.commitTransaction()

      res.status(200).json({
        success: true,
        data: {
          order,
          driver,
          vehicle,
          optimizedRoute,
        },
        message: "Order assigned successfully",
      })
    } catch (error) {
      await session.abortTransaction()
      next(error)
    } finally {
      session.endSession()
    }
  }

  static async markPickedUp(req, res, next) {
    const session = await mongoose.startSession()
    session.startTransaction()

    try {
      const { id } = req.params
      const { location, timestamp = new Date() } = req.body

      const order = await Order.findById(id).populate(["driver", "vehicle", "shipper", "customer"]).session(session)

      if (!order) {
        throw new ApiError("Order not found", 404)
      }

      if (order.status !== OrderStatus.IN_PROGRESS) {
        throw new ApiError("Order is not ready for pickup", 400)
      }

      if (order.driver.user.toString() !== req.user._id.toString()) {
        throw new ApiError("Only assigned driver can mark order as picked up", 403)
      }

      order.status = OrderStatus.PICKED_UP
      order.pickup_time = timestamp
      await order.save({ session })

      if (location) {
        await TrackingService.updateDriverLocation(order.driver._id, location)
      }

      await NotificationService.sendOrderPickedUpNotification(order)

      global.io.to(`order_${order._id}`).emit("order_status_changed", {
        orderId: order._id,
        status: OrderStatus.PICKED_UP,
        pickup_time: timestamp,
        driver_location: location,
      })

      await session.commitTransaction()

      res.status(200).json({
        success: true,
        data: { order },
        message: "Order marked as picked up successfully",
      })
    } catch (error) {
      await session.abortTransaction()
      next(error)
    } finally {
      session.endSession()
    }
  }

  static async markCompleted(req, res, next) {
    const session = await mongoose.startSession()
    session.startTransaction()

    try {
      const { id } = req.params
      const { location, timestamp = new Date(), deliveryConfirmation } = req.body

      const order = await Order.findById(id).populate(["driver", "vehicle", "shipper", "customer"]).session(session)

      if (!order) {
        throw new ApiError("Order not found", 404)
      }

      if (order.status !== OrderStatus.PICKED_UP) {
        throw new ApiError("Order must be picked up before completion", 400)
      }

      if (order.driver.user.toString() !== req.user._id.toString()) {
        throw new ApiError("Only assigned driver can mark order as completed", 403)
      }

      order.status = OrderStatus.COMPLETED
      order.dropoff_time = timestamp
      order.deliveryConfirmed = deliveryConfirmation || false
      await order.save({ session })

      if (location) {
        await TrackingService.updateDriverLocation(order.driver._id, location)
      }

      await Driver.findByIdAndUpdate(order.driver._id, { $pull: { orders: order._id } }, { session })
      await Vehicle.findByIdAndUpdate(order.vehicle._id, { $pull: { orders: order._id } }, { session })

      const remainingOrders = await Order.find({
        driver: order.driver._id,
        status: { $in: [OrderStatus.IN_PROGRESS, OrderStatus.PICKED_UP] },
      })
        .populate("pickup_location dropoff_location")
        .session(session)

      if (remainingOrders.length === 0) {
        await Driver.findByIdAndUpdate(order.driver._id, { status: DriverStatus.AVAILABLE }, { session })
        await Vehicle.findByIdAndUpdate(order.vehicle._id, { status: VehicleStatus.AVAILABLE }, { session })
        if (order.driver.activeTour) {
          const tour = await DriverTour.findById(order.driver.activeTour).session(session)
          tour.status = TourStatus.COMPLETED
          tour.endTime = new Date()
          await tour.save({ session })
          await Driver.findByIdAndUpdate(order.driver._id, { activeTour: null }, { session })
        }
      } else {
        const tour = await DriverTour.findById(order.driver.activeTour).session(session)
        tour.orders = remainingOrders.map((o) => o._id)
        const optimizedRoute = await GeoService.optimizeMultiStopRoute(
          order.driver.current_location,
          order.vehicle,
          remainingOrders,
        )
        tour.optimizedGeometry = optimizedRoute.geometry
        tour.waypoints = optimizedRoute.waypoints
        tour.distance = optimizedRoute.distance
        tour.duration = optimizedRoute.duration
        tour.polyline = optimizedRoute.polyline
        await tour.save({ session })

        global.io.to(`driver_${order.driver._id}`).emit("route_updated", {
          tourId: tour._id,
          optimizedRoute,
        })
      }

      await CapacityService.updateCapacityRealTime(order.vehicle._id)

      await NotificationService.sendOrderCompletedNotification(order)

      global.io.to(`order_${order._id}`).emit("order_status_changed", {
        orderId: order._id,
        status: OrderStatus.COMPLETED,
        dropoff_time: timestamp,
        deliveryConfirmed: order.deliveryConfirmed,
      })

      await session.commitTransaction()

      res.status(200).json({
        success: true,
        data: { order },
        message: "Order marked as completed successfully",
      })
    } catch (error) {
      await session.abortTransaction()
      next(error)
    } finally {
      session.endSession()
    }
  }

  static async confirmDelivery(req, res, next) {
    const session = await mongoose.startSession()
    session.startTransaction()

    try {
      const { id } = req.params
      const { confirmation } = req.body

      const order = await Order.findById(id).populate(["customer"]).session(session)

      if (!order) {
        throw new ApiError("Order not found", 404)
      }

      if (order.status !== OrderStatus.COMPLETED) {
        throw new ApiError("Order must be completed before confirmation", 400)
      }

      if (order.customer._id.toString() !== req.user._id.toString()) {
        throw new ApiError("Only the customer can confirm delivery", 403)
      }

      order.deliveryConfirmed = confirmation
      await order.save({ session })

      await NotificationService.sendDeliveryConfirmedNotification(order)

      global.io.to(`order_${order._id}`).emit("delivery_confirmed", {
        orderId: order._id,
        confirmation,
      })

      await session.commitTransaction()

      res.status(200).json({
        success: true,
        data: { order },
        message: "Delivery confirmed successfully",
      })
    } catch (error) {
      await session.abortTransaction()
      next(error)
    } finally {
      session.endSession()
    }
  }

  static async getAllOrders(req, res, next) {
    try {
      const {
        page = 1,
        limit = 10,
        status,
        shipper,
        driver,
        vehicle,
        customer,
        sortBy = "createdAt",
        sortOrder = "desc",
      } = req.query

      const filter = {}

      // Role-based filtering
      if (req.user.role === "shipper") {
        filter.shipper = req.user._id
      } else if (req.user.role === "driver") {
        filter.driver = req.user.driver
      } else if (req.user.role === "carrier") {
        const vehicles = await Vehicle.find({ owner: req.user._id }).select("_id")
        const vehicleIds = vehicles.map((v) => v._id)

        filter.$or = [{ vehicle: { $in: vehicleIds } }, { driver: null, vehicle: null }]
      } else if (req.user.role === "customer") {
        // Customer can only see orders where they are the customer
        filter.customer = req.user._id
      }

      // Additional filters
      if (status) filter.status = status
      if (shipper) filter.shipper = shipper
      if (driver) filter.driver = driver
      if (vehicle) filter.vehicle = vehicle
      if (customer) filter.customer = customer

      const skip = (page - 1) * limit
      const sort = { [sortBy]: sortOrder === "desc" ? -1 : 1 }

      const orders = await Order.find(filter)
        .populate("shipper", "full_name email phone_number")
        .populate("customer", "full_name email phone_number")
        .populate({
          path: "driver",
          populate: {
            path: "user",
            select: "full_name email phone_number profile_picture",
          },
        })
        .populate("vehicle")
        .populate("pickup_location")
        .populate("dropoff_location")
        .populate("documents")
        .populate("payments")
        .sort(sort)
        .skip(skip)
        .limit(Number.parseInt(limit))

      const total = await Order.countDocuments(filter)

      res.status(200).json({
        success: true,
        data: {
          orders,
          pagination: {
            page: Number.parseInt(page),
            limit: Number.parseInt(limit),
            total,
            pages: Math.ceil(total / limit),
          },
        },
        message: "Orders retrieved successfully",
      })
    } catch (error) {
      next(error)
    }
  }

  static async getOrderById(req, res, next) {
    try {
      const { id } = req.params

      const order = await Order.findById(id)
        .populate("shipper", "full_name email phone_number")
        .populate("customer", "full_name email phone_number")
        .populate({
          path: "driver",
          populate: {
            path: "user",
            select: "full_name email phone_number profile_picture",
          },
        })
        .populate("vehicle")
        .populate("pickup_location")
        .populate("dropoff_location")
        .populate("documents")
        .populate("payments")

      if (!order) {
        throw new ApiError("Order not found", 404)
      }

      let hasAccess =
        req.user.role === "admin" ||
        order.shipper._id.toString() === req.user._id.toString() ||
        order.customer._id.toString() === req.user._id.toString() ||
        (order.driver && order.driver.user._id.toString() === req.user._id.toString()) ||
        (order.vehicle && order.vehicle.owner.toString() === req.user._id.toString())

      // Allow carriers to access unassigned orders
      if (!hasAccess && req.user.role === "carrier" && !order.driver && !order.vehicle) {
        hasAccess = true
      }

      if (!hasAccess) {
        throw new ApiError("Access denied", 403)
      }

      res.status(200).json({
        success: true,
        data: { order },
        message: "Order retrieved successfully",
      })
    } catch (error) {
      next(error)
    }
  }

  static async getOrderTracking(req, res, next) {
    try {
      const { id } = req.params

      const order = await Order.findById(id)
        .populate({
          path: "driver",
          populate: {
            path: "current_location",
          },
        })
        .populate("vehicle")
        .populate("pickup_location")
        .populate("dropoff_location")

      if (!order) {
        throw new ApiError("Order not found", 404)
      }

      let hasAccess =
        req.user.role === "admin" ||
        order.shipper.toString() === req.user._id.toString() ||
        order.customer.toString() === req.user._id.toString() ||
        (order.driver && order.driver.user.toString() === req.user._id.toString()) ||
        (order.vehicle && order.vehicle.owner.toString() === req.user._id.toString())

      // Allow carriers to access tracking for unassigned orders
      if (!hasAccess && req.user.role === "carrier" && !order.driver && !order.vehicle) {
        hasAccess = true
      }

      if (!hasAccess) {
        throw new ApiError("Access denied", 403)
      }

      const trackingData = {
        orderId: order._id,
        status: order.status,
        pickup_time: order.pickup_time,
        dropoff_time: order.dropoff_time,
        pickup_location: order.pickup_location,
        dropoff_location: order.dropoff_location,
        driver_location: order.driver?.current_location,
        vehicle: order.vehicle,
        estimated_arrival: null,
      }

      if (order.status === OrderStatus.IN_PROGRESS && order.driver?.current_location && order.dropoff_location) {
        const routeData = await GeoService.calculateSimpleRoute(
          order.driver.current_location.place_id,
          order.dropoff_location.place_id,
        )
        trackingData.estimated_arrival = new Date(Date.now() + routeData.duration * 1000)
      }

      res.status(200).json({
        success: true,
        data: trackingData,
        message: "Order tracking retrieved successfully",
      })
    } catch (error) {
      next(error)
    }
  }

  static async cancelOrder(req, res, next) {
    const session = await mongoose.startSession()
    session.startTransaction()

    try {
      const { id } = req.params
      const { reason } = req.body

      const order = await Order.findById(id).populate(["driver", "vehicle", "shipper", "customer"]).session(session)

      if (!order) {
        throw new ApiError("Order not found", 404)
      }

      const canCancel = req.user.role === "admin" || order.shipper._id.toString() === req.user._id.toString()

      if (!canCancel) {
        throw new ApiError("Only shipper or admin can cancel order", 403)
      }

      if (order.status === OrderStatus.COMPLETED) {
        throw new ApiError("Cannot cancel completed order", 400)
      }

      order.status = OrderStatus.CANCELED
      await order.save({ session })

      if (order.driver && order.vehicle) {
        await Driver.findByIdAndUpdate(
          order.driver._id,
          {
            $pull: { orders: order._id },
          },
          { session },
        )

        await Vehicle.findByIdAndUpdate(
          order.vehicle._id,
          {
            $pull: { orders: order._id },
          },
          { session },
        )

        // Check if driver has remaining orders
        const remainingOrders = await Order.find({
          driver: order.driver._id,
          status: { $in: [OrderStatus.IN_PROGRESS, OrderStatus.PICKED_UP] },
        }).session(session)

        if (remainingOrders.length === 0) {
          await Driver.findByIdAndUpdate(order.driver._id, { status: DriverStatus.AVAILABLE }, { session })
          await Vehicle.findByIdAndUpdate(order.vehicle._id, { status: VehicleStatus.AVAILABLE }, { session })
        }

        await CapacityService.updateCapacityRealTime(order.vehicle._id)
      }

      await NotificationService.sendOrderCancelledNotification(order, reason)

      global.io.to(`order_${order._id}`).emit("order_status_changed", {
        orderId: order._id,
        status: OrderStatus.CANCELED,
        reason,
      })

      await session.commitTransaction()

      res.status(200).json({
        success: true,
        data: { order },
        message: "Order cancelled successfully",
      })
    } catch (error) {
      await session.abortTransaction()
      next(error)
    } finally {
      session.endSession()
    }
  }

  static async getLocationAutocomplete(req, res, next) {
    try {
      const { input, sessionToken } = req.query
      if (!input) {
        throw new ApiError("Input is required", 400)
      }
      const suggestions = await GeoService.getAutocompleteSuggestions(input, sessionToken)
      res.status(200).json({
        success: true,
        data: { suggestions },
      })
    } catch (error) {
      next(error)
    }
  }
}
