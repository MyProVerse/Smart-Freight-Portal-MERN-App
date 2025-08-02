"use client"

import { useState } from "react"
import { Row, Col, Card, Tabs, Tab } from "react-bootstrap"
import { FiPackage, FiCheckCircle, FiBell, FiNavigation } from "react-icons/fi"
import StatCard from "./StatCard"
import CustomPieChart from "../charts/PieChart"
import OrdersList from "./OrdersList"
import NotificationsList from "./NotificationsList"
import OrderManagement from "../modules/OrderManagement"
import { motion } from "framer-motion"

const CustomerDashboard = ({ data }) => {
  const [activeTab, setActiveTab] = useState("overview")

  const totalOrders = data.ordersByStatus?.reduce((sum, item) => sum + item.count, 0) || 0

  const orderChartData = data.ordersByStatus?.map((item) => ({
    name: item.status.replace("_", " ").charAt(0).toUpperCase() + item.status.replace("_", " ").slice(1),
    count: item.count,
  }))

  // Filter active orders that can be tracked (in_progress or picked_up)
  const trackableOrders = data.recentOrders?.filter(order => 
    order.status === "in_progress" || order.status === "picked_up"
  ) || []

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5 }}>
      <Tabs
        activeKey={activeTab}
        onSelect={(k) => setActiveTab(k)}
        className="mb-4"
        fill
      >
        <Tab eventKey="overview" title="Overview">
          <Row className="mb-4">
            <Col md={6} lg={4} className="mb-3">
              <StatCard
                title="Total Orders"
                value={totalOrders}
                icon={FiPackage}
                color="primary"
                delay={0}
                subtitle="All time"
              />
            </Col>
            <Col md={6} lg={4} className="mb-3">
              <StatCard
                title="Pending Confirmations"
                value={data.pendingConfirmations || 0}
                icon={FiCheckCircle}
                color="warning"
                delay={0.1}
                subtitle="Awaiting confirmation"
              />
            </Col>
            <Col md={6} lg={4} className="mb-3">
              <StatCard
                title="Unread Notifications"
                value={data.unreadNotifications?.length || 0}
                icon={FiBell}
                color="info"
                delay={0.2}
                subtitle="New alerts"
              />
            </Col>
          </Row>

          {trackableOrders.length > 0 && (
            <Row className="mb-4">
              <Col>
                <motion.div 
                  initial={{ opacity: 0, y: 20 }} 
                  animate={{ opacity: 1, y: 0 }} 
                  transition={{ duration: 0.5 }}
                >
                  <Card>
                    <Card.Header>
                      <h6 className="mb-0">
                        <FiNavigation className="me-2" />
                        Active Shipments
                      </h6>
                    </Card.Header>
                    <Card.Body>
                      <p className="text-muted mb-3">
                        You have {trackableOrders.length} active shipment{trackableOrders.length !== 1 ? 's' : ''} that can be tracked in real-time.
                      </p>
                      <OrdersList orders={trackableOrders} title="" />
                    </Card.Body>
                  </Card>
                </motion.div>
              </Col>
            </Row>
          )}

          <Row className="mb-4">
            <Col lg={6} className="mb-4">
              <CustomPieChart data={orderChartData} title="Orders by Status" height={350} />
            </Col>
            <Col lg={6} className="mb-4">
              <OrdersList orders={data.recentOrders || []} title="Recent Orders" />
            </Col>
          </Row>

          <Row>
            <Col>
              <NotificationsList notifications={data.unreadNotifications || []} title="Unread Notifications" />
            </Col>
          </Row>
        </Tab>
        <Tab eventKey="order-management" title="Order Management">
          <OrderManagement />
        </Tab>
      </Tabs>
    </motion.div>
  )
}

export default CustomerDashboard