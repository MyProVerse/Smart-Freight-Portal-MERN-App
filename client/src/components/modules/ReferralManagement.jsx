"use client"

import { useState } from "react"
import { Row, Col, Card, Form, Button, Modal, Alert } from "react-bootstrap"
import { motion } from "framer-motion"
import { FiGift, FiSend, FiCopy, FiShare2 } from "react-icons/fi"
import { referralAPI } from "../../services/api"
import { useAuth } from "../../contexts/AuthContext"
import toast from "react-hot-toast"

const ReferralManagement = () => {
  const { user } = useAuth()
  const [sendingInvite, setSendingInvite] = useState(false)
  const [showInviteModal, setShowInviteModal] = useState(false)
  const [inviteForm, setInviteForm] = useState({
    phoneNumber: "",
    message: "",
  })
  const [error, setError] = useState(null)

  const handleSendInvite = async (e) => {
    e.preventDefault()
    try {
      setSendingInvite(true)
      setError(null)
      const response = await referralAPI.sendInvitation(inviteForm)
      if (response.data.success) {
        toast.success("Referral invitation sent successfully!")
        setShowInviteModal(false)
        setInviteForm({ phoneNumber: "", message: "" })
      }
    } catch (error) {
      setError(error.response?.data?.message || "Failed to send invitation")
      toast.error(error.response?.data?.message || "Failed to send invitation")
    } finally {
      setSendingInvite(false)
    }
  }

  const copyReferralCode = () => {
    if (user?.referralCode) {
      navigator.clipboard.writeText(user.referralCode)
      toast.success("Referral code copied to clipboard!")
    }
  }

  const shareReferralLink = () => {
    const referralLink = `${window.location.origin}/register?ref=${user?.referralCode}`
    if (navigator.share) {
      navigator.share({
        title: "Join Smart Freight Portal",
        text: "Join me on Smart Freight Portal and get started with freight management!",
        url: referralLink,
      })
    } else {
      navigator.clipboard.writeText(referralLink)
      toast.success("Referral link copied to clipboard!")
    }
  }

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
      {/* Error Alert */}
      {error && (
        <Alert variant="danger" dismissible onClose={() => setError(null)}>
          <Alert.Heading>Error</Alert.Heading>
          <p>{error}</p>
        </Alert>
      )}

      {/* Referral Code Card */}
      <Card className="mb-4 bg-gradient-primary text-white">
        <Card.Body>
          <Row className="align-items-center">
            <Col md={8}>
              <h4 className="mb-2">
                <FiGift className="me-2" />
                Your Referral Code
              </h4>
              <div className="d-flex align-items-center mb-3">
                <code className="bg-white text-dark px-3 py-2 rounded me-3 fs-5">
                  {user?.referralCode || "Loading..."}
                </code>
                <Button variant="outline-light" size="sm" onClick={copyReferralCode}>
                  <FiCopy className="me-1" />
                  Copy
                </Button>
              </div>
              <p className="mb-0 opacity-75">
                Share your referral code and earn 100 XP points for each successful referral!
              </p>
            </Col>
            <Col md={4} className="text-end">
              <Button variant="light" size="lg" onClick={() => setShowInviteModal(true)} className="me-2">
                <FiSend className="me-2" />
                Send Invite
              </Button>
              <Button variant="outline-light" size="lg" onClick={shareReferralLink}>
                <FiShare2 />
              </Button>
            </Col>
          </Row>
        </Card.Body>
      </Card>

      {/* Send Invite Modal */}
      <Modal show={showInviteModal} onHide={() => setShowInviteModal(false)}>
        <Modal.Header closeButton>
          <Modal.Title>
            <FiSend className="me-2" />
            Send Referral Invitation
          </Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleSendInvite}>
          <Modal.Body>
            <Form.Group className="mb-3">
              <Form.Label>Phone Number</Form.Label>
              <Form.Control
                type="tel"
                placeholder="+923001234567"
                value={inviteForm.phoneNumber}
                onChange={(e) => setInviteForm((prev) => ({ ...prev, phoneNumber: e.target.value }))}
                required
              />
              <Form.Text className="text-muted">Enter the phone number in international format</Form.Text>
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>Custom Message (Optional)</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                placeholder="Add a personal message to your invitation..."
                value={inviteForm.message}
                onChange={(e) => setInviteForm((prev) => ({ ...prev, message: e.target.value }))}
              />
            </Form.Group>
            <Alert variant="info">
              <small>
                <FiGift className="me-1" />
                You'll earn 100 XP points when the invited user successfully registers!
              </small>
            </Alert>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowInviteModal(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={sendingInvite}>
              {sendingInvite ? (
                <>
                  <div className="spinner-border spinner-border-sm me-2" />
                  Sending...
                </>
              ) : (
                <>
                  <FiSend className="me-2" />
                  Send Invitation
                </>
              )}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </motion.div>
  )
}

export default ReferralManagement