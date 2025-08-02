"use client"

import { Card, Row, Col } from "react-bootstrap"
import { motion } from "framer-motion"
import PropTypes from "prop-types"
import "./SkeletonLoader.css" // Assuming CSS file for skeleton styles

// SkeletonCard Component
export const SkeletonCard = ({ height = "200px" }) => (
  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="skeleton-card">
    <Card>
      <Card.Body>
        <div className="skeleton-line mb-3" style={{ width: "60%", height: "20px" }} />
        <div className="skeleton-line mb-2" style={{ width: "100%", height: "16px" }} />
        <div className="skeleton-line mb-2" style={{ width: "80%", height: "16px" }} />
        <div className="skeleton-line" style={{ width: "40%", height: "16px" }} />
      </Card.Body>
    </Card>
  </motion.div>
)

SkeletonCard.propTypes = {
  height: PropTypes.string,
}

// SkeletonTable Component
export const SkeletonTable = ({ rows = 5 }) => (
  <Card>
    <Card.Header>
      <div className="skeleton-line" style={{ width: "200px", height: "20px" }} />
    </Card.Header>
    <Card.Body className="p-0">
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="p-3 border-bottom">
          <Row>
            <Col md={3}>
              <div className="skeleton-line" style={{ width: "100%", height: "16px" }} />
            </Col>
            <Col md={3}>
              <div className="skeleton-line" style={{ width: "80%", height: "16px" }} />
            </Col>
            <Col md={3}>
              <div className="skeleton-line" style={{ width: "60%", height: "16px" }} />
            </Col>
            <Col md={3}>
              <div className="skeleton-line" style={{ width: "40%", height: "16px" }} />
            </Col>
          </Row>
        </div>
      ))}
    </Card.Body>
  </Card>
)

SkeletonTable.propTypes = {
  rows: PropTypes.number,
}

// SkeletonStats Component
export const SkeletonStats = () => (
  <Row>
    {Array.from({ length: 4 }).map((_, index) => (
      <Col key={index} md={6} lg={3} className="mb-3">
        <Card>
          <Card.Body className="d-flex align-items-center">
            <div className="skeleton-circle me-3" style={{ width: "48px", height: "48px" }} />
            <div className="flex-grow-1">
              <div className="skeleton-line mb-2" style={{ width: "60%", height: "14px" }} />
              <div className="skeleton-line" style={{ width: "40%", height: "24px" }} />
            </div>
          </Card.Body>
        </Card>
      </Col>
    ))}
  </Row>
)

// SkeletonChart Component
export const SkeletonChart = ({ height = "300px" }) => (
  <Card>
    <Card.Header>
      <div className="skeleton-line" style={{ width: "150px", height: "20px" }} />
    </Card.Header>
    <Card.Body>
      <div className="skeleton-chart" style={{ width: "100%", height }} />
    </Card.Body>
  </Card>
)

SkeletonChart.propTypes = {
  height: PropTypes.string,
}

// SkeletonProfile Component (New)
export const SkeletonProfile = () => (
  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="skeleton-card">
    <Row>
      <Col lg={4}>
        <Card className="mb-4">
          <Card.Body className="text-center">
            <div className="skeleton-circle mb-3 mx-auto" style={{ width: "120px", height: "120px" }} />
            <div className="skeleton-line mb-2" style={{ width: "60%", height: "20px" }} />
            <div className="skeleton-line mb-2" style={{ width: "40%", height: "16px" }} />
            <div className="skeleton-line mb-3" style={{ width: "80%", height: "16px" }} />
            <div className="skeleton-line" style={{ width: "50%", height: "32px" }} />
          </Card.Body>
        </Card>
      </Col>
      <Col lg={8}>
        <Card className="mb-4">
          <Card.Header>
            <div className="skeleton-line" style={{ width: "150px", height: "20px" }} />
          </Card.Header>
          <Card.Body>
            <div className="skeleton-line mb-2" style={{ width: "100%", height: "16px" }} />
            <div className="skeleton-line mb-2" style={{ width: "80%", height: "16px" }} />
            <div className="skeleton-line" style={{ width: "60%", height: "16px" }} />
          </Card.Body>
        </Card>
        <Card>
          <Card.Header>
            <div className="skeleton-line" style={{ width: "150px", height: "20px" }} />
          </Card.Header>
          <Card.Body>
            <div className="skeleton-line mb-2" style={{ width: "100%", height: "16px" }} />
            <div className="skeleton-line mb-2" style={{ width: "80%", height: "16px" }} />
            <div className="skeleton-line" style={{ width: "60%", height: "16px" }} />
          </Card.Body>
        </Card>
      </Col>
    </Row>
  </motion.div>
)

// Unified SkeletonLoader Component
const SkeletonLoader = ({ type, ...props }) => {
  switch (type) {
    case "card":
      return <SkeletonCard {...props} />
    case "table":
      return <SkeletonTable {...props} />
    case "stats":
      return <SkeletonStats {...props} />
    case "chart":
      return <SkeletonChart {...props} />
    case "profile":
      return <SkeletonProfile {...props} />
    default:
      return (
        <div className="text-center text-muted">
          Invalid skeleton type: {type}
        </div>
      )
  }
}

SkeletonLoader.propTypes = {
  type: PropTypes.oneOf(["card", "table", "stats", "chart", "profile"]).isRequired,
  height: PropTypes.string,
  rows: PropTypes.number,
}

export default SkeletonLoader