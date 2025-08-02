import { Notification, UserRole, Order } from "../models/index.js"
import { logger } from "../utils/logger.js"

export class NotificationService {
  // Create notification
  static async createNotification(notificationData) {
    try {
      const notification = new Notification(notificationData)
      await notification.save()

      // Emit real-time notification
      if (global.io) {
        global.io.to(`user_${notificationData.userId}`).emit("new_notification", {
          notificationId: notification._id,
          type: notificationData.type,
          message: notificationData.message,
          metadata: notificationData.metadata,
          createdAt: notification.createdAt,
        })
      }

      logger.info(`Notification created for user ${notificationData.userId}: ${notificationData.type}`)
      return notification
    } catch (error) {
      logger.error(`Failed to create notification: ${error.message}`)
      throw error
    }
  }

  // Create bulk notifications for role
  static async createRoleNotification(role, notificationData) {
    try {
      const { User } = await import("../models/index.js")
      const users = await User.find({ role, isBlocked: false }).select("_id")

      const notifications = users.map((user) => ({
        ...notificationData,
        userId: user._id,
        role,
      }))

      const savedNotifications = await Notification.insertMany(notifications)

      // Emit real-time notifications
      if (global.io) {
        savedNotifications.forEach((notification) => {
          global.io.to(`user_${notification.userId}`).emit("new_notification", {
            notificationId: notification._id,
            type: notification.type,
            message: notification.message,
            metadata: notification.metadata,
            createdAt: notification.createdAt,
          })
        })
      }

      logger.info(`Bulk notification created for role ${role}: ${notificationData.type}`)
      return notifications
    } catch (error) {
      logger.error(`Failed to create bulk notification: ${error.message}`)
      throw error
    }
  }

  // Send order created notification
  static async sendOrderCreatedNotification(order) {
    try {
      const notifications = []

      // Notify shipper
      notifications.push(
        this.createNotification({
          userId: order.shipper._id,
          type: "order_created",
          message: `New order #${order._id.toString().slice(-6)} created successfully`,
          role: UserRole.SHIPPER,
          metadata: { orderId: order._id },
        })
      )

      // Notify customer
      notifications.push(
        this.createNotification({
          userId: order.customer._id,
          type: "order_created",
          message: `Your order #${order._id.toString().slice(-6)} has been created`,
          role: UserRole.CUSTOMER,
          metadata: { orderId: order._id },
        })
      )

      await Promise.all(notifications)
    } catch (error) {
      logger.error(`Failed to send order created notification: ${error.message}`)
    }
  }

  // Send order assignment notification
  static async sendOrderAssignmentNotification(orderId, driverId) {
    try {
      const { Driver } = await import("../models/index.js")
      const driver = await Driver.findById(driverId).populate("user")

      if (driver) {
        await this.createNotification({
          userId: driver.user._id,
          type: "order_assignment",
          message: `New order assigned to you. Order ID: ${orderId}`,
          role: UserRole.DRIVER,
          metadata: { orderId },
        })
      }
    } catch (error) {
      logger.error(`Failed to send order assignment notification: ${error.message}`)
    }
  }

  // Send driver assignment notification
  static async sendDriverAssignmentNotification(vehicleId, driverId) {
    try {
      const { Driver, Vehicle } = await import("../models/index.js")
      const driver = await Driver.findById(driverId).populate("user")
      const vehicle = await Vehicle.findById(vehicleId)

      if (driver && vehicle) {
        await this.createNotification({
          userId: driver.user._id,
          type: "driver_assignment",
          message: `You have been assigned to vehicle ${vehicle.licence_plate}`,
          role: UserRole.DRIVER,
          metadata: { vehicleId, licence_plate: vehicle.licence_plate },
        })
      }
    } catch (error) {
      logger.error(`Failed to send driver assignment notification: ${error.message}`)
    }
  }

  // Send driver unassignment notification
  static async sendDriverStatusUpdateNotification(driverId, status) {
    try {
      const { Driver } = await import("../models/index.js");
      const driver = await Driver.findById(driverId).populate("user");

      if (driver) {
        await this.createNotification({
          userId: driver.user._id,
          type: "driver_status_update",
          message: `Your status has been updated to ${status}`,
          role: UserRole.DRIVER,
          metadata: { driverId, status },
        });
      }
    } catch (error) {
      logger.error(`Failed to send driver status update notification: ${error.message}`);
    }
  }

  static async sendDriverUnassignmentNotification(vehicleId, driverId) {
    try {
      const { Driver, Vehicle } = await import("../models/index.js")
      const driver = await Driver.findById(driverId).populate("user")
      const vehicle = await Vehicle.findById(vehicleId)

      if (driver && vehicle) {
        await this.createNotification({
          userId: driver.user._id,
          type: "driver_unassignment",
          message: `You have been unassigned from vehicle ${vehicle.licence_plate}`,
          role: UserRole.DRIVER,
          metadata: { vehicleId, licence_plate: vehicle.licence_plate },
        })
      }
    } catch (error) {
      logger.error(`Failed to send driver unassignment notification: ${error.message}`)
    }
  }

