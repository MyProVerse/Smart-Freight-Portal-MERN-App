import axios from "axios"
import { Location } from "../models/index.js"
import { logger } from "../utils/logger.js"
import { ApiError } from "../utils/apiError.js"

export class GeoService {
  static async getPlaceDetails(placeId) {
    try {
      const response = await axios.get(`https://maps.googleapis.com/maps/api/place/details/json`, {
        params: {
          place_id: placeId,
          fields: "geometry,formatted_address,name",
          key: process.env.GOOGLE_MAPS_API_KEY,
        },
      })

      if (response.data.status !== "OK") {
        throw new ApiError(`Google Places API error: ${response.data.status}`, 400)
      }

      const place = response.data.result
      return {
        placeId,
        address: place.formatted_address,
        latitude: place.geometry.location.lat,
        longitude: place.geometry.location.lng,
        name: place.name,
      }
    } catch (error) {
      logger.error(`Error getting place details for placeId ${placeId}: ${error.message}`)
      throw error
    }
  }

  static async createOrGetLocation(placeId) {
    try {
      // First, try to find existing location
      let location = await Location.findOne({ place_id: placeId })

      if (!location) {
        try {
          const placeDetails = await this.getPlaceDetails(placeId)
          location = new Location({
            latitude: placeDetails.latitude,
            longitude: placeDetails.longitude,
            address: placeDetails.address,
            place_id: placeId,
          })
          await location.save()
          logger.info(`Created new location for placeId ${placeId}`)
        } catch (saveError) {
          // Handle duplicate key error
          if (saveError.code === 11000 && saveError.message.includes('place_id')) {
            logger.warn(`Duplicate key error for place_id ${placeId}, retrying to retrieve existing record`)
            // Wait briefly to mitigate race conditions
            await new Promise(resolve => setTimeout(resolve, 100))
            // Retry finding the location
            location = await Location.findOne({ place_id: placeId })
            if (!location) {
              logger.error(`Failed to retrieve location after duplicate key error for placeId ${placeId}`)
              throw new ApiError("Failed to retrieve existing location after duplicate key error", 500)
            }
            logger.info(`Retrieved existing location for placeId ${placeId} after duplicate key error`)
          } else {
            logger.error(`Error saving location for placeId ${placeId}: ${saveError.message}`)
            throw saveError
          }
        }
      } else {
        logger.info(`Found existing location for placeId ${placeId}`)
      }

      return location
    } catch (error) {
      logger.error(`Error creating/getting location for placeId ${placeId}: ${error.message}`)
      throw error
    }
  }

