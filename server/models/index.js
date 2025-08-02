import mongoose from "mongoose"
import { hashPassword, normalizePhoneNumber } from "../utils/authUtils.js"
import { logger } from "../utils/logger.js"

// User Role Enum
export const UserRole = {
  ADMIN: "admin",
  SHIPPER: "shipper",
  CARRIER: "carrier",
  DRIVER: "driver",
  CUSTOMER: "customer",
}

// Driver Status Enum
export const DriverStatus = {
  AVAILABLE: "available",
  UNAVAILABLE: "unavailable",
  IN_TRANSIT: "in_transit",
}

// Vehicle Status Enum
export const VehicleStatus = {
  AVAILABLE: "available",
  IN_TRANSIT: "in_transit",
  MAINTENANCE: "maintenance",
}

// Order Status Enum
export const OrderStatus = {
  PENDING: "pending",
  IN_PROGRESS: "in_progress",
  PICKED_UP: "picked_up",
  COMPLETED: "completed",
  CANCELED: "canceled",
}

// Payment Status Enum
export const PaymentStatus = {
  PENDING: "pending",
  SUCCEEDED: "succeeded",
  FAILED: "failed",
  PAID: "paid",
}

// Payment Type Enum
export const PaymentType = {
  JAZZCASH: "jazzcash",
}

// Document Type Enum
export const DocumentType = {
  INVOICE: "invoice",
  MANIFEST: "manifest",
  COMPLIANCE: "compliance",
}

// Referral Status Enum
export const ReferralStatus = {
  PENDING: "pending",
  COMPLETED: "completed",
  REJECTED: "rejected",
}

// Tour Status Enum
export const TourStatus = {
  ACTIVE: "active",
  COMPLETED: "completed",
  PAUSED: "paused",
  CANCELED: "canceled",
}

// OTP Schema
const otpSchema = new mongoose.Schema(
  {
    phone_number: { type: String, required: [true, "Phone number is required"], index: true },
    otpCode: {
      type: String,
      required: [true, "OTP code is required"],
      match: [/^\d{6}$/, "OTP must be a 6-digit code"],
    },
    role: { type: String, enum: Object.values(UserRole), required: false },
    purpose: {
      type: String,
      enum: ["registration", "password_reset"],
      default: "registration",
      required: true,
    },
    expiresAt: { type: Date, required: [true, "Expiration time is required"], index: { expireAfterSeconds: 0 } },
    requestCount: { type: Number, default: 0 },
    attemptCount: { type: Number, default: 0 },
    lastRequestTime: { type: Date, default: Date.now },
    verified: { type: Boolean, default: false },
    isBlocked: { type: Boolean, default: false },
    blockUntil: { type: Date, required: false },
    registrationData: {
      full_name: { type: String },
      email: { type: String },
      phone_number: { type: String },
      password: { type: String },
      role: { type: String, enum: Object.values(UserRole) },
      ntn: {
        type: String,
        match: [/^\d{7}-\d$/, "Invalid NTN format (e.g., 1234567-8)"],
      },
      licence_no: { type: String },
      vehicle: {
        licence_plate: { type: String },
        vehicle_model: { type: String },
        capacity: { type: Number },
        max_weight: { type: Number },
        avg_fuel_consumption: { type: Number },
        notes: { type: String },
        maxDimensions: {
          length: { type: Number },
          width: { type: Number },
          height: { type: Number },
        },
      },
      referralCode: { type: String },
    },
  },
  { timestamps: true },
)

otpSchema.index({ phone_number: 1, role: 1, purpose: 1 }, { unique: true })

otpSchema.pre("save", async function (next) {
  if (this.phone_number) {
    this.phone_number = normalizePhoneNumber(this.phone_number)
  }
  next()
})

// User Schema
const userSchema = new mongoose.Schema(
  {
    full_name: { type: String, required: true },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, "Invalid email format"],
    },
    phone_number: { type: String, required: true },
    password: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: Object.values(UserRole),
      default: UserRole.SHIPPER,
    },
    driver: { type: mongoose.Schema.Types.ObjectId, ref: "Driver", required: false },
    referralCode: { type: String },
    referredBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: false },
    ntn: {
      type: String,
      required: function () {
        return [UserRole.SHIPPER, UserRole.CARRIER].includes(this.role)
      },
      match: [/^\d{7}-\d$/, "Invalid NTN format (e.g., 1234567-8)"],
    },
    isBlocked: { type: Boolean, default: false },
    xpPoints: { type: Number, default: 0 },
  },
  { timestamps: true },
)

