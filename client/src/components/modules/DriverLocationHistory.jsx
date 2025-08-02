"use client"

import { useState, useEffect } from "react"
import { Container, Row, Col, Card, Table, Button, Form, Alert, Spinner } from "react-bootstrap"
import { motion } from "framer-motion"
import { FiMapPin, FiClock, FiRefreshCw } from "react-icons/fi"
import { format } from "date-fns"
import { useAuth } from "../../contexts/AuthContext"
import { driverAPI } from "../../services/api"
import MapView from "./MapView"

const DriverLocationHistory = () => {
  const { user } = useAuth()
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [timeRange, setTimeRange] = useState(24) // hours

  // Fetch location history
  const fetchLocationHistory = async () => {
    try {
      setLoading(true)
      setError(null)

      if (!user) {
        setError("User authentication required")
        setHistory([])
        return
      }

      const driverId = user.driver || user._id
      if (!driverId) {
        setError("Driver ID not found")
        setHistory([])
        return
      }

      const response = await driverAPI.getLocationHistory(driverId, { timeRange })
      
      if (response?.data?.success && Array.isArray(response.data.data.history)) {
        if (response.data.data.history.length === 0) {
          setError("No location history available for the selected time range")
          setHistory([])
        } else {
          setHistory(response.data.data.history)
          setError(null)
        }
      } else {
        setError("Invalid response format from server")
        setHistory([])
      }
    } catch (err) {
      console.error("Error fetching location history:", err)
      setError(err.response?.data?.message || "Failed to fetch location history")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchLocationHistory()
  }, [timeRange])

  // Handle time range change
  const handleTimeRangeChange = (newRange) => {
    setTimeRange(newRange)
  }

  if (loading) {
    return (
      <Container fluid>
        <div className="text-center py-5">
          <Spinner animation="border" variant="primary" />
          <p className="mt-3">Loading location history...</p>
        </div>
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
                <h2 className="mb-1">Location History</h2>
                <p className="text-muted mb-0">Your location tracking history for the last {timeRange} hours</p>
              </div>
              <div className="d-flex gap-2">
                <Form.Select
                  value={timeRange}
                  onChange={(e) => handleTimeRangeChange(Number(e.target.value))}
                  style={{ width: "auto" }}
                >
                  <option value={1}>Last 1 hour</option>
                  <option value={6}>Last 6 hours</option>
                  <option value={12}>Last 12 hours</option>
                  <option value={24}>Last 24 hours</option>
                  <option value={72}>Last 3 days</option>
                  <option value={168}>Last week</option>
                </Form.Select>
                <Button variant="outline-secondary" onClick={fetchLocationHistory} disabled={loading}>
                  <FiRefreshCw className={`me-2 ${loading ? "spin" : ""}`} />
                  Refresh
                </Button>
              </div>
            </div>
          </Col>
        </Row>

        {/* Error Alert */}
        {error && (
          <Row className="mb-4">
            <Col>
              <Alert variant="danger" dismissible onClose={() => setError(null)}>
                {error}
              </Alert>
            </Col>
          </Row>
        )}

        <Row>
          {/* Map View */}
          <Col lg={8}>
            <Card className="mb-4">
              <Card.Header>
                <h6 className="mb-0">
                  <FiMapPin className="me-2" />
                  Location Trail
                </h6>
              </Card.Header>
              <Card.Body className="p-0">
                <MapView
                  markers={history.map((item, index) => ({
                    lat: item.location.latitude,
                    lng: item.location.longitude,
                    title: `Location at ${format(new Date(item.timestamp), "HH:mm:ss")}`,
                    icon: index === 0 ? "/current-location.png" : "/history-marker.png",
                  }))}
                  polyline={
                    history.length > 1
                      ? history.map((item) => `${item.location.latitude},${item.location.longitude}`).join("|")
                      : null
                  }
                  height="500px"
                />
              </Card.Body>
            </Card>
          </Col>

          {/* History Table */}
          <Col lg={4}>
            <Card>
              <Card.Header>
                <h6 className="mb-0">
                  <FiClock className="me-2" />
                  Timeline ({history.length} records)
                </h6>
              </Card.Header>
              <Card.Body className="p-0" style={{ maxHeight: "500px", overflowY: "auto" }}>
                {history.length > 0 ? (
                  <Table responsive hover className="mb-0">
                    <thead className="bg-light sticky-top">
                      <tr>
                        <th>Time</th>
                        <th>Location</th>
                      </tr>
                    </thead>
                    <tbody>
                      {history.map((item, index) => (
                        <tr key={index}>
                          <td>
                            <div className="small">
                              <div className="fw-medium">{format(new Date(item.timestamp), "HH:mm:ss")}</div>
                              <div className="text-muted">{format(new Date(item.timestamp), "MMM dd")}</div>
                            </div>
                          </td>
                          <td>
                            <div className="small">
                              <div className="fw-medium">
                                {item.location.latitude.toFixed(6)}, {item.location.longitude.toFixed(6)}
                              </div>
                              {item.location.address && (
                                <div className="text-muted text-truncate" style={{ maxWidth: "150px" }}>
                                  {item.location.address}
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                ) : (
                  <div className="text-center py-4">
                    <FiMapPin size={48} className="text-muted mb-3 opacity-50" />
                    <p className="text-muted">No location history found for the selected time range</p>
                  </div>
                )}
              </Card.Body>
            </Card>
          </Col>
        </Row>

        {/* Statistics */}
        {history.length > 0 && (
          <Row className="mt-4">
            <Col md={3}>
              <Card className="text-center">
                <Card.Body>
                  <h4 className="text-primary">{history.length}</h4>
                  <small className="text-muted">Total Records</small>
                </Card.Body>
              </Card>
            </Col>
            <Col md={3}>
              <Card className="text-center">
                <Card.Body>
                  <h4 className="text-info">{format(new Date(history[history.length - 1].timestamp), "HH:mm")}</h4>
                  <small className="text-muted">First Record</small>
                </Card.Body>
              </Card>
            </Col>
            <Col md={3}>
              <Card className="text-center">
                <Card.Body>
                  <h4 className="text-success">{format(new Date(history[0].timestamp), "HH:mm")}</h4>
                  <small className="text-muted">Latest Record</small>
                </Card.Body>
              </Card>
            </Col>
            <Col md={3}>
              <Card className="text-center">
                <Card.Body>
                  <h4 className="text-warning">{timeRange}h</h4>
                  <small className="text-muted">Time Range</small>
                </Card.Body>
              </Card>
            </Col>
          </Row>
        )}
      </motion.div>
    </Container>
  )
}

export default DriverLocationHistory
