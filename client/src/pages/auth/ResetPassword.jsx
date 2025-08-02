"use client"

import { useState, useEffect } from "react"
import { Container, Row, Col, Card, Form, Button, Alert } from "react-bootstrap"
import { Link, useNavigate } from "react-router-dom"
import { motion } from "framer-motion"
import { FiLock, FiEye, FiEyeOff, FiCheck } from "react-icons/fi"
import { useAuth } from "../../contexts/AuthContext"
import LoadingSpinner from "../../components/common/LoadingSpinner"

const ResetPassword = () => {
  const [formData, setFormData] = useState({
    password: "",
    confirmPassword: "",
  })
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [passwordMatch, setPasswordMatch] = useState(true)

  const { resetPassword, resetData, loading, error, clearError } = useAuth()
  const navigate = useNavigate()

  // Redirect if no reset data
  useEffect(() => {
    if (!resetData) {
      navigate("/forgot-password")
    }
  }, [resetData, navigate])

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }))

    // Check password match
    if (name === "confirmPassword") {
      setPasswordMatch(value === formData.password)
    } else if (name === "password") {
      setPasswordMatch(value === formData.confirmPassword)
    }

    if (error) clearError()
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    if (formData.password !== formData.confirmPassword) {
      setPasswordMatch(false)
      return
    }

    setIsSubmitting(true)

    const result = await resetPassword(formData.password)

    if (result.success) {
      navigate("/login")
    }

    setIsSubmitting(false)
  }

  if (loading) {
    return <LoadingSpinner text="Resetting password..." />
  }

  if (!resetData) {
    return null
  }

  return (
    <div className="auth-container">
      <Container>
        <Row className="justify-content-center">
          <Col md={6} lg={5}>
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
                      <FiLock size={48} className="text-primary" />
                    </motion.div>
                    <h2>Reset Password</h2>
                    <p>Enter your new password</p>
                  </div>

                  {error && (
                    <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}>
                      <Alert variant="danger" className="mb-3">
                        {error}
                      </Alert>
                    </motion.div>
                  )}

                  <Form onSubmit={handleSubmit}>
                    <motion.div
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.3 }}
                    >
                      <Form.Group className="mb-3">
                        <Form.Label>
                          <FiLock className="me-2" />
                          New Password
                        </Form.Label>
                        <div className="position-relative">
                          <Form.Control
                            type={showPassword ? "text" : "password"}
                            name="password"
                            value={formData.password}
                            onChange={handleChange}
                            placeholder="Enter your new password"
                            required
                            disabled={isSubmitting}
                            minLength={8}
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

                    <motion.div
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.4 }}
                    >
                      <Form.Group className="mb-4">
                        <Form.Label>
                          <FiCheck className="me-2" />
                          Confirm Password
                        </Form.Label>
                        <div className="position-relative">
                          <Form.Control
                            type={showConfirmPassword ? "text" : "password"}
                            name="confirmPassword"
                            value={formData.confirmPassword}
                            onChange={handleChange}
                            placeholder="Confirm your new password"
                            required
                            disabled={isSubmitting}
                            isInvalid={!passwordMatch && formData.confirmPassword}
                            isValid={passwordMatch && formData.confirmPassword && formData.password}
                          />
                          <Button
                            variant="link"
                            className="position-absolute end-0 top-50 translate-middle-y border-0 bg-transparent"
                            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                            disabled={isSubmitting}
                          >
                            {showConfirmPassword ? <FiEyeOff /> : <FiEye />}
                          </Button>
                          <Form.Control.Feedback type="invalid">Passwords do not match</Form.Control.Feedback>
                        </div>
                      </Form.Group>
                    </motion.div>

                    <motion.div
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.5 }}
                    >
                      <Button
                        type="submit"
                        variant="primary"
                        size="lg"
                        className="w-100 mb-3"
                        disabled={isSubmitting || !passwordMatch}
                      >
                        {isSubmitting ? (
                          <>
                            <div className="spinner-border spinner-border-sm me-2" />
                            Resetting Password...
                          </>
                        ) : (
                          "Reset Password"
                        )}
                      </Button>

                      <div className="text-center">
                        <Link to="/login" className="text-decoration-none">
                          ← Back to Login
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

export default ResetPassword
