"use client"

import { useState, useEffect, useRef } from "react"
import { Container, Row, Col, Card, Button, Badge, ListGroup, Alert, Spinner, Modal } from "react-bootstrap"
import { motion } from "framer-motion"
import { FiMapPin, FiNavigation, FiCheckCircle, FiClock, FiTruck, FiPackage, FiRefreshCw } from "react-icons/fi"
import { format, formatDistanceToNow } from "date-fns"
import toast from "react-hot-toast"
import { useAuth } from "../../contexts/AuthContext"
import { driverAPI, orderAPI } from "../../services/api"
import MapView from "./MapView"
import io from "socket.io-client"

const DriverTourManagement = () => {
  const { user } = useAuth()
  const [tour, setTour] = useState(null)
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState(false)
  const [error, setError] = useState(null)
  const [currentLocation, setCurrentLocation] = useState(null)
  const [locationWatching, setLocationWatching] = useState(false)
  const [showActionModal, setShowActionModal] = useState(false)
  const [selectedWaypoint, setSelectedWaypoint] = useState(null)
  const [actionType, setActionType] = useState(null) // 'pickup' or 'complete'
  const socketRef = useRef(null)
  const watchIdRef = useRef(null)

  // Fetch active tour
  const fetchActiveTour = async () => {
    if (!user || !user._id || user.role !== "driver") {
      setError("You are not authorized to view tours. Please ensure you are logged in as a driver.")
      setLoading(false)
      return
    }

    try {
      setLoading(true)
      setError(null)

      const driverId = user?.driver || user?._id
      const response = await driverAPI.getActiveTour(driverId)

      if (response.data.success) {
        setTour(response.data.data.tour)
      }
    } catch (err) {
      console.error("Error fetching active tour:", err)
      let message = err.response?.data?.message || "Failed to fetch active tour"
      if (err.response?.status === 404) {
        message = "No active tour found or driver profile not recognized. Please contact support."
      }
      setError(message)
    } finally {
      setLoading(false)
    }
  }

  // Start location tracking
  const startLocationTracking = () => {
    if (!navigator.geolocation) {
      toast.error("Geolocation is not supported by this browser")
      return
    }

    const options = {
      enableHighAccuracy: true,
      timeout: 10000,
      maximumAge: 30000,
    }

    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        const location = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
          timestamp: new Date(),
        }

        setCurrentLocation(location)

        // Send location update via Socket.IO
        if (socketRef.current) {
          socketRef.current.emit("update_location", {
            driverId: user?.driver || user?._id,
            location,
          })
        }
      },
      (error) => {
        console.error("Geolocation error:", error)
        toast.error("Failed to get location: " + error.message)
      },
      options,
    )

    watchIdRef.current = watchId
    setLocationWatching(true)
    toast.success("Location tracking started")
  }

  // Stop location tracking
  const stopLocationTracking = () => {
    if (watchIdRef.current) {
      navigator.geolocation.clearWatch(watchIdRef.current)
      watchIdRef.current = null
      setLocationWatching(false)
      toast.success("Location tracking stopped")
    }
  }

  // Handle waypoint action
  const handleWaypointAction = (waypoint, type) => {
    setSelectedWaypoint(waypoint)
    setActionType(type)
    setShowActionModal(true)
  }

  // Confirm waypoint action
  const confirmWaypointAction = async () => {
    if (!selectedWaypoint || !actionType || !currentLocation) {
      toast.error("Location is required for this action")
      return
    }

    try {
      setActionLoading(true)

      const actionData = {
        location: {
          latitude: currentLocation.latitude,
          longitude: currentLocation.longitude,
          accuracy: currentLocation.accuracy,
        },
        timestamp: new Date().toISOString(),
      }

      if (actionType === "complete") {
        actionData.deliveryConfirmation = true
      }

      const endpoint = actionType === "pickup" ? "markPickedUp" : "markCompleted"
      const response = await orderAPI[endpoint](selectedWaypoint.orderId, actionData)

      if (response.data.success) {
        toast.success(`Order ${actionType === "pickup" ? "picked up" : "completed"} successfully`)
        setShowActionModal(false)
        fetchActiveTour() // Refresh tour data
      }
    } catch (error) {
      toast.error(error.response?.data?.message || `Failed to ${actionType} order`)
    } finally {
      setActionLoading(false)
    }
  }

  // Calculate distance between two points
  const calculateDistance = (lat1, lon1, lat2, lon2) => {
    const R = 6371 // Radius of the Earth in kilometers
    const dLat = ((lat2 - lat1) * Math.PI) / 180
    const dLon = ((lon2 - lon1) * Math.PI) / 180
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) * Math.sin(dLon / 2)
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
    return R * c
  }

  // Check if driver is near waypoint
  const isNearWaypoint = (waypoint) => {
    if (!currentLocation || !waypoint.location) return false

    const distance = calculateDistance(
      currentLocation.latitude,
      currentLocation.longitude,
      waypoint.location.latitude,
      waypoint.location.longitude,
    )

    return distance <= 0.1 // Within 100 meters
  }

  // Get next waypoint
  const getNextWaypoint = () => {
    if (!tour?.waypoints) return null
    return tour.waypoints.find((wp) => !wp.completed)
  }

  // Setup Socket.IO and initial load
  useEffect(() => {
    if (!user || user.role !== "driver") return

    fetchActiveTour()

    // Setup Socket.IO
    const socket = io(import.meta.env.VITE_BACKEND_URL || "http://localhost:8000", {
      query: { userId: user?._id },
    })

    socketRef.current = socket

    socket.on("connect", () => {
      console.log("Connected to driver tour socket")
      socket.emit("join_driver_room", user?.driver || user?._id)
    })

    socket.on("tour_updated", (data) => {
      setTour(data.tour)
    })

    socket.on("location_update_success", (data) => {
      console.log("Location update confirmed:", data)
    })

    socket.on("error", (error) => {
      console.error("Socket error:", error)
    })

    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect()
      }
      stopLocationTracking()
    }
  }, [user])

  // Auto-start location tracking when tour is active
  useEffect(() => {
    if (tour && tour.status === "active" && !locationWatching) {
      startLocationTracking()
    }
  }, [tour, locationWatching])

  const nextWaypoint = getNextWaypoint()

  if (loading) {
    return (
      <Container fluid>
        <div className="text-center py-5">
          <Spinner animation="border" variant="primary" />
          <p className="mt-3">Loading tour information...</p>
        </div>
      </Container>
    )
  }

  if (error) {
    return (
      <Container fluid>
        <Alert variant="danger">
          <Alert.Heading>Error Loading Tour</Alert.Heading>
          <p>{error}</p>
          <Button variant="outline-danger" onClick={fetchActiveTour}>
            <FiRefreshCw className="me-2" />
            Try Again
          </Button>
        </Alert>
      </Container>
    )
  }

  if (!tour) {
    return (
      <Container fluid>
        <Alert variant="info">
          <Alert.Heading>No Active Tour</Alert.Heading>
          <p>You don't have any active tours at the moment. Tours will be assigned by your dispatcher.</p>
          <Button variant="outline-primary" onClick={fetchActiveTour}>
            <FiRefreshCw className="me-2" />
            Check Again
          </Button>
        </Alert>
      </Container>
    )
  }

  return (
    <Container fluid>
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
        {/* Header */}
        <Row className="mb-4">
          <Col>
            <div className="d-flex justify-content-between align-items-center flex-wrap">
              <div>
                <h2 className="mb-1">Active Tour</h2>
                <p className="text-muted mb-0">
                  {tour.orders.length} order{tour.orders.length !== 1 ? "s" : ""} • {tour.waypoints.length} stop
                  {tour.waypoints.length !== 1 ? "s" : ""}
                </p>
              </div>
              <div className="d-flex gap-2">
                <Button
                  variant={locationWatching ? "success" : "outline-primary"}
                  onClick={locationWatching ? stopLocationTracking : startLocationTracking}
                >
                  <FiNavigation className="me-2" />
                  {locationWatching ? "Tracking On" : "Start Tracking"}
                </Button>
                <Button variant="outline-secondary" onClick={fetchActiveTour}>
                  <FiRefreshCw className="me-2" />
                  Refresh
                </Button>
              </div>
            </div>
          </Col>
        </Row>

        <Row>
          {/* Map and Route */}
          <Col lg={8}>
            <Card className="mb-4">
              <Card.Header>
                <h6 className="mb-0">
                  <FiMapPin className="me-2" />
                  Route Overview
                </h6>
              </Card.Header>
              <Card.Body className="p-0">
                <MapView
                  polyline={tour.polyline}
                  driverLocation={currentLocation}
                  markers={tour.waypoints.map((wp, index) => ({
                    lat: wp.location.latitude,
                    lng: wp.location.longitude,
                    title: `${wp.type === "pickup" ? "Pickup" : "Dropoff"} - Order #${wp.orderId.slice(-6)}`,
                    icon: wp.completed
                      ? "/completed-marker.png"
                      : wp.type === "pickup"
                        ? "/pickup-marker.png"
                        : "/dropoff-marker.png",
                  }))}
                  height="400px"
                />
              </Card.Body>
            </Card>

            {/* Tour Statistics */}
            <Row>
              <Col md={3}>
                <Card className="text-center">
                  <Card.Body>
                    <h4 className="text-primary">{tour.distance}km</h4>
                    <small className="text-muted">Total Distance</small>
                  </Card.Body>
                </Card>
              </Col>
              <Col md={3}>
                <Card className="text-center">
                  <Card.Body>
                    <h4 className="text-info">{Math.round(tour.duration / 60)}min</h4>
                    <small className="text-muted">Est. Duration</small>
                  </Card.Body>
                </Card>
              </Col>
              <Col md={3}>
                <Card className="text-center">
                  <Card.Body>
                    <h4 className="text-success">{tour.waypoints.filter((wp) => wp.completed).length}</h4>
                    <small className="text-muted">Completed</small>
                  </Card.Body>
                </Card>
              </Col>
              <Col md={3}>
                <Card className="text-center">
                  <Card.Body>
                    <h4 className="text-warning">{tour.waypoints.filter((wp) => !wp.completed).length}</h4>
                    <small className="text-muted">Remaining</small>
                  </Card.Body>
                </Card>
              </Col>
            </Row>
          </Col>

          {/* Waypoints List */}
          <Col lg={4}>
            {/* Next Stop */}
            {nextWaypoint && (
              <Card className="mb-4 border-primary">
                <Card.Header className="bg-primary text-white">
                  <h6 className="mb-0">
                    <FiNavigation className="me-2" />
                    Next Stop
                  </h6>
                </Card.Header>
                <Card.Body>
                  <div className="d-flex justify-content-between align-items-start mb-3">
                    <div>
                      <Badge bg={nextWaypoint.type === "pickup" ? "success" : "danger"} className="mb-2">
                        {nextWaypoint.type === "pickup" ? "Pickup" : "Dropoff"}
                      </Badge>
                      <div className="fw-medium">Order #{nextWaypoint.orderId.slice(-6)}</div>
                      <small className="text-muted">{nextWaypoint.location.address}</small>
                    </div>
                  </div>

                  {nextWaypoint.estimatedArrival && (
                    <div className="mb-3">
                      <small className="text-muted">
                        <FiClock className="me-1" />
                        ETA: {format(new Date(nextWaypoint.estimatedArrival), "HH:mm")}
                      </small>
                    </div>
                  )}

                  <div className="d-grid gap-2">
                    {nextWaypoint.type === "pickup" && (
                      <Button
                        variant="success"
                        onClick={() => handleWaypointAction(nextWaypoint, "pickup")}
                        disabled={!isNearWaypoint(nextWaypoint) || !currentLocation}
                      >
                        <FiPackage className="me-2" />
                        Mark Picked Up
                      </Button>
                    )}

                    {nextWaypoint.type === "dropoff" && (
                      <Button
                        variant="primary"
                        onClick={() => handleWaypointAction(nextWaypoint, "complete")}
                        disabled={!isNearWaypoint(nextWaypoint) || !currentLocation}
                      >
                        <FiCheckCircle className="me-2" />
                        Mark Completed
                      </Button>
                    )}

                    {!isNearWaypoint(nextWaypoint) && currentLocation && (
                      <small className="text-muted text-center">Move closer to the location to enable actions</small>
                    )}
                  </div>
                </Card.Body>
              </Card>
            )}

            {/* All Waypoints */}
            <Card>
              <Card.Header>
                <h6 className="mb-0">
                  <FiTruck className="me-2" />
                  All Stops ({tour.waypoints.length})
                </h6>
              </Card.Header>
              <Card.Body className="p-0">
                <ListGroup variant="flush">
                  {tour.waypoints.map((waypoint, index) => (
                    <ListGroup.Item key={index} className={waypoint.completed ? "bg-light" : ""}>
                      <div className="d-flex justify-content-between align-items-start">
                        <div className="flex-grow-1">
                          <div className="d-flex align-items-center mb-2">
                            <Badge
                              bg={waypoint.type === "pickup" ? "success" : "danger"}
                              className="me-2"
                              style={{ minWidth: "60px" }}
                            >
                              {waypoint.type === "pickup" ? "Pickup" : "Dropoff"}
                            </Badge>
                            <span className="fw-medium">#{waypoint.orderId.slice(-6)}</span>
                            {waypoint.completed && <FiCheckCircle className="ms-2 text-success" />}
                          </div>
                          <div className="small text-muted mb-1">{waypoint.location.address}</div>
                          {waypoint.estimatedArrival && (
                            <div className="small text-muted">
                              ETA: {format(new Date(waypoint.estimatedArrival), "MMM dd, HH:mm")}
                            </div>
                          )}
                          {waypoint.actualArrival && (
                            <div className="small text-success">
                              Completed: {format(new Date(waypoint.actualArrival), "MMM dd, HH:mm")}
                            </div>
                          )}
                        </div>
                        <div className="text-end">
                          <Badge bg="secondary">#{waypoint.sequence}</Badge>
                        </div>
                      </div>
                    </ListGroup.Item>
                  ))}
                </ListGroup>
              </Card.Body>
            </Card>
          </Col>
        </Row>

        {/* Action Confirmation Modal */}
        <Modal show={showActionModal} onHide={() => setShowActionModal(false)}>
          <Modal.Header closeButton>
            <Modal.Title>Confirm {actionType === "pickup" ? "Pickup" : "Delivery"}</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {selectedWaypoint && (
              <div>
                <p>
                  Are you sure you want to mark Order #{selectedWaypoint.orderId.slice(-6)} as{" "}
                  {actionType === "pickup" ? "picked up" : "completed"}?
                </p>
                <div className="bg-light p-3 rounded">
                  <div className="mb-2">
                    <strong>Location:</strong> {selectedWaypoint.location.address}
                  </div>
                  {currentLocation && (
                    <div className="mb-2">
                      <strong>Your Location:</strong> {currentLocation.latitude.toFixed(6)},{" "}
                      {currentLocation.longitude.toFixed(6)}
                    </div>
                  )}
                  <div>
                    <strong>Timestamp:</strong> {format(new Date(), "MMM dd, yyyy HH:mm:ss")}
                  </div>
                </div>
              </div>
            )}
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowActionModal(false)} disabled={actionLoading}>
              Cancel
            </Button>
            <Button variant="primary" onClick={confirmWaypointAction} disabled={actionLoading}>
              {actionLoading ? (
                <>
                  <Spinner animation="border" size="sm" className="me-2" />
                  Processing...
                </>
              ) : (
                `Confirm ${actionType === "pickup" ? "Pickup" : "Delivery"}`
              )}
            </Button>
          </Modal.Footer>
        </Modal>

        {/* Location Status */}
        {currentLocation && (
          <div className="position-fixed bottom-0 end-0 m-3">
            <Card className="shadow">
              <Card.Body className="p-2">
                <small className="text-success">
                  <FiNavigation className="me-1" />
                  Location: {currentLocation.latitude.toFixed(4)}, {currentLocation.longitude.toFixed(4)}
                  <br />
                  Updated: {formatDistanceToNow(currentLocation.timestamp, { addSuffix: true })}
                </small>
              </Card.Body>
            </Card>
          </div>
        )}
      </motion.div>
    </Container>
  )
}

export default DriverTourManagement