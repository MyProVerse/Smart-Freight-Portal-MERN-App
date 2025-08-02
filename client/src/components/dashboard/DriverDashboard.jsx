"use client"

import { Row, Col, Card } from "react-bootstrap"
import { FiPackage, FiNavigation, FiMapPin, FiBell, FiTruck } from "react-icons/fi"
import { formatDistanceToNow } from "date-fns"
import StatCard from "./StatCard"
import NotificationsList from "./NotificationsList"

const DriverDashboard = ({ data }) => {
  const totalOrders = data.ordersByStatus?.reduce((sum, item) => sum + item.count, 0) || 0

  return (
    <>
      {/* Stats Cards */}
      <Row className="mb-4">
        <Col md={6} lg={3} className="mb-3">
          <StatCard
            title="Total Orders"
            value={totalOrders}
            icon={FiPackage}
            color="primary"
            delay={0}
            subtitle="All time"
          />
        </Col>
        <Col md={6} lg={3} className="mb-3">
          <StatCard
            title="Distance Traveled"
            value={`${(data.distanceTraveled || 0).toFixed(1)} km`}
            icon={FiNavigation}
            color="success"
            delay={0.1}
            subtitle="Total distance"
          />
        </Col>
        <Col md={6} lg={3} className="mb-3">
          <StatCard
            title="Current Order"
            value={data.currentOrder ? "Active" : "None"}
            icon={FiTruck}
            color={data.currentOrder ? "warning" : "secondary"}
            delay={0.2}
            subtitle={data.currentOrder ? "In progress" : "Available"}
          />
        </Col>
        <Col md={6} lg={3} className="mb-3">
          <StatCard
            title="Unread Notifications"
            value={data.unreadNotifications?.length || 0}
            icon={FiBell}
            color="info"
            delay={0.3}
            subtitle="New alerts"
          />
        </Col>
      </Row>

      {/* Current Order */}
      <Row className="mb-4">
        <Col lg={6} className="mb-4">
          {data.currentOrder ? (
            <Card>
              <Card.Header>
                <h6 className="mb-0">
                  <FiTruck className="me-2" />
                  Current Order
                </h6>
              </Card.Header>
              <Card.Body>
                <div className="mb-3">
                  <strong>Order #{data.currentOrder._id.slice(-6)}</strong>
                  <span className="badge bg-warning ms-2 text-capitalize">
                    {data.currentOrder.status.replace("_", " ")}
                  </span>
                </div>

                <div className="mb-2">
                  <div className="d-flex align-items-center mb-1">
                    <FiMapPin className="text-success me-2" size={14} />
                    <small>From: {data.currentOrder.pickup_location.address}</small>
                  </div>
                  <div className="d-flex align-items-center">
                    <FiMapPin className="text-danger me-2" size={14} />
                    <small>To: {data.currentOrder.dropoff_location.address}</small>
                  </div>
                </div>

                {data.currentOrder.vehicle && (
                  <div className="mb-2">
                    <div className="d-flex align-items-center">
                      <FiTruck className="me-2" size={14} />
                      <small>
                        Vehicle: {data.currentOrder.vehicle.vehicle_model} ({data.currentOrder.vehicle.licence_plate})
                      </small>
                    </div>
                  </div>
                )}

                <small className="text-muted">
                  Started {formatDistanceToNow(new Date(data.currentOrder.createdAt), { addSuffix: true })}
                </small>
              </Card.Body>
            </Card>
          ) : (
            <Card>
              <Card.Body className="text-center py-5">
                <FiTruck size={48} className="text-muted mb-3" />
                <h6 className="text-muted">No Active Order</h6>
                <p className="text-muted mb-0">You're available for new assignments</p>
              </Card.Body>
            </Card>
          )}
        </Col>
      </Row>

      {/* Recent Locations and Notifications */}
      <Row>
        <Col lg={6} className="mb-4">
          <Card>
            <Card.Header>
              <h6 className="mb-0">
                <FiMapPin className="me-2" />
                Recent Locations
              </h6>
            </Card.Header>
            <Card.Body>
              {data.recentLocations?.length === 0 ? (
                <div className="text-center py-3 text-muted">
                  <FiMapPin size={32} className="mb-2 opacity-50" />
                  <p className="mb-0">No recent locations</p>
                </div>
              ) : (
                <div className="list-group list-group-flush">
                  {data.recentLocations?.map((location, index) => (
                    <div key={index} className="list-group-item px-0">
                      <div className="d-flex align-items-center">
                        <FiMapPin className="text-primary me-2" size={14} />
                        <div className="flex-grow-1">
                          <p className="mb-1 small">{location.location.address}</p>
                          <small className="text-muted">
                            {formatDistanceToNow(new Date(location.timestamp), { addSuffix: true })}
                          </small>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card.Body>
          </Card>
        </Col>
        <Col lg={6}>
          <NotificationsList notifications={data.unreadNotifications || []} title="Unread Notifications" />
        </Col>
      </Row>
    </>
  )
}

export default DriverDashboard