"use client"

import { Card, Badge, Button, Row, Col, ProgressBar } from "react-bootstrap"
import { motion } from "framer-motion"
import { FiTruck, FiEdit, FiTrash2, FiUserPlus, FiUserMinus, FiEye } from "react-icons/fi"
import { formatDistanceToNow } from "date-fns"

const VehicleCard = ({ vehicle, onAction, canManage, index = 0 }) => {
  const getStatusColor = (status) => {
    switch (status) {
      case "available":
        return "success"
      case "in_transit":
        return "warning"
      case "maintenance":
        return "danger"
      default:
        return "secondary"
    }
  }

  const getCapacityPercentage = () => {
    if (!vehicle.capacity || !vehicle.remaining_capacity) return 0
    return ((vehicle.capacity - vehicle.remaining_capacity) / vehicle.capacity) * 100
  }

  const capacityUsed = vehicle.capacity - (vehicle.remaining_capacity || 0)

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.1 }}
      whileHover={{ y: -5 }}
    >
      <Card className="h-100 shadow-sm">
        <Card.Header className="d-flex justify-content-between align-items-center">
          <div className="d-flex align-items-center">
            <div
              className="bg-primary bg-opacity-10 rounded d-flex align-items-center justify-content-center me-3"
              style={{ width: 40, height: 40 }}
            >
              <FiTruck className="text-primary" size={20} />
            </div>
            <div>
              <h6 className="mb-0">{vehicle.licence_plate}</h6>
              <small className="text-muted">{vehicle.vehicle_model}</small>
            </div>
          </div>
          <Badge bg={getStatusColor(vehicle.status)} className="text-capitalize">
            {vehicle.status.replace("_", " ")}
          </Badge>
        </Card.Header>
        <Card.Body>
          <Row className="mb-3">
            <Col xs={6}>
              <small className="text-muted">Capacity</small>
              <div className="fw-medium">
                {capacityUsed.toFixed(1)} / {vehicle.capacity} m³
              </div>
              <ProgressBar
                now={getCapacityPercentage()}
                variant={getCapacityPercentage() > 80 ? "danger" : getCapacityPercentage() > 60 ? "warning" : "success"}
                className="mt-1"
                style={{ height: "4px" }}
              />
            </Col>
            <Col xs={6}>
              <small className="text-muted">Max Weight</small>
              <div className="fw-medium">{vehicle.max_weight} kg</div>
              <small className="text-muted">{vehicle.avg_fuel_consumption} L/100km</small>
            </Col>
          </Row>

          <div className="mb-3">
            <small className="text-muted">Owner</small>
            <div className="fw-medium">{vehicle.owner?.full_name}</div>
            <small className="text-muted">{vehicle.owner?.phone_number}</small>
          </div>

          <div className="mb-3">
            <small className="text-muted">Current Driver</small>
            {vehicle.currentDriver ? (
              <div>
                <div className="fw-medium">{vehicle.currentDriver.user?.full_name}</div>
                <small className="text-muted">License: {vehicle.currentDriver.licence_no}</small>
              </div>
            ) : (
              <div className="text-muted">No driver assigned</div>
            )}
          </div>

          <div className="mb-3">
            <small className="text-muted">Active Orders: {vehicle.orders?.length || 0}</small>
            <br />
            <small className="text-muted">
              Created {formatDistanceToNow(new Date(vehicle.createdAt), { addSuffix: true })}
            </small>
          </div>

          {vehicle.notes && (
            <div className="mb-3">
              <small className="text-muted">Notes</small>
              <div className="small">{vehicle.notes}</div>
            </div>
          )}
        </Card.Body>
        {canManage && (
          <Card.Footer className="bg-transparent">
            <div className="d-flex gap-2 justify-content-center">
              <Button variant="outline-primary" size="sm" onClick={() => onAction("view", vehicle)}>
                <FiEye />
              </Button>
              <Button variant="outline-secondary" size="sm" onClick={() => onAction("edit", vehicle)}>
                <FiEdit />
              </Button>
              {vehicle.currentDriver ? (
                <Button variant="outline-warning" size="sm" onClick={() => onAction("unassign", vehicle)}>
                  <FiUserMinus />
                </Button>
              ) : (
                <Button variant="outline-success" size="sm" onClick={() => onAction("assign", vehicle)}>
                  <FiUserPlus />
                </Button>
              )}
              <Button
                variant="outline-danger"
                size="sm"
                onClick={() => onAction("delete", vehicle)}
                disabled={vehicle.orders?.length > 0 || vehicle.currentDriver}
              >
                <FiTrash2 />
              </Button>
            </div>
          </Card.Footer>
        )}
      </Card>
    </motion.div>
  )
}

export default VehicleCard
