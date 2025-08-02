import { GeoService } from "./geoService.js"
import { DriverTour, TourStatus } from "../models/index.js"
import { logger } from "../utils/logger.js"
import { ApiError } from "../utils/apiError.js"

export class OptimizationService {
  static async optimizeMultiStopRoute(driverLocation, vehicle, orders) {
    try {
      if (!orders || orders.length === 0) {
        throw new Error("No orders provided for optimization")
      }

      // Check vehicle capacity constraints
      const totalWeight = orders.reduce((sum, order) => sum + order.weight, 0)
      if (totalWeight > vehicle.max_weight) {
        throw new Error("Total weight exceeds vehicle capacity")
      }

      // Use Google Route Optimization API for multi-stop routing
      const optimizedRoute = await GeoService.optimizeMultiStopRoute(driverLocation, vehicle, orders)

      // Calculate estimated fuel consumption
      const estimatedFuelConsumption = this.calculateFuelConsumption(
        optimizedRoute.distance,
        vehicle.avg_fuel_consumption,
      )

      // Add time estimates for each waypoint
      const waypointsWithEstimates = this.calculateWaypointEstimates(optimizedRoute.waypoints, optimizedRoute.duration)

      return {
        ...optimizedRoute,
        estimatedFuelConsumption,
        waypoints: waypointsWithEstimates,
        optimizationScore: this.calculateOptimizationScore(optimizedRoute, orders),
      }
    } catch (error) {
      logger.error(`Error optimizing multi-stop route: ${error.message}`)
      throw error
    }
  }

  static async optimizeSingleOrder(driverLocation, order) {
    try {
      // Simple route: driver -> pickup -> dropoff
      const waypoints = [
        {
          location: { placeId: order.pickup_location.place_id },
          orderId: order._id,
          type: "pickup",
        },
        {
          location: { placeId: order.dropoff_location.place_id },
          orderId: order._id,
          type: "dropoff",
        },
      ]

      const routeData = await GeoService.calculateSimpleRoute(driverLocation.place_id, order.dropoff_location.place_id)

      return {
        geometry: {
          type: "LineString",
          coordinates: GeoService.decodePolyline(routeData.polyline),
        },
        distance: routeData.distance,
        duration: routeData.duration,
        waypoints,
        estimatedPickupTime: new Date(Date.now() + 30 * 60 * 1000),
        polyline: routeData.polyline,
      }
    } catch (error) {
      logger.error(`Error optimizing single order: ${error.message}`)
      throw error
    }
  }

  static async optimizeMultipleOrders(driverLocation, vehicle, orders) {
    try {
      // Check vehicle capacity constraints
      const totalWeight = orders.reduce((sum, order) => sum + order.weight, 0)
      const remainingCapacity = await vehicle.remaining_capacity

      if (totalWeight > remainingCapacity) {
        throw new ApiError("Total weight exceeds vehicle capacity", 400)
      }

      // Create pickup and dropoff points
      const pickupPoints = orders.map((order) => ({
        location: order.pickup_location,
        orderId: order._id,
        type: "pickup",
        priority: order.priority || "medium",
        deadline: order.deadline,
      }))

      const dropoffPoints = orders.map((order) => ({
        location: order.dropoff_location,
        orderId: order._id,
        type: "dropoff",
        priority: order.priority || "medium",
        deadline: order.deadline,
      }))

      // Optimize pickup sequence first
      const optimizedPickups = await this.optimizePickupSequence(driverLocation, pickupPoints)

      // Then optimize dropoff sequence considering pickup order
      const optimizedDropoffs = await this.optimizeDropoffSequence(optimizedPickups, dropoffPoints)

      // Combine optimized sequence
      const optimizedWaypoints = [...optimizedPickups, ...optimizedDropoffs]

      // Get optimized route from Google
      const optimizedRoute = await GeoService.optimizeMultiStopRoute(driverLocation, vehicle, orders)

      return {
        ...optimizedRoute,
        waypoints: optimizedWaypoints,
        optimization: {
          totalOrders: orders.length,
          totalWeight,
          remainingCapacity: remainingCapacity - totalWeight,
          estimatedTotalTime: optimizedRoute.duration,
          fuelEfficiency: this.calculateFuelEfficiency(optimizedRoute.distance, vehicle),
        },
      }
    } catch (error) {
      logger.error(`Error optimizing multiple orders: ${error.message}`)
      throw error
    }
  }

