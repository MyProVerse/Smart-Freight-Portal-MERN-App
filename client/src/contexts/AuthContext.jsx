"use client"

import { createContext, useContext, useReducer, useEffect } from "react"
import { authAPI } from "../services/api"
import toast from "react-hot-toast"

const AuthContext = createContext()

const initialState = {
  user: null,
  loading: true,
  error: null,
  registrationData: null,
  resetData: null,
}

const authReducer = (state, action) => {
  switch (action.type) {
    case "SET_LOADING":
      return { ...state, loading: action.payload }
    case "SET_USER":
      return { ...state, user: action.payload, loading: false, error: null }
    case "SET_ERROR":
      return { ...state, error: action.payload, loading: false }
    case "CLEAR_ERROR":
      return { ...state, error: null }
    case "SET_REGISTRATION_DATA":
      return { ...state, registrationData: action.payload }
    case "SET_RESET_DATA":
      return { ...state, resetData: action.payload }
    case "LOGOUT":
      return { ...initialState, loading: false }
    default:
      return state
  }
}

export const AuthProvider = ({ children }) => {
  const [state, dispatch] = useReducer(authReducer, initialState)

  useEffect(() => {
    checkAuth()
  }, [])

  const checkAuth = async () => {
    try {
      dispatch({ type: "SET_LOADING", payload: true })
      const response = await authAPI.getCurrentUser()
      if (response.data.success) {
        dispatch({ type: "SET_USER", payload: response.data.user })
      } else {
        dispatch({ type: "SET_LOADING", payload: false })
      }
    } catch (error) {
      if (
        error.response?.status === 401 &&
        !window.location.pathname.includes("/login") &&
        !window.location.pathname.includes("/register")
      ) {
        setTimeout(() => {
          window.location.href = "/login"
        }, 1000)
      }
      dispatch({ type: "SET_LOADING", payload: false })
    }
  }

  const sendRegistrationOTP = async (userData) => {
    try {
      dispatch({ type: "SET_LOADING", payload: true })
      const response = await authAPI.sendRegistrationOTP(userData)

      if (response.data.success) {
        dispatch({ type: "SET_REGISTRATION_DATA", payload: userData })
        toast.success("OTP sent successfully!")
        return { success: true }
      }
    } catch (error) {
      const rawMessage = error.response?.data?.message || "Failed to send OTP"
      let friendlyMessage = "An error occurred. Please try again."
      if (rawMessage.includes("vehicle.maxDimensions is required")) {
        friendlyMessage = "Please provide vehicle dimensions (length, width, height) for carrier registration."
      } else if (rawMessage.includes("vehicle.maxDimensions.length")) {
        friendlyMessage = "Please enter a valid vehicle length (must be a positive number)."
      } else if (rawMessage.includes("vehicle.maxDimensions.width")) {
        friendlyMessage = "Please enter a valid vehicle width (must be a positive number)."
      } else if (rawMessage.includes("vehicle.maxDimensions.height")) {
        friendlyMessage = "Please enter a valid vehicle height (must be a positive number)."
      } else if (rawMessage.includes("vehicle.licence_plate")) {
        friendlyMessage = "Please enter a valid vehicle license plate."
      } else if (rawMessage.includes("vehicle.vehicle_model")) {
        friendlyMessage = "Please enter a valid vehicle model."
      } else if (rawMessage.includes("vehicle.capacity")) {
        friendlyMessage = "Please enter a valid vehicle capacity (must be a positive integer)."
      } else if (rawMessage.includes("vehicle.max_weight")) {
        friendlyMessage = "Please enter a valid vehicle max weight (must be a positive number)."
      } else if (rawMessage.includes("vehicle.avg_fuel_consumption")) {
        friendlyMessage = "Please enter a valid vehicle fuel consumption (must be a positive number)."
      } else if (rawMessage.includes("ntn")) {
        friendlyMessage = "Please enter a valid NTN number (e.g., 1234567-8)."
      } else if (rawMessage.includes("licence_no")) {
        friendlyMessage = "Please enter a valid license number."
      } else if (rawMessage.includes("phone_number")) {
        friendlyMessage = "Please enter a valid phone number in the format +923001234567."
      } else if (rawMessage.includes("email")) {
        friendlyMessage = "Please enter a valid email address."
      } else if (rawMessage.includes("password")) {
        friendlyMessage = "Password must be at least 8 characters long."
      } else if (rawMessage.includes("User already exists")) {
        friendlyMessage = "An account with this email or phone number already exists."
      } else if (rawMessage.includes("NTN is already in use")) {
        friendlyMessage = "This NTN number is already registered."
      } else if (rawMessage.includes("Licence number is already in use")) {
        friendlyMessage = "This license number is already registered."
      } else if (rawMessage.includes("Licence plate is already in use")) {
        friendlyMessage = "This vehicle license plate is already registered."
      } else if (rawMessage.includes("Too many OTP attempts")) {
        friendlyMessage = "Too many OTP attempts. Please wait before trying again."
      } else if (rawMessage.includes("Vehicle validation failed")) {
        friendlyMessage = rawMessage
      } else {
        friendlyMessage = rawMessage
      }
      dispatch({ type: "SET_ERROR", payload: friendlyMessage })
      toast.error(friendlyMessage)
      return { success: false, message: friendlyMessage }
    } finally {
      dispatch({ type: "SET_LOADING", payload: false })
    }
  }

  const verifyRegistrationOTP = async (phone_number, otpCode) => {
    try {
      dispatch({ type: "SET_LOADING", payload: true })
      const response = await authAPI.verifyRegistrationOTP({ phone_number, otpCode })

      if (response.data.success) {
        dispatch({ type: "SET_USER", payload: response.data.user })
        dispatch({ type: "SET_REGISTRATION_DATA", payload: null })
        toast.success("Registration successful!")
        return { success: true }
      }
    } catch (error) {
      const message = error.response?.data?.message || "Invalid OTP"
      dispatch({ type: "SET_ERROR", payload: message })
      toast.error(message)
      return { success: false, message }
    } finally {
      dispatch({ type: "SET_LOADING", payload: false })
    }
  }

  const login = async (identifier, password) => {
    try {
      dispatch({ type: "SET_LOADING", payload: true })
      const response = await authAPI.login({ identifier, password })

      if (response.data.success) {
        dispatch({ type: "SET_USER", payload: response.data.user })
        toast.success("Login successful!")
        return { success: true }
      }
    } catch (error) {
      const message = error.response?.data?.message || "Login failed"
      dispatch({ type: "SET_ERROR", payload: message })
      toast.error(message)
      return { success: false, message }
    } finally {
      dispatch({ type: "SET_LOADING", payload: false })
    }
  }

  const sendResetOTP = async (identifier) => {
    try {
      dispatch({ type: "SET_LOADING", payload: true })
      const response = await authAPI.sendResetOTP({ identifier })

      if (response.data.success) {
        dispatch({ type: "SET_RESET_DATA", payload: { identifier } })
        toast.success("Reset OTP sent successfully!")
        return { success: true }
      }
    } catch (error) {
      const message = error.response?.data?.message || "Failed to send reset OTP"
      dispatch({ type: "SET_ERROR", payload: message })
      toast.error(message)
      return { success: false, message }
    } finally {
      dispatch({ type: "SET_LOADING", payload: false })
    }
  }

  const verifyResetOTP = async (phone_number, otpCode) => {
    try {
      dispatch({ type: "SET_LOADING", payload: true })
      const response = await authAPI.verifyResetOTP({ phone_number, otpCode })

      if (response.data.success) {
        toast.success("OTP verified successfully!")
        return { success: true }
      }
    } catch (error) {
      const message = error.response?.data?.message || "Invalid OTP"
      dispatch({ type: "SET_ERROR", payload: message })
      toast.error(message)
      return { success: false, message }
    } finally {
      dispatch({ type: "SET_LOADING", payload: false })
    }
  }

  const resetPassword = async (password) => {
    try {
      dispatch({ type: "SET_LOADING", payload: true })
      const response = await authAPI.resetPassword({ password })

      if (response.data.success) {
        dispatch({ type: "SET_RESET_DATA", payload: null })
        toast.success("Password reset successful!")
        return { success: true }
      }
    } catch (error) {
      const message = error.response?.data?.message || "Failed to reset password"
      dispatch({ type: "SET_ERROR", payload: message })
      toast.error(message)
      return { success: false, message }
    } finally {
      dispatch({ type: "SET_LOADING", payload: false })
    }
  }

  const logout = async () => {
    try {
      await authAPI.logout()
      dispatch({ type: "LOGOUT" })
      toast.success("Logged out successfully!")
    } catch (error) {
      dispatch({ type: "LOGOUT" })
      toast.success("Logged out successfully!")
    }
  }

  const clearError = () => {
    dispatch({ type: "CLEAR_ERROR" })
  }

  const value = {
    ...state,
    sendRegistrationOTP,
    verifyRegistrationOTP,
    login,
    sendResetOTP,
    verifyResetOTP,
    resetPassword,
    logout,
    clearError,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider")
  }
  return context
}