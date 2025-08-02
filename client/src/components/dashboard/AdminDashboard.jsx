"use client"

import { Row, Col } from "react-bootstrap"
import { FiUsers, FiPackage, FiDollarSign, FiTruck, FiGift } from "react-icons/fi"
import { FaCar } from "react-icons/fa"
import StatCard from "./StatCard"
import CustomBarChart from "../charts/BarChart"
import CustomPieChart from "../charts/PieChart"
import NotificationsList from "./NotificationsList"

const AdminDashboard = ({ data }) => {
  // Calculate totals
  const totalUsers = data.usersByRole?.reduce((sum, item) => sum + item.count, 0) || 0
  const totalOrders = data.ordersByStatus?.reduce((sum, item) => sum + item.count, 0) || 0
  const totalRevenue = data.revenueTrends?.reduce((sum, item) => sum + item.total, 0) || 0
  const totalReferrals = data.referralStats?.reduce((sum, item) => sum + item.count, 0) || 0

  // Prepare chart data
  const userChartData = data.usersByRole?.map((item) => ({
    name: item.role.charAt(0).toUpperCase() + item.role.slice(1),
    count: item.count,
  }))

  const orderChartData = data.ordersByStatus?.map((item) => ({
    name: item.status.replace("_", " ").charAt(0).toUpperCase() + item.status.replace("_", " ").slice(1),
    count: item.count,
  }))

  return (
    <>
      {/* Stats Cards */}
      <Row className="mb-4">
        <Col md={6} lg={4} xl={2} className="mb-3">
          <StatCard
            title="Total Users"
            value={totalUsers}
            icon={FiUsers}
            color="primary"
            delay={0}
            subtitle="All roles"
          />
        </Col>
        <Col md={6} lg={4} xl={2} className="mb-3">
          <StatCard
            title="Total Orders"
            value={totalOrders}
            icon={FiPackage}
            color="success"
            delay={0.1}
            subtitle="All statuses"
          />
        </Col>
        <Col md={6} lg={4} xl={2} className="mb-3">
          <StatCard
            title="Total Revenue"
            value={`$${totalRevenue.toLocaleString()}`}
            icon={FiDollarSign}
            color="warning"
            delay={0.2}
            subtitle="All time"
          />
        </Col>
        <Col md={6} lg={4} xl={2} className="mb-3">
          <StatCard
            title="Active Drivers"
            value={data.activeDrivers || 0}
            icon={FiTruck}
            color="info"
            delay={0.3}
            subtitle="In transit"
          />
        </Col>
        <Col md={6} lg={4} xl={2} className="mb-3">
          <StatCard
            title="Active Vehicles"
            value={data.activeVehicles || 0}
            icon={FaCar}
            color="danger"
            delay={0.4}
            subtitle="In transit"
          />
        </Col>
        <Col md={6} lg={4} xl={2} className="mb-3">
          <StatCard
            title="Total Referrals"
            value={totalReferrals}
            icon={FiGift}
            color="secondary"
            delay={0.5}
            subtitle="All statuses"
          />
        </Col>
      </Row>

      {/* Charts */}
      <Row className="mb-4">
        <Col lg={6} className="mb-4">
          <CustomBarChart data={userChartData} title="Users by Role" dataKey="count" nameKey="name" color="#0088FE" />
        </Col>
        <Col lg={6} className="mb-4">
          <CustomPieChart data={orderChartData} title="Orders by Status" />
        </Col>
      </Row>

      {/* Notifications */}
      <Row>
        <Col>
          <NotificationsList notifications={data.recentNotifications || []} title="Recent System Notifications" />
        </Col>
      </Row>
    </>
  )
}

export default AdminDashboard