  static async optimizePickupSequence(driverLocation, pickupPoints) {
    try {
      // Sort by priority and deadline
      const sortedPickups = pickupPoints.sort((a, b) => {
        // Priority order: high > medium > low
        const priorityOrder = { high: 3, medium: 2, low: 1 }
        const priorityDiff = priorityOrder[b.priority] - priorityOrder[a.priority]

        if (priorityDiff !== 0) return priorityDiff

        // If same priority, sort by deadline
        if (a.deadline && b.deadline) {
          return new Date(a.deadline) - new Date(b.deadline)
        }

        return 0
      })

      // Apply geographical optimization using nearest neighbor
      const optimizedSequence = await this.nearestNeighborOptimization(driverLocation, sortedPickups)

      return optimizedSequence
    } catch (error) {
      logger.error(`Error optimizing pickup sequence: ${error.message}`)
      throw error
    }
  }

  static async optimizeDropoffSequence(pickupSequence, dropoffPoints) {
    try {
      // Ensure dropoffs happen after their corresponding pickups
      const optimizedDropoffs = []

      for (const pickup of pickupSequence) {
        const correspondingDropoff = dropoffPoints.find(
          (dropoff) => dropoff.orderId.toString() === pickup.orderId.toString(),
        )

        if (correspondingDropoff) {
          optimizedDropoffs.push(correspondingDropoff)
        }
      }

      return optimizedDropoffs
    } catch (error) {
      logger.error(`Error optimizing dropoff sequence: ${error.message}`)
      throw error
    }
  }

  static async nearestNeighborOptimization(startLocation, points) {
    try {
      if (points.length <= 1) return points

      const optimized = []
      const remaining = [...points]
      let currentLocation = startLocation

      while (remaining.length > 0) {
        let nearestIndex = 0
        let shortestDistance = Number.POSITIVE_INFINITY

        // Find nearest point
        for (let i = 0; i < remaining.length; i++) {
          const distance = this.calculateHaversineDistance(
            currentLocation.latitude,
            currentLocation.longitude,
            remaining[i].location.latitude,
            remaining[i].location.longitude,
          )

          if (distance < shortestDistance) {
            shortestDistance = distance
            nearestIndex = i
          }
        }

        // Add nearest point to optimized sequence
        const nearestPoint = remaining.splice(nearestIndex, 1)[0]
        optimized.push(nearestPoint)
        currentLocation = nearestPoint.location
      }

      return optimized
    } catch (error) {
      logger.error(`Error in nearest neighbor optimization: ${error.message}`)
      throw error
    }
  }

