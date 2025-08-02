
import axios from "axios"

const API_BASE_URL = "http://localhost:8000/api"

// Create axios instance
const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true, // Important for cookies
  headers: {
    "Content-Type": "application/json",
  },
})

// Request interceptor to add auth token
api.interceptors.request.use(
  (config) => {
    // Token is handled via cookies, no need to add Authorization header
    return config
  },
  (error) => {
    return Promise.reject(error)
  },
)

// Response interceptor to handle errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    // Enhanced error handling for 400 errors
    if (error.response?.status === 400) {
      const errorMessage = error.response?.data?.message || "Invalid request. Please check your input."
      return Promise.reject({ ...error, message: errorMessage })
    }
    // Skip redirect for /auth/me to prevent loop during auth check
    if (error.response?.status === 401 && !error.config.url.includes("/auth/me")) {
      // Let AuthContext handle navigation instead of hard redirect
      window.location.href = "/login"
    }
    return Promise.reject(error)
  },
)

// Auth API endpoints
export const authAPI = {
  // Send Registration OTP
  sendRegistrationOTP: (userData) => api.post("/auth/send-otp", userData),

  // Verify Registration OTP
  verifyRegistrationOTP: (data) => api.post("/auth/verify-otp", data),

  // Login
  login: (credentials) => api.post("/auth/login", credentials),

  // Send Password Reset OTP
  sendResetOTP: (data) => api.post("/auth/send-reset-otp", data),

  // Verify Password Reset OTP
  verifyResetOTP: (data) => api.post("/auth/verify-reset-otp", data),

  // Reset Password
  resetPassword: (data) => api.post("/auth/reset-password", data),

  // Logout
  logout: () => api.post("/auth/logout"),

  // Get Current User
  getCurrentUser: () => api.get("/auth/me"),
}

// Dashboard API endpoints
export const dashboardAPI = {
  // Get Dashboard Data
  getDashboardData: (params = {}) => api.get("/dashboard", { params }),
}

// User API endpoints
export const userAPI = {
  // Get all users (admin only)
  getAllUsers: (params = {}) => api.get("/users", { params }),

  // Get user by ID
  getUserById: (id) => api.get(`/users/${id}`),

  // Block/Unblock user (admin only)
  toggleUserBlock: (id, isBlocked) => api.put(`/users/${id}/block`, { isBlocked }),

  // Delete user (admin only)
  deleteUser: (id) => api.delete(`/users/${id}`),

  // Get user statistics (admin only)
  getUserStats: () => api.get("/users/stats"),
}

// Referral API endpoints
export const referralAPI = {
  // Send referral invitation
  sendInvitation: (data) => api.post("/referrals/invite", data),

  // Get referral statistics
  getReferralStats: () => api.get("/referrals/stats"),
}

// Search API endpoints
export const searchAPI = {
  // Global search
  globalSearch: (params) => api.get("/search", { params }),

  // Search users (admin only)
  searchUsers: (params) => api.get("/search/users", { params }),

  // Search orders
  searchOrders: (params) => api.get("/search/orders", { params }),

  // Search vehicles
  searchVehicles: (params) => api.get("/search/vehicles", { params }),

  // Get search suggestions
  getSearchSuggestions: (params) => api.get("/search/suggestions", { params }),
}

// Notification API endpoints
export const notificationAPI = {
  // Get user notifications
  getNotifications: (params = {}) => api.get("/notifications", { params }),

  // Get unread notification count
  getUnreadCount: () => api.get("/notifications/unread-count"),

  // Mark all notifications as read
  markAllAsRead: () => api.patch("/notifications/mark-all-read", { read: true }),

  // Delete notification
  deleteNotification: (id) => api.delete(`/notifications/${id}`),

  // Send admin notification
  sendAdminNotification: (data) => api.post("/notifications/send", data),
}

