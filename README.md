# MediSlot — Clinic Appointment Booking System

> **ITUE301: Advanced Web Development Frameworks · Set B**  
> Full-stack clinic appointment scheduling, doctor availability management, in-memory caching, and non-blocking event-driven reminders built on **React (Vite)**, **Express.js**, and **MongoDB (Mongoose)**.

![React](https://img.shields.io/badge/React-18-0f766e?style=flat-square&logo=react)
![Vite](https://img.shields.io/badge/Vite-5.4-0f766e?style=flat-square&logo=vite)
![Express](https://img.shields.io/badge/Express.js-4.19-1e293b?style=flat-square&logo=express)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose_8-15803d?style=flat-square&logo=mongodb)
![JWT](https://img.shields.io/badge/Auth-JWT_%2B_bcrypt-1d4ed8?style=flat-square)
![NodeCache](https://img.shields.io/badge/Cache-node--cache-c2410c?style=flat-square)
[![Live Demo](https://img.shields.io/badge/Live_Demo-medislot.pages.dev-0a7a64?style=flat-square)](https://medislot.pages.dev/my-appointments)

> **Live Hosted Server (Frontend Demo):** [https://medislot.pages.dev/my-appointments](https://medislot.pages.dev/my-appointments) ([Home](https://medislot.pages.dev/))

---

## Architecture Overview

```mermaid
flowchart LR
    UI["React SPA (Vite :5173)<br/>Login | Book | MyAppointments | Lazy DoctorPanel"]
    MW["Express Pipeline (:5000)<br/>requestLogger → CORS → authGuard → authorize → validateAppointment"]
    CACHE["node-cache<br/>key: doctors:all (60s TTL)"]
    DB[("MongoDB<br/>users | doctors | appointments")]
    EVT["AppointmentEvents (EventEmitter)<br/>async 2s reminderListener"]

    UI -->|fetch + Bearer JWT| MW
    MW -->|GET /doctors| CACHE
    CACHE -->|MISS| DB
    MW -->|CRUD & clash check| DB
    MW -->|201 sent immediately| UI
    MW -.->|emit appointment-booked| EVT
```

---

## Quick Start (Windows 1-Click Launchers)

| Script | Purpose |
| :--- | :--- |
| **`start.bat`** | Checks MongoDB, creates `.env` files if missing, starts Backend (`:5000`) & Frontend (`:5173`), and opens `http://localhost:5173` |
| **`stop.bat`** | Stops processes listening on ports `5000` and `5173` and closes both dev terminal windows |

> **First-time DB seed:** Before opening the app for the first time, run `cd backend && npm run seed` once to populate the 4 doctors, 5 demo accounts, and 5 sample appointments.

---

## Manual Setup & Run Instructions

### Prerequisites
- **Node.js** `v18+` (verified on `v24.20.0`) and **npm**
- **MongoDB** running locally on `127.0.0.1:27017` (or MongoDB Atlas)

### 1. Environment Configuration
1. Copy `backend/.env.example` → `backend/.env`:
   ```env
   PORT=5000
   MONGO_URI=mongodb://127.0.0.1:27017/medislot_exam
   JWT_SECRET=your_jwt_secret_here
   ```
2. Copy `frontend/.env.example` → `frontend/.env`:
   ```env
   VITE_API_URL=http://localhost:5000
   ```

### 2. Backend Setup & Seed
```bash
cd backend
npm install
npm run seed      # Seeds 4 doctors (1 unavailable), patient & doctor users, 3 appointments
npm start         # Runs: node server.js (http://localhost:5000)
```

### 3. Frontend Setup
```bash
cd frontend
npm install
npm run dev       # Starts Vite dev server on http://localhost:5173
```

### Seeded Demo Accounts & Doctor Directory

#### Patient Account
| Name | Role | Email | Password |
| :--- | :--- | :--- | :--- |
| Chaitanya Thakar | `patient` | `patient@medislot.com` | `Patient@123` |

#### Listed Doctors (MongoDB IDs + Login Credentials)
| Doctor ID (`_id`) | Name | Specialization | Fee (In-Person / Video) | Available | Login Email | Password |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `66f000000000000000000101` | Dr. Aarti Mehta | Cardiology | ₹800 / ₹640 | `true` | `doctor@medislot.com` | `Doctor@123` |
| `66f000000000000000000102` | Dr. Rohan Patel | Orthopedics | ₹600 / ₹480 | `true` | `rohan.patel@medislot.com` | `Rohan@123` |
| `66f000000000000000000103` | Dr. Priya Shah | Dermatology | ₹500 / ₹400 | `true` | `priya.shah@medislot.com` | `Priya@123` |
| `66f000000000000000000104` | Dr. Vikram Joshi | Neurology | ₹1200 / ₹960 | `false` | `vikram.joshi@medislot.com` | `Vikram@123` |

---

## Project Structure

```text
itue301-exam-d25dce169-C/
├── backend/
│   ├── events/appointmentEvents.js       # Shared EventEmitter singleton
│   ├── listeners/reminderListener.js     # Non-blocking 2s simulated SMS reminder
│   ├── middleware/
│   │   ├── authGuard.js                  # JWT Bearer verification → req.user
│   │   ├── authorize.js                  # Role-based access control (403)
│   │   ├── errorHandler.js               # 404 + Mongoose Validation/11000/CastError mapper
│   │   ├── requestLogger.js              # Global res.on('finish') latency logger
│   │   └── validateAppointment.js        # Pre-DB ObjectId, UTC date, slot, visitType checks
│   ├── models/
│   │   ├── Appointment.js                # Compound indexes, enums & payment fields
│   │   ├── Doctor.js                     # Fee bounds (100–5000) + isAvailable flag
│   │   └── User.js                       # Unique lowercase email, select:false password, 10-digit phone
│   ├── routes/
│   │   ├── appointmentRoutes.js          # Book, My/Doctor Queues, Cancel, Status, Pay & Video Token
│   │   ├── authRoutes.js                 # Register (forced patient) & Login (1h JWT)
│   │   └── doctorRoutes.js               # Cached GET /doctors + Doctor availability toggle
│   ├── utils/cache.js                    # node-cache instance (stdTTL: 60)
│   ├── .env.example
│   ├── package.json
│   ├── seed.js
│   └── server.js
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── AppointmentCard.jsx       # Presentational card (DD/MM/YYYY, status pill, VIDEO/PAID tags, Cancel)
│   │   │   ├── Hero3D.jsx                # Lazy-loaded Three.js 3D medical scene (DNA helix, cross, particles)
│   │   │   ├── NavBar.jsx                # React Router <Link> navigation
│   │   │   ├── ProtectedRoute.jsx        # Token + role route guard
│   │   │   ├── Skeleton.jsx              # Shimmer loading placeholders & button spinner
│   │   │   └── VideoCallPopup.jsx        # Full-screen ZegoCloud OneONoneCall consultation room
│   │   ├── utils/
│   │   │   └── videoCall.js              # On-demand ZegoUIKitPrebuilt@2.18.5 script loader & room lifecycle
│   │   ├── context/AuthContext.jsx       # Auth state + JWT expiry check
│   │   ├── pages/
│   │   │   ├── BookAppointmentPage.jsx   # Controlled form + render-derived payable fee
│   │   │   ├── DoctorPanel.jsx           # Lazy-loaded Doctor Panel + availability toggle
│   │   │   ├── LoginPage.jsx             # Sign In / Register Patient + demo quick-fill
│   │   │   └── MyAppointmentsPage.jsx    # Combined status & visit-type filters + in-place cancel
│   │   ├── services/api.js               # Fetch client with VITE_API_URL & Bearer auth
│   │   ├── App.jsx                       # Routes + React.lazy + Suspense + ErrorBoundary
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── start.bat                             # 1-click start for backend + frontend
├── stop.bat                              # 1-click stop for ports 5000 & 5173
└── README.md
```

---

## Business Rules & Data Design

- **Pricing Rule:** Server computes `fee = consultationFee` for `in-person`, or `Math.round(consultationFee * 0.8)` (20% discount) for `video`, ignoring any fee sent by the client.
- **Allowed Time Slots:** `09:00`, `09:30`, `10:00`, `10:30`, `11:00`, `11:30`, `12:00`, `12:30`.
- **Appointment Lifecycle:**
  - `POST /api/v1/appointments` rejects unavailable doctors (`400`) and non-cancelled double-booked slots (`409`).
  - `PATCH /api/v1/appointments/:id/cancel` is owner-only (`403` otherwise) and allowed only when `status === 'booked'` (`400` otherwise); cancelled slots become bookable again.
  - `PATCH /api/v1/appointments/:id/status` enforces strict forward-only transitions: `booked → checked-in → in-consultation → completed`.

---

## REST API & Richardson Maturity Model

| Method | Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/register` | Public | Register a patient (`bcrypt` hash, role forced to `patient`) |
| `POST` | `/api/v1/auth/login` | Public | Verify credentials and return `1h` JWT (`{ id, role }`) |
| `GET` | `/api/v1/doctors` | Public | List all doctors with `X-Cache: MISS \| HIT` header |
| `PATCH` | `/api/v1/doctors/:id` | Doctor | Toggle/update `isAvailable` and invalidate `doctors:all` cache |
| `POST` | `/api/v1/appointments` | Patient | Validate input, check clash, compute fee, save, emit event |
| `GET` | `/api/v1/appointments/my` | Patient | List logged-in patient bookings sorted newest-first |
| `GET` | `/api/v1/appointments/doctor` | Doctor | List only the logged-in doctor's own patient appointments |
| `PATCH` | `/api/v1/appointments/:id/cancel` | Owner only | Cancel a `booked` appointment (`403` if not owner) |
| `PATCH` | `/api/v1/appointments/:id/status` | Doctor (assigned) | Advance own patient appointment to the next clinical status |
| `POST` | `/api/v1/appointments/:id/pay` | Owner only | Process demo payment (`card`/`upi`/`cash`, `TXN...` ref, optional `402` simulation) |
| `POST` | `/api/v1/appointments/:id/video-token` | Patient owner / Assigned doctor | Generate video room token (Zego `token04` if secret configured, else `local`) |

### Richardson Maturity Model
This API achieves **Richardson Maturity Model Level 2**.
It maps domain resources to plural, resource-oriented URIs (`/api/v1/doctors`, `/api/v1/appointments/my`, `/api/v1/appointments/:id/cancel`) combined with standard HTTP methods (`GET`, `POST`, `PATCH`) and semantic status codes (`200`, `201`, `400`, `401`, `402`, `403`, `404`, `409`, `500`), without hypermedia controls (HATEOAS) required for Level 3.

---

## Task 2: Lazy Loading Bundle Size Evidence

Measured with `npm run build` (`vite build`, Vite `v5.4.21`):

| Build Configuration | Main JS Bundle (`dist/assets/index-*.js`) | Main JS Gzip Size | Lazy Chunks (`React.lazy`) |
| :--- | :--- | :--- | :--- |
| **Before `React.lazy` (Static Import)** | `187.36 kB` (`index-uA2n3K2_.js`) | `59.52 kB` | None (bundled into main chunk) |
| **After `React.lazy` + `Suspense`** | `218.92 kB` (`index-5gSKzOJz.js`) | `68.02 kB` | `7.65 kB` (`2.71 kB` gzip — `DoctorPanel-DzDEXMKz.js`) + `538.33 kB` (`Hero3D-CKKxHYOa.js`) |

Code splitting extracts `DoctorPanel` into a separate `7.65 kB` chunk loaded on demand only when an authenticated `doctor` visits `/doctor`, and keeps Three.js (`Hero3D`) isolated in its own lazy chunk.

---

## Task 5(b): Cache Performance Measurement (`GET /api/v1/doctors`)

Measured across 3 `X-Cache: MISS` requests (cold request + post-`PATCH /api/v1/doctors/:id` invalidations) and 3 consecutive `X-Cache: HIT` requests:

| Sample | Uncached (`X-Cache: MISS`) Server Time | Cached (`X-Cache: HIT`) Server Time | Uncached End-to-End HTTP Time | Cached End-to-End HTTP Time |
| :--- | :--- | :--- | :--- | :--- |
| Reading 1 | `7.49 ms` | `1.06 ms` | `9.29 ms` | `5.86 ms` |
| Reading 2 | `4.96 ms` | `1.24 ms` | `14.83 ms` | `12.65 ms` |
| Reading 3 | `3.79 ms` | `1.70 ms` | `5.94 ms` | `4.22 ms` |
| **Average** | **`5.41 ms`** | **`1.33 ms`** | **`10.02 ms`** | **`7.58 ms`** |

**Interpretation:** Serving `GET /api/v1/doctors` from in-memory `node-cache` reduces average server handling time by ~75% (`5.41 ms` down to `1.33 ms`) by skipping MongoDB query execution and BSON-to-JS object deserialization.

---

## Task 5(c): Non-Blocking EventEmitter Verification

Observed server console output confirming `POST /api/v1/appointments` sends its `201` HTTP response immediately before the 2-second simulated SMS reminder finishes:

```text
[REMINDER] start 2026-12-08T08:07:55.524Z | MS2755138434 | Dr. Priya Shah | 2026-12-13 10:00
[POST] /api/v1/appointments 201 19.80 ms
...
[REMINDER] done 2026-12-08T08:07:57.531Z | MS2755138434
```

---

## Task 5(d): Multi-Instance Scaling Analysis (3 Instances Behind a Load Balancer)

Running 3 backend instances behind a load balancer breaks three in-process assumptions because each Node process has isolated memory: (1) `node-cache` creates 3 independent caches so `PATCH /api/v1/doctors/:id` invalidates only the instance receiving the request while the other 2 serve stale availability until TTL expires — replace with a shared distributed cache like **Redis**; (2) an in-process `EventEmitter` loses pending 2-second reminder jobs if an instance crashes or restarts — replace with a durable external **message queue/broker** (**RabbitMQ** or **BullMQ/Redis**) consumed by background workers; (3) the application-level `findOne` + `create` clash check suffers a TOCTOU race condition when two patients book the same `(doctorId, date, timeSlot)` on different instances simultaneously — enforce uniqueness atomically in MongoDB via a **partial unique index** (`{ doctorId: 1, date: 1, timeSlot: 1 }`, `partialFilterExpression: { status: { $ne: 'cancelled' } }`). Externalizing cache, queues, and uniqueness constraints keeps every API instance **stateless**, enabling safe horizontal scaling.
