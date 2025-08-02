"use client"

import { Row, Col } from "react-bootstrap"
import { motion } from "framer-motion"
import { FiTruck } from "react-icons/fi"
import StatCard from "./StatCard"

const VehicleStats = ({ activeVehicles = 0 }) => {
  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
      <Row>
        <Col lg={12} className="mb-4">
          <StatCard
            title="Active Vehicles"
            value={activeVehicles}
            icon={FiTruck}
            color="primary"
            delay={0}
            subtitle="In transit"
          />
        </Col>
      </Row>
    </motion.div>
  )
}

export default VehicleStats