  static async calculateSimpleRoute(originPlaceId, destinationPlaceId) {
    try {
      const response = await axios.post(`https://routes.googleapis.com/directions/v2:computeRoutes`, {
        origin: { placeId: originPlaceId },
        destination: { placeId: destinationPlaceId },
        travelMode: "DRIVE",
        routingPreference: "TRAFFIC_AWARE",
        computeAlternativeRoutes: false,
      }, {
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": process.env.GOOGLE_MAPS_API_KEY,
          "X-Goog-FieldMask": "routes.duration,routes.distanceMeters,routes.polyline.encodedPolyline",
        },
      })

      if (!response.data.routes || response.data.routes.length === 0) {
        throw new ApiError("No route found", 400)
      }

      const route = response.data.routes[0]
      const distanceKm = route.distanceMeters / 1000 // Convert to kilometers
      return {
        distance: distanceKm,
        duration: Number.parseInt(route.duration.replace("s", "")),
        polyline: route.polyline.encodedPolyline,
      }
    } catch (error) {
      logger.error(`Error calculating route from ${originPlaceId} to ${destinationPlaceId}: ${error.message}`)
      throw error
    }
  }

  static async getDistanceMatrix(origins, destinations) {
    try {
      const originCoords = origins.map((loc) => `${loc.latitude},${loc.longitude}`).join("|")
      const destCoords = destinations.map((loc) => `${loc.latitude},${loc.longitude}`).join("|")

      const response = await axios.get(`https://maps.googleapis.com/maps/api/distancematrix/json`, {
        params: {
          origins: originCoords,
          destinations: destCoords,
          mode: "driving",
          units: "metric",
          departure_time: "now",
          traffic_model: "best_guess",
          key: process.env.GOOGLE_MAPS_API_KEY,
        },
      })

      if (response.data.status !== "OK") {
        throw new ApiError(`Distance Matrix API error: ${response.data.status}`, 400)
      }

      // Convert distances to kilometers
      const rows = response.data.rows.map(row => ({
        elements: row.elements.map(element => ({
          ...element,
          distance: { ...element.distance, value: element.distance.value / 1000 }, // Convert to km
        })),
      }))

      return { ...response.data, rows }
    } catch (error) {
      logger.error(`Error getting distance matrix: ${error.message}`)
      throw error
    }
  }

  static async optimizeMultiStopRoute(driverLocation, vehicle, orders) {
    try {
      const shipments = orders.map(order => ({
        pickups: [{ placeId: order.pickup_location.place_id }],
        deliveries: [{ placeId: order.dropoff_location.place_id }],
        loadDemands: { weight: { value: order.weight } },
      }))

      const response = await axios.post(`https://routeoptimization.googleapis.com/v1:optimizeTours`, {
        model: {
          shipments,
          vehicles: [{
            startLocation: { latLng: { latitude: driverLocation.latitude, longitude: driverLocation.longitude } },
            loadLimits: { weight: { maxLoad: vehicle.max_weight } },
          }],
          globalStartTime: new Date().toISOString(),
          globalEndTime: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        },
      }, {
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${process.env.GOOGLE_MAPS_API_KEY}`,
        },
      })

      if (!response.data.routes || response.data.routes.length === 0) {
        throw new ApiError("No optimized route found", 400)
      }

      const route = response.data.routes[0]
      const waypoints = route.visits.map((visit, index) => {
        const order = orders.find(o => o._id.toString() === visit.shipmentName.split('_')[0])
        return {
          location: visit.isPickup ? order.pickup_location : order.dropoff_location,
          orderId: order._id,
          type: visit.isPickup ? "pickup" : "dropoff",
          sequence: index + 1,
          estimatedArrival: new Date(Date.now() + (index + 1) * 15 * 60 * 1000), // Simplified estimation
        }
      })

      return {
        geometry: {
          type: "LineString",
          coordinates: [], // Populate from route response if available
        },
        distance: route.metrics.totalDistanceMeters / 1000, // Convert to kilometers
        duration: route.metrics.totalDuration.replace("s", ""),
        waypoints,
        polyline: route.polyline?.encodedPolyline || "",
      }
    } catch (error) {
      logger.error(`Error optimizing multi-stop route: ${error.message}`)
      throw error
    }
  }

  static async getAutocompleteSuggestions(input, sessionToken) {
    try {
      const response = await axios.get(`https://maps.googleapis.com/maps/api/place/autocomplete/json`, {
        params: {
          input,
          sessiontoken: sessionToken,
          key: process.env.GOOGLE_MAPS_API_KEY,
          components: "country:pk",
        },
      })

      if (response.data.status !== "OK") {
        throw new ApiError(`Autocomplete API error: ${response.data.status}`, 400)
      }

      return response.data.predictions.map(prediction => ({
        placeId: prediction.place_id,
        description: prediction.description,
      }))
    } catch (error) {
      logger.error(`Error in autocomplete: ${error.message}`)
      throw error
    }
  }

  static decodePolyline(encoded) {
    const coordinates = []
    let index = 0
    let lat = 0
    let lng = 0

    while (index < encoded.length) {
      let b
      let shift = 0
      let result = 0

      do {
        b = encoded.charCodeAt(index++) - 63
        result |= (b & 0x1f) << shift
        shift += 5
      } while (b >= 0x20)

      const deltaLat = result & 1 ? ~(result >> 1) : result >> 1
      lat += deltaLat

      shift = 0
      result = 0

      do {
        b = encoded.charCodeAt(index++) - 63
        result |= (b & 0x1f) << shift
        shift += 5
      } while (b >= 0x20)

      const deltaLng = result & 1 ? ~(result >> 1) : result >> 1
      lng += deltaLng

      coordinates.push([lng / 1e5, lat / 1e5])
    }

    return coordinates
  }

  static async geocodeAddress(address) {
    try {
      const response = await axios.get(`https://maps.googleapis.com/maps/api/geocode/json`, {
        params: {
          address,
          key: process.env.GOOGLE_MAPS_API_KEY,
        },
      })

      if (response.data.status !== "OK" || response.data.results.length === 0) {
        throw new ApiError(`Geocoding failed: ${response.data.status}`, 400)
      }

      const result = response.data.results[0]
      return {
        latitude: result.geometry.location.lat,
        longitude: result.geometry.location.lng,
        address: result.formatted_address,
        placeId: result.place_id,
      }
    } catch (error) {
      logger.error(`Error geocoding address: ${error.message}`)
      throw error
    }
  }

  static async reverseGeocode(latitude, longitude) {
    try {
      const response = await axios.get(`https://maps.googleapis.com/maps/api/geocode/json`, {
        params: {
          latlng: `${latitude},${longitude}`,
          key: process.env.GOOGLE_MAPS_API_KEY,
        },
      })

      if (response.data.status !== "OK" || response.data.results.length === 0) {
        throw new ApiError(`Reverse geocoding failed: ${response.data.status}`, 400)
      }

      const result = response.data.results[0]
      return {
        address: result.formatted_address,
        placeId: result.place_id,
      }
    } catch (error) {
      logger.error(`Error reverse geocoding: ${error.message}`)
      throw error
    }
  }
}