userSchema.index({ email: 1 }, { unique: true })
userSchema.index({ phone_number: 1 }, { unique: true })
userSchema.index({ referralCode: 1 }, { unique: true })
userSchema.index({ full_name: "text" })
userSchema.index({ role: 1, isBlocked: 1 }) // Added for getUserStats optimization

userSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next()
  if (this.password && !this.password.startsWith("$2b$")) {
    this.password = await hashPassword(this.password)
  }
  next()
})

userSchema.pre("save", async function (next) {
  if (!this.referralCode) {
    this.referralCode = `REF-${this._id.toString().slice(-8)}-${Math.random().toString(36).slice(-4)}`.toLowerCase()
  }
  next()
})

userSchema.pre("save", async function (next) {
  if (this.phone_number) {
    this.phone_number = normalizePhoneNumber(this.phone_number)
  }
  next()
})

// Driver Schema - Updated with activeTour
const driverSchema = new mongoose.Schema(
  {
    licence_no: { type: String },
    status: {
      type: String,
      enum: Object.values(DriverStatus),
      default: DriverStatus.UNAVAILABLE,
    },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    orders: [{ type: mongoose.Schema.Types.ObjectId, ref: "Order" }],
    current_location: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Location",
      required: false,
    },
    location_history: [
      {
        location: { type: mongoose.Schema.Types.ObjectId, ref: "Location" },
        timestamp: { type: Date, default: Date.now },
      },
    ],
    activeTour: { type: mongoose.Schema.Types.ObjectId, ref: "DriverTour", required: false },
    routeViews: [{ type: mongoose.Schema.Types.ObjectId, ref: "Route" }],
  },
  { timestamps: true },
)

driverSchema.index({ user: 1, licence_no: 1 }, { unique: true })
driverSchema.index({ status: 1 })
driverSchema.index({ current_location: 1 })
driverSchema.index({ activeTour: 1 })
driverSchema.index({ licence_no: "text" })

// Location Schema
const locationSchema = new mongoose.Schema(
  {
    latitude: { type: Number, required: true, min: -90, max: 90 },
    longitude: { type: Number, required: true, min: -180, max: 180 },
    address: { type: String, required: true },
    place_id: { type: String, required: true },
  },
  { timestamps: true },
)

locationSchema.index({ latitude: 1, longitude: 1 })
locationSchema.index({ place_id: 1 }, { unique: true })
locationSchema.index({ address: "text" })

// Vehicle Schema
const vehicleSchema = new mongoose.Schema(
  {
    licence_plate: { type: String, required: true, trim: true },
    vehicle_model: { type: String, required: true },
    capacity: { type: Number, required: true, min: [0, "Capacity must be positive"] },
    max_weight: { type: Number, required: true, min: [0, "Max weight must be positive"] },
    maxDimensions: {
      length: { type: Number, required: true, min: [0, "Max length must be positive"] },
      width: { type: Number, required: true, min: [0, "Max width must be positive"] },
      height: { type: Number, required: true, min: [0, "Max height must be positive"] },
    },
    status: {
      type: String,
      enum: Object.values(VehicleStatus),
      default: VehicleStatus.AVAILABLE,
    },
    avg_fuel_consumption: { type: Number, required: true, min: [0, "Fuel consumption must be positive"] },
    notes: { type: String },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    currentDriver: { type: mongoose.Schema.Types.ObjectId, ref: "Driver", required: false },
    orders: [{ type: mongoose.Schema.Types.ObjectId, ref: "Order" }],
    current_location: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Location",
      required: false,
    },
  },
  { timestamps: true },
)

vehicleSchema.index({ licence_plate: 1 }, { unique: true })
vehicleSchema.index({ owner: 1 })
vehicleSchema.index({ status: 1 })
vehicleSchema.index({ currentDriver: 1 })
vehicleSchema.index({ current_location: 1 })
vehicleSchema.index({ vehicle_model: "text" })

