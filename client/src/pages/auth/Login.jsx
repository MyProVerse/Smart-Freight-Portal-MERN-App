"use client"

import { useState } from "react"
import { Container, Row, Col, Card, Form, Button, Alert } from "react-bootstrap"
import { Link, useNavigate } from "react-router-dom"
import { motion } from "framer-motion"
import { FiMail, FiLock, FiEye, FiEyeOff, FiTruck } from "react-icons/fi"
import { useAuth } from "../../contexts/AuthContext"
import LoadingSpinner from "../../components/common/LoadingSpinner"

const Login = () => {
  const [formData, setFormData] = useState({
    identifier: "",
    password: "",
  })
  const [showPassword, setShowPassword] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const { login, loading, error, clearError } = useAuth()
  const navigate = useNavigate()

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }))
    if (error) clearError()
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setIsSubmitting(true)

    const result = await login(formData.identifier, formData.password)

    if (result.success) {
      navigate("/dashboard")
    }

    setIsSubmitting(false)
  }

  if (loading) {
    return <LoadingSpinner text="Signing you in..." />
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
                      <FiTruck size={48} className="text-primary" />
                    </motion.div>
                    <h2>Welcome Back</h2>
                    <p>Sign in to your Smart Freight Portal account</p>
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
                          <FiMail className="me-2" />
                          Email or Phone Number
                        </Form.Label>
                        <Form.Control
                          type="text"
                          name="identifier"
                          value={formData.identifier}
                          onChange={handleChange}
                          placeholder="Enter your email or phone number"
                          required
                          disabled={isSubmitting}
                        />
                      </Form.Group>
                    </motion.div>

                    <motion.div
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.4 }}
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

                    <motion.div
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.5 }}
                    >
                      <div className="d-flex justify-content-between align-items-center mb-3">
                        <Link to="/forgot-password" className="text-decoration-none">
                          Forgot Password?
                        </Link>
                      </div>

                      <Button type="submit" variant="primary" size="lg" className="w-100 mb-3" disabled={isSubmitting}>
                        {isSubmitting ? (
                          <>
                            <div className="spinner-border spinner-border-sm me-2" />
                            Signing In...
                          </>
                        ) : (
                          "Sign In"
                        )}
                      </Button>

                      <div className="text-center">
                        <span className="text-muted">Don't have an account? </span>
                        <Link to="/register" className="text-decoration-none fw-bold">
                          Sign Up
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

export default Login
