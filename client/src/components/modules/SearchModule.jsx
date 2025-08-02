"use client"

import { useState, useEffect, useCallback } from "react"
import { Row, Col, Card, Form, Button, Badge, ListGroup, Tabs, Tab } from "react-bootstrap"
import { motion } from "framer-motion"
import { FiSearch, FiUsers, FiPackage, FiTruck, FiFilter, FiX, FiDollarSign, FiMap, FiFileText, FiBell } from "react-icons/fi"
import { searchAPI } from "../../services/api"
import { useAuth } from "../../contexts/AuthContext"
import { SkeletonCard } from "../common/SkeletonLoader"
import toast from "react-hot-toast"
import { debounce } from "lodash"

const SearchModule = () => {
  const { user } = useAuth()
  const [searchTerm, setSearchTerm] = useState("")
  const [searchType, setSearchType] = useState("")
  const [results, setResults] = useState({
    users: [],
    orders: [],
    vehicles: [],
    drivers: [],
    payments: [],
    routes: [],
    documents: [],
    notifications: [],
  })
  const [suggestions, setSuggestions] = useState([])
  const [loading, setLoading] = useState({
    users: false,
    orders: false,
    vehicles: false,
    drivers: false,
    payments: false,
    routes: false,
    documents: false,
    notifications: false,
    all: false,
  })
  const [activeTab, setActiveTab] = useState("all")
  const [filters, setFilters] = useState({
    role: "",
    status: "",
  })

  // Debounced search function with validation
  const debouncedSearch = useCallback(
    debounce(async (term) => {
      const trimmedTerm = term.trim()
      if (!trimmedTerm || trimmedTerm.length < 2) {
        setResults({
          users: [],
          orders: [],
          vehicles: [],
          drivers: [],
          payments: [],
          routes: [],
          documents: [],
          notifications: [],
        })
        setSuggestions([])
        return
      }
      await performSearch(trimmedTerm)
      await getSuggestions(trimmedTerm)
    }, 300),
    [searchType, filters, user],
  )

  useEffect(() => {
    const trimmedTerm = searchTerm.trim()
    if (trimmedTerm.length >= 2) {
      debouncedSearch(searchTerm)
    } else {
      debouncedSearch.cancel()
      setResults({
        users: [],
        orders: [],
        vehicles: [],
        drivers: [],
        payments: [],
        routes: [],
        documents: [],
        notifications: [],
      })
      setSuggestions([])
    }
  }, [searchTerm, debouncedSearch])

  useEffect(() => {
    const trimmedTerm = searchTerm.trim()
    if (trimmedTerm.length >= 2) {
      performSearch(trimmedTerm)
    }
  }, [filters, searchType])

  const performSearch = async (term) => {
    // Additional validation to ensure term is valid
    if (!term || term.length < 2) {
      setResults({
        users: [],
        orders: [],
        vehicles: [],
        drivers: [],
        payments: [],
        routes: [],
        documents: [],
        notifications: [],
      })
      return
    }

    try {
      const typeKey = searchType || "all"
      setLoading((prev) => ({ ...prev, [typeKey]: true }))
      const params = {
        q: term, // Already trimmed
        page: 1,
        limit: 20,
        role: filters.role || undefined,
        status: filters.status || undefined,
      }

      if (searchType) {
        params.type = searchType
      }

      const response = await searchAPI.globalSearch(params)
      if (response.data.success) {
        const validatedResults = {
          users: Array.isArray(response.data.results.users) ? response.data.results.users : [],
          orders: Array.isArray(response.data.results.orders) ? response.data.results.orders : [],
          vehicles: Array.isArray(response.data.results.vehicles) ? response.data.results.vehicles : [],
          drivers: Array.isArray(response.data.results.drivers) ? response.data.results.drivers : [],
          payments: Array.isArray(response.data.results.payments) ? response.data.results.payments : [],
          routes: Array.isArray(response.data.results.routes) ? response.data.results.routes : [],
          documents: Array.isArray(response.data.results.documents) ? response.data.results.documents : [],
          notifications: Array.isArray(response.data.results.notifications) ? response.data.results.notifications : [],
        }
        setResults(validatedResults)
      } else {
        throw new Error(response.data.message || "Search failed")
      }
    } catch (error) {
      console.error("Search error:", error)
      if (error.response?.status === 400) {
        // Handle specific 400 error silently or with a toast if needed
        console.log("Invalid search request:", error.response.data.message)
      } else if (error.response?.status !== 401) { // Avoid toast on logout redirect
        toast.error(error.response?.data?.message || "An error occurred during search")
      }
    } finally {
      setLoading((prev) => ({ ...prev, [searchType || "all"]: false }))
    }
  }

  const getSuggestions = async (term) => {
    if (!term || term.length < 2) {
      setSuggestions([])
      return
    }

    try {
      const response = await searchAPI.getSearchSuggestions({ q: term })
      if (response.data.success) {
        setSuggestions(Array.isArray(response.data.suggestions) ? response.data.suggestions : [])
      } else {
        throw new Error(response.data.message || "Failed to fetch suggestions")
      }
    } catch (error) {
      console.error("Suggestions error:", error)
      if (error.response?.status !== 400 && error.response?.status !== 401) {
        toast.error(error.response?.data?.message || "Failed to fetch suggestions")
      }
    }
  }

  const handleSuggestionClick = (suggestion) => {
    setSearchTerm(suggestion.text)
    setSearchType(suggestion.type)
    setSuggestions([])
  }

  const clearSearch = () => {
    setSearchTerm("")
    setSearchType("")
    setFilters({ role: "", status: "" })
    setResults({
      users: [],
      orders: [],
      vehicles: [],
      drivers: [],
      payments: [],
      routes: [],
      documents: [],
      notifications: [],
    })
    setSuggestions([])
    setActiveTab("all")
  }

  const handleInputChange = (e) => {
    setSearchTerm(e.target.value)
  }

  const getResultIcon = (type) => {
    switch (type) {
      case "users":
        return <FiUsers className="text-primary" />
      case "orders":
        return <FiPackage className="text-success" />
      case "vehicles":
        return <FiTruck className="text-warning" />
      case "drivers":
        return <FiUsers className="text-info" />
      case "payments":
        return <FiDollarSign className="text-success" />
      case "routes":
        return <FiMap className="text-primary" />
      case "documents":
        return <FiFileText className="text-secondary" />
      case "notifications":
        return <FiBell className="text-info" />
      default:
        return <FiSearch className="text-muted" />
    }
  }

  const getStatusColor = (status) => {
    switch (status) {
      case "active":
      case "completed":
      case "succeeded":
      case "paid":
        return "success"
      case "pending":
      case "in_progress":
        return "warning"
      case "blocked":
      case "canceled":
      case "failed":
        return "danger"
      default:
        return "secondary"
    }
  }

  const renderUserResult = (user) => (
    <ListGroup.Item key={user._id} className="d-flex align-items-center">
      <div className="me-3">{getResultIcon("users")}</div>
      <div className="flex-grow-1">
        <div className="fw-medium">{user.full_name}</div>
        <small className="text-muted">
          {user.email} • {user.phone_number}
        </small>
      </div>
      <div>
        <Badge bg={user.role === "admin" ? "danger" : "primary"} className="text-capitalize">
          {user.role}
        </Badge>
        {user.isBlocked && (
          <Badge bg="danger" className="ms-1">
            Blocked
          </Badge>
        )}
      </div>
    </ListGroup.Item>
  )

  const renderOrderResult = (order) => (
    <ListGroup.Item key={order._id} className="d-flex align-items-center">
      <div className="me-3">{getResultIcon("orders")}</div>
      <div className="flex-grow-1">
        <div className="fw-medium">Order #{order._id.slice(-6)}</div>
        <small className="text-muted">
          From: {order.pickup_location?.address || "N/A"} → To: {order.dropoff_location?.address || "N/A"}
        </small>
        {order.shipper && (
          <div>
            <small className="text-muted">Shipper: {order.shipper.full_name}</small>
          </div>
        )}
      </div>
      <div>
        <Badge bg={getStatusColor(order.status)} className="text-capitalize">
          {order.status.replace("_", " ")}
        </Badge>
      </div>
    </ListGroup.Item>
  )

  const renderVehicleResult = (vehicle) => (
    <ListGroup.Item key={vehicle._id} className="d-flex align-items-center">
      <div className="me-3">{getResultIcon("vehicles")}</div>
      <div className="flex-grow-1">
        <div className="fw-medium">{vehicle.licence_plate}</div>
        <small className="text-muted">{vehicle.vehicle_model}</small>
        {vehicle.owner && (
          <div>
            <small className="text-muted">Owner: {vehicle.owner.full_name}</small>
          </div>
        )}
      </div>
      <div>
        <Badge bg={getStatusColor(vehicle.status)} className="text-capitalize">
          {vehicle.status.replace("_", " ")}
        </Badge>
      </div>
    </ListGroup.Item>
  )

  const renderDriverResult = (driver) => (
    <ListGroup.Item key={driver._id} className="d-flex align-items-center">
      <div className="me-3">{getResultIcon("drivers")}</div>
      <div className="flex-grow-1">
        <div className="fw-medium">{driver.user?.full_name || "N/A"}</div>
        <small className="text-muted">License: {driver.licence_no}</small>
        <div>
          <small className="text-muted">{driver.user?.email || "N/A"} • {driver.user?.phone_number || "N/A"}</small>
        </div>
      </div>
      <div>
        <Badge bg={getStatusColor(driver.status)} className="text-capitalize">
          {driver.status.replace("_", " ")}
        </Badge>
      </div>
    </ListGroup.Item>
  )

  const renderPaymentResult = (payment) => (
    <ListGroup.Item key={payment._id} className="d-flex align-items-center">
      <div className="me-3">{getResultIcon("payments")}</div>
      <div className="flex-grow-1">
        <div className="fw-medium">Payment #{payment.transaction_id.slice(-6)}</div>
        <small className="text-muted">Amount: ${payment.amount}</small>
        {payment.order && (
          <div>
            <small className="text-muted">Order: #{payment.order._id.slice(-6)}</small>
          </div>
        )}
      </div>
      <div>
        <Badge bg={getStatusColor(payment.status)} className="text-capitalize">
          {payment.status.replace("_", " ")}
        </Badge>
      </div>
    </ListGroup.Item>
  )

  const renderRouteResult = (route) => (
    <ListGroup.Item key={route._id} className="d-flex align-items-center">
      <div className="me-3">{getResultIcon("routes")}</div>
      <div className="flex-grow-1">
        <div className="fw-medium">Route #{route._id.slice(-6)}</div>
        <small className="text-muted">
          Distance: {(route.distance / 1000).toFixed(2)} km • Duration: {Math.round(route.duration / 60)} min
        </small>
      </div>
    </ListGroup.Item>
  )

  const renderDocumentResult = (document) => (
    <ListGroup.Item key={document._id} className="d-flex align-items-center">
      <div className="me-3">{getResultIcon("documents")}</div>
      <div className="flex-grow-1">
        <div className="fw-medium">{document.type.charAt(0).toUpperCase() + document.type.slice(1)} #{document._id.slice(-6)}</div>
        <small className="text-muted">NTN: {document.ntn || "N/A"}</small>
        {document.order && (
          <div>
            <small className="text-muted">Order: #{document.order._id.slice(-6)}</small>
          </div>
        )}
      </div>
    </ListGroup.Item>
  )

  const renderNotificationResult = (notification) => (
    <ListGroup.Item key={notification._id} className="d-flex align-items-center">
      <div className="me-3">{getResultIcon("notifications")}</div>
      <div className="flex-grow-1">
        <div className="fw-medium">{notification.message}</div>
        <small className="text-muted">Type: {notification.type.replace("_", " ")}</small>
      </div>
      <div>
        <Badge bg={notification.read ? "success" : "warning"} className="text-capitalize">
          {notification.read ? "Read" : "Unread"}
        </Badge>
      </div>
    </ListGroup.Item>
  )

  const getTotalResults = () => {
    if (!results || typeof results !== "object") {
      return 0
    }
    return Object.values(results).reduce((total, resultArray) => {
      return total + (Array.isArray(resultArray) ? resultArray.length : 0)
    }, 0)
  }

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
      {/* Search Header */}
      <Card className="mb-4">
        <Card.Body>
          <Row>
            <Col md={8}>
              <Form.Group className="position-relative">
                <Form.Label>Search</Form.Label>
                <div className="position-relative">
                  <Form.Control
                    type="text"
                    placeholder="Search users, orders, vehicles, and more..."
                    value={searchTerm}
                    onChange={handleInputChange}
                    className="search-input pe-5"
                  />
                  {searchTerm && (
                    <Button
                      variant="link"
                      className="position-absolute top-50 end-0 translate-middle-y border-0 bg-transparent"
                      onClick={clearSearch}
                    >
                      <FiX />
                    </Button>
                  )}
                  <FiSearch
                    className="position-absolute top-50 end-0 translate-middle-y me-3 text-muted"
                    style={{ pointerEvents: "none" }}
                  />
                </div>

                {/* Search Suggestions */}
                {suggestions.length > 0 && (
                  <Card className="position-absolute w-100 mt-1" style={{ zIndex: 1000 }}>
                    <Card.Body className="p-0">
                      <ListGroup variant="flush">
                        {suggestions.slice(0, 5).map((suggestion, index) => (
                          <ListGroup.Item
                            key={index}
                            action
                            onClick={() => handleSuggestionClick(suggestion)}
                            className="d-flex align-items-center"
                          >
                            {getResultIcon(suggestion.type)}
                            <span className="ms-2">{suggestion.text}</span>
                            <Badge bg="light" text="dark" className="ms-auto text-capitalize">
                              {suggestion.type}
                              {suggestion.role && ` • ${suggestion.role}`}
                            </Badge>
                          </ListGroup.Item>
                        ))}
                      </ListGroup>
                    </Card.Body>
                  </Card>
                )}
              </Form.Group>
            </Col>
            <Col md={4}>
              <Form.Group>
                <Form.Label>Search Type</Form.Label>
                <Form.Select value={searchType} onChange={(e) => setSearchType(e.target.value)}>
                  <option value="">All Types</option>
                  <option value="users">Users</option>
                  <option value="orders">Orders</option>
                  <option value="vehicles">Vehicles</option>
                  <option value="drivers">Drivers</option>
                  <option value="payments">Payments</option>
                  <option value="routes">Routes</option>
                  <option value="documents">Documents</option>
                  <option value="notifications">Notifications</option>
                </Form.Select>
              </Form.Group>
            </Col>
          </Row>

          {/* Filters */}
          <Row className="mt-3">
            <Col md={6}>
              <Form.Group>
                <Form.Label>
                  <FiFilter className="me-1" />
                  Role Filter
                </Form.Label>
                <Form.Select
                  value={filters.role}
                  onChange={(e) => setFilters((prev) => ({ ...prev, role: e.target.value }))}
                  disabled={searchType && searchType !== "users"}
                >
                  <option value="">All Roles</option>
                  <option value="admin">Admin</option>
                  <option value="shipper">Shipper</option>
                  <option value="carrier">Carrier</option>
                  <option value="driver">Driver</option>
                  <option value="customer">Customer</option>
                </Form.Select>
              </Form.Group>
            </Col>
            <Col md={6}>
              <Form.Group>
                <Form.Label>Status Filter</Form.Label>
                <Form.Select
                  value={filters.status}
                  onChange={(e) => setFilters((prev) => ({ ...prev, status: e.target.value }))}
                  disabled={searchType && !["orders", "vehicles"].includes(searchType)}
                >
                  <option value="">All Statuses</option>
                  <option value="active">Active</option>
                  <option value="pending">Pending</option>
                  <option value="completed">Completed</option>
                  <option value="canceled">Canceled</option>
                  <option value="blocked">Blocked</option>
                  <option value="succeeded">Succeeded</option>
                  <option value="failed">Failed</option>
                  <option value="paid">Paid</option>
                </Form.Select>
              </Form.Group>
            </Col>
          </Row>
        </Card.Body>
      </Card>

      {/* Search Results */}
      {searchTerm.trim().length >= 2 && (
        <Card>
          <Card.Header>
            <div className="d-flex justify-content-between align-items-center">
              <h6 className="mb-0">
                <FiSearch className="me-2" />
                Search Results
              </h6>
              {!Object.values(loading).some((l) => l) && (
                <Badge bg="primary">{getTotalResults()} results</Badge>
              )}
            </div>
          </Card.Header>
          <Card.Body className="p-0">
            {Object.values(loading).some((l) => l) ? (
              <div className="p-4">
                {Array.from({ length: 5 }).map((_, index) => (
                  <SkeletonCard key={index} height="80px" />
                ))}
              </div>
            ) : getTotalResults() === 0 ? (
              <div className="text-center py-5">
                <FiSearch size={48} className="text-muted mb-3" />
                <p className="text-muted">No results found for "{searchTerm}"</p>
                <small className="text-muted">Try adjusting your search terms or filters</small>
              </div>
            ) : (
              <Tabs activeKey={activeTab} onSelect={setActiveTab} className="border-0">
                <Tab eventKey="all" title={`All (${getTotalResults()})`}>
                  <div className="p-3">
                    {Object.entries(results).map(([type, items]) => {
                      if (!Array.isArray(items) || items.length === 0) return null

                      return (
                        <div key={type} className="mb-4">
                          <h6 className="text-capitalize mb-3">
                            {getResultIcon(type)}
                            <span className="ms-2">
                              {type} ({items.length})
                            </span>
                          </h6>
                          <ListGroup>
                            {items.slice(0, 5).map((item) => {
                              switch (type) {
                                case "users":
                                  return renderUserResult(item)
                                case "orders":
                                  return renderOrderResult(item)
                                case "vehicles":
                                  return renderVehicleResult(item)
                                case "drivers":
                                  return renderDriverResult(item)
                                case "payments":
                                  return renderPaymentResult(item)
                                case "routes":
                                  return renderRouteResult(item)
                                case "documents":
                                  return renderDocumentResult(item)
                                case "notifications":
                                  return renderNotificationResult(item)
                                default:
                                  return null
                              }
                            })}
                          </ListGroup>
                          {items.length > 5 && (
                            <div className="text-center mt-2">
                              <Button variant="outline-primary" size="sm" onClick={() => setActiveTab(type)}>
                                View all {items.length} {type}
                              </Button>
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </Tab>

                {Object.entries(results).map(([type, items]) => {
                  if (!Array.isArray(items) || items.length === 0) return null

                  return (
                    <Tab
                      key={type}
                      eventKey={type}
                      title={`${type.charAt(0).toUpperCase() + type.slice(1)} (${items.length})`}
                    >
                      <div className="p-3">
                        <ListGroup>
                          {items.map((item) => {
                            switch (type) {
                              case "users":
                                return renderUserResult(item)
                              case "orders":
                                return renderOrderResult(item)
                              case "vehicles":
                                return renderVehicleResult(item)
                              case "drivers":
                                return renderDriverResult(item)
                              case "payments":
                                return renderPaymentResult(item)
                              case "routes":
                                return renderRouteResult(item)
                              case "documents":
                                return renderDocumentResult(item)
                              case "notifications":
                                return renderNotificationResult(item)
                              default:
                                return null
                            }
                          })}
                        </ListGroup>
                      </div>
                    </Tab>
                  )
                })}
              </Tabs>
            )}
          </Card.Body>
        </Card>
      )}

      {searchTerm.length > 0 && searchTerm.trim().length < 2 && (
        <Card>
          <Card.Body className="text-center py-5">
            <FiSearch size={48} className="text-muted mb-3" />
            <p className="text-muted">Enter at least 2 characters to search</p>
          </Card.Body>
        </Card>
      )}
    </motion.div>
  )
}

export default SearchModule