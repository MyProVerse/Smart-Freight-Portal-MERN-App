"use client"
import { Navbar as BSNavbar, Nav, Container, Dropdown } from "react-bootstrap"
import { motion } from "framer-motion"
import { FiUser, FiLogOut, FiSettings, FiTruck } from "react-icons/fi"
import { useAuth } from "../../contexts/AuthContext"

const Navbar = () => {
  const { user, logout } = useAuth()

  const handleLogout = (e) => {
    e.preventDefault()
    e.stopPropagation()
    logout()
  }

  const getRoleIcon = (role) => {
    switch (role) {
      case "admin":
        return <FiSettings className="me-2" />
      case "shipper":
        return <FiTruck className="me-2" />
      case "carrier":
        return <FiTruck className="me-2" />
      case "driver":
        return <FiTruck className="me-2" />
      case "customer":
        return <FiUser className="me-2" />
      default:
        return <FiUser className="me-2" />
    }
  }

  return (
    <motion.div initial={{ y: -100 }} animate={{ y: 0 }} transition={{ type: "spring", stiffness: 100 }}>
      <BSNavbar expand="lg" className="navbar-dark" style={{ zIndex: 2000 }}>
        <Container>
          <BSNavbar.Brand href="/dashboard" className="d-flex align-items-center">
            <FiTruck className="me-2" size={24} />
            Smart Freight Portal
          </BSNavbar.Brand>

          <BSNavbar.Toggle aria-controls="basic-navbar-nav" />
          <BSNavbar.Collapse id="basic-navbar-nav">
            <Nav className="ms-auto">
              <Dropdown align="end" style={{ zIndex: 2000 }}>
                <Dropdown.Toggle 
                  variant="outline-light" 
                  id="dropdown-basic" 
                  className="d-flex align-items-center"
                  style={{ pointerEvents: 'auto', cursor: 'pointer' }}
                >
                  {getRoleIcon(user?.role)}
                  {user?.full_name}
                </Dropdown.Toggle>

                <Dropdown.Menu style={{ zIndex: 2000, pointerEvents: 'auto' }}>
                  <Dropdown.Header>
                    <div className="fw-bold">{user?.full_name}</div>
                    <small className="text-muted text-capitalize">{user?.role}</small>
                  </Dropdown.Header>
                  <Dropdown.Divider />
                  <Dropdown.Item 
                    as="button" 
                    onClick={handleLogout} 
                    className="text-danger d-flex align-items-center"
                    style={{ pointerEvents: 'auto', cursor: 'pointer', touchAction: 'manipulation' }}
                  >
                    <FiLogOut className="me-2" />
                    Logout
                  </Dropdown.Item>
                </Dropdown.Menu>
              </Dropdown>
            </Nav>
          </BSNavbar.Collapse>
        </Container>
      </BSNavbar>
    </motion.div>
  )
}

export default Navbar