  // Send delivery confirmation notification
  static async sendDeliveryConfirmationNotification(orderId, shipperId, customerId) {
    try {
      const notifications = []

      // Notify shipper
      notifications.push(
        this.createNotification({
          userId: shipperId,
          type: "delivery_confirmation",
          message: `Order ${orderId} has been delivered successfully`,
          role: UserRole.SHIPPER,
          metadata: { orderId },
        }),
      )

      // Notify customer if exists
      if (customerId) {
        notifications.push(
          this.createNotification({
            userId: customerId,
            type: "delivery_confirmation",
            message: `Your order ${orderId} has been delivered`,
            role: UserRole.CUSTOMER,
            metadata: { orderId },
          }),
        )
      }

      await Promise.all(notifications)
    } catch (error) {
      logger.error(`Failed to send delivery confirmation notifications: ${error.message}`)
    }
  }

  // Send weather alert notification
  static async sendWeatherAlertNotification(driverId, weatherData) {
    try {
      const { Driver } = await import("../models/index.js")
      const driver = await Driver.findById(driverId).populate("user")

      if (driver) {
        await this.createNotification({
          userId: driver.user._id,
          type: "weather_alert",
          message: `Weather alert: ${weatherData.condition} on your route. Drive safely!`,
          role: UserRole.DRIVER,
          metadata: { weatherData },
        })
      }
    } catch (error) {
      logger.error(`Failed to send weather alert notification: ${error.message}`)
    }
  }

  // Send backhaul opportunity notification
  static async sendBackhaulNotification(carrierId, backhaulData) {
    try {
      await this.createNotification({
        userId: carrierId,
        type: "backhaul_opportunity",
        message: `New backhaul opportunity available near your delivery location`,
        role: UserRole.CARRIER,
        metadata: { backhaulData },
      })
    } catch (error) {
      logger.error(`Failed to send backhaul notification: ${error.message}`)
    }
  }

  // Send referral success notification
  static async sendReferralSuccessNotification(referrerId, referredUserName) {
    try {
      await this.createNotification({
        userId: referrerId,
        type: "referral_success",
        message: `Congratulations! ${referredUserName} joined using your referral code. You earned 100 XP points!`,
        role: null, // Can be any role
        metadata: { referredUserName, xpEarned: 100 },
      })
    } catch (error) {
      logger.error(`Failed to send referral success notification: ${error.message}`)
    }
  }

  // Mark notification as read
  static async markAsRead(notificationId, userId) {
    try {
      const notification = await Notification.findOneAndUpdate(
        { _id: notificationId, userId },
        { read: true },
        { new: true },
      )

      return notification
    } catch (error) {
      logger.error(`Failed to mark notification as read: ${error.message}`)
      throw error
    }
  }

  // Mark all notifications as read for user
  static async markAllAsRead(userId) {
    try {
      await Notification.updateMany({ userId, read: false }, { read: true })

      logger.info(`All notifications marked as read for user ${userId}`)
    } catch (error) {
      logger.error(`Failed to mark all notifications as read: ${error.message}`)
      throw error
    }
  }

  // Get unread count
  static async getUnreadCount(userId) {
    try {
      const count = await Notification.countDocuments({
        userId,
        read: false,
      })

      return count
    } catch (error) {
      logger.error(`Failed to get unread count: ${error.message}`)
      return 0
    }
  }

