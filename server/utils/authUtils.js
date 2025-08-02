import bcrypt from "bcrypt"
import jwt from "jsonwebtoken"
import crypto from "crypto"

// Hash password
export const hashPassword = async (password) => {
  const salt = await bcrypt.genSalt(10)
  return await bcrypt.hash(password, salt)
}

// Compare password
export const comparePassword = async (enteredPassword, hashedPassword) => {
  return await bcrypt.compare(enteredPassword, hashedPassword)
}

// Generate OTP
export const generateOTP = () => {
  return crypto.randomInt(100000, 999999).toString()
}

// Generate JWT token
export const generateToken = (id) => {
  return jwt.sign({ id }, process.env.ACCESS_TOKEN_SECRET, {
    expiresIn: process.env.ACCESS_TOKEN_EXPIRY,
  })
}

// Generate reset token
export const generateResetToken = (otpId) => {
  return jwt.sign({ id: otpId }, process.env.RESET_TOKEN_SECRET, {
    expiresIn: "5m",
  })
}

// Set token in HTTP-only cookie
export const sendTokenResponse = (user, statusCode, res) => {
  const token = generateToken(user._id)

  const options = {
    expires: new Date(Date.now() + 24 * 60 * 60 * 1000),
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
  }

  res
    .status(statusCode)
    .cookie("token", token, options)
    .json({
      success: true,
      token,
      user: {
        _id: user._id,
        full_name: user.full_name,
        email: user.email,
        role: user.role,
        profile_picture: user.profile_picture,
        referralCode: user.referralCode,
      },
    })
}

// Normalize phone number to standard format
export const normalizePhoneNumber = (phone) => {
  let cleaned = phone.replace(/[^\d+]/g, "")
  if (cleaned.startsWith("0")) {
    cleaned = "+92" + cleaned.slice(1)
  } else if (cleaned.startsWith("92")) {
    cleaned = "+" + cleaned
  }
  if (!cleaned.startsWith("+")) {
    cleaned = "+" + cleaned
  }
  return cleaned
}