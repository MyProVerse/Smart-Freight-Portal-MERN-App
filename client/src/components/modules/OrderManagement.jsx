"use client"

import { useState, useEffect, useCallback } from "react"
import {
  Container,
  Row,
  Col,
  Card,
  Table,
  Button,
  Form,
  Modal,
  Badge,
  Alert,
  Tabs,
  Tab,
  InputGroup,
  ListGroup,
  Spinner,
  OverlayTrigger,
  Tooltip,
} from "react-bootstrap"
import { motion } from "framer-motion"
import {
  FiPlus,
  FiPackage,
  FiMapPin,
  FiTruck,
  FiEye,
  FiSearch,
  FiRefreshCw,
  FiXCircle,
  FiNavigation,
  FiCheckCircle,
  FiClock,
  FiUsers,
} from "react-icons/fi"
import { format } from "date-fns"
import { debounce } from "lodash"
import toast from "react-hot-toast"
import { useAuth } from "../../contexts/AuthContext"
import { orderAPI, userAPI } from "../../services/api"
import { SkeletonCard } from "../common/SkeletonLoader"
import MapView from "./MapView"
import OrderForm from "./OrderForm"
import OrderTracking from "./OrderTracking"
import io from "socket.io-client"

const OrderManagement = () => {
  const { user } = useAuth()
  const [orders, setOrders] = useState([])
  const [customers, setCustomers] = useState([])
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState(false)
  const [error, setError] = useState(null)
  const [searchTerm, setSearchTerm] = useState("")
  const [filters, setFilters] = useState({
    status: "",
    priority: "",
    shipper: "",
    driver: "",
    vehicle: "",
    customer: "",
  })
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    pages: 0,
  })
  const [selectedOrder, setSelectedOrder] = useState(null)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [showDetailsModal, setShowDetailsModal] = useState(false)
  const [showTrackingModal, setShowTrackingModal] = useState(false)
  const [showAssignModal, setShowAssignModal] = useState(false)
  const [assignments, setAssignments] = useState([])
  const [activeTab, setActiveTab] = useState("all")
  const [driverTour, setDriverTour] = useState(null)

  useEffect(() => {
    const socket = io(import.meta.env.VITE_BACKEND_URL || "http://localhost:8000", {
      query: { userId: user?._id },
    })

    socket.on("connect", () => {
      console.log("Connected to order management socket")
    })

    socket.on("order_status_changed", (data) => {
      if (data.orderId) {
        fetchOrders()
      }
    })

    socket.on("message_room_initiated", (data) => {
      console.log("Message room initiated for order:", data.orderId, "Participants:", data.participants)
    })

    socket.on("route_updated", (data) => {
      if (data.tourId && user?.role === "driver") {
        setDriverTour(data.optimizedRoute)
      }
    })

    return () => {
      socket.disconnect()
    }
  }, [user])

  const fetchOrders = useCallback(
    async (params = {}) => {
      try {
        setLoading(true)
        setError(null)
        const queryParams = {
          page: pagination.page,
          limit: pagination.limit,
          sortBy: "createdAt",
          sortOrder: "desc",
          ...params,
        }
        if (searchTerm) queryParams.search = searchTerm
        Object.keys(filters).forEach((key) => {
          if (filters[key]) queryParams[key] = filters[key]
        })
        if (activeTab !== "all") queryParams.status = activeTab
        const response = await orderAPI.getAllOrders(queryParams)
        if (response.data.success) {
          setOrders(response.data.data.orders)
          setPagination(response.data.data.pagination)
        }
      } catch (err) {
        console.error("Error fetching orders:", err)
        setError(err.response?.data?.message || "Failed to fetch orders")
        toast.error("Failed to fetch orders")
      } finally {
        setLoading(false)
      }
    },
    [pagination.page, pagination.limit, searchTerm, filters, activeTab],
  )

  const fetchCustomers = useCallback(async () => {
    try {
      const response = await userAPI.getAllUsers({ role: "customer", limit: 1000 })
      if (response.data.success) {
        setCustomers(response.data.data.users)
      }
    } catch (error) {
      console.error("Error fetching customers:", error)
    }
  }, [])

  const debouncedSearch = useCallback(
    debounce((term) => {
      setSearchTerm(term)
      setPagination((prev) => ({ ...prev, page: 1 }))
    }, 500),
    [],
  )

  useEffect(() => {
    fetchOrders()
    if (user?.role === "shipper") {
      fetchCustomers()
    }
  }, [fetchOrders, user?.role])

  const handleSearchChange = (e) => {
    debouncedSearch(e.target.value)
  }

  const handleFilterChange = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }))
    setPagination((prev) => ({ ...prev, page: 1 }))
  }

  const handlePageChange = (newPage) => {
    setPagination((prev) => ({ ...prev, page: newPage }))
  }

  const handleRefresh = () => {
    fetchOrders()
  }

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

  const handleViewTracking = (order) => {
    setSelectedOrder(order)
    setShowTrackingModal(true)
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
        if (user?.role === "driver" && response.data.data.driver._id === user?.driver) {
          setDriverTour(response.data.data.optimizedRoute)
        }
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to assign order")
    } finally {
      setActionLoading(false)
    }
  }

  const handleCancelOrder = async (order, reason) => {
    try {
      setActionLoading(true)
      const response = await orderAPI.cancelOrder(order._id, { reason })
      if (response.data.success) {
        toast.success("Order cancelled successfully")
        fetchOrders()
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to cancel order")
    } finally {
      setActionLoading(false)
    }
  }

  const handleDriverAction = async (order, action) => {
    try {
      setActionLoading(true)
      const position = await new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 60000,
        })
      })
      const actionData = {
        location: {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
        },
        timestamp: new Date().toISOString(),
      }
      if (action === "complete") actionData.deliveryConfirmation = true
      const endpoint = action === "pickup" ? "markPickedUp" : "markCompleted"
      const response = await orderAPI[endpoint](order._id, actionData)
      if (response.data.success) {
        toast.success(`Order ${action === "pickup" ? "picked up" : "completed"} successfully`)
        fetchOrders()
      }
    } catch (error) {
      if (error.code) {
        toast.error("Location access denied. Please enable location services.")
      } else {
        toast.error(error.response?.data?.message || `Failed to ${action} order`)
      }
    } finally {
      setActionLoading(false)
    }
  }

  const handleConfirmDelivery = async (order) => {
    try {
      setActionLoading(true)
      const response = await orderAPI.confirmDelivery(order._id, { confirmation: true })
      if (response.data.success) {
        toast.success("Delivery confirmed successfully")
        fetchOrders()
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to confirm delivery")
    } finally {
      setActionLoading(false)
    }
  }

  const handleShareLocation = async () => {
    try {
      setActionLoading(true)
      const position = await new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 0,
        })
      })
      const locationData = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy,
      }
      toast.success("Location shared successfully")
    } catch (error) {
      toast.error("Failed to share location. Please enable location services.")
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

  const getOrderCounts = () => {
    const counts = { all: orders.length, pending: 0, in_progress: 0, picked_up: 0, completed: 0, canceled: 0 }
    orders.forEach((order) => {
      if (counts.hasOwnProperty(order.status)) counts[order.status]++
    })
    return counts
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

          {(order.status === "in_progress" || order.status === "picked_up") && (
            <OverlayTrigger placement="top" overlay={<Tooltip>Track Order</Tooltip>}>
              <Button variant="outline-info" size="sm" onClick={() => handleViewTracking(order)}>
                <FiNavigation size={14} />
              </Button>
            </OverlayTrigger>
          )}

          {order.status === "pending" && (user?.role === "admin" || user?.role === "carrier") && (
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

          {(order.status === "pending" || order.status === "in_progress") &&
            (user?.role === "admin" || user?._id === order.shipper?._id) && (
              <OverlayTrigger placement="top" overlay={<Tooltip>Cancel Order</Tooltip>}>
                <Button
                  variant="outline-danger"
                  size="sm"
                  onClick={() => {
                    const reason = prompt("Please provide a reason for cancellation:")
                    if (reason) handleCancelOrder(order, reason)
                  }}
                  disabled={actionLoading}
                >
                  <FiXCircle size={14} />
                </Button>
              </OverlayTrigger>
            )}

          {user?.role === "driver" && order.driver?._id === user?.driver && (
            <>
              {order.status === "in_progress" && (
                <OverlayTrigger placement="top" overlay={<Tooltip>Mark Picked Up</Tooltip>}>
                  <Button
                    variant="outline-success"
                    size="sm"
                    onClick={() => handleDriverAction(order, "pickup")}
                    disabled={actionLoading}
                  >
                    <FiPackage size={14} />
                  </Button>
                </OverlayTrigger>
              )}

              {order.status === "picked_up" && (
                <OverlayTrigger placement="top" overlay={<Tooltip>Mark Completed</Tooltip>}>
                  <Button
                    variant="outline-primary"
                    size="sm"
                    onClick={() => handleDriverAction(order, "complete")}
                    disabled={actionLoading}
                  >
                    <FiCheckCircle size={14} />
                  </Button>
                </OverlayTrigger>
              )}

              <OverlayTrigger placement="top" overlay={<Tooltip>Share Location</Tooltip>}>
                <Button variant="outline-info" size="sm" onClick={handleShareLocation} disabled={actionLoading}>
                  <FiMapPin size={14} />
                </Button>
              </OverlayTrigger>
            </>
          )}

          {user?.role === "customer" && order.status === "completed" && !order.deliveryConfirmed && (
            <OverlayTrigger placement="top" overlay={<Tooltip>Confirm Delivery</Tooltip>}>
              <Button
                variant="outline-success"
                size="sm"
                onClick={() => handleConfirmDelivery(order)}
                disabled={actionLoading}
              >
                <FiCheckCircle size={14} />
              </Button>
            </OverlayTrigger>
          )}
        </div>
      </td>
    </tr>
  )

  const orderCounts = getOrderCounts()

  if (loading && orders.length === 0) {
    return (
      <Container fluid>
        <div className="p-4">
          {Array.from({ length: 8 }).map((_, index) => (
            <SkeletonCard key={index} height="80px" />
          ))}
        </div>
      </Container>
    )
  }

  return (
    <Container fluid>
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
        <Row className="mb-4">
          <Col>
            <div className="d-flex justify-content-between align-items-center flex-wrap">
              <div>
                <h2 className="mb-1">Order Management</h2>
                <p className="text-muted mb-0">
                  Manage freight orders and shipments
                  {pagination.total > 0 && (
                    <span className="ms-2">
                      ({pagination.total} order{pagination.total !== 1 ? "s" : ""})
                    </span>
                  )}
                </p>
              </div>
              <div className="d-flex gap-2">
                <Button variant="outline-secondary" onClick={handleRefresh} disabled={loading}>
                  <FiRefreshCw className={`me-2 ${loading ? "spin" : ""}`} />
                  Refresh
                </Button>
                {user?.role === "shipper" && (
                  <Button variant="primary" onClick={() => setShowCreateModal(true)}>
                    <FiPlus className="me-2" />
                    Create Order
                  </Button>
                )}
              </div>
            </div>
          </Col>
        </Row>

        <Row className="mb-4">
          <Col lg={4}>
            <InputGroup>
              <InputGroup.Text>
                <FiSearch />
              </InputGroup.Text>
              <Form.Control
                type="text"
                placeholder="Search orders by ID, customer, location..."
                onChange={handleSearchChange}
              />
            </InputGroup>
          </Col>
          <Col lg={2}>
            <Form.Select value={filters.status} onChange={(e) => handleFilterChange("status", e.target.value)}>
              <option value="">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="in_progress">In Progress</option>
              <option value="picked_up">Picked Up</option>
              <option value="completed">Completed</option>
              <option value="canceled">Canceled</option>
            </Form.Select>
          </Col>
          <Col lg={2}>
            <Form.Select value={filters.priority} onChange={(e) => handleFilterChange("priority", e.target.value)}>
              <option value="">All Priorities</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </Form.Select>
          </Col>
          {user?.role === "admin" && (
            <Col lg={2}>
              <Form.Select value={filters.shipper} onChange={(e) => handleFilterChange("shipper", e.target.value)}>
                <option value="">All Shippers</option>
              </Form.Select>
            </Col>
          )}
        </Row>

        {error && (
          <Row className="mb-4">
            <Col>
              <Alert variant="danger" dismissible onClose={() => setError(null)}>
                {error}
              </Alert>
            </Col>
          </Row>
        )}

        <Tabs activeKey={activeTab} onSelect={setActiveTab} className="mb-4">
          <Tab eventKey="all" title={`All (${orderCounts.all})`} />
          <Tab eventKey="pending" title={`Pending (${orderCounts.pending})`} />
          <Tab eventKey="in_progress" title={`In Progress (${orderCounts.in_progress})`} />
          <Tab eventKey="picked_up" title={`Picked Up (${orderCounts.picked_up})`} />
          <Tab eventKey="completed" title={`Completed (${orderCounts.completed})`} />
          <Tab eventKey="canceled" title={`Canceled (${orderCounts.canceled})`} />
        </Tabs>

        <Row>
          <Col>
            <Card>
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
                    {orders.length > 0 ? (
                      orders.map(renderOrderRow)
                    ) : (
                      <tr>
                        <td colSpan="7" className="text-center py-4">
                          <div className="text-muted">
                            <FiPackage size={48} className="mb-3 opacity-50" />
                            <p>No orders found</p>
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

        {pagination.pages > 1 && (
          <Row className="mt-4">
            <Col>
              <div className="d-flex justify-content-center">
                <Button
                  variant="outline-primary"
                  disabled={pagination.page === 1}
                  onClick={() => handlePageChange(pagination.page - 1)}
                  className="me-2"
                >
                  Previous
                </Button>
                <span className="align-self-center mx-3">
                  Page {pagination.page} of {pagination.pages}
                </span>
                <Button
                  variant="outline-primary"
                  disabled={pagination.page === pagination.pages}
                  onClick={() => handlePageChange(pagination.page + 1)}
                  className="ms-2"
                >
                  Next
                </Button>
              </div>
            </Col>
          </Row>
        )}

        <Modal show={showCreateModal} onHide={() => setShowCreateModal(false)} size="xl">
          <Modal.Header closeButton>
            <Modal.Title>Create New Order</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <OrderForm
              onSuccess={() => {
                setShowCreateModal(false)
                fetchOrders()
              }}
              onCancel={() => setShowCreateModal(false)}
            />
          </Modal.Body>
        </Modal>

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
                    polyline={driverTour?.polyline || selectedOrder.route?.polyline}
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
                      {selectedOrder.deliveryConfirmed ? (
                        <div className="mb-3">
                          <strong>Delivery Confirmed:</strong> Yes
                        </div>
                      ) : (
                        <div className="mb-3">
                          <strong>Delivery Confirmed:</strong> No
                          {user?.role === "customer" && selectedOrder.status === "completed" && (
                            <Button
                              variant="success"
                              size="sm"
                              className="ms-2"
                              onClick={() => handleConfirmDelivery(selectedOrder)}
                            >
                              Confirm Delivery
                            </Button>
                          )}
                        </div>
                      )}
                    </Card.Body>
                  </Card>
                </Col>
              </Row>
            )}
          </Modal.Body>
        </Modal>

        <Modal show={showTrackingModal} onHide={() => setShowTrackingModal(false)} size="xl">
          <Modal.Header closeButton>
            <Modal.Title>Order Tracking</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {selectedOrder && <OrderTracking orderId={selectedOrder._id} onClose={() => setShowTrackingModal(false)} />}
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
                            <strong>Vehicle:</strong> {assignment.vehicle.vehicle_model} •{" "}
                            <strong>Distance:</strong> {assignment.distanceToPickup.toFixed(1)}km •{" "}
                            <strong>ETA:</strong> {format(new Date(assignment.estimatedArrival), "HH:mm")}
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
      </motion.div>
    </Container>
  )
}

export default OrderManagement