vehicleSchema.virtual("remaining_capacity").get(async function () {
  try {
    const validOrderIds = this.orders.filter((id) => mongoose.isValidObjectId(id))
    if (validOrderIds.length !== this.orders.length) {
      logger.warn(`Invalid ObjectIds found in vehicle.orders for vehicle ${this._id}:`, this.orders)
      this.orders = validOrderIds
      await this.save()
    }
    let usedCapacity = 0
    if (validOrderIds.length > 0) {
      const orders = await mongoose.model("Order").find({
        _id: { $in: validOrderIds },
        status: { $in: [OrderStatus.IN_PROGRESS, OrderStatus.PICKED_UP] },
      })
      usedCapacity = orders.reduce((sum, order) => sum + (order.weight || 0), 0)
    }
    const remaining = this.max_weight - usedCapacity
    return remaining < 0 ? 0 : remaining
  } catch (error) {
    logger.error(`Error calculating remaining_capacity for vehicle ${this._id}: ${error.message}`, { error })
    return 0
  }
})

// Order Schema - Updated (removed route field and hasBackhaul)
const orderSchema = new mongoose.Schema(
  {
    shipper: { type: mongoose.Schema.Types.ObjectId, required: true, ref: "User" },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    driver: { type: mongoose.Schema.Types.ObjectId, ref: "Driver" },
    vehicle: { type: mongoose.Schema.Types.ObjectId, ref: "Vehicle" },
    pickup_location: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Location",
      required: true,
    },
    dropoff_location: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Location",
      required: true,
    },
    status: {
      type: String,
      enum: Object.values(OrderStatus),
      default: OrderStatus.PENDING,
    },
    pickup_time: { type: Date },
    dropoff_time: { type: Date },
    weight: { type: Number, required: true, min: [0, "Weight must be positive"] },
    dimensions: {
      length: { type: Number, min: 0, required: true },
      width: { type: Number, min: 0, required: true },
      height: { type: Number, min: 0, required: true },
    },
    priority: { type: String, enum: ["low", "medium", "high"], default: "medium" },
    deadline: { type: Date, required: false },
    documents: [{ type: mongoose.Schema.Types.ObjectId, ref: "Document" }],
    payments: [{ type: mongoose.Schema.Types.ObjectId, ref: "Payment" }],
    linkedOrder: { type: mongoose.Schema.Types.ObjectId, ref: "Order", required: false },
    deliveryConfirmed: { type: Boolean, default: false },
    price: { type: Number, required: true },
    consigner_attachments: [
      {
        file_name: { type: String, required: true },
        url: { type: String, required: true },
        uploaded_at: { type: Date, required: true },
        type: { type: String, required: true },
        size: { type: Number, required: true },
      },
    ],
    estimatedPickupTime: { type: Date },
    estimatedDeliveryTime: { type: Date },
  },
  { timestamps: true },
)

// Add comprehensive indexes
orderSchema.index({ shipper: 1 })
orderSchema.index({ driver: 1 })
orderSchema.index({ vehicle: 1 })
orderSchema.index({ status: 1 })
orderSchema.index({ createdAt: 1 })
orderSchema.index({ pickup_time: 1 })
orderSchema.index({ dropoff_time: 1 })
orderSchema.index({ shipper: 1, status: 1 })
orderSchema.index({ vehicle: 1, status: 1 })
orderSchema.index({ driver: 1, status: 1 })
orderSchema.index({ pickup_location: 1 })
orderSchema.index({ dropoff_location: 1 })
orderSchema.index({ priority: 1 })
orderSchema.index({ deadline: 1 })

// Order status transition validation
const orderStatusTransitions = {
  [OrderStatus.PENDING]: [OrderStatus.IN_PROGRESS, OrderStatus.CANCELED],
  [OrderStatus.IN_PROGRESS]: [OrderStatus.PICKED_UP, OrderStatus.CANCELED],
  [OrderStatus.PICKED_UP]: [OrderStatus.COMPLETED, OrderStatus.CANCELED],
  [OrderStatus.COMPLETED]: [],
  [OrderStatus.CANCELED]: [],
}

