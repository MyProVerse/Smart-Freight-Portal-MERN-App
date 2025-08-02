"use client";

import { useState, useEffect } from "react";
import { Row, Col, Card, Button, Form, Modal, Alert, FormControl } from "react-bootstrap";
import { motion } from "framer-motion";
import { FiMessageSquare, FiSend } from "react-icons/fi";
import { orderAPI, messageAPI } from "../../services/api";
import { useAuth } from "../../contexts/AuthContext";
import toast from "react-hot-toast";

const OrderProcessing = () => {
  const { user } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [showMessageModal, setShowMessageModal] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [messages, setMessages] = useState([]);
  const [messageForm, setMessageForm] = useState({ content: "", recipient_identifier: "" });
  const [sendingMessage, setSendingMessage] = useState(false);

  useEffect(() => {
    fetchOrders();
  }, []);

  const fetchOrders = async () => {
    try {
      setLoading(true);
      const response = await orderAPI.getAllOrders();
      if (response.data.success) {
        const fetchedOrders = response.data.data.orders;
        setOrders(fetchedOrders);
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to fetch orders");
      toast.error("Failed to load orders");
    } finally {
      setLoading(false);
    }
  };

  const handleMessageClick = async (order) => {
    setSelectedOrder(order);
    try {
      const response = await messageAPI.getOrderMessages(order._id);
      if (response.data.success) {
        setMessages(response.data.data.messages);
        setShowMessageModal(true);
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to fetch messages");
      toast.error("Failed to load messages");
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    try {
      setSendingMessage(true);
      const response = await messageAPI.sendMessage({
        orderId: selectedOrder._id,
        content: messageForm.content,
        recipient_identifier: messageForm.recipient_identifier,
      });
      if (response.data.success) {
        toast.success("Message sent successfully!");
        setMessages([...messages, response.data.data.message]);
        setMessageForm({ content: "", recipient_identifier: "" });
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to send message");
      toast.error("Message sending failed");
    } finally {
      setSendingMessage(false);
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
      {error && (
        <Alert variant="danger" dismissible onClose={() => setError(null)}>
          <Alert.Heading>Error</Alert.Heading>
          <p>{error}</p>
        </Alert>
      )}

      <Row>
        {loading ? (
          <Col>
            <p>Loading orders...</p>
          </Col>
        ) : orders.length === 0 ? (
          <Col>
            <p>No orders found.</p>
          </Col>
        ) : (
          orders.map((order) => (
            <Col md={6} lg={4} key={order._id} className="mb-4">
              <Card>
                <Card.Body>
                  <Card.Title>Order #{order._id.slice(-6)}</Card.Title>
                  <Card.Text>
                    <strong>Status:</strong> {order.status} <br />
                    <strong>Weight:</strong> {order.weight} kg <br />
                    <strong>Price:</strong> PKR {order.price.toFixed(2)}
                  </Card.Text>
                  <div className="d-flex justify-content-between">
                    <Button
                      variant="outline-info"
                      size="sm"
                      onClick={() => handleMessageClick(order)}
                    >
                      <FiMessageSquare className="me-1" /> Message
                    </Button>
                  </div>
                </Card.Body>
              </Card>
            </Col>
          ))
        )}
      </Row>

      <Modal show={showMessageModal} onHide={() => setShowMessageModal(false)} size="lg">
        <Modal.Header closeButton>
          <Modal.Title>
            <FiMessageSquare className="me-2" /> Messages for Order #{selectedOrder?._id.slice(-6)}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form.Group className="mb-3">
            <Form.Label>Recipient Email</Form.Label>
            <FormControl
              type="email"
              placeholder="Enter recipient email"
              value={messageForm.recipient_identifier}
              onChange={(e) => setMessageForm({ ...messageForm, recipient_identifier: e.target.value })}
            />
          </Form.Group>
          <div style={{ maxHeight: "300px", overflowY: "auto" }}>
            {messages.length > 0 ? (
              messages.map((msg) => (
                <div
                  key={msg._id}
                  className={`mb-2 p-2 rounded ${
                    msg.sender._id === user._id ? "bg-primary text-white text-end" : "bg-light text-start"
                  }`}
                >
                  <small>{msg.sender.full_name} - {new Date(msg.createdAt).toLocaleTimeString()}</small>
                  <p>{msg.content}</p>
                </div>
              ))
            ) : (
              <p>No messages yet.</p>
            )}
          </div>
          <Form onSubmit={handleSendMessage} className="mt-3">
            <Form.Group>
              <Form.Control
                as="textarea"
                rows={2}
                placeholder="Type your message..."
                value={messageForm.content}
                onChange={(e) => setMessageForm({ ...messageForm, content: e.target.value })}
                required
              />
            </Form.Group>
            <Button type="submit" variant="primary" className="mt-2" disabled={sendingMessage}>
              {sendingMessage ? (
                <>
                  <div className="spinner-border spinner-border-sm me-2" /> Sending...
                </>
              ) : (
                <>
                  <FiSend /> Send
                </>
              )}
            </Button>
          </Form>
        </Modal.Body>
      </Modal>
    </motion.div>
  );
};

export default OrderProcessing;