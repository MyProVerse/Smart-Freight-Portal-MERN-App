"use client"

import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts"
import { Card } from "react-bootstrap"
import { motion } from "framer-motion"
import { format } from "date-fns"

const CustomLineChart = ({ data, title, dataKey, nameKey = "date", color = "#8884d8", height = 300 }) => {
  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white p-3 border rounded shadow-sm">
          <p className="fw-bold mb-1">{format(new Date(label), "MMM dd, yyyy")}</p>
          <p className="mb-0" style={{ color: payload[0].color }}>
            {`Revenue: $${payload[0].value.toLocaleString()}`}
          </p>
        </div>
      )
    }
    return null
  }

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
      <Card>
        <Card.Header>
          <h6 className="mb-0">{title}</h6>
        </Card.Header>
        <Card.Body>
          <ResponsiveContainer width="100%" height={height}>
            <LineChart data={data} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis
                dataKey={nameKey}
                stroke="var(--muted-foreground)"
                tickFormatter={(value) => format(new Date(value), "MMM dd")}
              />
              <YAxis stroke="var(--muted-foreground)" tickFormatter={(value) => `$${value.toLocaleString()}`} />
              <Tooltip content={<CustomTooltip />} />
              <Line type="monotone" dataKey={dataKey} stroke={color} strokeWidth={3} dot={{ r: 4 }} />
            </LineChart>
          </ResponsiveContainer>
        </Card.Body>
      </Card>
    </motion.div>
  )
}

export default CustomLineChart