orderSchema.pre("save", async function (next) {
  if (!this.isModified("status")) return next()
  if (this.isNew) return next()

  const previousStatus = this._previousStatus || OrderStatus.PENDING
  if (!orderStatusTransitions[previousStatus].includes(this.status)) {
    return next(
      new Error(
        `Invalid status transition from ${previousStatus} to ${this.status}. Valid transitions are: ${orderStatusTransitions[
          previousStatus
        ].join(", ")}`,
      ),
    )
  }

  if (this.status === OrderStatus.IN_PROGRESS) {
    if (!this.driver) {
      return next(new Error("Cannot transition to in_progress without assigning a driver"))
    }
  }

  if (this.status === OrderStatus.PICKED_UP) {
    if (!this.pickup_time) {
      return next(new Error("Cannot transition to picked_up without pickup time"))
    }
  }

  if (this.status === OrderStatus.COMPLETED) {
    if (!this.pickup_time || !this.dropoff_time) {
      return next(new Error("Cannot transition to completed without pickup and dropoff times"))
    }
  }

  next()
})

// Driver Tour Schema (Replaces Route for multi-stop optimization)
const driverTourSchema = new mongoose.Schema(
  {
    driver: { type: mongoose.Schema.Types.ObjectId, ref: "Driver", required: true },
    vehicle: { type: mongoose.Schema.Types.ObjectId, ref: "Vehicle", required: true },
    orders: [{ type: mongoose.Schema.Types.ObjectId, ref: "Order", required: true }],
    status: {
      type: String,
      enum: Object.values(TourStatus),
      default: TourStatus.ACTIVE,
    },
    optimizedGeometry: {
      type: { type: String, enum: ["LineString"], required: true },
      coordinates: { type: [[Number]], required: true },
    },
    waypoints: [
      {
        location: { type: mongoose.Schema.Types.ObjectId, ref: "Location", required: true },
        orderId: { type: mongoose.Schema.Types.ObjectId, ref: "Order", required: true },
        type: { type: String, enum: ["pickup", "dropoff"], required: true },
        sequence: { type: Number, required: true },
        estimatedArrival: { type: Date },
        actualArrival: { type: Date },
        completed: { type: Boolean, default: false },
      },
    ],
    distance: { type: Number, required: true },
    duration: { type: Number, required: true },
    estimatedFuelConsumption: { type: Number },
    startTime: { type: Date, default: Date.now },
    endTime: { type: Date },
    polyline: { type: String, required: true },
  },
  { timestamps: true },
)

driverTourSchema.index({ driver: 1 })
driverTourSchema.index({ vehicle: 1 })
driverTourSchema.index({ status: 1 })
driverTourSchema.index({ startTime: 1 })

// Route Schema (Simplified for basic routing)
const routeSchema = new mongoose.Schema(
  {
    geometry: {
      type: { type: String, enum: ["LineString"], required: true },
      coordinates: [[Number]],
    },
    distance: { type: Number, required: true },
    duration: { type: Number, required: true },
    weatherData: [{ type: mongoose.Schema.Types.ObjectId, ref: "WeatherData", required: false }],
    traffic_data: { type: String, required: false },
    road_condition: { type: String, required: false },
    alternativeRoutes: [
      {
        geometry: { type: String, enum: ["LineString"], coordinates: [[Number]] },
        distance: Number,
        duration: Number,
      },
    ],
    fuelEfficient: { type: Boolean, default: false },
    estimatedFuelConsumption: { type: Number, required: false },
    polyline: { type: String },
  },
  { timestamps: true },
)

routeSchema.index({ distance: 1 })

// Weather Data Schema
const weatherDataSchema = new mongoose.Schema(
  {
    route: { type: mongoose.Schema.Types.ObjectId, ref: "Route", required: true },
    location: {
      latitude: { type: Number, required: true },
      longitude: { type: Number, required: true },
    },
    temperature: { type: Number, required: true },
    condition: { type: String, required: true },
    timestamp: { type: Date, required: true },
  },
  { timestamps: true },
)

weatherDataSchema.index({ route: 1 })
weatherDataSchema.index({ condition: "text" })

