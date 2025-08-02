"use client"

import { useState, useEffect } from "react"
import { Container, Row, Col, Card, Button, Alert } from "react-bootstrap"
import { Link, useNavigate } from "react-router-dom"
import { motion } from "framer-motion"
import { FiShield, FiRefreshCw } from "react-icons/fi"
import { useAuth } from "../../contexts/AuthContext"
import OTPInput from "../../components/common/OTPInput"
import LoadingSpinner from "../../components/common/LoadingSpinner"

const VerifyOTP = () => {
  const [otp, setOtp] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [resendCooldown, setResendCooldown] = useState(0)

  const { verifyRegistrationOTP, sendRegistrationOTP, registrationData, loading, error, clearError } = useAuth()
  const navigate = useNavigate()

  // Redirect if no registration data
  useEffect(() => {
    if (!registrationData) {
      navigate("/register")
    }
  }, [registrationData, navigate])

  // Resend cooldown timer
  useEffect(() => {
    if (resendCooldown > 0) {
      const timer = setTimeout(() => {
        setResendCooldown(resendCooldown - 1)
      }, 1000)
      return () => clearTimeout(timer)
    }
  }, [resendCooldown])

  const handleOTPComplete = async (otpValue) => {
    setOtp(otpValue)
    if (otpValue.length === 6) {
      await handleSubmit(otpValue)
    }
  }

  const handleSubmit = async (otpValue = otp) => {
    if (!registrationData?.phone_number) return

    setIsSubmitting(true)

    const result = await verifyRegistrationOTP(registrationData.phone_number, otpValue)

    if (result.success) {
      navigate("/dashboard")
    }

    setIsSubmitting(false)
  }

  const handleResendOTP = async () => {
    if (!registrationData || resendCooldown > 0) return

    const result = await sendRegistrationOTP(registrationData)

    if (result.success) {
      setResendCooldown(60) // 60 seconds cooldown
      setOtp("")
    }
  }

  if (loading) {
    return <LoadingSpinner text="Verifying OTP..." />
  }

  if (!registrationData) {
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
                      <FiShield size={48} className="text-primary" />
                    </motion.div>
                    <h2>Verify Your Phone</h2>
                    <p>
                      We've sent a 6-digit code to
                      <br />
                      <strong>{registrationData.phone_number}</strong>
                    </p>
                  </div>

                  {error && (
                    <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}>
                      <Alert variant="danger" className="mb-3">
                        {error}
                      </Alert>
                    </motion.div>
                  )}

                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.3 }}
                  >
                    <OTPInput length={6} onComplete={handleOTPComplete} disabled={isSubmitting} />
                  </motion.div>

                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.4 }}
                    className="text-center mt-4"
                  >
                    <Button
                      variant="outline-primary"
                      onClick={handleResendOTP}
                      disabled={resendCooldown > 0 || isSubmitting}
                      className="mb-3"
                    >
                      <FiRefreshCw className="me-2" />
                      {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend OTP"}
                    </Button>

                    <div>
                      <Link to="/register" className="text-decoration-none">
                        ← Back to Registration
                      </Link>
                    </div>
                  </motion.div>
                </Card.Body>
              </Card>
            </motion.div>
          </Col>
        </Row>
      </Container>
    </div>
  )
}

export default VerifyOTP
