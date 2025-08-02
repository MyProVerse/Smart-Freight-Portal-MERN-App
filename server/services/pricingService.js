import { logger } from "../utils/logger.js"

export class PricingService {
  static async calculatePrice({ distance, weight, dimensions, duration, priority = "medium", deadline }) {
    try {
      // Pakistani market rates in PKR (adjust based on actual research)
      const baseRate = Number.parseFloat(process.env.BASE_RATE_PKR) || 500 // PKR
      const weightRate = Number.parseFloat(process.env.WEIGHT_RATE_PKR) || 50 // PKR per kg
      const distanceRate = Number.parseFloat(process.env.DISTANCE_RATE_PKR) || 10 // PKR per km
      const volumeRate = Number.parseFloat(process.env.VOLUME_RATE_PKR) || 100 // PKR per cubic meter
      const fuelPrice = Number.parseFloat(process.env.FUEL_PRICE_PKR) || 300 // PKR per liter

      // Distance is in kilometers from geoService.js
      const distanceKm = distance

      // Calculate volume in cubic meters
      const volume = (dimensions.length * dimensions.width * dimensions.height) / 1000000

      // Base calculations
      const baseCost = baseRate
      const weightCost = weight * weightRate
      const distanceCost = distanceKm * distanceRate
      const volumeCost = volume * volumeRate

      // Fuel cost calculation (estimated)
      const estimatedFuelConsumption = distanceKm * 0.12 // 12L per 100km average
      const fuelCost = estimatedFuelConsumption * fuelPrice

      // Priority multiplier
      const priorityMultipliers = {
        low: 0.9,
        medium: 1.0,
        high: 1.3,
      }
      const priorityMultiplier = priorityMultipliers[priority] || 1.0

      // Urgency multiplier based on deadline
      let urgencyMultiplier = 1.0
      if (deadline) {
        const timeToDeadline = new Date(deadline) - new Date()
        const hoursToDeadline = timeToDeadline / (1000 * 60 * 60)

        if (hoursToDeadline < 24) {
          urgencyMultiplier = 1.5 // 50% surcharge for same-day delivery
        } else if (hoursToDeadline < 48) {
          urgencyMultiplier = 1.2 // 20% surcharge for next-day delivery
        }
      }

      // Time-based pricing (peak hours)
      const currentHour = new Date().getHours()
      let timeMultiplier = 1.0
      if ((currentHour >= 7 && currentHour <= 9) || (currentHour >= 17 && currentHour <= 19)) {
        timeMultiplier = 1.15 // 15% surcharge during peak hours
      }

      // Calculate subtotal
      const subtotal = baseCost + weightCost + distanceCost + volumeCost + fuelCost

      // Apply multipliers
      const totalPrice = Math.round(subtotal * priorityMultiplier * urgencyMultiplier * timeMultiplier)

      const breakdown = {
        baseCost: Math.round(baseCost),
        weightCost: Math.round(weightCost),
        distanceCost: Math.round(distanceCost),
        volumeCost: Math.round(volumeCost),
        fuelCost: Math.round(fuelCost),
        priorityMultiplier,
        urgencyMultiplier,
        timeMultiplier,
        subtotal: Math.round(subtotal),
      }

      return {
        totalPrice,
        breakdown,
        estimatedFuelConsumption: Math.round(estimatedFuelConsumption * 100) / 100,
      }
    } catch (error) {
      logger.error(`Error calculating price: ${error.message}`)
      throw error
    }
  }

  static async calculateBulkDiscount(orders) {
    try {
      const orderCount = orders.length
      let discountPercentage = 0

      if (orderCount >= 10) {
        discountPercentage = 0.15 // 15% discount for 10+ orders
      } else if (orderCount >= 5) {
        discountPercentage = 0.1 // 10% discount for 5+ orders
      } else if (orderCount >= 3) {
        discountPercentage = 0.05 // 5% discount for 3+ orders
      }

      return discountPercentage
    } catch (error) {
      logger.error(`Error calculating bulk discount: ${error.message}`)
      throw error
    }
  }

  static async calculateDynamicPricing({ basePrice, demand, supply, timeOfDay, weatherCondition }) {
    try {
      let dynamicPrice = basePrice

      // Demand-supply ratio adjustment
      const demandSupplyRatio = demand / supply
      if (demandSupplyRatio > 2) {
        dynamicPrice *= 1.3 // 30% increase for high demand
      } else if (demandSupplyRatio > 1.5) {
        dynamicPrice *= 1.2 // 20% increase for moderate high demand
      } else if (demandSupplyRatio < 0.5) {
        dynamicPrice *= 0.9 // 10% decrease for low demand
      }

      // Time-based adjustment
      const hour = new Date().getHours()
      if (hour >= 22 || hour <= 6) {
        dynamicPrice *= 1.25 // 25% surcharge for night deliveries
      }

      // Weather condition adjustment
      const weatherMultipliers = {
        rain: 1.15,
        storm: 1.3,
        fog: 1.2,
        snow: 1.4,
        clear: 1.0,
      }
      dynamicPrice *= weatherMultipliers[weatherCondition] || 1.0

      return Math.round(dynamicPrice)
    } catch (error) {
      logger.error(`Error calculating dynamic pricing: ${error.message}`)
      throw error
    }
  }
}