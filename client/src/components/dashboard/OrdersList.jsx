"use client"

import { Card, ListGroup, Badge, Button, Modal } from "react-bootstrap"
import { motion } from "framer-motion"
import { FiPackage, FiMapPin, FiTruck, FiUser, FiNavigation } from "react-icons/fi"
import { formatDistanceToNow, isValid } from "date-fns"
import { useState } from "react"
import OrderTracking from "../modules/OrderTracking"

const OrdersList = ({ orders, title = "Recent Orders" }) => {
  const [showTrackingModal, setShowTrackingModal] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState(null);

  const handleTrackOrder = (orderId) => {
    setSelectedOrderId(orderId);
    setShowTrackingModal(true);
  };

  const handleCloseTrackingModal = () => {
    setShowTrackingModal(false);
  };

  const getStatusColor = (status) => {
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

  const getStatusIcon = (status) => {
    switch (status) {
      case "pending":
        return <FiPackage />
      case "in_progress":
      case "picked_up":
        return <FiTruck />
      case "completed":
        return <FiPackage />
      default:
        return <FiPackage />
    }
  }
  
  const canBeTracked = (status) => {
    return status === "in_progress" || status === "picked_up";
  }

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
      <Card>
        <Card.Header>
          <h6 className="mb-0">
            <FiPackage className="me-2" />
            {title}
          </h6>
        </Card.Header>
        <Card.Body className="p-0">
          {orders.length === 0 ? (
            <div className="text-center py-4 text-muted">
              <FiPackage size={48} className="mb-3 opacity-50" />
              <p className="mb-0">No orders found</p>
            </div>
          ) : (
            <ListGroup variant="flush">
              {orders.map((order, index) => {
                // Skip rendering if order or order._id is invalid
                if (!order || !order._id) {
                  console.warn("Invalid order data:", order);
                  return null;
                }

                // Validate createdAt
                const createdAt = order.createdAt ? new Date(order.createdAt) : null;
                const isValidDate = createdAt && isValid(createdAt);

                return (
                  <motion.div
                    key={order._id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.1 }}
                  >
                    <ListGroup.Item>
                      <div className="d-flex justify-content-between align-items-start mb-2">
                        <div className="d-flex align-items-center">
                          {getStatusIcon(order.status)}
                          <span className="ms-2 fw-medium">Order #{order._id.slice(-6)}</span>
                        </div>
                        <Badge bg={getStatusColor(order.status)} className="text-capitalize">
                          {order.status.replace("_", " ")}
                        </Badge>
                      </div>

                      <div className="mb-2">
                        <div className="d-flex align-items-center mb-1">
                          <FiMapPin className="text-success me-2" size={14} />
                          <small className="text-muted">
                            From: {order.pickup_location?.address || "N/A"}
                          </small>
                        </div>
                        <div className="d-flex align-items-center">
                          <FiMapPin className="text-danger me-2" size={14} />
                          <small className="text-muted">
                            To: {order.dropoff_location?.address || "N/A"}
                          </small>
                        </div>
                      </div>

                      {order.driver && (
                        <div className="d-flex align-items-center mb-2">
                          <FiUser className="me-2" size={14} />
                          <small className="text-muted">Driver: {order.driver.licence_no || "N/A"}</small>
                        </div>
                      )}

                      {order.vehicle && (
                        <div className="d-flex align-items-center mb-2">
                          <FiTruck className="me-2" size={14} />
                          <small className="text-muted">
                            Vehicle: {order.vehicle.vehicle_model || "N/A"} (
                            {order.vehicle.licence_plate || "N/A"})
                          </small>
                        </div>
                      )}

                      <div className="d-flex justify-content-between align-items-center">
                        <small className="text-muted">
                          {isValidDate
                            ? formatDistanceToNow(createdAt, { addSuffix: true })
                            : "Invalid Date"}
                        </small>
                        {canBeTracked(order.status) && (
                          <Button 
                            variant="outline-primary" 
                            size="sm" 
                            onClick={() => handleTrackOrder(order._id)}
                            className="ms-2"
                          >
                            <FiNavigation className="me-1" /> Track
                          </Button>
                        )}
                      </div>
                    </ListGroup.Item>
                  </motion.div>
                )
              })}
            </ListGroup>
          )}
        </Card.Body>
      </Card>

      {/* Tracking Modal */}
      <Modal show={showTrackingModal} onHide={handleCloseTrackingModal} size="xl" centered>
        <Modal.Header closeButton>
          <Modal.Title>Order Tracking</Modal.Title>
        </Modal.Header>
        <Modal.Body className="p-0">
          {selectedOrderId && <OrderTracking orderId={selectedOrderId} onClose={handleCloseTrackingModal} />}
        </Modal.Body>
      </Modal>
    </motion.div>
  )
}

export default OrdersList