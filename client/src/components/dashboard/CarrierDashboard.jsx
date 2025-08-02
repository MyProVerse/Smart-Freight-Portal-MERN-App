"use client"

import { useState, useEffect, useCallback } from "react"
import {
  Row,
  Col,
  Card,
  Table,
  Button,
  Modal,
  Badge,
  ListGroup,
  Spinner,
  OverlayTrigger,
  Tooltip,
  Alert,
} from "react-bootstrap"
import { FiPackage, FiDollarSign, FiTruck, FiEye, FiMapPin, FiClock, FiUsers, FiCheckCircle } from "react-icons/fi"
import { format } from "date-fns"
import toast from "react-hot-toast"
import io from "socket.io-client"
import { useAuth } from "../../contexts/AuthContext"
import { orderAPI } from "../../services/api"
import StatCard from "./StatCard"
import NotificationsList from "./NotificationsList"
import MapView from "../modules/MapView"

const CarrierDashboard = ({ data }) => {
  const { user } = useAuth()
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState(false)
  const [selectedOrder, setSelectedOrder] = useState(null)
  const [showAssignModal, setShowAssignModal] = useState(false)
  const [showDetailsModal, setShowDetailsModal] = useState(false)
  const [assignments, setAssignments] = useState([])
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    pages: 0,
  })

  const totalOrders = data.ordersByStatus?.reduce((sum, item) => sum + item.count, 0) || 0
  const totalDrivers = data.driverUtilization?.reduce((sum, item) => sum + item.count, 0) || 0

  useEffect(() => {
    const socket = io(import.meta.env.VITE_BACKEND_URL || "http://localhost:8000", {
      query: { userId: user?._id },
    })

    socket.on("connect", () => {
      console.log("Connected to carrier dashboard socket")
    })

    socket.on("order_status_changed", (data) => {
      if (data.orderId) {
        fetchOrders()
      }
    })

    socket.on("message_room_initiated", (data) => {
      console.log("Message room initiated for order:", data.orderId, "Participants:", data.participants)
    })

    return () => {
      socket.disconnect()
    }
  }, [user])

  const fetchOrders = useCallback(
    async (params = {}) => {
      try {
        setLoading(true)
        const queryParams = {
          page: pagination.page,
          limit: pagination.limit,
          sortBy: "createdAt",
          sortOrder: "desc",
          ...params,
        }
        const response = await orderAPI.getAllOrders(queryParams)
        if (response.data.success) {
          setOrders(response.data.data.orders)
          setPagination(response.data.data.pagination)
        }
      } catch (err) {
        console.error("Error fetching orders:", err)
        toast.error(err.response?.data?.message || "Failed to fetch orders")
      } finally {
        setLoading(false)
      }
    },
    [pagination.page, pagination.limit],
  )

  useEffect(() => {
    fetchOrders()
  }, [fetchOrders])

  const handleViewOrder = async (order) => {
    try {
      setActionLoading(true)
      const response = await orderAPI.getOrderById(order._id)
      if (response.data.success) {
        setSelectedOrder(response.data.data.order)
        setShowDetailsModal(true)
      }
    } catch (error) {
      console.error("Error fetching order details:", error)
      toast.error(error.response?.data?.message || "Failed to fetch order details")
    } finally {
      setActionLoading(false)
    }
  }

  const handleFindAssignments = async (order) => {
    try {
      setActionLoading(true)
      setAssignments([])
      const response = await orderAPI.findAssignments(order._id)
      if (response.data.success) {
        setAssignments(response.data.data.assignments || [])
        setSelectedOrder(response.data.data.order)
        setShowAssignModal(true)
      }
    } catch (error) {
      console.error("Error finding assignments:", error)
      toast.error(error.response?.data?.message || "Failed to find assignments")
    } finally {
      setActionLoading(false)
    }
  }

  const handleAssignOrder = async (driverId, vehicleId) => {
    try {
      setActionLoading(true)
      const response = await orderAPI.assignOrder(selectedOrder._id, { driverId, vehicleId })
      if (response.data.success) {
        toast.success("Order assigned successfully")
        setShowAssignModal(false)
        fetchOrders()
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to assign order")
    } finally {
      setActionLoading(false)
    }
  }

  const getStatusBadgeVariant = (status) => {
    switch (status) {
      case "pending":
        return "warning"
      case "in_progress":
        return "info"
      case "picked_up":
        return "primary"
      case "completed":
        return "success"
      case "canceled":
        return "danger"
      default:
        return "secondary"
    }
  }

  const getPriorityBadgeVariant = (priority) => {
    switch (priority) {
      case "high":
        return "danger"
      case "medium":
        return "warning"
      case "low":
        return "success"
      default:
        return "secondary"
    }
  }

  const renderOrderRow = (order) => (
    <tr key={order._id}>
      <td>
        <div className="d-flex align-items-center">
          <FiPackage className="me-2 text-primary" />
          <div>
            <div className="fw-medium">#{order._id.slice(-6)}</div>
            <small className="text-muted">{format(new Date(order.createdAt), "MMM dd, yyyy")}</small>
          </div>
        </div>
      </td>
      <td>
        <div>
          <div className="fw-medium">{order.customer?.full_name}</div>
          <small className="text-muted">{order.customer?.email}</small>
        </div>
      </td>
      <td>
        <div className="mb-1">
          <small className="text-success">
            <FiMapPin size={12} className="me-1" />
            {order.pickup_location?.address?.substring(0, 30)}...
          </small>
        </div>
        <div>
          <small className="text-danger">
            <FiMapPin size={12} className="me-1" />
            {order.dropoff_location?.address?.substring(0, 30)}...
          </small>
        </div>
      </td>
      <td>
        <div className="d-flex align-items-center gap-2">
          <Badge bg={getStatusBadgeVariant(order.status)} className="text-capitalize">
            {order.status.replace("_", " ")}
          </Badge>
          <Badge bg={getPriorityBadgeVariant(order.priority)} className="text-capitalize">
            {order.priority}
          </Badge>
        </div>
      </td>
      <td>
        <div className="fw-medium">PKR {order.price}</div>
        <small className="text-muted">{order.weight}kg</small>
      </td>
      <td>
        {order.driver ? (
          <div>
            <div className="fw-medium">{order.driver.user?.full_name}</div>
            <small className="text-muted">{order.vehicle?.licence_plate}</small>
          </div>
        ) : (
          <span className="text-muted">Unassigned</span>
        )}
      </td>
      <td>
        <div className="d-flex gap-1">
          <OverlayTrigger placement="top" overlay={<Tooltip>View Details</Tooltip>}>
            <Button variant="outline-primary" size="sm" onClick={() => handleViewOrder(order)}>
              <FiEye size={14} />
            </Button>
          </OverlayTrigger>

          {order.status === "pending" && (
            <OverlayTrigger placement="top" overlay={<Tooltip>Find Assignments</Tooltip>}>
              <Button
                variant="outline-success"
                size="sm"
                onClick={() => handleFindAssignments(order)}
                disabled={actionLoading}
              >
                <FiTruck size={14} />
              </Button>
            </OverlayTrigger>
          )}
        </div>
      </td>
    </tr>
  )

  return (
    <>
      <Row className="mb-4">
        <Col md={6} lg={4} className="mb-3">
          <StatCard
            title="Total Orders"
            value={totalOrders}
            icon={FiPackage}
            color="primary"
            delay={0}
            subtitle="All statuses"
          />
        </Col>
        <Col md={6} lg={4} className="mb-3">
          <StatCard
            title="Total Revenue"
            value={`PKR ${(data.revenue || 0).toLocaleString()}`}
            icon={FiDollarSign}
            color="success"
            delay={0.2}
            subtitle="From vehicles"
          />
        </Col>
        <Col md={6} lg={4} className="mb-3">
          <StatCard
            title="Total Drivers"
            value={totalDrivers}
            icon={FiTruck}
            color="warning"
            delay={0.3}
            subtitle="All statuses"
          />
        </Col>
      </Row>

      <Row className="mb-4">
        <Col>
          <Card>
            <Card.Header>
              <h5>Available Orders for Assignment</h5>
            </Card.Header>
            <Card.Body className="p-0">
              <Table responsive hover className="mb-0">
                <thead className="bg-light">
                  <tr>
                    <th>Order</th>
                    <th>Customer</th>
                    <th>Route</th>
                    <th>Status</th>
                    <th>Price/Weight</th>
                    <th>Assignment</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan="7" className="text-center py-4">
                        <Spinner animation="border" variant="primary" />
                      </td>
                    </tr>
                  ) : orders.length > 0 ? (
                    orders
                      .filter((order) => order.status === "pending" && !order.driver && !order.vehicle)
                      .map(renderOrderRow)
                  ) : (
                    <tr>
                      <td colSpan="7" className="text-center py-4">
                        <div className="text-muted">
                          <FiPackage size={48} className="mb-3 opacity-50" />
                          <p>No unassigned orders found</p>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </Table>
            </Card.Body>
          </Card>
        </Col>
      </Row>

      <Row>
        <Col>
          <NotificationsList notifications={data.unreadNotifications || []} title="Unread Notifications" />
        </Col>
      </Row>

      <Modal show={showDetailsModal} onHide={() => setShowDetailsModal(false)} size="xl">
        <Modal.Header closeButton>
          <Modal.Title>Order Details</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {selectedOrder && (
            <Row>
              <Col md={8}>
                <MapView
                  pickupLocation={selectedOrder.pickup_location}
                  dropoffLocation={selectedOrder.dropoff_location}
                  driverLocation={selectedOrder.driver?.current_location}
                />
              </Col>
              <Col md={4}>
                <Card>
                  <Card.Header>
                    <h6 className="mb-0">Order Information</h6>
                  </Card.Header>
                  <Card.Body>
                    <div className="mb-3">
                      <strong>Order ID:</strong> #{selectedOrder._id.slice(-6)}
                    </div>
                    <div className="mb-3">
                      <strong>Status:</strong>{" "}
                      <Badge bg={getStatusBadgeVariant(selectedOrder.status)} className="text-capitalize">
                        {selectedOrder.status.replace("_", " ")}
                      </Badge>
                    </div>
                    <div className="mb-3">
                      <strong>Customer:</strong> {selectedOrder.customer?.full_name}
                    </div>
                    <div className="mb-3">
                      <strong>Price:</strong> PKR {selectedOrder.price}
                    </div>
                    <div className="mb-3">
                      <strong>Weight:</strong> {selectedOrder.weight}kg
                    </div>
                    {selectedOrder.dimensions && (
                      <div className="mb-3">
                        <strong>Dimensions:</strong> {selectedOrder.dimensions.length} ×{" "}
                        {selectedOrder.dimensions.width} × {selectedOrder.dimensions.height} cm
                      </div>
                    )}
                    {selectedOrder.driver && (
                      <div className="mb-3">
                        <strong>Driver:</strong> {selectedOrder.driver.user?.full_name}
                      </div>
                    )}
                    {selectedOrder.vehicle && (
                      <div className="mb-3">
                        <strong>Vehicle:</strong> {selectedOrder.vehicle.licence_plate}
                      </div>
                    )}
                  </Card.Body>
                </Card>
              </Col>
            </Row>
          )}
        </Modal.Body>
      </Modal>

      <Modal show={showAssignModal} onHide={() => setShowAssignModal(false)} size="lg">
        <Modal.Header closeButton>
          <Modal.Title>
            <div className="d-flex align-items-center gap-2">
              <FiUsers />
              Assign Driver & Vehicle
              <Badge bg="info" className="ms-2">
                {assignments.length} Available
              </Badge>
            </div>
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {assignments.length > 0 ? (
            <div>
              <Alert variant="info" className="mb-3">
                <FiClock className="me-2" />
                Showing both available and in-transit drivers. In-transit drivers can handle multiple orders.
              </Alert>
              <ListGroup>
                {assignments.map((assignment, index) => (
                  <ListGroup.Item key={index} className="border rounded mb-2">
                    <div className="d-flex justify-content-between align-items-start">
                      <div className="flex-grow-1">
                        <div className="d-flex align-items-center justify-content-between mb-2">
                          <div className="fw-bold text-primary">
                            {assignment.driver.user.full_name} - {assignment.vehicle.licence_plate}
                          </div>
                          <div className="d-flex align-items-center gap-2">
                            {assignment.isInTransit ? (
                              <Badge bg="warning" className="d-flex align-items-center gap-1">
                                <FiClock size={12} />
                                In Transit ({assignment.activeOrders} orders)
                              </Badge>
                            ) : (
                              <Badge bg="success" className="d-flex align-items-center gap-1">
                                <FiCheckCircle size={12} />
                                Available
                              </Badge>
                            )}
                          </div>
                        </div>
                        <div className="text-muted mb-2">
                          <strong>Vehicle:</strong> {assignment.vehicle.vehicle_model} • <strong>Distance:</strong>{" "}
                          {assignment.distanceToPickup.toFixed(1)}km • <strong>ETA:</strong>{" "}
                          {format(new Date(assignment.estimatedArrival), "HH:mm")}
                        </div>
                        <div className="d-flex justify-content-between text-sm">
                          <span className="text-muted">
                            <strong>Remaining Capacity:</strong> {assignment.remainingCapacity}kg
                          </span>
                          <span className="text-muted">
                            <strong>Travel Time:</strong> {Math.round(assignment.travelTimeToPickup / 60)} min
                          </span>
                        </div>
                      </div>
                      <Button
                        variant={assignment.isInTransit ? "warning" : "primary"}
                        size="sm"
                        onClick={() => handleAssignOrder(assignment.driver._id, assignment.vehicle._id)}
                        disabled={actionLoading}
                        className="ms-3"
                      >
                        {assignment.isInTransit ? "Add to Route" : "Assign"}
                      </Button>
                    </div>
                  </ListGroup.Item>
                ))}
              </ListGroup>
            </div>
          ) : (
            <div className="text-center py-4">
              <FiTruck size={48} className="text-muted mb-3" />
              <p className="text-muted">No available assignments found</p>
              <p className="text-muted small">
                This may be because there are no available drivers or vehicles with sufficient capacity.
              </p>
            </div>
          )}
        </Modal.Body>
      </Modal>

      {actionLoading && (
        <div className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center bg-white bg-opacity-75">
          <Spinner animation="border" variant="primary" />
        </div>
      )}
    </>
  )
}

export default CarrierDashboard