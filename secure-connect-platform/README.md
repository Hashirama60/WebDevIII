# Secure Connect and Communication Platform (Lab 4)

A backend-driven secure authentication, RBAC-protected Notes API, EventEmitter-powered audit/notification system, and real-time Socket.IO chat platform built strictly with Node.js, Express, JWT (`jsonwebtoken`), `bcrypt`, `dotenv`, `Socket.IO`, and MongoDB (`mongoose`).

## Project Structure

- `server.js` — Express + HTTP + Socket.IO entry point
- `config/db.js` — MongoDB connection via Mongoose
- `events/appEvents.js` — Node.js `EventEmitter` bus for domain/security events
- `models/User.js` — User schema with `bcrypt` password hashing and RBAC `role`
- `models/Note.js` — Note schema with `owner` reference and timestamps
- `middleware/authMiddleware.js` — JWT extraction (Bearer + Cookie), verification, and `authorizeRoles` RBAC guard
- `controllers/` — `authController.js`, `notesController.js`, `adminController.js`
- `routes/` — `authRoutes.js`, `notesRoutes.js`, `adminRoutes.js`
- `sockets/chatSocket.js` — Socket.IO rooms, real-time chat, optional JWT auth, and EventEmitter-to-socket note notifications
- `public/index.html` — Interactive test UI for Auth, Notes CRUD, and Real-Time Chat

## Setup & Running

1. Ensure MongoDB is running locally on `mongodb://127.0.0.1:27017` (or set `MONGO_URI` in `.env`).
2. Configure `.env` (already created from `.env.example`):
   ```env
   PORT=5000
   MONGO_URI=mongodb://127.0.0.1:27017/secure_connect
   JWT_SECRET=lab4_secure_connect_jwt_secret_key_2026
   JWT_EXPIRES_IN=1d
   ADMIN_SECRET=lab4_admin_secret_2026
   SOCKET_AUTH_REQUIRED=false
   ```
3. Install dependencies and start the server:
   ```bash
   npm install
   npm start
   ```
4. Open `http://localhost:5000` in your browser or test endpoints with Postman/curl.

## API Endpoints

### Auth (`/api/auth`)
- `POST /api/auth/signup` — Register user (`username`, `email`, `password`; optional `adminSecret` for admin)
- `POST /api/auth/login` — Authenticate (`email` or `username`, `password`); returns JWT & sets `HttpOnly` `token` cookie
- `POST /api/auth/logout` — Clears `token` cookie
- `GET /api/auth/me` — Get current user profile (protected)

### Notes (`/api/notes`, JWT required)
- `POST /api/notes` — Create a note (`title`, `content`)
- `GET /api/notes` — List caller's notes (`?all=true` for admin)
- `GET /api/notes/:id` — Get a note (owner or admin)
- `PUT /api/notes/:id` / `PATCH /api/notes/:id` — Update a note (owner or admin)
- `DELETE /api/notes/:id` — Delete a note (owner or admin)

### Admin (`/api/admin`, JWT + `admin` role required)
- `GET /api/admin/users` — List all users (without passwords)
- `GET /api/admin/notes` — List all notes across users
- `PATCH /api/admin/users/:id/role` — Update a user's role (`user` | `admin`)

## Socket.IO Events

- Client -> Server: `joinRoom` (`{ room, username }` or `"general"`), `chatMessage` (`{ room, message, username }`)
- Server -> Client: `chatMessage`, `systemMessage`, `note:event`
