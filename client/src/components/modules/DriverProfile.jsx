"use client"

import { useState, useEffect, useRef } from "react"
import { Container, Row, Col, Card, Button, Alert, Badge, Spinner, Modal, ListGroup } from "react-bootstrap"
import { motion } from "framer-motion"
import { FiUser, FiPhone, FiMail, FiMapPin, FiRefreshCw, FiPackage, FiTruck } from "react-icons/fi"
import toast from "react-hot-toast"
import { useAuth } from "../../contexts/AuthContext"
import { driverAPI } from "../../services/api"
import SkeletonLoader from "../common/SkeletonLoader"
import io from "socket.io-client"

const DriverProfile = () => {
  const { user } = useAuth()
  const [driverProfile, setDriverProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [updating, setUpdating] = useState(false)
  const [error, setError] = useState(null)
  const [showStatusModal, setShowStatusModal] = useState(false)
  const [newStatus, setNewStatus] = useState("")
  const [locationSharingActive, setLocationSharingActive] = useState(false)
  const socketRef = useRef(null)

  // Fetch driver profile
  const fetchDriverProfile = async () => {
    if (!user || !user._id || user.role !== "driver") {
      setError("You are not authorized to view this profile.")
      setLoading(false)
      return
    }

    try {
      setLoading(true)
      setError(null)

      const response = await driverAPI.getDriverProfile()

      if (response.data.success) {
        setDriverProfile(response.data.data.driver)
      }
    } catch (err) {
      console.error("Error fetching driver profile:", err)
      let message = err.response?.data?.message || "Failed to fetch driver profile"
      if (err.response?.status === 403) {
        message = "You do not have permission to access this profile. Please ensure you are logged in as a driver."
      }
      setError(message)
      toast.error(message)
    } finally {
      setLoading(false)
    }
  }

  // Update driver status
  const updateDriverStatus = async (status) => {
    try {
      setUpdating(true)

      const response = await driverAPI.updateDriverStatus(driverProfile._id, { status })

      if (response.data.success) {
        setDriverProfile(response.data.data.driver)
        toast.success("Status updated successfully")
        setShowStatusModal(false)
      }
    } catch (err) {
      console.error("Error updating driver status:", err)
      const message = err.response?.data?.message || "Failed to update status"
      toast.error(message)
    } finally {
      setUpdating(false)
    }
  }

  // Initial load
  useEffect(() => {
    fetchDriverProfile()
  }, [user])

  // Socket.IO setup
  useEffect(() => {
    if (!driverProfile || !user || user.role !== "driver") return

    const socket = io(import.meta.env.VITE_BACKEND_URL || "http://localhost:8000", {
      query: { userId: user?._id },
    })

    socketRef.current = socket

    socket.on("connect", () => {
      console.log("Connected to socket")
      socket.emit("join_driver_room", driverProfile._id)
    })

    socket.on("driver_status_changed", (data) => {
      if (data.driverdetailId === driverProfile._id) {
        setDriverProfile((prev) => ({ ...prev, status: data.status }))
        toast.info(`Your status has been updated to ${data.status}`)
      }
    })

    socket.on("location_updated", (data) => {
      if (data.driverId === driverProfile._id) {
        setDriverProfile((prev) => ({ ...prev, current_location: data.location }))
      }
    })

    socket.on("order_assigned", (data) => {
      if (data.driverId === driverProfile._id) {
        fetchDriverProfile()
        toast.info("A new order has been assigned to you")
      }
    })

    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect()
      }
    }
  }, [driverProfile, user])

  // Handle status change
  const handleStatusChange = (status) => {
    setNewStatus(status)
    setShowStatusModal(true)
  }

  // Confirm status change
  const confirmStatusChange = () => {
    updateDriverStatus(newStatus)
  }

  // Handle start location sharing
  const handleStartLocationSharing = async () => {
    if (!driverProfile || !driverProfile._id) return
    
    if (!navigator.geolocation) {
      toast.error("Geolocation is not supported by your browser")
      return
    }
    
    try {
      setUpdating(true)
      
      // Get current position first
      const position = await new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(
          (position) => resolve(position),
          (error) => reject(error),
          { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
        )
      })
      
      // Prepare location data
      const locationData = {
        location: {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
          timestamp: new Date().toISOString()
        }
      }
      
      // Call the API with location data
      await driverAPI.shareLocation(driverProfile._id, locationData)
      setLocationSharingActive(true)
      toast.success("Location sharing started")
    } catch (err) {
      console.error("Error starting location sharing:", err)
      const message = err.response?.data?.message || "Failed to start location sharing"
      toast.error(message)
    } finally {
      setUpdating(false)
    }
  }

  // Handle stop location sharing
  const handleStopLocationSharing = async () => {
    if (!driverProfile || !driverProfile._id) return
    
    try {
      setUpdating(true)
      await driverAPI.stopLocationSharing(driverProfile._id)
      setLocationSharingActive(false)
      toast.success("Location sharing stopped")
    } catch (err) {
      console.error("Error stopping location sharing:", err)
      const message = err.response?.data?.message || "Failed to stop location sharing"
      toast.error(message)
    } finally {
      setUpdating(false)
    }
  }

  // Get status badge variant
  const getStatusBadgeVariant = (status) => {
    switch (status) {
      case "available":
        return "success"
      case "in_transit":
        return "primary"
      case "unavailable":
        return "secondary"
      default:
        return "secondary"
    }
  }

  // Get status display text
  const getStatusDisplayText = (status) => {
    switch (status) {
      case "available":
        return "Available"
      case "in_transit":
        return "In Transit"
      case "unavailable":
        return "Unavailable"
      default:
        return status
    }
  }

  // Get status description
  const getStatusDescription = (status) => {
    switch (status) {
      case "available":
        return "You are available for new orders"
      case "in_transit":
        return "You are currently on a delivery"
      case "unavailable":
        return "You are not available for orders"
      default:
        return ""
    }
  }

  if (loading) {
    return (
      <Container fluid>
        <SkeletonLoader type="profile" />
      </Container>
    )
  }

  if (error) {
    return (
      <Container fluid>
        <Alert variant="danger">
          <Alert.Heading>Error Loading Profile</Alert.Heading>
          <p>{error}</p>
          <Button variant="outline-danger" onClick={fetchDriverProfile}>
            <FiRefreshCw className="me-2" />
            Try Again
          </Button>
        </Alert>
      </Container>
    )
  }

  if (!driverProfile) {
    return (
      <Container fluid>
        <Alert variant="warning">
          <Alert.Heading>Profile Not Found</Alert.Heading>
          <p>Your driver profile could not be found. Please contact support.</p>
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
                <h2 className="mb-1">Driver Profile</h2>
                <p className="text-muted mb-0">Manage your driver profile and status</p>
              </div>
              <Button variant="outline-primary" onClick={fetchDriverProfile} disabled={loading}>
                <FiRefreshCw className={`me-2 ${loading ? "spin" : ""}`} />
                Refresh
              </Button>
            </div>
          </Col>
        </Row>

        <Row>
          {/* Profile Information */}
          <Col lg={4}>
            <Card className="mb-4 ">
              <Card.Body className="text-center">
                <div className="mb-3 khrab-pic">
                  {driverProfile.user.profile_picture ? (
                    <img
                      src={driverProfile.user.profile_picture || "/placeholder.svg"}
                      alt={driverProfile.user.full_name}
                      className="rounded-circle mb-3 w-50 h-50"
                     
                    />
                  ) : (
                    <div className="bg-primary text-white rounded-circle d-flex align-items-center justify-content-center mx-auto mb-3">
                      <FiUser size={48} />
                    </div>
                  )}
                  <h4>{driverProfile.user.full_name}</h4>
                  <p className="text-muted mb-2">Driver License: {driverProfile.licence_no}</p>
                  <Badge bg={getStatusBadgeVariant(driverProfile.status)} className="mb-2">
                    {getStatusDisplayText(driverProfile.status)}
                  </Badge>
                  <p className="small text-muted">{getStatusDescription(driverProfile.status)}</p>
                </div>

                <div className="d-grid gap-2">
                <Button
                  variant="success"
                  onClick={() => handleStatusChange("available")}
                  disabled={driverProfile.status === "available" || updating}
                >
                  Set Available
                </Button>
                <Button
                  variant="warning"
                  onClick={() => handleStatusChange("unavailable")}
                  disabled={driverProfile.status === "unavailable" || updating}
                >
                  Set Unavailable
                </Button>
                <div className="d-flex gap-2 mt-2">
                  <Button
                    variant="outline-primary"
                    className="flex-grow-1"
                    onClick={handleStartLocationSharing}
                    disabled={updating || locationSharingActive}
                  >
                    Start Sharing Location
                  </Button>
                  <Button
                    variant="outline-danger"
                    className="flex-grow-1"
                    onClick={handleStopLocationSharing}
                    disabled={updating || !locationSharingActive}
                  >
                    Stop Sharing
                  </Button>
                </div>
              </div>
              </Card.Body>
            </Card>

            {/* Contact Information */}
            <Card className="mb-4">
              <Card.Header>
                <h6 className="mb-0">Contact Information</h6>
              </Card.Header>
              <Card.Body>
                <div className="d-flex align-items-center mb-3">
                  <FiMail className="me-3 text-muted" />
                  <div>
                    <div className="fw-medium">{driverProfile.user.email}</div>
                    <small className="text-muted">Email Address</small>
                  </div>
                </div>
                <div className="d-flex align-items-center">
                  <FiPhone className="me-3 text-muted" />
                  <div>
                    <div className="fw-medium">{driverProfile.user.phone_number}</div>
                    <small className="text-muted">Phone Number</small>
                  </div>
                </div>
              </Card.Body>
            </Card>
          </Col>

          {/* Current Location and Orders */}
          <Col lg={8}>
            {/* Current Location */}
            {driverProfile.current_location && (
              <Card className="mb-4">
                <Card.Header>
                  <h6 className="mb-0">
                    <FiMapPin className="me-2" />
                    Current Location
                  </h6>
                </Card.Header>
                <Card.Body>
                  <p className="mb-0">{driverProfile.current_location.address}</p>
                  <small className="text-muted">
                    Lat: {driverProfile.current_location.latitude}, Lng: {driverProfile.current_location.longitude}
                  </small>
                </Card.Body>
              </Card>
            )}

            {/* Active Tour Section */}
            {driverProfile.activeTour && (
              <Card className="mb-4">
                <Card.Header>
                  <h6 className="mb-0">
                    <FiTruck className="me-2" />
                    Active Tour
                  </h6>
                </Card.Header>
                <Card.Body>
                  <div className="d-flex justify-content-between align-items-center">
                    <div>
                      <div className="fw-medium">Tour #{driverProfile.activeTour._id.slice(-6)}</div>
                      <small className="text-muted">
                        {driverProfile.activeTour.orders?.length || 0} orders •
                        {driverProfile.activeTour.waypoints?.length || 0} stops
                      </small>
                    </div>
                    <Button variant="primary" size="sm" onClick={() => (window.location.href = "/dashboard?tab=tour")}>
                      View Tour
                    </Button>
                  </div>
                </Card.Body>
              </Card>
            )}

            {/* Active Orders */}
            <Card>
              <Card.Header>
                <h6 className="mb-0">
                  <FiPackage className="me-2" />
                  Active Orders ({driverProfile.orders?.length || 0})
                </h6>
              </Card.Header>
              <Card.Body>
                {driverProfile.orders && driverProfile.orders.length > 0 ? (
                  <ListGroup variant="flush">
                    {driverProfile.orders.map((order) => (
                      <ListGroup.Item key={order._id} className="px-0">
                        <Row>
                          <Col md={8}>
                            <div className="d-flex justify-content-between align-items-start mb-2">
                              <h6 className="mb-1">Order #{order._id.slice(-6)}</h6>
                              <Badge bg="info">{order.status}</Badge>
                            </div>
                            <div className="mb-2">
                              <small className="text-muted d-block">
                                <strong>Pickup:</strong> {order.pickup_location}
                              </small>
                              <small className="text-muted d-block">
                                <strong>Dropoff:</strong> {order.dropoff_location}
                              </small>
                            </div>
                            <div className="d-flex gap-3">
                              <small className="text-muted">
                                <strong>Weight:</strong> {order.weight}kg
                              </small>
                              <small className="text-muted">
                                <strong>Price:</strong> ${order.price}
                              </small>
                            </div>
                          </Col>
                          <Col md={4}>
                            {order.dimensions && (
                              <div className="text-end">
                                <small className="text-muted d-block">
                                  <strong>Dimensions:</strong>
                                </small>
                                <small className="text-muted">
                                  {order.dimensions.length} × {order.dimensions.width} × {order.dimensions.height} cm
                                </small>
                              </div>
                            )}
                          </Col>
                        </Row>
                      </ListGroup.Item>
                    ))}
                  </ListGroup>
                ) : (
                  <div className="text-center py-4">
                    <FiPackage size={48} className="text-muted mb-3" />
                    <p className="text-muted mb-0">No active orders</p>
                    <small className="text-muted">Orders will appear here when assigned to you</small>
                  </div>
                )}
              </Card.Body>
            </Card>
          </Col>
        </Row>

        {/* Status Change Confirmation Modal */}
        <Modal show={showStatusModal} onHide={() => setShowStatusModal(false)}>
          <Modal.Header closeButton>
            <Modal.Title>Confirm Status Change</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <p>
              Are you sure you want to change your status to <strong>{getStatusDisplayText(newStatus)}</strong>?
            </p>
            <p className="text-muted small">{getStatusDescription(newStatus)}</p>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowStatusModal(false)} disabled={updating}>
              Cancel
            </Button>
            <Button variant="primary" onClick={confirmStatusChange} disabled={updating}>
              {updating ? (
                <>
                  <Spinner animation="border" size="sm" className="me-2" />
                  Updating...
                </>
              ) : (
                "Confirm"
              )}
            </Button>
          </Modal.Footer>
        </Modal>

        {/* Loading Overlay */}
        {updating && (
          <div className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center bg-white bg-opacity-75">
            <div className="text-center">
              <Spinner animation="border" variant="primary" className="mb-2" />
              <p className="text-muted">Updating status...</p>
            </div>
          </div>
        )}
      </motion.div>
    </Container>
  )
}

export default DriverProfile