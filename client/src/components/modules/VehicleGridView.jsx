"use client"

import { Row, Col, Button } from "react-bootstrap"
import { FiGrid, FiList, FiPlus } from "react-icons/fi"
import VehicleCard from "./VehicleCard"

const VehicleGridView = ({ vehicles, onAction, canManage, viewMode, setViewMode }) => {
  return (
    <>
      {/* View Toggle */}
      <div className="d-flex justify-content-between align-items-center mb-3">
        <div className="btn-group" role="group">
          <Button
            variant={viewMode === "grid" ? "primary" : "outline-primary"}
            size="sm"
            onClick={() => setViewMode("grid")}
          >
            <FiGrid className="me-1" />
            Grid
          </Button>
          <Button
            variant={viewMode === "list" ? "primary" : "outline-primary"}
            size="sm"
            onClick={() => setViewMode("list")}
          >
            <FiList className="me-1" />
            List
          </Button>
        </div>
        {canManage && (
          <Button variant="primary" onClick={() => onAction("create")}>
            <FiPlus className="me-1" />
            Add Vehicle
          </Button>
        )}
      </div>

      {/* Grid View */}
      {viewMode === "grid" && (
        <Row>
          {vehicles.map((vehicle, index) => (
            <Col key={vehicle._id} lg={4} md={6} className="mb-4">
              <VehicleCard vehicle={vehicle} onAction={onAction} canManage={canManage} index={index} />
            </Col>
          ))}
        </Row>
      )}
    </>
  )
}

export default VehicleGridView
