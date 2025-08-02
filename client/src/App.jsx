// App.jsx
"use client"
import { useState, useEffect } from "react"
import { Routes, Route, Navigate } from "react-router-dom"
import { motion, AnimatePresence } from "framer-motion"
import { useAuth } from "./contexts/AuthContext"
import { DashboardProvider } from "./contexts/DashboardContext"
import Navbar from "./components/layout/Navbar"
import Login from "./pages/auth/Login"
import Register from "./pages/auth/Register"
import VerifyOTP from "./pages/auth/VerifyOTP"
import ForgotPassword from "./pages/auth/ForgotPassword"
import VerifyResetOTP from "./pages/auth/VerifyResetOTP"
import ResetPassword from "./pages/auth/ResetPassword"
import Dashboard from "./pages/Dashboard"
import SplashScreen from "./components/common/SplashScreen"
import LoadingSpinner from "./components/common/LoadingSpinner"

const pageVariants = {
  initial: { opacity: 0, y: 20 },
  in: { opacity: 1, y: 0 },
  out: { opacity: 0, y: -20 },
}

const pageTransition = {
  type: "tween",
  ease: "anticipate",
  duration: 0.5,
}

function App() {
  const { user, loading } = useAuth()
  const [showSplash, setShowSplash] = useState(true)

  useEffect(() => {
    // Check if user has seen the splash screen or is authenticated
    const hasSeenSplash = localStorage.getItem("hasSeenSplash")
    if (hasSeenSplash || user) {
      setShowSplash(false)
    } else {
      // Show splash screen for 3 seconds
      const timer = setTimeout(() => {
        setShowSplash(false)
        localStorage.setItem("hasSeenSplash", "true")
      }, 3000)
      return () => clearTimeout(timer)
    }
  }, [user])

  if (loading) {
    return <LoadingSpinner />
  }

  if (showSplash) {
    return <SplashScreen />
  }

  return (
    <DashboardProvider>
      <div className="App">
        {user && <Navbar />}

        <AnimatePresence mode="wait">
          <Routes>
            {/* Public Routes */}
            <Route
              path="/login"
              element={
                user ? (
                  <Navigate to="/dashboard" replace />
                ) : (
                  <motion.div
                    initial="initial"
                    animate="in"
                    exit="out"
                    variants={pageVariants}
                    transition={pageTransition}
                  >
                    <Login />
                  </motion.div>
                )
              }
            />
            <Route
              path="/register"
              element={
                user ? (
                  <Navigate to="/dashboard" replace />
                ) : (
                  <motion.div
                    initial="initial"
                    animate="in"
                    exit="out"
                    variants={pageVariants}
                    transition={pageTransition}
                  >
                    <Register />
                  </motion.div>
                )
              }
            />
            <Route
              path="/verify-otp"
              element={
                user ? (
                  <Navigate to="/dashboard" replace />
                ) : (
                  <motion.div
                    initial="initial"
                    animate="in"
                    exit="out"
                    variants={pageVariants}
                    transition={pageTransition}
                  >
                    <VerifyOTP />
                  </motion.div>
                )
              }
            />
            <Route
              path="/forgot-password"
              element={
                user ? (
                  <Navigate to="/dashboard" replace />
                ) : (
                  <motion.div
                    initial="initial"
                    animate="in"
                    exit="out"
                    variants={pageVariants}
                    transition={pageTransition}
                  >
                    <ForgotPassword />
                  </motion.div>
                )
              }
            />
            <Route
              path="/verify-reset-otp"
              element={
                user ? (
                  <Navigate to="/dashboard" replace />
                ) : (
                  <motion.div
                    initial="initial"
                    animate="in"
                    exit="out"
                    variants={pageVariants}
                    transition={pageTransition}
                  >
                    <VerifyResetOTP />
                  </motion.div>
                )
              }
            />
            <Route
              path="/reset-password"
              element={
                user ? (
                  <Navigate to="/dashboard" replace />
                ) : (
                  <motion.div
                    initial="initial"
                    animate="in"
                    exit="out"
                    variants={pageVariants}
                    transition={pageTransition}
                  >
                    <ResetPassword />
                  </motion.div>
                )
              }
            />

            {/* Protected Routes */}
            <Route
              path="/dashboard"
              element={
                user ? (
                  <motion.div
                    initial="initial"
                    animate="in"
                    exit="out"
                    variants={pageVariants}
                    transition={pageTransition}
                  >
                    <Dashboard />
                  </motion.div>
                ) : (
                  <Navigate to="/login" replace />
                )
              }
            />

            {/* Default Route */}
            <Route path="/" element={<Navigate to={user ? "/dashboard" : "/login"} replace />} />
          </Routes>
        </AnimatePresence>
      </div>
    </DashboardProvider>
  )
}

export default App