// Document Schema (Updated with content field)
const documentSchema = new mongoose.Schema(
  {
    order: { type: mongoose.Schema.Types.ObjectId, ref: "Order", required: true },
    type: { type: String, enum: Object.values(DocumentType), required: true },
    content: { type: String, required: true }, // Added content field to store HTML
    ntn: {
      type: String,
      required: function () {
        return [DocumentType.INVOICE, DocumentType.MANIFEST].includes(this.type)
      },
      match: [/^\d{7}-\d$/, "Invalid NTN format (e.g., 1234567-8)"],
    },
  },
  { timestamps: true },
)

documentSchema.index({ order: 1 })
documentSchema.index({ type: 1 })

// Payment Schema
const paymentSchema = new mongoose.Schema(
  {
    order: { type: mongoose.Schema.Types.ObjectId, ref: "Order", required: true },
    amount: { type: Number, required: true },
    payment_method: { type: String, required: true, enum: Object.values(PaymentType) },
    transaction_id: { type: String, required: true },
    status: {
      type: String,
      enum: Object.values(PaymentStatus),
      default: PaymentStatus.PENDING,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    callback_data: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  { timestamps: true },
)

paymentSchema.index({ order: 1 })
paymentSchema.index({ status: 1 })
paymentSchema.index({ transaction_id: 1 }, { unique: true })

// Referral Schema
const referralSchema = new mongoose.Schema(
  {
    referrer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    referredUser: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    rewardAmount: { type: Number, required: true, default: 100 },
    status: {
      type: String,
      enum: Object.values(ReferralStatus),
      default: ReferralStatus.PENDING,
    },
    payment: { type: mongoose.Schema.Types.ObjectId, ref: "Payment", required: false },
  },
  { timestamps: true },
)

referralSchema.index({ referrer: 1 })
referralSchema.index({ referredUser: 1 })
referralSchema.index({ status: 1 })

// Message Schema
const messageSchema = new mongoose.Schema(
  {
    sender: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    order: { type: mongoose.Schema.Types.ObjectId, ref: "Order", required: true },
    content: { type: String, required: true, trim: true, minlength: 1, maxlength: 1000 },
    readBy: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  },
  { timestamps: true },
)

messageSchema.index({ order: 1, createdAt: -1 })
messageSchema.index({ sender: 1 })
messageSchema.index({ content: "text" })

messageSchema.pre("save", function (next) {
  if (!this.content || this.content.trim().length === 0) {
    return next(new Error("Message content cannot be empty"))
  }
  next()
})

// Notification Schema
const notificationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    type: {
      type: String,
      required: true,
      enum: [
        "account_suspension",
        "account_reactivation",
        "order_assignment",
        "order_status_update",
        "delivery_confirmation",
        "shipment_matched",
        "capacity_threshold",
        "weather_alert",
        "eta_change",
        "payment_success",
        "payment_failure",
        "referral_success",
        "driver_assignment",
        "driver_unassignment",
        "order_created",
        "new_message",
        "proximity_alert",
      ],
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    read: {
      type: Boolean,
      default: false,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    role: { type: String, enum: Object.values(UserRole), required: true },
    expiresAt: {
      type: Date,
      index: { expireAfterSeconds: 0 },
      required: false,
    },
  },
  { timestamps: true },
)

notificationSchema.index({ userId: 1, createdAt: -1, read: 1 })

notificationSchema.pre("save", function (next) {
  if (this.read && !this.expiresAt) {
    this.expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
  }
  next()
})

// Model Exports
export const User = mongoose.model("User", userSchema)
export const Driver = mongoose.model("Driver", driverSchema)
export const Location = mongoose.model("Location", locationSchema)
export const Vehicle = mongoose.model("Vehicle", vehicleSchema)
export const Order = mongoose.model("Order", orderSchema)
export const DriverTour = mongoose.model("DriverTour", driverTourSchema)
export const Route = mongoose.model("Route", routeSchema)
export const WeatherData = mongoose.model("WeatherData", weatherDataSchema)
export const Document = mongoose.model("Document", documentSchema)
export const Payment = mongoose.model("Payment", paymentSchema)
export const Referral = mongoose.model("Referral", referralSchema)
export const Message = mongoose.model("Message", messageSchema)
export const Notification = mongoose.model("Notification", notificationSchema)
export const OTP = mongoose.model("OTP", otpSchema)

// Export enums for use in other files
export const PaymentStatusEnum = PaymentStatus
export const TourStatusEnum = TourStatus