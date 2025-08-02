"use client"

import { Card, ListGroup, Badge } from "react-bootstrap"
import { motion } from "framer-motion"
import { FiBell, FiPackage, FiTruck, FiMessageSquare, FiAlertCircle } from "react-icons/fi"
import { formatDistanceToNow } from "date-fns"

const NotificationsList = ({ notifications, title = "Recent Notifications" }) => {
  const getNotificationIcon = (type) => {
    switch (type) {
      case "order_assignment":
        return <FiPackage className="text-primary" />
      case "delivery_confirmation":
        return <FiTruck className="text-success" />
      case "new_message":
        return <FiMessageSquare className="text-info" />
      default:
        return <FiAlertCircle className="text-warning" />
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
      default:
        return "warning"
    }
  }

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
      <Card>
        <Card.Header className="d-flex align-items-center justify-content-between">
          <h6 className="mb-0">
            <FiBell className="me-2" />
            {title}
          </h6>
          {notifications.length > 0 && <Badge bg="danger">{notifications.length}</Badge>}
        </Card.Header>
        <Card.Body className="p-0">
          {notifications.length === 0 ? (
            <div className="text-center py-4 text-muted">
              <FiBell size={48} className="mb-3 opacity-50" />
              <p className="mb-0">No notifications</p>
            </div>
          ) : (
            <ListGroup variant="flush">
              {notifications.map((notification, index) => (
                <motion.div
                  key={notification._id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.1 }}
                >
                  <ListGroup.Item className="d-flex align-items-start">
                    <div className="me-3 mt-1">{getNotificationIcon(notification.type)}</div>
                    <div className="flex-grow-1">
                      <div className="d-flex justify-content-between align-items-start mb-1">
                        <p className="mb-1 fw-medium">{notification.message}</p>
                        <Badge bg={getNotificationColor(notification.type)} className="ms-2">
                          {notification.type.replace("_", " ")}
                        </Badge>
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
      </Card>
    </motion.div>
  )
}

export default NotificationsList
