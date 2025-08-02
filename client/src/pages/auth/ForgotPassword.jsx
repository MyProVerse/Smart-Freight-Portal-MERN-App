"use client"

import { useState } from "react"
import { Container, Row, Col, Card, Form, Button, Alert } from "react-bootstrap"
import { Link, useNavigate } from "react-router-dom"
import { motion } from "framer-motion"
import { FiLock, FiPhone } from "react-icons/fi"
import { useAuth } from "../../contexts/AuthContext"
import LoadingSpinner from "../../components/common/LoadingSpinner"

const ForgotPassword = () => {
  const [identifier, setIdentifier] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)

  const { sendResetOTP, loading, error, clearError } = useAuth()
  const navigate = useNavigate()

  const handleChange = (e) => {
    setIdentifier(e.target.value)
    if (error) clearError()
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setIsSubmitting(true)

    const result = await sendResetOTP(identifier)

    if (result.success) {
      navigate("/verify-reset-otp")
    }

    setIsSubmitting(false)
  }

  if (loading) {
    return <LoadingSpinner text="Sending reset OTP..." />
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
                    <h2>Forgot Password?</h2>
                    <p>Enter your phone number to receive a reset code</p>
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
                      <Form.Group className="mb-4">
                        <Form.Label>
                          <FiPhone className="me-2" />
                          Phone Number
                        </Form.Label>
                        <Form.Control
                          type="tel"
                          value={identifier}
                          onChange={handleChange}
                          placeholder="+923001234567"
                          required
                          disabled={isSubmitting}
                        />
                      </Form.Group>
                    </motion.div>

                    <motion.div
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.4 }}
                    >
                      <Button type="submit" variant="primary" size="lg" className="w-100 mb-3" disabled={isSubmitting}>
                        {isSubmitting ? (
                          <>
                            <div className="spinner-border spinner-border-sm me-2" />
                            Sending OTP...
                          </>
                        ) : (
                          "Send Reset OTP"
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

export default ForgotPassword
