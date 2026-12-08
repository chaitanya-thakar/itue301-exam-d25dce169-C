# MediSlot — Clinic Appointment Booking System

Full-stack MERN web application for **ITUE301: Advanced Web Development Frameworks (Set B)** built with **React (Vite)**, **Express.js**, and **MongoDB (Mongoose)**.

---

## 1. Project Structure

```text
itue301-exam-d25dce169-C/
├── backend/
│   ├── events/appointmentEvents.js
│   ├── listeners/reminderListener.js
│   ├── middleware/
│   │   ├── authGuard.js
│   │   ├── authorize.js
│   │   ├── errorHandler.js
│   │   ├── requestLogger.js
│   │   └── validateAppointment.js
│   ├── models/
│   │   ├── Appointment.js
│   │   ├── Doctor.js
│   │   └── User.js
│   ├── routes/
│   │   ├── appointmentRoutes.js
│   │   ├── authRoutes.js
│   │   └── doctorRoutes.js
│   ├── utils/cache.js
│   ├── .env.example
│   ├── package.json
│   ├── seed.js
│   └── server.js
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── AppointmentCard.jsx
│   │   │   ├── NavBar.jsx
│   │   │   └── ProtectedRoute.jsx
│   │   ├── context/AuthContext.jsx
│   │   ├── pages/
│   │   │   ├── BookAppointmentPage.jsx
│   │   │   ├── DoctorPanel.jsx
│   │   │   ├── LoginPage.jsx
│   │   │   └── MyAppointmentsPage.jsx
│   │   ├── services/api.js
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── .gitignore
└── README.md
```

---

## 2. MongoDB Setup & Run Instructions

### Prerequisites
- Node.js `v18+` (verified on `v24.20.0`) & npm
- MongoDB running locally on `127.0.0.1:27017` (or a MongoDB Atlas URI)

### Step 1: Configure Environment Variables
1. Copy `backend/.env.example` to `backend/.env` and set your values:
   ```env
   PORT=5000
   MONGO_URI=mongodb://127.0.0.1:27017/medislot_exam
   JWT_SECRET=your_jwt_secret_here
   ```
2. Copy `frontend/.env.example` to `frontend/.env`:
   ```env
   VITE_API_URL=http://localhost:5000
   ```

### Step 2: Seed MongoDB & Start Backend
```bash
cd backend
npm install
npm run seed      # Seeds 4 doctors (1 unavailable), patient & doctor accounts, and 3 appointments
npm start         # Starts Express API on port 5000 (runs: node server.js)
```

### Step 3: Start Frontend
```bash
cd frontend
npm install
npm run dev       # Starts Vite dev server on http://localhost:5173
```

### Seeded Demo Credentials
- **Patient:** `patient@medislot.com` / `Patient@123` (`role: patient`)
- **Doctor:** `doctor@medislot.com` / `Doctor@123` (`role: doctor`)

---

## 3. API Endpoints & Richardson Maturity Model

### REST Endpoints (`/api/v1`)
| Method | Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/register` | Public | Register a patient (`bcrypt` hash, forced `role: patient`) |
| `POST` | `/api/v1/auth/login` | Public | Authenticate user and issue `1h` JWT (`{ id, role }`) |
| `GET` | `/api/v1/doctors` | Public | List doctors with fees (`node-cache`, `X-Cache: MISS/HIT`) |
| `PATCH` | `/api/v1/doctors/:id` | Doctor | Toggle/update `isAvailable` and invalidate doctor cache |
| `POST` | `/api/v1/appointments` | Patient | Validate slot, prevent clash (`409`), compute fee, emit reminder event |
| `GET` | `/api/v1/appointments/my` | Patient | List logged-in patient appointments sorted newest-first with doctor info |
| `PATCH` | `/api/v1/appointments/:id/cancel` | Owner only | Cancel a `booked` appointment (`403` if non-owner, `400` if not `booked`) |
| `PATCH` | `/api/v1/appointments/:id/status` | Doctor | Forward-only status progression (`booked → checked-in → in-consultation → completed`) |

### Richardson Maturity Model
This API reaches **Richardson Maturity Model Level 2**.
It exposes distinct resource-oriented URIs (`/api/v1/doctors`, `/api/v1/appointments/my`, `/api/v1/appointments/:id/cancel`) paired with appropriate HTTP methods (`GET`, `POST`, `PATCH`) and semantic status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`, `500`), without implementing hypermedia controls (HATEOAS) required for Level 3.

