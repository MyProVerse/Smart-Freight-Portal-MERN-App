"use client"

import { useEffect, useState } from "react"
import { Container, Row, Col, Alert, Button, Nav, Tab } from "react-bootstrap"
import { motion } from "framer-motion"
import {
  FiRefreshCw,
  FiClock,
  FiHome,
  FiUsers,
  FiGift,
  FiBell,
  FiTruck,
  FiUserCheck,
  FiPackage,
} from "react-icons/fi"
import { formatDistanceToNow } from "date-fns"
import { useAuth } from "../contexts/AuthContext"
import { useDashboard } from "../contexts/DashboardContext"
import LoadingSpinner from "../components/common/LoadingSpinner"
import AdminDashboard from "../components/dashboard/AdminDashboard"
import ShipperDashboard from "../components/dashboard/ShipperDashboard"
import CarrierDashboard from "../components/dashboard/CarrierDashboard"
import DriverDashboard from "../components/dashboard/DriverDashboard"
import CustomerDashboard from "../components/dashboard/CustomerDashboard"
import UserManagement from "../components/modules/UserManagement"
import ReferralManagement from "../components/modules/ReferralManagement"
import NotificationManagement from "../components/modules/NotificationManagement"
import VehicleManagement from "../components/modules/VehicleManagement"
import DriverManagement from "../components/modules/DriverManagement"
import DriverProfile from "../components/modules/DriverProfile"
import OrderManagement from "../components/modules/OrderManagement"
import OrderProcessing from "../components/modules/OrderProcessing"
import DriverTourManagement from "../components/modules/DriverTourManagement"

