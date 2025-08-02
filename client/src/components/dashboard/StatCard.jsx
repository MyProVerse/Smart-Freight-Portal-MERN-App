"use client"

import { Card } from "react-bootstrap"
import { motion } from "framer-motion"

const StatCard = ({ title, value, icon: Icon, color = "primary", subtitle, delay = 0 }) => {
  const getColorClass = (color) => {
    const colorMap = {
      primary: "text-primary",
      success: "text-success",
      warning: "text-warning",
      danger: "text-danger",
      info: "text-info",
      secondary: "text-secondary",
    }
    return colorMap[color] || "text-primary"
  }

  const getBgClass = (color) => {
    const bgMap = {
      primary: "bg-primary",
      success: "bg-success",
      warning: "bg-warning",
      danger: "bg-danger",
      info: "bg-info",
      secondary: "bg-secondary",
    }
    return bgMap[color] || "bg-primary"
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay }}
      whileHover={{ y: -5 }}
    >
      <Card className="h-100 border-0 shadow-sm">
        <Card.Body className="d-flex align-items-center">
          <div className={`p-3 rounded-circle ${getBgClass(color)} bg-opacity-10 me-3`}>
            <Icon className={`${getColorClass(color)}`} size={24} />
          </div>
          <div className="flex-grow-1">
            <h6 className="text-muted mb-1 small">{title}</h6>
            <h3 className="mb-0 fw-bold">{typeof value === "number" ? value.toLocaleString() : value}</h3>
            {subtitle && <small className="text-muted">{subtitle}</small>}
          </div>
        </Card.Body>
      </Card>
    </motion.div>
  )
}

export default StatCard