---

## 4. Task 2: Lazy Loading Bundle Size Comparison

Measured via `npm run build` (`vite build`, Vite `v5.4.21`):

| Build Configuration | Main JS Bundle (`dist/assets/index-*.js`) | Main JS Gzip Size | Lazy Chunk (`DoctorPanel-*.js`) |
| :--- | :--- | :--- | :--- |
| **Before `React.lazy` (Static Import)** | `187.36 kB` (`index-uA2n3K2_.js`) | `59.52 kB` | None (bundled in main JS) |
| **After `React.lazy` + `Suspense`** | `186.16 kB` (`index-BCReloFY.js`) | `59.64 kB` | `3.27 kB` (`1.30 kB` gzip — `DoctorPanel-Ckls8e5a.js`) |

Code splitting moves `DoctorPanel` into a separate `3.27 kB` chunk that is downloaded only when an authenticated `doctor` navigates to `/doctor`.

---

## 5. Task 5(b): `GET /api/v1/doctors` Cache Response-Time Comparison

Measured across 3 `X-Cache: MISS` requests (cold fetch + after `PATCH /api/v1/doctors/:id` cache invalidations) and 3 consecutive `X-Cache: HIT` requests against local MongoDB:

| Sample | Uncached (`X-Cache: MISS`) Server Time | Cached (`X-Cache: HIT`) Server Time | Uncached End-to-End HTTP Time | Cached End-to-End HTTP Time |
| :--- | :--- | :--- | :--- | :--- |
| Reading 1 | `7.49 ms` | `1.06 ms` | `9.29 ms` | `5.86 ms` |
| Reading 2 | `4.96 ms` | `1.24 ms` | `14.83 ms` | `12.65 ms` |
| Reading 3 | `3.79 ms` | `1.70 ms` | `5.94 ms` | `4.22 ms` |
| **Average** | **`5.41 ms`** | **`1.33 ms`** | **`10.02 ms`** | **`7.58 ms`** |

**Interpretation:** Serving `GET /api/v1/doctors` from in-memory `node-cache` cuts average server processing time by ~75% (`5.41 ms` down to `1.33 ms`) because it bypasses MongoDB query execution and document serialization completely.

---

## 6. Task 5(d): Multi-Instance Scaling Analysis (3 Instances Behind a Load Balancer)

Running 3 backend instances behind a load balancer breaks three in-process assumptions because each process has isolated memory: (1) `node-cache` creates per-instance caches so `PATCH /api/v1/doctors/:id` invalidates only the instance hit, leaving the other 2 serving stale availability until TTL expires — replace with a shared external cache such as **Redis**; (2) an in-process `EventEmitter` loses pending reminder jobs if an instance crashes or restarts before the 2-second delay completes — replace with a durable message broker/queue such as **RabbitMQ** or **BullMQ (Redis)** with background workers; (3) the application-level `findOne` + `create` slot-clash check suffers a race condition when two patients book the same `(doctorId, date, timeSlot)` on different instances at the same moment — enforce uniqueness atomically in MongoDB using a **partial unique index** on `{ doctorId: 1, date: 1, timeSlot: 1 }` with `partialFilterExpression: { status: { $ne: 'cancelled' } }`. Externalizing cache, async queues, and concurrency locks makes every API instance truly **stateless**, allowing horizontal scaling where any instance can handle any request safely.
