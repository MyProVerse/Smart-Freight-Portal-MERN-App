<<<<<<< HEAD
Smart Freight Portal
The Smart Freight Portal is a full-stack web-based logistics platform designed to optimize freight management using AI-driven tools. Built with the MERN stack (MongoDB, Express.js, React.js, Node.js), it addresses inefficiencies in the logistics industry such as underutilized truck capacity, manual processes, and delayed deliveries.
Repository Description
Smart Freight Portal is a full-stack logistics platform built with the MERN stack, designed to optimize freight management through AI-driven tools, real-time tracking, and automated processes.
=======
# Smart Freight Portal

Smart Freight Portal is a full-stack logistics platform built with the MERN stack, designed to optimize freight management through AI-driven tools, real-time tracking, and automated processes.

## Repository Description

The Smart Freight Portal is a full-stack web-based logistics platform designed to optimize freight management using AI-driven tools. Built with the MERN stack (MongoDB, Express.js, React.js, Node.js), it addresses inefficiencies in the logistics industry such as underutilized truck capacity, manual processes, and delayed deliveries.
>>>>>>> 74155af
Features

Real-time Shipment Tracking: Provides live updates on shipment locations and statuses using Socket.IO.
Automated Documentation: Generates invoices, manifests, and compliance documents automatically with PDFkit.
Dynamic Pricing: Calculates pricing based on weight, distance, and market demand using custom algorithms.
Route Optimization: Integrates Google Maps API for efficient route planning.
Load Management: Maximizes truck capacity and reduces empty miles with AI-driven optimization.
Seamless Communication: Facilitates real-time messaging between stakeholders via Socket.IO.
Secure Payment Processing: Supports JazzCash integration for secure transactions.
Predictive Analytics: Offers insights for decision-making using historical data.

Project Structure
The repository is organized into two main subdirectories:

client: Frontend built with React.js and React-Bootstrap, responsible for the user interface and client-side logic.
server: Backend built with Node.js and Express.js, handling API endpoints, business logic, and database interactions.

Both directories have their own .env files (gitignored) and package.json files for dependencies.
Tech Stack
Frontend

React.js: For building a responsive and dynamic user interface.
React-Bootstrap: For styling with pre-built Bootstrap components.
Framer Motion: For smooth animations and transitions.
Socket.IO-Client: For real-time communication with the backend.
React Router: For client-side routing.
Axios: For making HTTP requests to the backend.

Backend

Node.js: Runtime environment for the server.
Express.js: Web framework for building RESTful APIs.
MongoDB: NoSQL database for scalable data storage.
Mongoose: ODM for MongoDB to manage schemas and queries.
Socket.IO: For real-time bidirectional communication.
JWT & bcrypt: For authentication and password hashing.
Nodemailer: For email notifications.
Cloudinary: For image and file uploads.

External APIs

Google Maps API: For route optimization and tracking.
OpenWeatherMap API: For weather data integration (optional).
JazzCash API: For payment processing.
Twilio: For SMS notifications.

Dependencies
Refer to client/package.json and server/package.json for a complete list of dependencies. Key ones include:

Client: react, react-dom, axios, socket.io-client, framer-motion, react-bootstrap, bootstrap.
Server: express, mongoose, socket.io, jsonwebtoken, bcrypt, nodemailer.

Installation and Setup
To run the Smart Freight Portal locally, follow these steps:
Prerequisites

Node.js: v16+ (includes npm)
MongoDB: Local instance or MongoDB Atlas
Git: For cloning the repository
API keys for Google Maps, JazzCash, Twilio, Cloudinary, and SMTP (e.g., Gmail)

Steps

Clone the Repository
<<<<<<< HEAD
git clone https://github.com/MyProVerse/smart-freight-portal.git
cd smart-freight-portal
=======
git clone https://github.com/MyProVerse/Smart-Freight-Portal-MERN-App.git
cd Smart-Freight-Portal-MERN-App
>>>>>>> 74155af


Set Up Environment Variables

Server: Create a .env file in the server directory with the following placeholders:
MONGO_URI=<your_mongo_uri>
ACCESS_TOKEN_SECRET=<your_jwt_secret>
ACCESS_TOKEN_EXPIRY=1d
RESET_TOKEN_SECRET=<your_reset_token_secret>
RESET_TOKEN_EXPIRY=10m
CLOUDINARY_CLOUD_NAME=<your_cloudinary_name>
CLOUDINARY_API_SECRET=<your_cloudinary_api_secret>
CLOUDINARY_API_KEY=<your_cloudinary_api_key>
PORT=8000
NODE_ENV=development
FRONTEND_URL=http://localhost:3000
GOOGLE_MAPS_API_KEY=<your_google_maps_api_key>
JAZZCASH_API_KEY=<your_jazzcash_api_key>
JAZZCASH_SECRET=<your_jazzcash_secret>
TWILIO_PHONE=<your_twilio_phone>
TWILIO_SID=<your_twilio_sid>
TWILIO_AUTH_TOKEN=<your_twilio_auth_token>
BASE_RATE_PKR=500
WEIGHT_RATE_PKR=50
DISTANCE_RATE_PKR=10
VOLUME_RATE_PKR=100
FUEL_PRICE_PKR=300
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=<your_smtp_user>
SMTP_PASS=<your_smtp_password>
EMAIL_FROM=<your_email>


Replace placeholders (e.g., <your_mongo_uri>) with your actual credentials.
Variables like BASE_RATE_PKR configure dynamic pricing.


Client: Create a .env file in the client directory with:
VITE_GOOGLE_MAPS_API_KEY=<your_google_maps_api_key>
VITE_BACKEND_URL=http://localhost:8000


Ensure VITE_BACKEND_URL matches the server's PORT.




Install Dependencies

For the server:
cd server
npm install


For the client:
cd ../client
npm install




Run the Application

Start the server:
cd server
npm run dev


Uses nodemon for auto-reloading during development.


Start the client (in a separate terminal):
cd client
npm run dev


Opens at http://localhost:3000 by default (Vite server).




Access the Application

Open your browser at http://localhost:3000.
Register or log in to explore the dashboard and features.



Usage

Login/Register: Access the platform via the login or registration page.
Dashboard: Role-based dashboards for shippers, carriers, drivers, and admins.
Shipment Management: Create, track, and manage shipments with real-time updates.
Communication: Use the messaging system for stakeholder coordination.

Contributing
Contributions are welcome! To contribute:

Fork the repository.
Create a feature branch:git checkout -b feature/YourFeature


Commit your changes:git commit -m "Add YourFeature"


Push to your branch:git push origin feature/YourFeature


Open a pull request on GitHub.

Please ensure your code follows the project's style guide and includes relevant tests.
Contact
For inquiries or support, reach out to the project lead:

Developer: Ali Zaman (@MyProVerse)
Email: alizaman6780@gmail.com
LinkedIn: Ali Zaman - Full Stack Developer

Check out my GitHub profile for more details!
License
<<<<<<< HEAD
This project is licensed under the MIT License - see the LICENSE file for details.
=======
This project is licensed under the MIT License - see the LICENSE file for details.

>>>>>>> 74155af
