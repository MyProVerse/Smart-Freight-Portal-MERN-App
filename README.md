# Smart Freight Portal

A full-stack logistics platform built with the MERN stack, designed to optimize freight management through AI-driven tools, real-time tracking, and automated processes.

## 📋 Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Installation](#installation)
- [Usage](#usage)
- [API Documentation](#api-documentation)
- [Contributing](#contributing)
- [License](#license)
- [Contact](#contact)

## 🚀 Overview

The Smart Freight Portal is a comprehensive web-based logistics platform that addresses inefficiencies in the freight industry such as underutilized truck capacity, manual processes, and delayed deliveries. Built with modern technologies, it provides real-time tracking, automated documentation, and intelligent route optimization.

## ✨ Features

- **🔄 Real-time Shipment Tracking**: Live updates on shipment locations and statuses using Socket.IO
- **📄 Automated Documentation**: Auto-generates invoices, manifests, and compliance documents with PDFkit
- **💰 Dynamic Pricing**: Calculates pricing based on weight, distance, and market demand
- **🗺️ Route Optimization**: Integrates Google Maps API for efficient route planning
- **📦 Load Management**: Maximizes truck capacity and reduces empty miles with AI-driven optimization
- **💬 Seamless Communication**: Real-time messaging between stakeholders via Socket.IO
- **🔒 Secure Payment Processing**: JazzCash integration for secure transactions
- **📊 Predictive Analytics**: Data-driven insights for decision-making
- **👥 Role-based Access**: Separate dashboards for shippers, carriers, drivers, and admins

## 🛠️ Tech Stack

### Frontend
- **React.js** - Dynamic user interface
- **React-Bootstrap** - UI components and styling
- **Framer Motion** - Smooth animations and transitions
- **Socket.IO-Client** - Real-time communication
- **React Router** - Client-side routing
- **Axios** - HTTP requests
- **Recharts** - Data visualization
- **React Hook Form** - Form handling

### Backend
- **Node.js** - Runtime environment
- **Express.js** - Web framework for RESTful APIs
- **MongoDB** - NoSQL database
- **Mongoose** - MongoDB ODM
- **Socket.IO** - Real-time bidirectional communication
- **JWT & bcrypt** - Authentication and password hashing
- **Nodemailer** - Email notifications
- **Cloudinary** - Image and file uploads
- **Winston** - Logging

### External APIs
- **Google Maps API** - Route optimization and tracking
- **JazzCash API** - Payment processing
- **Twilio** - SMS notifications

## 📁 Project Structure

```
Smart-Freight-Portal/
├── client/                 # Frontend React application
│   ├── public/            # Static assets
│   ├── src/
│   │   ├── components/    # Reusable components
│   │   ├── contexts/      # React contexts
│   │   ├── pages/         # Page components
│   │   └── services/      # API services
│   └── package.json
├── server/                # Backend Node.js application
│   ├── config/           # Configuration files
│   ├── controllers/      # Route controllers
│   ├── middleware/       # Custom middleware
│   ├── models/          # Database models
│   ├── routes/          # API routes
│   ├── services/        # Business logic services
│   ├── utils/           # Utility functions
│   └── package.json
├── .gitignore
├── LICENSE
└── README.md
```

## 🚀 Installation

### Prerequisites

- **Node.js** v16+ (includes npm)
- **MongoDB** (Local instance or MongoDB Atlas)
- **Git** for cloning the repository
- API keys for Google Maps, JazzCash, Twilio, Cloudinary, and SMTP

### Setup Steps

1. **Clone the Repository**
   ```bash
   git clone https://github.com/MyProVerse/Smart-Freight-Portal-MERN-App.git
   cd Smart-Freight-Portal-MERN-App
   ```

2. **Environment Variables**

   **Server (.env in server directory):**
   ```env
   # Database
   MONGO_URI=<your_mongo_uri>
   
   # JWT Configuration
   ACCESS_TOKEN_SECRET=<your_jwt_secret>
   ACCESS_TOKEN_EXPIRY=1d
   RESET_TOKEN_SECRET=<your_reset_token_secret>
   RESET_TOKEN_EXPIRY=10m
   
   # Cloudinary
   CLOUDINARY_CLOUD_NAME=<your_cloudinary_name>
   CLOUDINARY_API_SECRET=<your_cloudinary_api_secret>
   CLOUDINARY_API_KEY=<your_cloudinary_api_key>
   
   # Server Configuration
   PORT=8000
   NODE_ENV=development
   FRONTEND_URL=http://localhost:3000
   
   # External APIs
   GOOGLE_MAPS_API_KEY=<your_google_maps_api_key>
   JAZZCASH_API_KEY=<your_jazzcash_api_key>
   JAZZCASH_SECRET=<your_jazzcash_secret>
   TWILIO_PHONE=<your_twilio_phone>
   TWILIO_SID=<your_twilio_sid>
   TWILIO_AUTH_TOKEN=<your_twilio_auth_token>
   
   # Pricing Configuration
   BASE_RATE_PKR=500
   WEIGHT_RATE_PKR=50
   DISTANCE_RATE_PKR=10
   VOLUME_RATE_PKR=100
   FUEL_PRICE_PKR=300
   
   # Email Configuration
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=587
   SMTP_USER=<your_smtp_user>
   SMTP_PASS=<your_smtp_password>
   EMAIL_FROM=<your_email>
   ```

   **Client (.env in client directory):**
   ```env
   VITE_GOOGLE_MAPS_API_KEY=<your_google_maps_api_key>
   VITE_BACKEND_URL=http://localhost:8000
   ```

3. **Install Dependencies**

   **Backend:**
   ```bash
   cd server
   npm install
   ```

   **Frontend:**
   ```bash
   cd ../client
   npm install
   ```

4. **Run the Application**

   **Start Backend (Terminal 1):**
   ```bash
   cd server
   npm run dev
   ```

   **Start Frontend (Terminal 2):**
   ```bash
   cd client
   npm run dev
   ```

5. **Access the Application**
   - Open your browser at `http://localhost:3000`
   - Register or log in to explore the platform

## 📖 Usage

### User Roles
- **Shippers**: Create and manage shipment orders
- **Carriers**: Accept and manage transportation requests
- **Drivers**: Track routes and update delivery status
- **Admins**: Oversee platform operations and analytics

### Key Workflows
1. **Order Creation**: Shippers create shipment requests with pickup/delivery details
2. **Carrier Matching**: System matches orders with available carriers
3. **Real-time Tracking**: Live location updates throughout the journey
4. **Payment Processing**: Automated invoicing and secure payments
5. **Analytics Dashboard**: Performance metrics and insights

## 📚 API Documentation

### Authentication Endpoints
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `POST /api/auth/logout` - User logout
- `POST /api/auth/forgot-password` - Password reset request

### Order Management
- `GET /api/orders` - Get all orders
- `POST /api/orders` - Create new order
- `PUT /api/orders/:id` - Update order
- `DELETE /api/orders/:id` - Delete order

### Real-time Features
- Socket.IO events for live tracking
- Real-time notifications
- Live chat between stakeholders

## 🤝 Contributing

We welcome contributions! Please follow these steps:

1. **Fork the repository**
2. **Create a feature branch**
   ```bash
   git checkout -b feature/YourFeature
   ```
3. **Commit your changes**
   ```bash
   git commit -m "Add YourFeature"
   ```
4. **Push to your branch**
   ```bash
   git push origin feature/YourFeature
   ```
5. **Open a Pull Request**

### Development Guidelines
- Follow existing code style and conventions
- Write meaningful commit messages
- Include tests for new features
- Update documentation as needed

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 📞 Contact

**Developer**: Ali Zaman (@MyProVerse)
- **Email**: alizaman6780@gmail.com
- **LinkedIn**: [Ali Zaman - Full Stack Developer](https://linkedin.com/in/ali-zaman-dev)
- **GitHub**: [@MyProVerse](https://github.com/MyProVerse)

---

⭐ **Star this repository if you find it helpful!**

🐛 **Found a bug?** [Open an issue](https://github.com/MyProVerse/Smart-Freight-Portal-MERN-App/issues)

💡 **Have a feature request?** [Start a discussion](https://github.com/MyProVerse/Smart-Freight-Portal-MERN-App/discussions)