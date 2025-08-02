"use client"

import { useState, useEffect } from "react"
import { Row, Col, Card, Button, Badge, ListGroup, Modal, Form, Alert, Pagination } from "react-bootstrap"
import { motion } from "framer-motion"
import { FiBell, FiCheck, FiTrash2, FiSend, FiEye, FiEyeOff, FiRefreshCw } from "react-icons/fi"
import { formatDistanceToNow } from "date-fns"
import { notificationAPI } from "../../services/api"
import { useAuth } from "../../contexts/AuthContext"
import { SkeletonCard } from "../common/SkeletonLoader"
import StatCard from "../dashboard/StatCard"
import toast from "react-hot-toast"

const NotificationManagement = () => {
  const { user } = useAuth()
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState(false)
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, pages: 0 })
  const [filter, setFilter] = useState("all") // all, read, unread
  const [showSendModal, setShowSendModal] = useState(false)
  const [sendForm, setSendForm] = useState({
    userIds: [],
    role: "",
    type: "",
    message: "",
    metadata: {},
  })

  useEffect(() => {
    fetchNotifications()
    fetchUnreadCount()
  }, [pagination.page, filter])

  const fetchNotifications = async () => {
    try {
      setLoading(true)
      const params = {
        page: pagination.page,
        limit: pagination.limit,
      }

      if (filter !== "all") {
        params.read = filter === "read"
      }

      const response = await notificationAPI.getNotifications(params)
      if (response.data.success) {
        setNotifications(response.data.data.notifications)
        setPagination((prev) => ({
          ...prev,
          total: response.data.data.pagination.total,
          pages: response.data.data.pagination.pages,
        }))
      }
    } catch (error) {
      toast.error("Failed to fetch notifications")
    } finally {
      setLoading(false)
    }
  }

  const fetchUnreadCount = async () => {
    try {
      const response = await notificationAPI.getUnreadCount()
      if (response.data.success) {
        setUnreadCount(response.data.data.count)
      }
    } catch (error) {
      // Silently fail
    }
  }

  const markAllAsRead = async () => {
    try {
      setActionLoading(true)
      const response = await notificationAPI.markAllAsRead()
      if (response.data.success) {
        toast.success("All notifications marked as read")
        fetchNotifications()
        fetchUnreadCount()
      }
    } catch (error) {
      toast.error("Failed to mark notifications as read")
    } finally {
      setActionLoading(false)
    }
  }

  const deleteNotification = async (id) => {
    try {
      setActionLoading(true)
      const response = await notificationAPI.deleteNotification(id)
      if (response.data.success) {
        toast.success("Notification deleted")
        fetchNotifications()
        fetchUnreadCount()
      }
    } catch (error) {
      toast.error("Failed to delete notification")
    } finally {
      setActionLoading(false)
    }
  }

  const sendAdminNotification = async (e) => {
    e.preventDefault()
    try {
      setActionLoading(true)
      const response = await notificationAPI.sendAdminNotification(sendForm)
      if (response.data.success) {
        toast.success("Notification sent successfully")
        setShowSendModal(false)
        setSendForm({
          userIds: [],
          role: "",
          type: "",
          message: "",
          metadata: {},
        })
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to send notification")
    } finally {
      setActionLoading(false)
    }
  }

  const getNotificationIcon = (type) => {
    switch (type) {
      case "order_assignment":
        return "📦"
      case "delivery_confirmation":
        return "✅"
      case "new_message":
        return "💬"
      case "account_suspension":
        return "🚫"
      case "payment_received":
        return "💰"
      default:
        return "🔔"
    }
  }

  const getNotificationColor = (type) => {
    switch (type) {
      case "order_assignment":
        return "primary"
      case "delivery_confirmation":
        return "success"
      case "new_message":
        return "info"
      case "account_suspension":
        return "danger"
      case "payment_received":
        return "warning"
      default:
        return "secondary"
    }
  }

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
      {/* Statistics */}
      <Row className="mb-4">
        <Col md={6} lg={3} className="mb-3">
          <StatCard title="Total Notifications" value={pagination.total} icon={FiBell} color="primary" delay={0} />
        </Col>
        <Col md={6} lg={3} className="mb-3">
          <StatCard title="Unread" value={unreadCount} icon={FiEyeOff} color="warning" delay={0.1} />
        </Col>
        <Col md={6} lg={3} className="mb-3">
          <StatCard title="Read" value={pagination.total - unreadCount} icon={FiEye} color="success" delay={0.2} />
        </Col>
        <Col md={6} lg={3} className="mb-3">
          <StatCard
            title="Read Rate"
            value={`${pagination.total > 0 ? (((pagination.total - unreadCount) / pagination.total) * 100).toFixed(1) : 0}%`}
            icon={FiCheck}
            color="info"
            delay={0.3}
          />
        </Col>
      </Row>

      {/* Controls */}
      <Card className="mb-4">
        <Card.Body>
          <Row className="align-items-center">
            <Col md={6}>
              <div className="d-flex gap-2">
                <Button
                  variant={filter === "all" ? "primary" : "outline-primary"}
                  size="sm"
                  onClick={() => setFilter("all")}
                >
                  All
                </Button>
                <Button
                  variant={filter === "unread" ? "warning" : "outline-warning"}
                  size="sm"
                  onClick={() => setFilter("unread")}
                >
                  Unread ({unreadCount})
                </Button>
                <Button
                  variant={filter === "read" ? "success" : "outline-success"}
                  size="sm"
                  onClick={() => setFilter("read")}
                >
                  Read
                </Button>
              </div>
            </Col>
            <Col md={6} className="text-end">
              <div className="d-flex gap-2 justify-content-end">
                <Button variant="outline-primary" size="sm" onClick={fetchNotifications} disabled={loading}>
                  <FiRefreshCw className={loading ? "spin" : ""} />
                </Button>
                {unreadCount > 0 && (
                  <Button variant="outline-success" size="sm" onClick={markAllAsRead} disabled={actionLoading}>
                    <FiCheck className="me-1" />
                    Mark All Read
                  </Button>
                )}
                {user?.role === "admin" && (
                  <Button variant="primary" size="sm" onClick={() => setShowSendModal(true)}>
                    <FiSend className="me-1" />
                    Send Notification
                  </Button>
                )}
              </div>
            </Col>
          </Row>
        </Card.Body>
      </Card>

      {/* Notifications List */}
      <Card>
        <Card.Header>
          <h6 className="mb-0">
            <FiBell className="me-2" />
            Notifications
          </h6>
        </Card.Header>
        <Card.Body className="p-0">
          {loading ? (
            <div className="p-3">
              {Array.from({ length: 5 }).map((_, index) => (
                <SkeletonCard key={index} height="80px" />
              ))}
            </div>
          ) : notifications.length === 0 ? (
            <div className="text-center py-5">
              <FiBell size={48} className="text-muted mb-3" />
              <p className="text-muted">No notifications found</p>
            </div>
          ) : (
            <ListGroup variant="flush">
              {notifications.map((notification, index) => (
                <motion.div
                  key={notification._id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.05 }}
                >
                  <ListGroup.Item className={`d-flex align-items-start ${!notification.read ? "bg-light" : ""}`}>
                    <div className="me-3 mt-1">
                      <span style={{ fontSize: "1.5rem" }}>{getNotificationIcon(notification.type)}</span>
                    </div>
                    <div className="flex-grow-1">
                      <div className="d-flex justify-content-between align-items-start mb-1">
                        <div>
                          <p className="mb-1 fw-medium">{notification.message}</p>
                          <div className="d-flex align-items-center gap-2">
                            <Badge bg={getNotificationColor(notification.type)} className="text-capitalize">
                              {notification.type.replace("_", " ")}
                            </Badge>
                            {!notification.read && (
                              <Badge bg="warning" className="notification-badge">
                                New
                              </Badge>
                            )}
                          </div>
                        </div>
                        <Button
                          variant="outline-danger"
                          size="sm"
                          onClick={() => deleteNotification(notification._id)}
                          disabled={actionLoading}
                        >
                          <FiTrash2 />
                        </Button>
                      </div>
                      <small className="text-muted">
                        {formatDistanceToNow(new Date(notification.createdAt), { addSuffix: true })}
                      </small>
                    </div>
                  </ListGroup.Item>
                </motion.div>
              ))}
            </ListGroup>
          )}
        </Card.Body>

        {/* Pagination */}
        {pagination.pages > 1 && (
          <Card.Footer>
            <Pagination className="mb-0 justify-content-center">
              <Pagination.Prev
                disabled={pagination.page === 1}
                onClick={() => setPagination((prev) => ({ ...prev, page: prev.page - 1 }))}
              />
              {Array.from({ length: Math.min(pagination.pages, 5) }, (_, i) => {
                const pageNum = pagination.page <= 3 ? i + 1 : pagination.page - 2 + i
                if (pageNum > pagination.pages) return null
                return (
                  <Pagination.Item
                    key={pageNum}
                    active={pagination.page === pageNum}
                    onClick={() => setPagination((prev) => ({ ...prev, page: pageNum }))}
                  >
                    {pageNum}
                  </Pagination.Item>
                )
              })}
              <Pagination.Next
                disabled={pagination.page === pagination.pages}
                onClick={() => setPagination((prev) => ({ ...prev, page: prev.page + 1 }))}
              />
            </Pagination>
          </Card.Footer>
        )}
      </Card>

      {/* Send Notification Modal (Admin Only) */}
      {user?.role === "admin" && (
        <Modal show={showSendModal} onHide={() => setShowSendModal(false)} size="lg">
          <Modal.Header closeButton>
            <Modal.Title>
              <FiSend className="me-2" />
              Send Notification
            </Modal.Title>
          </Modal.Header>
          <Form onSubmit={sendAdminNotification}>
            <Modal.Body>
              <Row>
                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>Send To</Form.Label>
                    <Form.Select
                      value={sendForm.role}
                      onChange={(e) => setSendForm((prev) => ({ ...prev, role: e.target.value, userIds: [] }))}
                      required
                    >
                      <option value="">Select Role</option>
                      <option value="admin">All Admins</option>
                      <option value="shipper">All Shippers</option>
                      <option value="carrier">All Carriers</option>
                      <option value="driver">All Drivers</option>
                      <option value="customer">All Customers</option>
                    </Form.Select>
                  </Form.Group>
                </Col>
                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>Notification Type</Form.Label>
                    <Form.Select
                      value={sendForm.type}
                      onChange={(e) => setSendForm((prev) => ({ ...prev, type: e.target.value }))}
                      required
                    >
                      <option value="">Select Type</option>
                      <option value="order_assignment">Order Assignment</option>
                      <option value="delivery_confirmation">Delivery Confirmation</option>
                      <option value="new_message">New Message</option>
                      <option value="account_suspension">Account Suspension</option>
                      <option value="payment_received">Payment Received</option>
                      <option value="system_maintenance">System Maintenance</option>
                    </Form.Select>
                  </Form.Group>
                </Col>
              </Row>
              <Form.Group className="mb-3">
                <Form.Label>Message</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={4}
                  placeholder="Enter notification message..."
                  value={sendForm.message}
                  onChange={(e) => setSendForm((prev) => ({ ...prev, message: e.target.value }))}
                  required
                />
              </Form.Group>
              <Alert variant="info">
                <small>
                  <FiBell className="me-1" />
                  This notification will be sent to all users with the selected role and delivered in real-time.
                </small>
              </Alert>
            </Modal.Body>
            <Modal.Footer>
              <Button variant="secondary" onClick={() => setShowSendModal(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" disabled={actionLoading}>
                {actionLoading ? (
                  <>
                    <div className="spinner-border spinner-border-sm me-2" />
                    Sending...
                  </>
                ) : (
                  <>
                    <FiSend className="me-2" />
                    Send Notification
                  </>
                )}
              </Button>
            </Modal.Footer>
          </Form>
        </Modal>
      )}
    </motion.div>
  )
}

export default NotificationManagement
