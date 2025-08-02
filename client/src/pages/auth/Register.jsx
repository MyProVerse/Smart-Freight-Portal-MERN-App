"use client"

import { useState } from "react"
import { Container, Row, Col, Card, Form, Button, Alert } from "react-bootstrap"
import { Link, useNavigate } from "react-router-dom"
import { motion } from "framer-motion"
import {
  FiUser,
  FiMail,
  FiPhone,
  FiLock,
  FiEye,
  FiEyeOff,
  FiTruck,
  FiPackage,
  FiUsers,
  FiShoppingCart,
  FiFileText,
  FiSquare,
} from "react-icons/fi"
import { useAuth } from "../../contexts/AuthContext"
import LoadingSpinner from "../../components/common/LoadingSpinner"

const Register = () => {
  const [formData, setFormData] = useState({
    full_name: "",
    email: "",
    phone_number: "",
    password: "",
    role: "",
    ntn: "",
    licence_no: "",
    vehicle: {
      licence_plate: "",
      vehicle_model: "",
      capacity: "",
      max_weight: "",
      avg_fuel_consumption: "",
      notes: "",
      maxDimensions: {
        length: "",
        width: "",
        height: "",
      },
    },
    referralCode: "",
  })
  const [showPassword, setShowPassword] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [formErrors, setFormErrors] = useState({})

  const { sendRegistrationOTP, loading, error, clearError } = useAuth()
  const navigate = useNavigate()

  const roles = [
    { value: "shipper", label: "Shipper", icon: FiPackage, description: "Send packages" },
    { value: "carrier", label: "Carrier", icon: FiTruck, description: "Transport goods" },
    { value: "driver", label: "Driver", icon: FiUser, description: "Drive vehicles" },
    { value: "customer", label: "Customer", icon: FiShoppingCart, description: "Receive packages" },
  ]

  const getFriendlyErrorMessage = (errorMessage) => {
    if (!errorMessage) return "An error occurred. Please try again."
    if (errorMessage.includes("vehicle.capacity")) {
      return "Please enter a valid vehicle capacity (must be a positive integer)."
    }
    if (errorMessage.includes("vehicle.max_weight")) {
      return "Please enter a valid vehicle max weight (must be a positive number)."
    }
    if (errorMessage.includes("vehicle.avg_fuel_consumption")) {
      return "Please enter a valid vehicle fuel consumption (must be a positive number)."
    }
    if (errorMessage.includes("vehicle.maxDimensions.length")) {
      return "Please enter a valid vehicle length (must be a positive number)."
    }
    if (errorMessage.includes("vehicle.maxDimensions.width")) {
      return "Please enter a valid vehicle width (must be a positive number)."
    }
    if (errorMessage.includes("vehicle.maxDimensions.height")) {
      return "Please enter a valid vehicle height (must be a positive number)."
    }
    if (errorMessage.includes("ntn")) {
      return "Please enter a valid NTN number (e.g., 1234567-8)."
    }
    if (errorMessage.includes("licence_no")) {
      return "Please enter a valid license number."
    }
    if (errorMessage.includes("phone_number")) {
      return "Please enter a valid phone number in the format +923001234567."
    }
    if (errorMessage.includes("email")) {
      return "Please enter a valid email address."
    }
    if (errorMessage.includes("password")) {
      return "Password must be at least 8 characters long."
    }
    if (errorMessage.includes("User already exists")) {
      return "An account with this email or phone number already exists."
    }
    if (errorMessage.includes("NTN is already in use")) {
      return "This NTN number is already registered."
    }
    if (errorMessage.includes("Licence number is already in use")) {
      return "This license number is already registered."
    }
    if (errorMessage.includes("Licence plate is already in use")) {
      return "This vehicle license plate is already registered."
    }
    if (errorMessage.includes("Too many OTP attempts")) {
      return "Too many OTP attempts. Please wait before trying again."
    }
    return errorMessage
  }

  const validateVehicleFields = (vehicleData) => {
    const errors = {}
    const numericFields = [
      { key: "capacity", label: "Capacity", integer: true },
      { key: "max_weight", label: "Max Weight" },
      { key: "avg_fuel_consumption", label: "Fuel Consumption" },
    ]
    const dimensionFields = [
      { key: "length", label: "Length" },
      { key: "width", label: "Width" },
      { key: "height", label: "Height" },
    ]

    numericFields.forEach(({ key, label, integer }) => {
      const value = vehicleData[key]
      if (value === "" || value == null) {
        errors[key] = `${label} is required`
      } else if (isNaN(value) || Number.parseFloat(value) <= 0) {
        errors[key] = `${label} must be a positive number`
      } else if (integer && !Number.isInteger(Number.parseFloat(value))) {
        errors[key] = `${label} must be an integer`
      }
    })

    dimensionFields.forEach(({ key, label }) => {
      const value = vehicleData.maxDimensions[key]
      if (value === "" || value == null) {
        errors[`maxDimensions.${key}`] = `${label} is required`
      } else if (isNaN(value) || Number.parseFloat(value) <= 0) {
        errors[`maxDimensions.${key}`] = `${label} must be a positive number`
      }
    })

    if (!vehicleData.licence_plate) {
      errors.licence_plate = "License plate is required"
    }
    if (!vehicleData.vehicle_model) {
      errors.vehicle_model = "Vehicle model is required"
    }

    return errors
  }

  const handleChange = (e) => {
    const { name, value } = e.target

    if (name.startsWith("vehicle.maxDimensions.")) {
      const dimensionField = name.split(".")[2]
      setFormData((prev) => ({
        ...prev,
        vehicle: {
          ...prev.vehicle,
          maxDimensions: {
            ...prev.vehicle.maxDimensions,
            [dimensionField]: value,
          },
        },
      }))
    } else if (name.startsWith("vehicle.")) {
      const vehicleField = name.split(".")[1]
      setFormData((prev) => ({
        ...prev,
        vehicle: {
          ...prev.vehicle,
          [vehicleField]: value,
        },
      }))
    } else {
      setFormData((prev) => ({
        ...prev,
        [name]: value,
      }))
    }

    setFormErrors((prev) => ({
      ...prev,
      [name]: undefined,
    }))

    if (error) clearError()
  }

  const handleRoleSelect = (role) => {
    setFormData((prev) => ({
      ...prev,
      role,
      ntn: "",
      licence_no: "",
      vehicle: {
        licence_plate: "",
        vehicle_model: "",
        capacity: "",
        max_weight: "",
        avg_fuel_consumption: "",
        notes: "",
        maxDimensions: {
          length: "",
          width: "",
          height: "",
        },
      },
    }))
    setFormErrors({})
    if (error) clearError()
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    if (formData.role === "carrier") {
      const vehicleErrors = validateVehicleFields(formData.vehicle)
      if (Object.keys(vehicleErrors).length > 0) {
        setFormErrors(vehicleErrors)
        return
      }
    }

    setIsSubmitting(true)

    const submitData = {
      full_name: formData.full_name,
      email: formData.email,
      phone_number: formData.phone_number,
      password: formData.password,
      role: formData.role,
    }

    if (formData.role === "shipper" || formData.role === "carrier") {
      submitData.ntn = formData.ntn
    }

    if (formData.role === "driver") {
      submitData.licence_no = formData.licence_no
    }

    if (formData.role === "carrier") {
      submitData.vehicle = {
        licence_plate: formData.vehicle.licence_plate,
        vehicle_model: formData.vehicle.vehicle_model,
        capacity: Number(formData.vehicle.capacity),
        max_weight: Number(formData.vehicle.max_weight),
        avg_fuel_consumption: Number(formData.vehicle.avg_fuel_consumption),
        notes: formData.vehicle.notes || undefined,
        maxDimensions: {
          length: Number(formData.vehicle.maxDimensions.length),
          width: Number(formData.vehicle.maxDimensions.width),
          height: Number(formData.vehicle.maxDimensions.height),
        },
      }
    }

    if (formData.referralCode) {
      submitData.referralCode = formData.referralCode
    }

    const result = await sendRegistrationOTP(submitData)

    if (result.success) {
      navigate("/verify-otp")
    }

    setIsSubmitting(false)
  }

  if (loading) {
    return <LoadingSpinner text="Sending OTP..." />
  }

  return (
    <div className="auth-container">
      <Container>
        <Row className="justify-content-center">
          <Col md={8} lg={6}>
            <motion.div initial={{ opacity: 0, y: 50 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
              <Card className="auth-card">
                <Card.Body className="p-4">
                  <div className="auth-header">
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ delay: 0.2, type: "spring" }}
                      className="mb-3"
                    >
                      <FiTruck size={48} className="text-primary" />
                    </motion.div>
                    <h2>Create Account</h2>
                    <p>Join Smart Freight Portal today</p>
                  </div>

                  {error && (
                    <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}>
                      <Alert variant="danger" className="mb-3">
                        {getFriendlyErrorMessage(error)}
                      </Alert>
                    </motion.div>
                  )}

                  <Form onSubmit={handleSubmit}>
                    <motion.div
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.3 }}
                    >
                      <Form.Group className="mb-4">
                        <Form.Label className="fw-bold">Select Your Role</Form.Label>
                        <div className="role-selector">
                          {roles.map((role, index) => (
                            <motion.div
                              key={role.value}
                              initial={{ opacity: 0, scale: 0.8 }}
                              animate={{ opacity: 1, scale: 1 }}
                              transition={{ delay: 0.4 + index * 0.1 }}
                              className={`role-card ${formData.role === role.value ? "active" : ""}`}
                              onClick={() => handleRoleSelect(role.value)}
                            >
                              <role.icon className="role-icon" />
                              <div className="fw-bold">{role.label}</div>
                              <small>{role.description}</small>
                            </motion.div>
                          ))}
                        </div>
                      </Form.Group>
                    </motion.div>

                    <Row>
                      <Col md={6}>
                        <motion.div
                          initial={{ opacity: 0, x: -20 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: 0.5 }}
                        >
                          <Form.Group className="mb-3">
                            <Form.Label>
                              <FiUser className="me-2" />
                              Full Name
                            </Form.Label>
                            <Form.Control
                              type="text"
                              name="full_name"
                              value={formData.full_name}
                              onChange={handleChange}
                              placeholder="Enter your full name"
                              required
                              disabled={isSubmitting}
                            />
                          </Form.Group>
                        </motion.div>
                      </Col>
                      <Col md={6}>
                        <motion.div
                          initial={{ opacity: 0, x: 20 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: 0.6 }}
                        >
                          <Form.Group className="mb-3">
                            <Form.Label>
                              <FiMail className="me-2" />
                              Email Address
                            </Form.Label>
                            <Form.Control
                              type="email"
                              name="email"
                              value={formData.email}
                              onChange={handleChange}
                              placeholder="Enter your email"
                              required
                              disabled={isSubmitting}
                            />
                          </Form.Group>
                        </motion.div>
                      </Col>
                    </Row>

                    <Row>
                      <Col md={6}>
                        <motion.div
                          initial={{ opacity: 0, x: -20 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: 0.7 }}
                        >
                          <Form.Group className="mb-3">
                            <Form.Label>
                              <FiPhone className="me-2" />
                              Phone Number
                            </Form.Label>
                            <Form.Control
                              type="tel"
                              name="phone_number"
                              value={formData.phone_number}
                              onChange={handleChange}
                              placeholder="+923001234567"
                              required
                              disabled={isSubmitting}
                            />
                          </Form.Group>
                        </motion.div>
                      </Col>
                      <Col md={6}>
                        <motion.div
                          initial={{ opacity: 0, x: 20 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: 0.8 }}
                        >
                          <Form.Group className="mb-3">
                            <Form.Label>
                              <FiLock className="me-2" />
                              Password
                            </Form.Label>
                            <div className="position-relative">
                              <Form.Control
                                type={showPassword ? "text" : "password"}
                                name="password"
                                value={formData.password}
                                onChange={handleChange}
                                placeholder="Enter your password"
                                required
                                disabled={isSubmitting}
                              />
                              <Button
                                variant="link"
                                className="position-absolute end-0 top-50 translate-middle-y border-0 bg-transparent"
                                onClick={() => setShowPassword(!showPassword)}
                                disabled={isSubmitting}
                              >
                                {showPassword ? <FiEyeOff /> : <FiEye />}
                              </Button>
                            </div>
                          </Form.Group>
                        </motion.div>
                      </Col>
                    </Row>

                    {(formData.role === "shipper" || formData.role === "carrier") && (
                      <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.9 }}
                      >
                        <Form.Group className="mb-3">
                          <Form.Label>
                            <FiFileText className="me-2" />
                            NTN Number
                          </Form.Label>
                          <Form.Control
                            type="text"
                            name="ntn"
                            value={formData.ntn}
                            onChange={handleChange}
                            placeholder="1234567-8"
                            required
                            disabled={isSubmitting}
                          />
                        </Form.Group>
                      </motion.div>
                    )}

                    {formData.role === "driver" && (
                      <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.9 }}
                      >
                        <Form.Group className="mb-3">
                          <Form.Label>
                            <FiFileText className="me-2" />
                            License Number
                          </Form.Label>
                          <Form.Control
                            type="text"
                            name="licence_no"
                            value={formData.licence_no}
                            onChange={handleChange}
                            placeholder="Enter your license number"
                            required
                            disabled={isSubmitting}
                          />
                        </Form.Group>
                      </motion.div>
                    )}

                    {formData.role === "carrier" && (
                      <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 1.0 }}
                      >
                        <Card className="mb-3">
                          <Card.Header>
                            <h6 className="mb-0">
                              <FiTruck className="me-2" />
                              Vehicle Information
                            </h6>
                          </Card.Header>
                          <Card.Body>
                            <Row>
                              <Col md={6}>
                                <Form.Group className="mb-3">
                                  <Form.Label>License Plate</Form.Label>
                                  <Form.Control
                                    type="text"
                                    name="vehicle.licence_plate"
                                    value={formData.vehicle.licence_plate}
                                    onChange={handleChange}
                                    placeholder="ABC-123"
                                    required
                                    disabled={isSubmitting}
                                    isInvalid={!!formErrors.licence_plate}
                                  />
                                  <Form.Control.Feedback type="invalid">
                                    {formErrors.licence_plate}
                                  </Form.Control.Feedback>
                                </Form.Group>
                              </Col>
                              <Col md={6}>
                                <Form.Group className="mb-3">
                                  <Form.Label>Vehicle Model</Form.Label>
                                  <Form.Control
                                    type="text"
                                    name="vehicle.vehicle_model"
                                    value={formData.vehicle.vehicle_model}
                                    onChange={handleChange}
                                    placeholder="Toyota Hiace"
                                    required
                                    disabled={isSubmitting}
                                    isInvalid={!!formErrors.vehicle_model}
                                  />
                                  <Form.Control.Feedback type="invalid">
                                    {formErrors.vehicle_model}
                                  </Form.Control.Feedback>
                                </Form.Group>
                              </Col>
                            </Row>
                            <Row>
                              <Col md={4}>
                                <Form.Group className="mb-3">
                                  <Form.Label>Capacity (Units)</Form.Label>
                                  <Form.Control
                                    type="number"
                                    name="vehicle.capacity"
                                    value={formData.vehicle.capacity}
                                    onChange={handleChange}
                                    placeholder="10"
                                    required
                                    disabled={isSubmitting}
                                    isInvalid={!!formErrors.capacity}
                                  />
                                  <Form.Control.Feedback type="invalid">
                                    {formErrors.capacity}
                                  </Form.Control.Feedback>
                                </Form.Group>
                              </Col>
                              <Col md={4}>
                                <Form.Group className="mb-3">
                                  <Form.Label>Max Weight (kg)</Form.Label>
                                  <Form.Control
                                    type="number"
                                    step="0.1"
                                    name="vehicle.max_weight"
                                    value={formData.vehicle.max_weight}
                                    onChange={handleChange}
                                    placeholder="1000"
                                    required
                                    disabled={isSubmitting}
                                    isInvalid={!!formErrors.max_weight}
                                  />
                                  <Form.Control.Feedback type="invalid">
                                    {formErrors.max_weight}
                                  </Form.Control.Feedback>
                                </Form.Group>
                              </Col>
                              <Col md={4}>
                                <Form.Group className="mb-3">
                                  <Form.Label>Fuel Consumption (L/100km)</Form.Label>
                                  <Form.Control
                                    type="number"
                                    step="0.1"
                                    name="vehicle.avg_fuel_consumption"
                                    value={formData.vehicle.avg_fuel_consumption}
                                    onChange={handleChange}
                                    placeholder="12.5"
                                    required
                                    disabled={isSubmitting}
                                    isInvalid={!!formErrors.avg_fuel_consumption}
                                  />
                                  <Form.Control.Feedback type="invalid">
                                    {formErrors.avg_fuel_consumption}
                                  </Form.Control.Feedback>
                                </Form.Group>
                              </Col>
                            </Row>
                            <Row>
                              <Col md={4}>
                                <Form.Group className="mb-3">
                                  <Form.Label>
                                    <FiSquare className="me-2" />
                                    Length (m)
                                  </Form.Label>
                                  <Form.Control
                                    type="number"
                                    step="0.1"
                                    name="vehicle.maxDimensions.length"
                                    value={formData.vehicle.maxDimensions.length}
                                    onChange={handleChange}
                                    placeholder="5.0"
                                    required
                                    disabled={isSubmitting}
                                    isInvalid={!!formErrors["maxDimensions.length"]}
                                  />
                                  <Form.Control.Feedback type="invalid">
                                    {formErrors["maxDimensions.length"]}
                                  </Form.Control.Feedback>
                                </Form.Group>
                              </Col>
                              <Col md={4}>
                                <Form.Group className="mb-3">
                                  <Form.Label>
                                    <FiSquare className="me-2" />
                                    Width (m)
                                  </Form.Label>
                                  <Form.Control
                                    type="number"
                                    step="0.1"
                                    name="vehicle.maxDimensions.width"
                                    value={formData.vehicle.maxDimensions.width}
                                    onChange={handleChange}
                                    placeholder="2.0"
                                    required
                                    disabled={isSubmitting}
                                    isInvalid={!!formErrors["maxDimensions.width"]}
                                  />
                                  <Form.Control.Feedback type="invalid">
                                    {formErrors["maxDimensions.width"]}
                                  </Form.Control.Feedback>
                                </Form.Group>
                              </Col>
                              <Col md={4}>
                                <Form.Group className="mb-3">
                                  <Form.Label>
                                    <FiSquare className="me-2" />
                                    Height (m)
                                  </Form.Label>
                                  <Form.Control
                                    type="number"
                                    step="0.1"
                                    name="vehicle.maxDimensions.height"
                                    value={formData.vehicle.maxDimensions.height}
                                    onChange={handleChange}
                                    placeholder="2.5"
                                    required
                                    disabled={isSubmitting}
                                    isInvalid={!!formErrors["maxDimensions.height"]}
                                  />
                                  <Form.Control.Feedback type="invalid">
                                    {formErrors["maxDimensions.height"]}
                                  </Form.Control.Feedback>
                                </Form.Group>
                              </Col>
                            </Row>
                            <Form.Group className="mb-0">
                              <Form.Label>Notes (Optional)</Form.Label>
                              <Form.Control
                                as="textarea"
                                rows={2}
                                name="vehicle.notes"
                                value={formData.vehicle.notes}
                                onChange={handleChange}
                                placeholder="Additional vehicle information..."
                                disabled={isSubmitting}
                              />
                            </Form.Group>
                          </Card.Body>
                        </Card>
                      </motion.div>
                    )}

                    <motion.div
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 1.1 }}
                    >
                      <Form.Group className="mb-4">
                        <Form.Label>
                          <FiUsers className="me-2" />
                          Referral Code (Optional)
                        </Form.Label>
                        <Form.Control
                          type="text"
                          name="referralCode"
                          value={formData.referralCode}
                          onChange={handleChange}
                          placeholder="Enter referral code"
                          disabled={isSubmitting}
                        />
                      </Form.Group>
                    </motion.div>

                    <motion.div
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 1.2 }}
                    >
                      <Button
                        type="submit"
                        variant="primary"
                        size="lg"
                        className="w-100 mb-3"
                        disabled={isSubmitting || !formData.role}
                      >
                        {isSubmitting ? (
                          <>
                            <div className="spinner-border spinner-border-sm me-2" />
                            Sending OTP...
                          </>
                        ) : (
                          "Send OTP"
                        )}
                      </Button>

                      <div className="text-center">
                        <span className="text-muted">Already have an account? </span>
                        <Link to="/login" className="text-decoration-none fw-bold">
                          Sign In
                        </Link>
                      </div>
                    </motion.div>
                  </Form>
                </Card.Body>
              </Card>
            </motion.div>
          </Col>
        </Row>
      </Container>
    </div>
  )
}

export default Register