  // Clean up old read notifications
  static async cleanupOldNotifications() {
    try {
      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)

      const result = await Notification.deleteMany({
        read: true,
        createdAt: { $lt: thirtyDaysAgo },
      })

      logger.info(`Cleaned up ${result.deletedCount} old notifications`)
      return result.deletedCount
    } catch (error) {
      logger.error(`Failed to cleanup old notifications: ${error.message}`)
      return 0
    }
  }

  // Send order picked up notification
  static async sendOrderPickedUpNotification(order) {
    try {
      const notifications = []

      // Notify shipper
      notifications.push(
        this.createNotification({
          userId: order.shipper._id,
          type: "order_status_update",
          message: `Order #${order._id.toString().slice(-6)} has been picked up`,
          role: UserRole.SHIPPER,
          metadata: { orderId: order._id, status: order.status },
        })
      )

      // Notify customer
      notifications.push(
        this.createNotification({
          userId: order.customer._id,
          type: "order_status_update",
          message: `Your order #${order._id.toString().slice(-6)} has been picked up`,
          role: UserRole.CUSTOMER,
          metadata: { orderId: order._id, status: order.status },
        })
      )

      await Promise.all(notifications)
    } catch (error) {
      logger.error(`Failed to send order picked up notification: ${error.message}`)
    }
  }

  // Send order completed notification
  static async sendOrderCompletedNotification(order) {
    try {
      const notifications = []

      // Notify shipper
      notifications.push(
        this.createNotification({
          userId: order.shipper._id,
          type: "order_status_update",
          message: `Order #${order._id.toString().slice(-6)} has been completed`,
          role: UserRole.SHIPPER,
          metadata: { orderId: order._id, status: order.status },
        })
      )

      // Notify customer
      notifications.push(
        this.createNotification({
          userId: order.customer._id,
          type: "order_status_update",
          message: `Your order #${order._id.toString().slice(-6)} has been completed`,
          role: UserRole.CUSTOMER,
          metadata: { orderId: order._id, status: order.status },
        })
      )

      await Promise.all(notifications)
    } catch (error) {
      logger.error(`Failed to send order completed notification: ${error.message}`)
    }
  }

  // Send order cancelled notification
  static async sendOrderCancelledNotification(order, reason) {
    try {
      const notifications = []

      // Notify shipper
      notifications.push(
        this.createNotification({
          userId: order.shipper._id,
          type: "order_status_update",
          message: `Order #${order._id.toString().slice(-6)} has been cancelled${reason ? `: ${reason}` : ""}`,
          role: UserRole.SHIPPER,
          metadata: { orderId: order._id, status: order.status, reason },
        })
      )

      // Notify customer
      notifications.push(
        this.createNotification({
          userId: order.customer._id,
          type: "order_status_update",
          message: `Your order #${order._id.toString().slice(-6)} has been cancelled${reason ? `: ${reason}` : ""}`,
          role: UserRole.CUSTOMER,
          metadata: { orderId: order._id, status: order.status, reason },
        })
      )

      // Notify driver if assigned
      if (order.driver) {
        const { Driver } = await import("../models/index.js")
        const driver = await Driver.findById(order.driver._id).populate("user")
        if (driver) {
          notifications.push(
            this.createNotification({
              userId: driver.user._id,
              type: "order_status_update",
              message: `Order #${order._id.toString().slice(-6)} has been cancelled${reason ? `: ${reason}` : ""}`,
              role: UserRole.DRIVER,
              metadata: { orderId: order._id, status: order.status, reason },
            })
          )
        }
      }

      await Promise.all(notifications)
    } catch (error) {
      logger.error(`Failed to send order cancelled notification: ${error.message}`)
    }
  }

  // Send proximity alert notification
  static async sendProximityAlert(order, type, distance) {
    try {
      const notifications = []

      const locationType = type === "pickup" ? "pickup location" : "delivery location"

      // Notify shipper
      notifications.push(
        this.createNotification({
          userId: order.shipper._id,
          type: "proximity_alert",
          message: `Driver is ${Math.round(distance)} meters from the ${locationType} for order #${order._id.toString().slice(-6)}`,
          role: UserRole.SHIPPER,
          metadata: { orderId: order._id, distance, locationType },
        })
      )

      // Notify customer
      notifications.push(
        this.createNotification({
          userId: order.customer._id,
          type: "proximity_alert",
          message: `Driver is ${Math.round(distance)} meters from the ${locationType} for your order #${order._id.toString().slice(-6)}`,
          role: UserRole.CUSTOMER,
          metadata: { orderId: order._id, distance, locationType },
        })
      )

      await Promise.all(notifications)
    } catch (error) {
      logger.error(`Failed to send proximity alert notification: ${error.message}`)
    }
  }

  // Send delivery confirmed notification
  static async sendDeliveryConfirmedNotification(order) {
    try {
      const notifications = []

      // Notify shipper
      notifications.push(
        this.createNotification({
          userId: order.shipper._id,
          type: "delivery_confirmation",
          message: `Delivery confirmed for order #${order._id.toString().slice(-6)}`,
          role: UserRole.SHIPPER,
          metadata: { orderId: order._id },
        })
      )

      // Notify driver if assigned
      if (order.driver) {
        const { Driver } = await import("../models/index.js")
        const driver = await Driver.findById(order.driver._id).populate("user")
        if (driver) {
          notifications.push(
            this.createNotification({
              userId: driver.user._id,
              type: "delivery_confirmation",
              message: `Delivery confirmed for order #${order._id.toString().slice(-6)}`,
              role: UserRole.DRIVER,
              metadata: { orderId: order._id },
            })
          )
        }
      }

      await Promise.all(notifications)
    } catch (error) {
      logger.error(`Failed to send delivery confirmed notification: ${error.message}`)
    }
  }
}