// Vehicle API endpoints
export const vehicleAPI = {
  // Create vehicle (carrier only)
  createVehicle: (data) => api.post("/vehicles", data),

  // Get all vehicles (role-based access)
  getAllVehicles: (params = {}) => api.get("/vehicles", { params }),

  // Get available vehicles
  getAvailableVehicles: (params = {}) => api.get("/vehicles/available", { params }),

  // Get single vehicle
  getVehicleById: (id) => api.get(`/vehicles/${id}`),

  // Update vehicle (carrier only)
  updateVehicle: (id, data) => api.patch(`/vehicles/${id}`, data),

  // Delete vehicle (carrier only)
  deleteVehicle: (id) => api.delete(`/vehicles/${id}`),

  // Get available drivers for vehicle (carrier only)
  getAvailableDrivers: (id) => api.get(`/vehicles/${id}/available-drivers`),

  // Assign driver to vehicle (carrier only)
  assignDriver: (id, data) => api.patch(`/vehicles/${id}/assign-driver`, data),

  // Unassign driver from vehicle (carrier only)
  unassignDriver: (id) => api.patch(`/vehicles/${id}/unassign-driver`),
}

export const driverAPI = {
  getDriverProfile: () => api.get("/drivers/profile"),
  getDriverById: (id) => api.get(`/drivers/${id}`),
  updateDriverStatus: (id, data) => api.patch(`/drivers/${id}/status`, data),
  getActiveTour: (id) => api.get(`/drivers/${id}/tour`),
  getLocationHistory: (id, params = {}) =>
    api.get(`/drivers/${id}/location-history`, { params: { timeRange: params.timeRange } }),
  getAllDrivers: (params = {}) => api.get("/drivers", { params }),
  shareLocation: (id, locationData) => api.post(`/drivers/${id}/share-location`, locationData),
  stopLocationSharing: (id) => api.post(`/drivers/${id}/stop-location-sharing`),
}

// Order API endpoints
export const orderAPI = {
  // Get quote for order
  getQuote: (data) => api.post("/orders/quote", data),

  // Create new order
  createOrder: (formData) =>
    api.post("/orders", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    }),

  // Get all orders with filters
  getAllOrders: (params = {}) => api.get("/orders", { params }),

  // Get order by ID
  getOrderById: (id) => api.get(`/orders/${id}`),

  // Get order tracking
  getOrderTracking: (id) => api.get(`/orders/${id}/tracking`),

  // Find assignments for order (now includes both available and in-transit)
  findAssignments: (id) => api.get(`/orders/${id}/find-assignments`),

  // Assign order to driver/vehicle (now supports in-transit assignments)
  assignOrder: (id, data) => api.patch(`/orders/${id}/assign`, data),

  // Mark order as picked up
  markPickedUp: (id, data) => api.patch(`/orders/${id}/pickup`, data),

  // Mark order as completed
  markCompleted: (id, data) => api.patch(`/orders/${id}/complete`, data),

  // Cancel order
  cancelOrder: (id, data) => api.patch(`/orders/${id}/cancel`, data),

  // Confirm delivery
  confirmDelivery: (id, data) => api.patch(`/orders/${id}/confirm-delivery`, data),

  // Get location autocomplete
  getLocationAutocomplete: (params) => api.get("/orders/locations/autocomplete", { params }),
}

// Payment API endpoints
export const paymentAPI = {
  processPayment: (orderId, data) => api.post(`/payments/${orderId}/process`, data),
  getPaymentHistory: (params) => api.get("/payments/history", { params }),
  getPayment: (id) => api.get(`/payments/${id}`),
}

// Document API endpoints
export const documentAPI = {
  generateInvoice: (orderId) => api.post(`/documents/${orderId}/invoice`),
  generateManifest: (orderId) => api.post(`/documents/${orderId}/manifest`),
  generateOrderDetails: (orderId) => api.post(`/documents/${orderId}/details`),
  getOrderDocuments: (orderId) => api.get(`/documents/${orderId}`),
}

export const messageAPI = {
  sendMessage: (data) => api.post("/messages", data),
  sendMessageByIdentifier: (data) => api.post("/messages/by-identifier", data),
  getOrderMessages: (orderId, params) => api.get(`/messages/order/${orderId}`, { params }),
}

export default api