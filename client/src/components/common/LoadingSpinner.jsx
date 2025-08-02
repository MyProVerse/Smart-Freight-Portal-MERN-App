"use client"
import { Container, Row, Col } from "react-bootstrap"
import { motion } from "framer-motion"

const LoadingSpinner = ({ size = "large", text = "Loading..." }) => {
  const spinnerSize = size === "small" ? "1.5rem" : size === "medium" ? "2rem" : "3rem"

  return (
    <Container fluid className="d-flex align-items-center justify-content-center min-vh-100">
      <Row>
        <Col className="text-center">
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 1, repeat: Number.POSITIVE_INFINITY, ease: "linear" }}
            className="spinner-custom mx-auto mb-3"
            style={{ width: spinnerSize, height: spinnerSize }}
          />
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.2 }}
            className="text-muted"
          >
            {text}
          </motion.p>
        </Col>
      </Row>
    </Container>
  )
}

export default LoadingSpinner
