"use client";

import { useState, useEffect, useRef } from "react";
import { Row, Col, Card, Badge, Alert, Spinner, ListGroup, ProgressBar, Button } from "react-bootstrap";
import { FiMapPin, FiTruck, FiClock, FiCheckCircle, FiPackage, FiNavigation, FiShare2 } from "react-icons/fi";
import { format, formatDistanceToNow } from "date-fns";
import { orderAPI } from "../../services/api";
import MapView from "./MapView";
import io from "socket.io-client";

const OrderTracking = ({ orderId, onClose }) => {
  const [trackingData, setTrackingData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [driverLocation, setDriverLocation] = useState(null);
  const [routePolyline, setRoutePolyline] = useState(null); // Added for optimized route
  const [shareUrl, setShareUrl] = useState("");
  const [shareSuccess, setShareSuccess] = useState(false);
  const socketRef = useRef(null);

  const fetchTrackingData = async () => {
    try {
      setLoading(true);
      const response = await orderAPI.getOrderTracking(orderId);
      if (response.data.success) {
        setTrackingData(response.data.data);
        setDriverLocation(response.data.data.driver_location);
        setRoutePolyline(response.data.data.routePolyline || null); // Initial route from tracking data
        
        // Generate share URL
        const baseUrl = window.location.origin;
        setShareUrl(`${baseUrl}/track/${orderId}`);
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to fetch tracking data");
    } finally {
      setLoading(false);
    }
  };
  
  const handleShare = async () => {
    try {
      if (navigator.share) {
        await navigator.share({
          title: `Order Tracking #${trackingData?.orderId.slice(-6)}`,
          text: `Track your shipment in real-time!`,
          url: shareUrl
        });
        setShareSuccess(true);
        setTimeout(() => setShareSuccess(false), 3000);
      } else {
        // Fallback for browsers that don't support navigator.share
        await navigator.clipboard.writeText(shareUrl);
        setShareSuccess(true);
        setTimeout(() => setShareSuccess(false), 3000);
      }
    } catch (err) {
      console.error("Error sharing:", err);
    }
  };

  useEffect(() => {
    fetchTrackingData();

    const socket = io(process.env.REACT_APP_BACKEND_URL || "http://localhost:8000", {
      query: { userId: localStorage.getItem("userId") },
    });
    socketRef.current = socket;

    socket.on("connect", () => {
      console.log("Connected to tracking socket");
      socket.emit("join_order_room", orderId);
    });

    socket.on("driver_location_update", (data) => {
      if (data.orderId === orderId) {
        setDriverLocation(data.location);
      }
    });

    socket.on("order_status_changed", (data) => {
      if (data.orderId === orderId) {
        fetchTrackingData();
      }
    });

    socket.on("route_updated", (data) => {
      if (data.tourId) {
        setRoutePolyline(data.optimizedRoute.polyline); // Update route on completion
      }
    });

    socket.on("eta_update", (data) => {
      if (data.orderId === orderId) {
        setTrackingData((prev) => ({
          ...prev,
          estimated_arrival: data.estimatedArrival,
        }));
      }
    });

    socket.on("error", (error) => {
      console.error("Socket error:", error);
    });

    // Periodic refresh every 30 seconds
    const intervalId = setInterval(() => {
      fetchTrackingData();
    }, 30000);

    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
      }
      clearInterval(intervalId);
    };
  }, [orderId]);

  const getStatusProgress = (status) => {
    switch (status) {
      case "pending": return 0;
      case "in_progress": return 25;
      case "picked_up": return 75;
      case "completed": return 100;
      case "canceled": return 0;
      default: return 0;
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case "pending": return "warning";
      case "in_progress": return "info";
      case "picked_up": return "primary";
      case "completed": return "success";
      case "canceled": return "danger";
      default: return "secondary";
    }
  };

  const getStatusSteps = () => {
    return [
      { key: "pending", label: "Order Placed", icon: FiPackage },
      { key: "in_progress", label: "Driver Assigned", icon: FiTruck },
      { key: "picked_up", label: "Package Picked Up", icon: FiCheckCircle },
      { key: "completed", label: "Delivered", icon: FiCheckCircle },
    ];
  };

  if (loading) {
    return (
      <div className="text-center py-5">
        <Spinner animation="border" variant="primary" />
        <p className="mt-3">Loading tracking information...</p>
      </div>
    );
  }

  if (error) {
    return (
      <Alert variant="danger">
        <Alert.Heading>Tracking Error</Alert.Heading>
        <p>{error}</p>
      </Alert>
    );
  }

  if (!trackingData) {
    return (
      <Alert variant="warning">
        <Alert.Heading>No Tracking Data</Alert.Heading>
        <p>Tracking information is not available for this order.</p>
      </Alert>
    );
  }

  const statusSteps = getStatusSteps();
  const currentProgress = getStatusProgress(trackingData.status);

  return (
    <Row>
      <Col lg={8}>
        <Card className="mb-4">
          <Card.Header>
            <div className="d-flex justify-content-between align-items-center">
              <h6 className="mb-0">
                <FiNavigation className="me-2" />
                Live Tracking
              </h6>
              <Button 
                variant="outline-primary" 
                size="sm" 
                onClick={handleShare}
                disabled={!shareUrl}
                className="d-flex align-items-center"
              >
                <FiShare2 className="me-1" /> 
                {shareSuccess ? "Link Copied!" : "Share"}
              </Button>
            </div>
          </Card.Header>
          <Card.Body className="p-0">
            <MapView
              pickupLocation={trackingData.pickup_location}
              dropoffLocation={trackingData.dropoff_location}
              driverLocation={driverLocation}
              polyline={routePolyline} // Use optimized route
              height="400px"
            />
          </Card.Body>
        </Card>

        <Card>
          <Card.Header>
            <h6 className="mb-0">
              <FiClock className="me-2" />
              Order Status
            </h6>
          </Card.Header>
          <Card.Body>
            <ProgressBar
              now={currentProgress}
              variant={getStatusColor(trackingData.status)}
              className="mb-4"
              style={{ height: "8px" }}
            />
            <div className="timeline">
              {statusSteps.map((step, index) => {
                const isCompleted = getStatusProgress(step.key) <= currentProgress;
                const isCurrent = step.key === trackingData.status;
                const IconComponent = step.icon;
                return (
                  <div
                    key={step.key}
                    className={`timeline-item ${isCompleted ? "completed" : ""} ${isCurrent ? "current" : ""}`}
                  >
                    <div className="timeline-marker">
                      <IconComponent size={16} />
                    </div>
                    <div className="timeline-content">
                      <h6 className="mb-1">{step.label}</h6>
                      {isCompleted && (
                        <small className="text-muted">
                          {step.key === "picked_up" && trackingData.pickup_time && (
                            <>Picked up at {format(new Date(trackingData.pickup_time), "MMM dd, yyyy HH:mm")}</>
                          )}
                          {step.key === "completed" && trackingData.dropoff_time && (
                            <>Delivered at {format(new Date(trackingData.dropoff_time), "MMM dd, yyyy HH:mm")}</>
                          )}
                        </small>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </Card.Body>
        </Card>
      </Col>

      <Col lg={4}>
        <Card className="mb-4">
          <Card.Header>
            <h6 className="mb-0">Order Information</h6>
          </Card.Header>
          <Card.Body>
            <div className="mb-3">
              <strong>Order ID:</strong> #{trackingData.orderId.slice(-6)}
            </div>
            <div className="mb-3">
              <strong>Status:</strong>{" "}
              <Badge bg={getStatusColor(trackingData.status)} className="text-capitalize">
                {trackingData.status.replace("_", " ")}
              </Badge>
            </div>
            {trackingData.estimated_arrival && (
              <div className="mb-3">
                <strong>Estimated Arrival:</strong>{" "}
                <span className="text-primary">
                  {format(new Date(trackingData.estimated_arrival), "MMM dd, yyyy HH:mm")}
                </span>
              </div>
            )}
          </Card.Body>
        </Card>

        {trackingData.vehicle && (
          <Card className="mb-4">
            <Card.Header>
              <h6 className="mb-0">
                <FiTruck className="me-2" />
                Vehicle & Driver
              </h6>
            </Card.Header>
            <Card.Body>
              <div className="mb-3">
                <strong>Vehicle:</strong> {trackingData.vehicle.vehicle_model}
              </div>
              <div className="mb-3">
                <strong>License Plate:</strong> {trackingData.vehicle.licence_plate}
              </div>
              {driverLocation && (
                <div className="mb-3">
                  <strong>Last Update:</strong>{" "}
                  <span className="text-muted">
                    {formatDistanceToNow(new Date(driverLocation.timestamp), { addSuffix: true })}
                  </span>
                </div>
              )}
            </Card.Body>
          </Card>
        )}

        <Card>
          <Card.Header>
            <h6 className="mb-0">
              <FiMapPin className="me-2" />
              Locations
            </h6>
          </Card.Header>
          <Card.Body>
            <ListGroup variant="flush">
              <ListGroup.Item className="px-0">
                <div className="d-flex align-items-start">
                  <div className="me-3 mt-1">
                    <div className="status-dot bg-success"></div>
                  </div>
                  <div>
                    <div className="fw-medium">Pickup Location</div>
                    <small className="text-muted">{trackingData.pickup_location?.address}</small>
                  </div>
                </div>
              </ListGroup.Item>
              <ListGroup.Item className="px-0">
                <div className="d-flex align-items-start">
                  <div className="me-3 mt-1">
                    <div className="status-dot bg-danger"></div>
                  </div>
                  <div>
                    <div className="fw-medium">Dropoff Location</div>
                    <small className="text-muted">{trackingData.dropoff_location?.address}</small>
                  </div>
                </div>
              </ListGroup.Item>
              {driverLocation && (
                <ListGroup.Item className="px-0">
                  <div className="d-flex align-items-start">
                    <div className="me-3 mt-1">
                      <div className="status-dot bg-primary"></div>
                    </div>
                    <div>
                      <div className="fw-medium">Current Driver Location</div>
                      <small className="text-muted">{driverLocation.address || "Location updating..."}</small>
                    </div>
                  </div>
                </ListGroup.Item>
              )}
            </ListGroup>
          </Card.Body>
        </Card>
      </Col>

      <style jsx>{`
        .timeline {
          position: relative;
          padding-left: 30px;
        }
        .timeline::before {
          content: '';
          position: absolute;
          left: 15px;
          top: 0;
          bottom: 0;
          width: 2px;
          background: #dee2e6;
        }
        .timeline-item {
          position: relative;
          margin-bottom: 30px;
        }
        .timeline-item:last-child {
          margin-bottom: 0;
        }
        .timeline-marker {
          position: absolute;
          left: -22px;
          top: 0;
          width: 30px;
          height: 30px;
          border-radius: 50%;
          background: #dee2e6;
          display: flex;
          align-items: center;
          justify-content: center;
          color: #6c757d;
        }
        .timeline-item.completed .timeline-marker {
          background: #28a745;
          color: white;
        }
        .timeline-item.current .timeline-marker {
          background: #007bff;
          color: white;
          box-shadow: 0 0 0 4px rgba(0, 123, 255, 0.25);
        }
        .status-dot {
          width: 12px;
          height: 12px;
          border-radius: 50%;
        }
      `}</style>
    </Row>
  );
};

export default OrderTracking;