const Dashboard = () => {
  const { user } = useAuth()
  const { data, loading, error, lastUpdated, fetchDashboardData, refreshDashboard, clearError } = useDashboard()
  const [activeTab, setActiveTab] = useState("overview")

  useEffect(() => {
    if (activeTab === "overview") {
      fetchDashboardData()
    }
  }, [fetchDashboardData, activeTab])

  const renderRoleDashboard = () => {
    if (!data) return null

    switch (user?.role) {
      case "admin":
        return <AdminDashboard data={data} />
      case "shipper":
        return <ShipperDashboard data={data} />
      case "carrier":
        return <CarrierDashboard data={data} />
      case "driver":
        return <DriverDashboard data={data} />
      case "customer":
        return <CustomerDashboard data={data} />
      default:
        return (
          <Alert variant="warning">
            <Alert.Heading>Role Not Recognized</Alert.Heading>
            <p>Your user role "{user?.role}" is not recognized. Please contact support.</p>
          </Alert>
        )
    }
  }

  const getRoleDisplayName = (role) => {
    const roleNames = {
      admin: "Administrator",
      shipper: "Shipper",
      carrier: "Carrier",
      driver: "Driver",
      customer: "Customer",
    }
    return roleNames[role] || role
  }

  const getAvailableTabs = () => {
    const baseTabs = [
      { key: "overview", title: "Overview", icon: FiHome },
      { key: "referrals", title: "Referrals", icon: FiGift },
      { key: "notifications", title: "Notifications", icon: FiBell },
    ]

    // Add orders tab for all roles except customer
    if (user?.role !== "customer") {
      baseTabs.splice(1, 0, { key: "orders", title: "Order Management", icon: FiPackage })
    }

    // Add order processing tab for all roles except customer
    if (user?.role !== "customer") {
      baseTabs.splice(2, 0, { key: "order-processing", title: "Order Processing", icon: FiPackage })
    }

    // Add admin-only tabs
    if (user?.role === "admin") {
      baseTabs.splice(3, 0, { key: "users", title: "User Management", icon: FiUsers })
    }

    // Add driver-specific tabs
    if (user?.role === "driver") {
      baseTabs.splice(1, 0, { key: "profile", title: "My Profile", icon: FiUserCheck })
      baseTabs.splice(2, 0, { key: "tour", title: "Active Tour", icon: FiTruck })
    }

    // Add carrier vehicle management
    if (user?.role === "carrier") {
      baseTabs.splice(-2, 0, { key: "vehicles", title: "Vehicle Management", icon: FiTruck })
    }

    // Add vehicle viewing for other roles
    if (user?.role === "shipper" || user?.role === "driver") {
      baseTabs.splice(-2, 0, { key: "vehicles", title: "Vehicles", icon: FiTruck })
    }

    return baseTabs
  }

  const renderTabContent = () => {
    switch (activeTab) {
      case "overview":
        if (loading && !data) {
          return <LoadingSpinner text="Loading dashboard..." />
        }
        return renderRoleDashboard()
      case "orders":
        return <OrderManagement />
      case "order-processing":
        return <OrderProcessing />
      case "users":
        return <UserManagement />
      case "drivers":
        return <DriverManagement />
      case "profile":
        return <DriverProfile />
      case "vehicles":
        return <VehicleManagement />
      case "referrals":
        return <ReferralManagement />
      case "notifications":
        return <NotificationManagement />
      case "tour":
        return <DriverTourManagement />
      default:
        return renderRoleDashboard()
    }
  }

  return (
    <Container fluid className="py-4">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
        {/* Header */}
        <Row className="mb-4">
          <Col>
            <div className="d-flex justify-content-between align-items-center flex-wrap">
              <div>
                <h1 className="mb-1">Welcome back, {user?.full_name}!</h1>
                <p className="text-muted mb-0">
                  {getRoleDisplayName(user?.role)} Dashboard
                  {lastUpdated && activeTab === "overview" && (
                    <span className="ms-2">
                      <FiClock className="me-1" size={14} />
                      Updated {formatDistanceToNow(lastUpdated, { addSuffix: true })}
                    </span>
                  )}
                </p>
              </div>
              {activeTab === "overview" && (
                <Button
                  variant="outline-primary"
                  onClick={refreshDashboard}
                  disabled={loading}
                  className="d-flex align-items-center"
                >
                  <FiRefreshCw className={`me-2 ${loading ? "spin" : ""}`} />
                  Refresh
                </Button>
              )}
            </div>
          </Col>
        </Row>

        {/* Error Alert */}
        {error && activeTab === "overview" && (
          <Row className="mb-4">
            <Col>
              <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}>
                <Alert variant="danger" dismissible onClose={clearError}>
                  <Alert.Heading>Error Loading Dashboard</Alert.Heading>
                  <p className="mb-0">{error}</p>
                </Alert>
              </motion.div>
            </Col>
          </Row>
        )}

        {/* Navigation Tabs */}
        <Tab.Container activeKey={activeTab} onSelect={setActiveTab}>
          <Row>
            <Col>
              <Nav variant="tabs" className="mb-4">
                {getAvailableTabs().map((tab) => (
                  <Nav.Item key={tab.key}>
                    <Nav.Link eventKey={tab.key} className="d-flex align-items-center">
                      <tab.icon className="me-2" size={16} />
                      {tab.title}
                    </Nav.Link>
                  </Nav.Item>
                ))}
              </Nav>
            </Col>
          </Row>

          Tab Content
          <Row>
            <Col>
              <Tab.Content>
                <Tab.Pane eventKey={activeTab}>{renderTabContent()}</Tab.Pane>
              </Tab.Content>
            </Col>
          </Row>
        </Tab.Container>

        {/* Loading Overlay for Overview Tab */}
        {loading && data && activeTab === "overview" && (
          <div
            className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center bg-white bg-opacity-75"
            style={{ zIndex: 1050 }}
          >
            <div className="text-center">
              <div className="spinner-border text-primary mb-2" />
              <p className="text-muted">Refreshing dashboard...</p>
            </div>
          </div>
        )}
      </motion.div>
    </Container>
  )
}

export default Dashboard