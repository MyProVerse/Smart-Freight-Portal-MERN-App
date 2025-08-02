// components/common/SplashScreen.jsx
import { motion } from "framer-motion"
import { FiTruck } from "react-icons/fi"

const SplashScreen = () => {
  return (
    <div className="splash-container">
      <motion.div
        initial={{ opacity: 0, scale: 0.5 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.8, ease: "easeOut" }}
      >
        <FiTruck className="splash-logo" />
      </motion.div>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.5, duration: 0.8 }}
        className="splash-text"
      >
        Smart Freight Portal
      </motion.div>
      <div className="splash-background" />
    </div>
  )
}

export default SplashScreen