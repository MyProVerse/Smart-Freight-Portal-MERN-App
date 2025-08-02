"use client"

import { useState, useEffect } from "react"
import { Row, Col, Card, Table, Button, Badge, Modal, Form, Alert, Pagination, Tabs, Tab } from "react-bootstrap"
import { motion } from "framer-motion"
import {
  FiTruck,
  FiPlus,
  FiEdit,
  FiTrash2,
  FiEye,
  FiUser,
  FiUserPlus,
  FiUserMinus,
  FiSearch,
  FiRefreshCw,
  FiSettings,
  FiMapPin,
} from "react-icons/fi"
import { formatDistanceToNow } from "date-fns"
import { vehicleAPI } from "../../services/api"
import { useAuth } from "../../contexts/AuthContext"
import { SkeletonTable } from "../common/SkeletonLoader"
import StatCard from "../dashboard/StatCard"
import toast from "react-hot-toast"

const VehicleManagement = () => {
  const { user } = useAuth()
  const [vehicles, setVehicles] = useState([])
  const [availableDrivers, setAvailableDrivers] = useState([])
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState(false)
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, pages: 0 })
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState("")
  const [showModal, setShowModal] = useState(false)
  const [modalType, setModalType] = useState("") // 'create', 'edit', 'view', 'delete', 'assign', 'unassign'
  const [selectedVehicle, setSelectedVehicle] = useState(null)
  const [formData, setFormData] = useState({
    licence_plate: "",
    vehicle_model: "",
    capacity: "",
    max_weight: "",
    maxDimensions: {
      length: "",
      width: "",
      height: "",
    },
    avg_fuel_consumption: "",
    notes: "",
    status: "available",
  })
  const [formErrors, setFormErrors] = useState({})
  const [selectedDriver, setSelectedDriver] = useState("")
  const [activeTab, setActiveTab] = useState("my-vehicles")

  useEffect(() => {
    fetchVehicles()
  }, [pagination.page, pagination.limit, statusFilter, activeTab])

  const fetchVehicles = async () => {
    try {
      setLoading(true)
      const params = {
        page: pagination.page,
        limit: pagination.limit,
      }

      if (statusFilter) {
        params.status = statusFilter
      }

      let response
      if (activeTab === "available") {
        response = await vehicleAPI.getAvailableVehicles(params)
        setVehicles(response.data.data.vehicles || [])
      } else {
        response = await vehicleAPI.getAllVehicles(params)
        if (response.data.success) {
          setVehicles(response.data.data.vehicles)
          setPagination((prev) => ({
            ...prev,
            total: response.data.data.pagination.total,
            pages: response.data.data.pagination.pages,
          }))
        }
      }
    } catch (error) {
      toast.error("Failed to fetch vehicles")
    } finally {
      setLoading(false)
    }
  }

  const fetchAvailableDrivers = async (vehicleId) => {
    try {
      const response = await vehicleAPI.getAvailableDrivers(vehicleId)
      if (response.data.success) {
        setAvailableDrivers(response.data.data.drivers)
      }
    } catch (error) {
      toast.error("Failed to fetch available drivers")
    }
  }

  const validateForm = () => {
    const errors = {}
    if (!formData.licence_plate.trim()) errors.licence_plate = "License plate is required"
    if (!formData.vehicle_model.trim()) errors.vehicle_model = "Vehicle model is required"
    if (!formData.capacity || isNaN(Number(formData.capacity)) || Number(formData.capacity) <= 0 || !Number.isInteger(Number(formData.capacity)))
      errors.capacity = "Capacity must be a positive integer"
    if (!formData.max_weight || isNaN(Number(formData.max_weight)) || Number(formData.max_weight) <= 0)
      errors.max_weight = "Max weight must be a positive number"
    if (!formData.avg_fuel_consumption || isNaN(Number(formData.avg_fuel_consumption)) || Number(formData.avg_fuel_consumption) <= 0)
      errors.avg_fuel_consumption = "Fuel consumption must be a positive number"
    
    // Validate maxDimensions fields
    if (!formData.maxDimensions.length || formData.maxDimensions.length === "" || isNaN(Number(formData.maxDimensions.length)) || Number(formData.maxDimensions.length) <= 0)
      errors.maxDimensions_length = "Length must be a positive number"
    if (!formData.maxDimensions.width || formData.maxDimensions.width === "" || isNaN(Number(formData.maxDimensions.width)) || Number(formData.maxDimensions.width) <= 0)
      errors.maxDimensions_width = "Width must be a positive number"
    if (!formData.maxDimensions.height || formData.maxDimensions.height === "" || isNaN(Number(formData.maxDimensions.height)) || Number(formData.maxDimensions.height) <= 0)
      errors.maxDimensions_height = "Height must be a positive number"

    setFormErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleVehicleAction = async (action, vehicleId, data = {}) => {
    try {
      setActionLoading(true)
      let response

      switch (action) {
        case "create":
          if (!validateForm()) {
            toast.error("Please fill in all required fields correctly")
            return
          }
          const createData = {
            licence_plate: formData.licence_plate.trim(),
            vehicle_model: formData.vehicle_model.trim(),
            capacity: Number(formData.capacity),
            max_weight: Number(formData.max_weight),
            avg_fuel_consumption: Number(formData.avg_fuel_consumption),
            maxDimensions: {
              length: Number(formData.maxDimensions.length) || undefined,
              width: Number(formData.maxDimensions.width) || undefined,
              height: Number(formData.maxDimensions.height) || undefined,
            },
            notes: formData.notes.trim() || undefined,
          }
          response = await vehicleAPI.createVehicle(createData)
          toast.success("Vehicle created successfully")
          break
        case "update":
          if (!validateForm()) {
            toast.error("Please fill in all required fields correctly")
            return
          }
          const updateData = {
            licence_plate: formData.licence_plate.trim(),
            vehicle_model: formData.vehicle_model.trim(),
            capacity: Number(formData.capacity),
            max_weight: Number(formData.max_weight),
            avg_fuel_consumption: Number(formData.avg_fuel_consumption),
            maxDimensions: {
              length: Number(formData.maxDimensions.length) || undefined,
              width: Number(formData.maxDimensions.width) || undefined,
              height: Number(formData.maxDimensions.height) || undefined,
            },
            notes: formData.notes.trim() || undefined,
            status: formData.status,
          }
          response = await vehicleAPI.updateVehicle(vehicleId, updateData)
          toast.success("Vehicle updated successfully")
          break
        case "delete":
          response = await vehicleAPI.deleteVehicle(vehicleId)
          toast.success("Vehicle deleted successfully")
          break
        case "assign":
          if (!data.driverId) {
            toast.error("Please select a driver")
            return
          }
          response = await vehicleAPI.assignDriver(vehicleId, { driverId: data.driverId })
          toast.success("Driver assigned successfully")
          await fetchAvailableDrivers(vehicleId) // Refresh driver list
          break
        case "unassign":
          response = await vehicleAPI.unassignDriver(vehicleId)
          toast.success("Driver unassigned successfully")
          await fetchAvailableDrivers(vehicleId) // Refresh driver list
          break
        default:
          break
      }

      if (response?.data.success) {
        fetchVehicles()
        setShowModal(false)
        setSelectedVehicle(null)
        setFormData({
          licence_plate: "",
          vehicle_model: "",
          capacity: "",
          max_weight: "",
          maxDimensions: {
            length: "",
            width: "",
            height: "",
          },
          avg_fuel_consumption: "",
          notes: "",
          status: "available",
        })
        setSelectedDriver("")
        setFormErrors({})
      }
    } catch (error) {
      const errorMessage = error.response?.data?.message || "Action failed"
      let friendlyMessage = errorMessage
      if (errorMessage.includes("Vehicle validation failed")) {
        if (errorMessage.includes("maxDimensions")) {
          friendlyMessage = "Please provide valid vehicle dimensions (length, width, height must be positive numbers)."
        } else if (errorMessage.includes("capacity")) {
          friendlyMessage = "Capacity must be a positive integer."
        } else if (errorMessage.includes("max_weight")) {
          friendlyMessage = "Max weight must be a positive number."
        } else if (errorMessage.includes("avg_fuel_consumption")) {
          friendlyMessage = "Fuel consumption must be a positive number."
        } else if (errorMessage.includes("licence_plate")) {
          friendlyMessage = "This license plate is already registered."
        }
      } else if (errorMessage.includes("Cannot delete vehicle with active orders")) {
        friendlyMessage = "Cannot delete vehicle because it has active orders."
      } else if (errorMessage.includes("Cannot delete vehicle with assigned driver")) {
        friendlyMessage = "Cannot delete vehicle because it has an assigned driver."
      } else if (errorMessage.includes("Driver is not available")) {
        friendlyMessage = "The selected driver is not available for assignment."
      } else if (errorMessage.includes("Driver is already assigned")) {
        friendlyMessage = "The selected driver is already assigned to another vehicle."
      }
      toast.error(friendlyMessage)
    } finally {
      setActionLoading(false)
    }
  }

  const openModal = async (type, vehicle = null) => {
    setModalType(type)
    setSelectedVehicle(vehicle)
    setFormErrors({})

    if (vehicle && type === "edit") {
      setFormData({
        licence_plate: vehicle.licence_plate,
        vehicle_model: vehicle.vehicle_model,
        capacity: vehicle.capacity.toString(),
        max_weight: vehicle.max_weight.toString(),
        maxDimensions: {
          length: vehicle.maxDimensions.length.toString(),
          width: vehicle.maxDimensions.width.toString(),
          height: vehicle.maxDimensions.height.toString(),
        },
        avg_fuel_consumption: vehicle.avg_fuel_consumption.toString(),
        notes: vehicle.notes || "",
        status: vehicle.status,
      })
    } else if (type === "create") {
      setFormData({
        licence_plate: "",
        vehicle_model: "",
        capacity: "",
        max_weight: "",
        maxDimensions: {
          length: "",
          width: "",
          height: "",
        },
        avg_fuel_consumption: "",
        notes: "",
        status: "available",
      })
    }

    if (type === "assign" && vehicle) {
      await fetchAvailableDrivers(vehicle._id)
    }

    setShowModal(true)
  }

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

  const getCapacityPercentage = (vehicle) => {
    if (!vehicle.capacity || !vehicle.remaining_capacity) return 0
    return ((vehicle.capacity - vehicle.remaining_capacity) / vehicle.capacity) * 100
  }

  const filteredVehicles = vehicles.filter((vehicle) => {
    const matchesSearch =
      vehicle.licence_plate.toLowerCase().includes(searchTerm.toLowerCase()) ||
      vehicle.vehicle_model.toLowerCase().includes(searchTerm.toLowerCase()) ||
      vehicle.owner?.full_name.toLowerCase().includes(searchTerm.toLowerCase())
    return matchesSearch
  })

  const vehicleStats = {
    total: vehicles.length,
    available: vehicles.filter((v) => v.status === "available").length,
    inTransit: vehicles.filter((v) => v.status === "in_transit").length,
    maintenance: vehicles.filter((v) => v.status === "maintenance").length,
  }

  const canManageVehicles = user?.role === "carrier" || user?.role === "admin"

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
      {/* Statistics */}
      {!loading && (
        <Row className="mb-4">
          <Col md={6} lg={3} className="mb-3">
            <StatCard title="Total Vehicles" value={vehicleStats.total} icon={FiTruck} color="primary" delay={0} />
          </Col>
          <Col md={6} lg={3} className="mb-3">
            <StatCard title="Available" value={vehicleStats.available} icon={FiTruck} color="success" delay={0.1} />
          </Col>
          <Col md={6} lg={3} className="mb-3">
            <StatCard title="In Transit" value={vehicleStats.inTransit} icon={FiTruck} color="warning" delay={0.2} />
          </Col>
          <Col md={6} lg={3} className="mb-3">
            <StatCard
              title="Maintenance"
              value={vehicleStats.maintenance}
              icon={FiSettings}
              color="danger"
              delay={0.3}
            />
          </Col>
        </Row>
      )}

      {/* Tabs */}
      <Tabs activeKey={activeTab} onSelect={setActiveTab} className="mb-4">
        <Tab eventKey="my-vehicles" title="My Vehicles">
          {/* Controls */}
          <Card className="mb-4">
            <Card.Body>
              <Row className="align-items-center">
                <Col md={4}>
                  <Form.Group>
                    <Form.Label>Search Vehicles</Form.Label>
                    <div className="position-relative">
                      <Form.Control
                        type="text"
                        placeholder="Search by license plate, model, or owner..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="search-input"
                      />
                      <FiSearch className="position-absolute top-50 end-0 translate-middle-y me-3 text-muted" />
                    </div>
                  </Form.Group>
                </Col>
                <Col md={3}>
                  <Form.Group>
                    <Form.Label>Status Filter</Form.Label>
                    <Form.Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                      <option value="">All Statuses</option>
                      <option value="available">Available</option>
                      <option value="in_transit">In Transit</option>
                      <option value="maintenance">Maintenance</option>
                    </Form.Select>
                  </Form.Group>
                </Col>
                <Col md={5} className="text-end">
                  <div className="d-flex gap-2 justify-content-end align-items-end" style={{ height: "100%" }}>
                    <Button variant="outline-primary" onClick={fetchVehicles} disabled={loading}>
                      <FiRefreshCw className={loading ? "spin" : ""} />
                    </Button>
                    {canManageVehicles && (
                      <Button variant="primary" onClick={() => openModal("create")}>
                        <FiPlus className="me-1" />
                        Add Vehicle
                      </Button>
                    )}
                  </div>
                </Col>
              </Row>
            </Card.Body>
          </Card>
        </Tab>
        <Tab eventKey="available" title="Available Vehicles">
          <Alert variant="info">
            <FiMapPin className="me-2" />
            Showing vehicles available for order assignment
          </Alert>
        </Tab>
      </Tabs>

      {/* Vehicles Table */}
      {loading ? (
        <SkeletonTable rows={10} />
      ) : (
        <Card>
          <Card.Header className="d-flex justify-content-between align-items-center">
            <h6 className="mb-0">
              <FiTruck className="me-2" />
              Vehicles ({filteredVehicles.length})
            </h6>
          </Card.Header>
          <Card.Body className="p-0">
            <Table responsive hover className="mb-0">
              <thead className="bg-light">
                <tr>
                  <th>Vehicle</th>
                  <th>Owner</th>
                  <th>Status</th>
                  <th>Capacity</th>
                  <th>Driver</th>
                  <th>Created</th>
                  {canManageVehicles && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {filteredVehicles.map((vehicle, index) => (
                  <motion.tr
                    key={vehicle._id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.05 }}
                  >
                    <td>
                      <div className="d-flex align-items-center">
                        <div
                          className="bg-primary bg-opacity-10 rounded d-flex align-items-center justify-content-center me-3"
                          style={{ width: 40, height: 40 }}
                        >
                          <FiTruck className="text-primary" />
                        </div>
                        <div>
                          <div className="fw-medium">{vehicle.licence_plate}</div>
                          <small className="text-muted">{vehicle.vehicle_model}</small>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div>
                        <div className="fw-medium">{vehicle.owner?.full_name}</div>
                        <small className="text-muted">{vehicle.owner?.phone_number}</small>
                      </div>
                    </td>
                    <td>
                      <Badge bg={getStatusColor(vehicle.status)} className="text-capitalize">
                        {vehicle.status.replace("_", " ")}
                      </Badge>
                    </td>
                    <td>
                      <div>
                        <div className="fw-medium">
                          {vehicle.remaining_capacity || 0} / {vehicle.capacity} m³
                        </div>
                        <div className="progress mt-1" style={{ height: "4px" }}>
                          <div className="progress-bar" style={{ width: `${getCapacityPercentage(vehicle)}%` }} />
                        </div>
                        <small className="text-muted">Max: {vehicle.max_weight} kg</small>
                      </div>
                    </td>
                    <td>
                      {vehicle.currentDriver ? (
                        <div>
                          <div className="fw-medium">{vehicle.currentDriver.user?.full_name}</div>
                          <small className="text-muted">License: {vehicle.currentDriver.licence_no}</small>
                        </div>
                      ) : (
                        <span className="text-muted">No driver assigned</span>
                      )}
                    </td>
                    <td>
                      <small>{formatDistanceToNow(new Date(vehicle.createdAt), { addSuffix: true })}</small>
                    </td>
                    {canManageVehicles && (
                      <td>
                        <div className="d-flex gap-1">
                          <Button variant="outline-primary" size="sm" onClick={() => openModal("view", vehicle)}>
                            <FiEye />
                          </Button>
                          {(user?.role === "admin" || vehicle.owner?._id === user?._id) && (
                            <>
                              <Button variant="outline-secondary" size="sm" onClick={() => openModal("edit", vehicle)}>
                                <FiEdit />
                              </Button>
                              {vehicle.currentDriver ? (
                                <Button
                                  variant="outline-warning"
                                  size="sm"
                                  onClick={() => openModal("unassign", vehicle)}
                                >
                                  <FiUserMinus />
                                </Button>
                              ) : (
                                <Button
                                  variant="outline-success"
                                  size="sm"
                                  onClick={() => openModal("assign", vehicle)}
                                >
                                  <FiUserPlus />
                                </Button>
                              )}
                              <Button
                                variant="outline-danger"
                                size="sm"
                                onClick={() => openModal("delete", vehicle)}
                                disabled={vehicle.orders?.length > 0 || vehicle.currentDriver}
                              >
                                <FiTrash2 />
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
                    )}
                  </motion.tr>
                ))}
              </tbody>
            </Table>

            {filteredVehicles.length === 0 && (
              <div className="text-center py-5">
                <FiTruck size={48} className="text-muted mb-3" />
                <p className="text-muted">No vehicles found</p>
                {canManageVehicles && (
                  <Button variant="primary" onClick={() => openModal("create")}>
                    <FiPlus className="me-2" />
                    Add Your First Vehicle
                  </Button>
                )}
              </div>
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
                {Array.from({ length: pagination.pages }, (_, i) => (
                  <Pagination.Item
                    key={i + 1}
                    active={pagination.page === i + 1}
                    onClick={() => setPagination((prev) => ({ ...prev, page: i + 1 }))}
                  >
                    {i + 1}
                  </Pagination.Item>
                ))}
                <Pagination.Next
                  disabled={pagination.page === pagination.pages}
                  onClick={() => setPagination((prev) => ({ ...prev, page: i + 1 }))}
                />
              </Pagination>
            </Card.Footer>
          )}
        </Card>
      )}

      {/* Modal for Actions */}
      <Modal show={showModal} onHide={() => setShowModal(false)} size={modalType === "view" ? "lg" : "md"}>
        <Modal.Header closeButton>
          <Modal.Title>
            {modalType === "create" && "Add New Vehicle"}
            {modalType === "edit" && "Edit Vehicle"}
            {modalType === "view" && "Vehicle Details"}
            {modalType === "delete" && "Delete Vehicle"}
            {modalType === "assign" && "Assign Driver"}
            {modalType === "unassign" && "Unassign Driver"}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {(modalType === "create" || modalType === "edit") && (
            <Form>
              <Row>
                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>License Plate *</Form.Label>
                    <Form.Control
                      type="text"
                      placeholder="ABC-123"
                      value={formData.licence_plate}
                      onChange={(e) => setFormData((prev) => ({ ...prev, licence_plate: e.target.value }))}
                      isInvalid={!!formErrors.licence_plate}
                      required
                    />
                    <Form.Control.Feedback type="invalid">{formErrors.licence_plate}</Form.Control.Feedback>
                  </Form.Group>
                </Col>
                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>Vehicle Model *</Form.Label>
                    <Form.Control
                      type="text"
                      placeholder="Toyota HiAce"
                      value={formData.vehicle_model}
                      onChange={(e) => setFormData((prev) => ({ ...prev, vehicle_model: e.target.value }))}
                      isInvalid={!!formErrors.vehicle_model}
                      required
                    />
                    <Form.Control.Feedback type="invalid">{formErrors.vehicle_model}</Form.Control.Feedback>
                  </Form.Group>
                </Col>
              </Row>
              <Row>
                <Col md={4}>
                  <Form.Group className="mb-3">
                    <Form.Label>Capacity (m³) *</Form.Label>
                    <Form.Control
                      type="number"
                      step="1"
                      placeholder="10"
                      value={formData.capacity}
                      onChange={(e) => setFormData((prev) => ({ ...prev, capacity: e.target.value }))}
                      isInvalid={!!formErrors.capacity}
                      required
                    />
                    <Form.Control.Feedback type="invalid">{formErrors.capacity}</Form.Control.Feedback>
                  </Form.Group>
                </Col>
                <Col md={4}>
                  <Form.Group className="mb-3">
                    <Form.Label>Max Weight (kg) *</Form.Label>
                    <Form.Control
                      type="number"
                      step="0.1"
                      placeholder="1000"
                      value={formData.max_weight}
                      onChange={(e) => setFormData((prev) => ({ ...prev, max_weight: e.target.value }))}
                      isInvalid={!!formErrors.max_weight}
                      required
                    />
                    <Form.Control.Feedback type="invalid">{formErrors.max_weight}</Form.Control.Feedback>
                  </Form.Group>
                </Col>
                <Col md={4}>
                  <Form.Group className="mb-3">
                    <Form.Label>Fuel Consumption (L/100km) *</Form.Label>
                    <Form.Control
                      type="number"
                      step="0.1"
                      placeholder="12.5"
                      value={formData.avg_fuel_consumption}
                      onChange={(e) => setFormData((prev) => ({ ...prev, avg_fuel_consumption: e.target.value }))}
                      isInvalid={!!formErrors.avg_fuel_consumption}
                      required
                    />
                    <Form.Control.Feedback type="invalid">{formErrors.avg_fuel_consumption}</Form.Control.Feedback>
                  </Form.Group>
                </Col>
              </Row>
              <Row>
                <Col md={4}>
                  <Form.Group className="mb-3">
                    <Form.Label>Max Length (m) *</Form.Label>
                    <Form.Control
                      type="number"
                      step="0.1"
                      placeholder="5"
                      value={formData.maxDimensions.length}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          maxDimensions: { ...prev.maxDimensions, length: e.target.value },
                        }))
                      }
                      isInvalid={!!formErrors.maxDimensions_length}
                      required
                    />
                    <Form.Control.Feedback type="invalid">{formErrors.maxDimensions_length}</Form.Control.Feedback>
                  </Form.Group>
                </Col>
                <Col md={4}>
                  <Form.Group className="mb-3">
                    <Form.Label>Max Width (m) *</Form.Label>
                    <Form.Control
                      type="number"
                      step="0.1"
                      placeholder="2"
                      value={formData.maxDimensions.width}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          maxDimensions: { ...prev.maxDimensions, width: e.target.value },
                        }))
                      }
                      isInvalid={!!formErrors.maxDimensions_width}
                      required
                    />
                    <Form.Control.Feedback type="invalid">{formErrors.maxDimensions_width}</Form.Control.Feedback>
                  </Form.Group>
                </Col>
                <Col md={4}>
                  <Form.Group className="mb-3">
                    <Form.Label>Max Height (m) *</Form.Label>
                    <Form.Control
                      type="number"
                      step="0.1"
                      placeholder="2.5"
                      value={formData.maxDimensions.height}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          maxDimensions: { ...prev.maxDimensions, height: e.target.value },
                        }))
                      }
                      isInvalid={!!formErrors.maxDimensions_height}
                      required
                    />
                    <Form.Control.Feedback type="invalid">{formErrors.maxDimensions_height}</Form.Control.Feedback>
                  </Form.Group>
                </Col>
              </Row>
              {modalType === "edit" && (
                <Form.Group className="mb-3">
                  <Form.Label>Status</Form.Label>
                  <Form.Select
                    value={formData.status}
                    onChange={(e) => setFormData((prev) => ({ ...prev, status: e.target.value }))}
                  >
                    <option value="available">Available</option>
                    <option value="in_transit">In Transit</option>
                    <option value="maintenance">Maintenance</option>
                  </Form.Select>
                </Form.Group>
              )}
              <Form.Group className="mb-3">
                <Form.Label>Notes</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={3}
                  placeholder="Additional notes about the vehicle..."
                  value={formData.notes}
                  onChange={(e) => setFormData((prev) => ({ ...prev, notes: e.target.value }))}
                />
              </Form.Group>
            </Form>
          )}

          {modalType === "view" && selectedVehicle && (
            <div>
              <Row>
                <Col md={6}>
                  <Table borderless>
                    <tbody>
                      <tr>
                        <td>
                          <strong>License Plate:</strong>
                        </td>
                        <td>{selectedVehicle.licence_plate}</td>
                      </tr>
                      <tr>
                        <td>
                          <strong>Model:</strong>
                        </td>
                        <td>{selectedVehicle.vehicle_model}</td>
                      </tr>
                      <tr>
                        <td>
                          <strong>Capacity:</strong>
                        </td>
                        <td>{selectedVehicle.capacity} m³</td>
                      </tr>
                      <tr>
                        <td>
                          <strong>Max Weight:</strong>
                        </td>
                        <td>{selectedVehicle.max_weight} kg</td>
                      </tr>
                      <tr>
                        <td>
                          <strong>Max Dimensions:</strong>
                        </td>
                        <td>
                          {selectedVehicle.maxDimensions.length} m (L) x {selectedVehicle.maxDimensions.width} m (W) x{" "}
                          {selectedVehicle.maxDimensions.height} m (H)
                        </td>
                      </tr>
                      <tr>
                        <td>
                          <strong>Fuel Consumption:</strong>
                        </td>
                        <td>{selectedVehicle.avg_fuel_consumption} L/100km</td>
                      </tr>
                    </tbody>
                  </Table>
                </Col>
                <Col md={6}>
                  <Table borderless>
                    <tbody>
                      <tr>
                        <td>
                          <strong>Status:</strong>
                        </td>
                        <td>
                          <Badge bg={getStatusColor(selectedVehicle.status)} className="text-capitalize">
                            {selectedVehicle.status.replace("_", " ")}
                          </Badge>
                        </td>
                      </tr>
                      <tr>
                        <td>
                          <strong>Remaining Capacity:</strong>
                        </td>
                        <td>{selectedVehicle.remaining_capacity || 0} m³</td>
                      </tr>
                      <tr>
                        <td>
                          <strong>Owner:</strong>
                        </td>
                        <td>{selectedVehicle.owner?.full_name}</td>
                      </tr>
                      <tr>
                        <td>
                          <strong>Current Driver:</strong>
                        </td>
                        <td>
                          {selectedVehicle.currentDriver
                            ? selectedVehicle.currentDriver.user?.full_name
                            : "Not assigned"}
                        </td>
                      </tr>
                      <tr>
                        <td>
                          <strong>Active Orders:</strong>
                        </td>
                        <td>{selectedVehicle.orders?.length || 0}</td>
                      </tr>
                    </tbody>
                  </Table>
                </Col>
              </Row>
              {selectedVehicle.notes && (
                <div className="mt-3">
                  <strong>Notes:</strong>
                  <p className="mt-2">{selectedVehicle.notes}</p>
                </div>
              )}
            </div>
          )}

          {modalType === "assign" && (
            <div>
              <Form.Group className="mb-3">
                <Form.Label>Select Driver</Form.Label>
                <Form.Select value={selectedDriver} onChange={(e) => setSelectedDriver(e.target.value)} required>
                  <option value="">Choose a driver...</option>
                  {availableDrivers.map((driver) => (
                    <option key={driver._id} value={driver._id}>
                      {driver.user.full_name} - License: {driver.licence_no}
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>
              {availableDrivers.length === 0 && (
                <Alert variant="warning">No available drivers found. All drivers are currently assigned or have active orders.</Alert>
              )}
              {availableDrivers.length > 0 && (
                <div className="mt-3">
                  <h6>Available Drivers:</h6>
                  <div className="list-group">
                    {availableDrivers.slice(0, 3).map((driver) => (
                      <div key={driver._id} className="list-group-item d-flex align-items-center">
                        <div className="me-3">
                          {driver.user.profile_picture ? (
                            <img
                              src={driver.user.profile_picture || "/placeholder.svg"}
                              alt={driver.user.full_name}
                              className="rounded-circle"
                              width="40"
                              height="40"
                            />
                          ) : (
                            <div
                              className="bg-primary bg-opacity-10 rounded-circle d-flex align-items-center justify-content-center"
                              style={{ width: 40, height: 40 }}
                            >
                              <FiUser className="text-primary" />
                            </div>
                          )}
                        </div>
                        <div className="flex-grow-1">
                          <div className="fw-medium">{driver.user.full_name}</div>
                          <small className="text-muted">
                            License: {driver.licence_no} - {driver.user.phone_number}
                          </small>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {modalType === "unassign" && selectedVehicle && (
            <div>
              <p>
                Are you sure you want to unassign <strong>{selectedVehicle.currentDriver?.user?.full_name}</strong> from{" "}
                <strong>{selectedVehicle.licence_plate}</strong>?
              </p>
              <Alert variant="warning">
                <small>The driver will become available for assignment to other vehicles.</small>
              </Alert>
            </div>
          )}

          {modalType === "delete" && selectedVehicle && (
            <div>
              <Alert variant="danger">
                <Alert.Heading>Warning!</Alert.Heading>
                <p>
                  Are you sure you want to delete vehicle <strong>{selectedVehicle.licence_plate}</strong>? This action
                  cannot be undone.
                </p>
              </Alert>
              {(selectedVehicle.orders?.length > 0 || selectedVehicle.currentDriver) && (
                <Alert variant="warning">
                  <p className="mb-0">
                    This vehicle cannot be deleted because it has{" "}
                    {selectedVehicle.currentDriver && "an assigned driver"}
                    {selectedVehicle.currentDriver && selectedVehicle.orders?.length > 0 && " and "}
                    {selectedVehicle.orders?.length > 0 && `${selectedVehicle.orders.length} active orders`}.
                  </p>
                </Alert>
              )}
            </div>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowModal(false)}>
            Cancel
          </Button>
          {modalType === "create" && (
            <Button
              variant="primary"
              onClick={() => handleVehicleAction("create", null, formData)}
              disabled={actionLoading}
            >
              {actionLoading ? "Creating..." : "Create Vehicle"}
            </Button>
          )}
          {modalType === "edit" && (
            <Button
              variant="primary"
              onClick={() => handleVehicleAction("update", selectedVehicle._id, formData)}
              disabled={actionLoading}
            >
              {actionLoading ? "Updating..." : "Update Vehicle"}
            </Button>
          )}
          {modalType === "assign" && (
            <Button
              variant="success"
              onClick={() => handleVehicleAction("assign", selectedVehicle._id, { driverId: selectedDriver })}
              disabled={actionLoading || !selectedDriver}
            >
              {actionLoading ? "Assigning..." : "Assign Driver"}
            </Button>
          )}
          {modalType === "unassign" && (
            <Button
              variant="warning"
              onClick={() => handleVehicleAction("unassign", selectedVehicle._id)}
              disabled={actionLoading}
            >
              {actionLoading ? "Unassigning..." : "Unassign Driver"}
            </Button>
          )}
          {modalType === "delete" && (
            <Button
              variant="danger"
              onClick={() => handleVehicleAction("delete", selectedVehicle._id)}
              disabled={actionLoading || selectedVehicle.orders?.length > 0 || selectedVehicle.currentDriver}
            >
              {actionLoading ? "Deleting..." : "Delete Vehicle"}
            </Button>
          )}
        </Modal.Footer>
      </Modal>
    </motion.div>
  )
}

export default VehicleManagement