"use client"

import { useState, useEffect, useCallback } from "react"
import { Container, Row, Col, Table, Button, Form, Pagination, Alert, Modal, Spinner } from "react-bootstrap"
import { FiSearch, FiLock, FiUnlock, FiTrash2 } from "react-icons/fi"
import { useAuth } from "../../contexts/AuthContext"
import { userAPI } from "../../services/api"
import toast from "react-hot-toast"
import { format } from "date-fns"
import { debounce } from "lodash" // Import lodash debounce

const UserManagement = () => {
  const { user } = useAuth()
  const [users, setUsers] = useState([])
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  })
  const [searchTerm, setSearchTerm] = useState("")
  const [selectedUser, setSelectedUser] = useState(null)
  const [showDetailsModal, setShowDetailsModal] = useState(false)
  const [actionLoading, setActionLoading] = useState(false)

  // Debounced fetchUsers function
  const debouncedFetchUsers = useCallback(
    debounce((search, page) => {
      fetchUsers(search, page)
    }, 500),
    []
  )

  // Fetch user stats
  const fetchStats = async () => {
    try {
      setLoading(true)
      const response = await userAPI.getUserStats()
      if (response.data.success) {
        setStats(response.data.data)
      }
    } catch (err) {
      setError(err.response?.data?.error || "Failed to fetch user stats")
      toast.error("Failed to fetch user stats")
    } finally {
      setLoading(false)
    }
  }

  // Fetch users with pagination and search
  const fetchUsers = async (search = searchTerm, page = pagination.page) => {
    try {
      setLoading(true)
      const response = await userAPI.getAllUsers({
        page,
        limit: pagination.limit,
        search: search || undefined,
      })
      if (response.data.success) {
        setUsers(response.data.data.users)
        setPagination({
          ...pagination,
          page,
          total: response.data.data.total,
          totalPages: response.data.data.totalPages,
        })
      }
    } catch (err) {
      setError(err.response?.data?.error || "Failed to fetch users")
      toast.error("Failed to fetch users")
    } finally {
      setLoading(false)
    }
  }

  // Handle search input
  const handleSearch = (e) => {
    const newSearchTerm = e.target.value
    setSearchTerm(newSearchTerm)
    setPagination({ ...pagination, page: 1 })
    debouncedFetchUsers(newSearchTerm, 1)
  }

  // Handle page change
  const handlePageChange = (newPage) => {
    setPagination({ ...pagination, page: newPage })
    fetchUsers(searchTerm, newPage)
  }

  const handleBlockToggle = async (userId, isBlocked) => {
    if (userId === user._id) {
      toast.error("You cannot block/unblock yourself")
      return
    }
    try {
      setActionLoading(true)
      const response = await userAPI.toggleUserBlock(userId, !isBlocked)
      if (response.data.success) {
        setUsers(users.map((u) => (u._id === userId ? { ...u, isBlocked: !isBlocked } : u)))
        toast.success(`User ${isBlocked ? "unblocked" : "blocked"} successfully`)
        fetchStats() // Refresh stats after block/unblock
      }
    } catch (err) {
      setError(err.response?.data?.error || `Failed to ${isBlocked ? "unblock" : "block"} user`)
      toast.error(err.response?.data?.error || `Failed to ${isBlocked ? "unblock" : "block"} user`)
    } finally {
      setActionLoading(false)
    }
  }

  const handleDelete = async (userId) => {
    if (userId === user._id) {
      toast.error("You cannot delete yourself")
      return
    }
    if (!window.confirm("Are you sure you want to delete this user? This action cannot be undone.")) {
      return
    }
    try {
      setActionLoading(true)
      const response = await userAPI.deleteUser(userId)
      if (response.data.success) {
        setUsers(users.filter((u) => u._id !== userId))
        setPagination((prev) => ({
          ...prev,
          total: prev.total - 1,
          totalPages: Math.ceil((prev.total - 1) / prev.limit),
        }))
        toast.success("User deleted successfully")
        fetchStats() // Refresh stats after deletion
      }
    } catch (err) {
      setError(err.response?.data?.error || "Failed to delete user")
      toast.error(err.response?.data?.error || "Failed to delete user")
    } finally {
      setActionLoading(false)
    }
  }

  const handleShowDetails = async (userId) => {
    try {
      setActionLoading(true)
      const response = await userAPI.getUserById(userId)
      if (response.data.success) {
        setSelectedUser(response.data.data.user)
        setShowDetailsModal(true)
      }
    } catch (err) {
      setError(err.response?.data?.error || "Failed to fetch user details")
      toast.error(err.response?.data?.error || "Failed to fetch user details")
    } finally {
      setActionLoading(false)
    }
  }

  const handleCloseDetails = () => {
    setShowDetailsModal(false)
    setSelectedUser(null)
  }

  // Fetch user stats and users on mount
  useEffect(() => {
    fetchStats()
    fetchUsers()
  }, [])

  return (
    <Container fluid className="py-4">
      {/* Stats Overview */}
      {stats && (
        <Row className="mb-4">
          <Col md={4} className="mb-3">
            <div className="p-3 bg-light rounded shadow-sm">
              <h5>Total Users</h5>
              <h3>{stats.totalUsers}</h3>
            </div>
          </Col>
          <Col md={4} className="mb-3">
            <div className="p-3 bg-light rounded shadow-sm">
              <h5>Total Blocked</h5>
              <h3>{stats.totalBlocked}</h3>
            </div>
          </Col>
          <Col md={4} className="mb-3">
            <div className="p-3 bg-light rounded shadow-sm">
              <h5>Role Distribution</h5>
              <ul className="list-unstyled">
                {stats.roleStats.map((role) => (
                  <li key={role._id}>
                    {role._id.charAt(0).toUpperCase() + role._id.slice(1)}: {role.count} (Blocked: {role.blocked})
                  </li>
                ))}
              </ul>
            </div>
          </Col>
        </Row>
      )}

      {/* Error Alert */}
      {error && (
        <Alert variant="danger" dismissible onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {/* Search Bar */}
      <Row className="mb-4">
        <Col md={6}>
          <Form.Group>
            <Form.Control
              type="text"
              placeholder="Search users by name, email, or phone..."
              value={searchTerm}
              onChange={handleSearch}
              className="border-primary"
            />
          </Form.Group>
        </Col>
      </Row>

      {/* Users Table */}
      <Row>
        <Col>
          <Table striped bordered hover responsive>
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Phone</th>
                <th>Role</th>
                <th>Status</th>
                <th>Created At</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && !users.length ? (
                <tr>
                  <td colSpan="7" className="text-center">
                    <Spinner animation="border" />
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan="7" className="text-center">
                    No users found
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u._id}>
                    <td>
                      <Button variant="link" onClick={() => handleShowDetails(u._id)}>
                        {u.full_name}
                      </Button>
                    </td>
                    <td>{u.email}</td>
                    <td>{u.phone_number}</td>
                    <td>{u.role.charAt(0).toUpperCase() + u.role.slice(1)}</td>
                    <td>{u.isBlocked ? "Blocked" : "Active"}</td>
                    <td>{format(new Date(u.createdAt), "PPp")}</td>
                    <td>
                      <Button
                        variant={u.isBlocked ? "success" : "warning"}
                        size="sm"
                        onClick={() => handleBlockToggle(u._id, u.isBlocked)}
                        disabled={actionLoading || u._id === user._id}
                        className="me-2"
                      >
                        {u.isBlocked ? <FiUnlock /> : <FiLock />}
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => handleDelete(u._id)}
                        disabled={actionLoading || u._id === user._id}
                      >
                        <FiTrash2 />
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </Table>
        </Col>
      </Row>

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <Row>
          <Col>
            <Pagination className="justify-content-center">
              <Pagination.Prev
                onClick={() => handlePageChange(pagination.page - 1)}
                disabled={pagination.page === 1}
              />
              {[...Array(pagination.totalPages)].map((_, i) => (
                <Pagination.Item
                  key={i + 1}
                  active={i + 1 === pagination.page}
                  onClick={() => handlePageChange(i + 1)}
                >
                  {i + 1}
                </Pagination.Item>
              ))}
              <Pagination.Next
                onClick={() => handlePageChange(pagination.page + 1)}
                disabled={pagination.page === pagination.totalPages}
              />
            </Pagination>
          </Col>
        </Row>
      )}

      {/* User Details Modal */}
      <Modal show={showDetailsModal} onHide={handleCloseDetails}>
        <Modal.Header closeButton>
          <Modal.Title>User Details</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {selectedUser ? (
            <>
              <p><strong>Name:</strong> {selectedUser.full_name}</p>
              <p><strong>Email:</strong> {selectedUser.email}</p>
              <p><strong>Phone:</strong> {selectedUser.phone_number}</p>
              <p><strong>Role:</strong> {selectedUser.role.charAt(0).toUpperCase() + selectedUser.role.slice(1)}</p>
              <p><strong>Status:</strong> {selectedUser.isBlocked ? "Blocked" : "Active"}</p>
              <p><strong>Created At:</strong> {format(new Date(selectedUser.createdAt), "PPp")}</p>
              {selectedUser.driver && (
                <>
                  <h5>Driver Details</h5>
                  <p><strong>License Number:</strong> {selectedUser.driver.licence_no}</p>
                  <p><strong>Status:</strong> {selectedUser.driver.status}</p>
                </>
              )}
              {selectedUser.referredBy && (
                <>
                  <h5>Referred By</h5>
                  <p><strong>Name:</strong> {selectedUser.referredBy.full_name}</p>
                  <p><strong>Email:</strong> {selectedUser.referredBy.email}</p>
                </>
              )}
            </>
          ) : (
            <p>Loading user details...</p>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={handleCloseDetails}>
            Close
          </Button>
        </Modal.Footer>
      </Modal>
    </Container>
  )
}

export default UserManagement