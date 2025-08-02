"use client"

import { Row, Col } from "react-bootstrap"
import { FiPackage, FiDollarSign, FiStar, FiBell } from "react-icons/fi"
import StatCard from "./StatCard"
import CustomPieChart from "../charts/PieChart"
import OrdersList from "./OrdersList"
import NotificationsList from "./NotificationsList"

const ShipperDashboard = ({ data }) => {
  const totalOrders = data.ordersByStatus?.reduce((sum, item) => sum + item.count, 0) || 0

  const orderChartData = data.ordersByStatus?.map((item) => ({
    name: item.status.replace("_", " ").charAt(0).toUpperCase() + item.status.replace("_", " ").slice(1),
    count: item.count,
  }))

  return (
    <>
      {/* Stats Cards */}
      <Row className="mb-4">
        <Col md={6} lg={3} className="mb-3">
          <StatCard
            title="Total Orders"
            value={totalOrders}
            icon={FiPackage}
            color="primary"
            delay={0}
            subtitle="All time"
          />
        </Col>
        <Col md={6} lg={3} className="mb-3">
          <StatCard
            title="Total Spending"
            value={`$${(data.totalSpending || 0).toLocaleString()}`}
            icon={FiDollarSign}
            color="success"
            delay={0.1}
            subtitle="Successful payments"
          />
        </Col>
        <Col md={6} lg={3} className="mb-3">
          <StatCard
            title="XP Points"
            value={data.xpPoints || 0}
            icon={FiStar}
            color="warning"
            delay={0.2}
            subtitle="Reward points"
          />
        </Col>
        <Col md={6} lg={3} className="mb-3">
          <StatCard
            title="Unread Notifications"
            value={data.unreadNotifications?.length || 0}
            icon={FiBell}
            color="info"
            delay={0.3}
            subtitle="New alerts"
          />
        </Col>
      </Row>

      {/* Charts and Lists */}
      <Row className="mb-4">
        <Col lg={6} className="mb-4">
          <CustomPieChart data={orderChartData} title="Orders by Status" height={350} />
        </Col>
        <Col lg={6} className="mb-4">
          <OrdersList orders={data.recentOrders || []} title="Recent Orders" />
        </Col>
      </Row>

      {/* Notifications */}
      <Row>
        <Col>
          <NotificationsList notifications={data.unreadNotifications || []} title="Unread Notifications" />
        </Col>
      </Row>
    </>
  )
}

export default ShipperDashboard
