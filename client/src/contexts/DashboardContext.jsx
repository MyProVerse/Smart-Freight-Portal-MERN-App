"use client"

import { createContext, useContext, useReducer, useCallback } from "react"
import { dashboardAPI } from "../services/api"
import toast from "react-hot-toast"

const DashboardContext = createContext()

const initialState = {
  data: null,
  loading: false,
  error: null,
  lastUpdated: null,
}

const dashboardReducer = (state, action) => {
  switch (action.type) {
    case "SET_LOADING":
      return { ...state, loading: action.payload }
    case "SET_DATA":
      return {
        ...state,
        data: action.payload,
        loading: false,
        error: null,
        lastUpdated: new Date(),
      }
    case "SET_ERROR":
      return { ...state, error: action.payload, loading: false }
    case "CLEAR_ERROR":
      return { ...state, error: null }
    default:
      return state
  }
}

export const DashboardProvider = ({ children }) => {
  const [state, dispatch] = useReducer(dashboardReducer, initialState)

  const fetchDashboardData = useCallback(async (params = {}) => {
    try {
      dispatch({ type: "SET_LOADING", payload: true })
      const response = await dashboardAPI.getDashboardData(params)

      if (response.data.success) {
        dispatch({ type: "SET_DATA", payload: response.data.data })
      } else {
        throw new Error("Failed to fetch dashboard data")
      }
    } catch (error) {
      const message = error.response?.data?.message || "Failed to fetch dashboard data"
      dispatch({ type: "SET_ERROR", payload: message })
      toast.error(message)
    }
  }, [])

  const refreshDashboard = useCallback(() => {
    fetchDashboardData()
  }, [fetchDashboardData])

  const clearError = useCallback(() => {
    dispatch({ type: "CLEAR_ERROR" })
  }, [])

  const value = {
    ...state,
    fetchDashboardData,
    refreshDashboard,
    clearError,
  }

  return <DashboardContext.Provider value={value}>{children}</DashboardContext.Provider>
}

export const useDashboard = () => {
  const context = useContext(DashboardContext)
  if (!context) {
    throw new Error("useDashboard must be used within a DashboardProvider")
  }
  return context
}