  static calculateHaversineDistance(lat1, lon1, lat2, lon2) {
    const R = 6371 // Earth's radius in kilometers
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

  static calculateFuelConsumption(distanceMeters, avgConsumption) {
    const distanceKm = distanceMeters / 1000
    return (distanceKm * avgConsumption) / 100 // L/100km to total liters
  }

  static calculateWaypointEstimates(waypoints, totalDuration) {
    const waypointsWithEstimates = []
    let cumulativeTime = 0
    const averageStopTime = 15 * 60 // 15 minutes per stop in seconds

    for (let i = 0; i < waypoints.length; i++) {
      const waypoint = waypoints[i]
      const segmentDuration = totalDuration / waypoints.length // Simplified estimation

      cumulativeTime += segmentDuration
      if (i > 0) cumulativeTime += averageStopTime // Add stop time

      waypointsWithEstimates.push({
        ...waypoint,
        estimatedArrival: new Date(Date.now() + cumulativeTime * 1000),
        sequence: i + 1,
      })
    }

    return waypointsWithEstimates
  }

  static calculateOptimizationScore(route, orders) {
    // Simple scoring based on distance efficiency and time savings
    const baseDistance = orders.length * 10000 // Assume 10km average per order without optimization
    const actualDistance = route.distance
    const efficiency = Math.max(0, (baseDistance - actualDistance) / baseDistance)

    return Math.round(efficiency * 100) // Percentage score
  }

  static async reoptimizeActiveTour(tourId, newOrders = []) {
    try {
      const tour = await DriverTour.findById(tourId)
        .populate("driver")
        .populate("vehicle")
        .populate("orders")
        .populate({
          path: "driver",
          populate: {
            path: "current_location",
          },
        })

      if (!tour) {
        throw new Error("Tour not found")
      }

      // Combine existing incomplete orders with new orders
      const incompleteOrders = tour.orders.filter((order) => order.status !== "completed")
      const allOrders = [...incompleteOrders, ...newOrders]

      if (allOrders.length === 0) {
        // No orders left, complete the tour
        tour.status = TourStatus.COMPLETED
        tour.endTime = new Date()
        await tour.save()
        return tour
      }

      // Re-optimize the route
      const optimizedRoute = await this.optimizeMultiStopRoute(tour.driver.current_location, tour.vehicle, allOrders)

      // Update tour with new optimization
      tour.orders = allOrders.map((order) => order._id)
      tour.optimizedGeometry = optimizedRoute.geometry
      tour.waypoints = optimizedRoute.waypoints
      tour.distance = optimizedRoute.distance
      tour.duration = optimizedRoute.duration
      tour.estimatedFuelConsumption = optimizedRoute.estimatedFuelConsumption
      tour.polyline = optimizedRoute.polyline

      await tour.save()

      return tour
    } catch (error) {
      logger.error(`Error reoptimizing active tour: ${error.message}`)
      throw error
    }
  }

  static async findOptimalVehicleAssignment(order, availableVehicles) {
    try {
      const assignments = []

      for (const vehicle of availableVehicles) {
        // Check capacity constraint
        const remainingCapacity = await vehicle.remaining_capacity
        if (remainingCapacity < order.weight) {
          continue
        }

        // Calculate distance to pickup location
        const distanceData = await GeoService.getDistanceMatrix([vehicle.current_location], [order.pickup_location])

        if (distanceData.rows[0]?.elements[0]?.status === "OK") {
          const element = distanceData.rows[0].elements[0]
          assignments.push({
            vehicle,
            distance: element.distance.value,
            duration: element.duration.value,
            remainingCapacity,
            efficiency: this.calculateAssignmentEfficiency(vehicle, order, element),
          })
        }
      }

      // Sort by efficiency score (higher is better)
      assignments.sort((a, b) => b.efficiency - a.efficiency)

      return assignments
    } catch (error) {
      logger.error(`Error finding optimal vehicle assignment: ${error.message}`)
      throw error
    }
  }

  static calculateAssignmentEfficiency(vehicle, order, distanceElement) {
    // Efficiency score based on multiple factors
    const distanceScore = Math.max(0, 100 - distanceElement.distance.value / 1000) // Closer is better
    const capacityScore = (vehicle.remaining_capacity / vehicle.max_weight) * 100 // More capacity is better
    const timeScore = Math.max(0, 100 - distanceElement.duration.value / 60) // Faster is better

    // Weighted average
    return distanceScore * 0.4 + capacityScore * 0.3 + timeScore * 0.3
  }

  static async optimizeFleetRoutes(vehicles, orders) {
    try {
      const assignments = []
      const unassignedOrders = [...orders]

      // Sort vehicles by capacity (largest first)
      const sortedVehicles = vehicles.sort((a, b) => b.max_weight - a.max_weight)

      for (const vehicle of sortedVehicles) {
        const vehicleOrders = []
        let remainingCapacity = vehicle.max_weight

        // Assign orders to this vehicle based on capacity and proximity
        for (let i = unassignedOrders.length - 1; i >= 0; i--) {
          const order = unassignedOrders[i]

          if (order.weight <= remainingCapacity) {
            vehicleOrders.push(order)
            remainingCapacity -= order.weight
            unassignedOrders.splice(i, 1)
          }
        }

        if (vehicleOrders.length > 0) {
          const optimizedRoute = await this.optimizeMultiStopRoute(vehicle.current_location, vehicle, vehicleOrders)

          assignments.push({
            vehicle,
            orders: vehicleOrders,
            route: optimizedRoute,
          })
        }
      }

      return {
        assignments,
        unassignedOrders,
        totalDistance: assignments.reduce((sum, assignment) => sum + assignment.route.distance, 0),
        totalDuration: assignments.reduce((sum, assignment) => sum + assignment.route.duration, 0),
      }
    } catch (error) {
      logger.error(`Error optimizing fleet routes: ${error.message}`)
      throw error
    }
  }
}
