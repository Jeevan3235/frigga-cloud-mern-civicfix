# CivicFix – Smart Community Problem Reporting and Resolution Management Platform

## 1. Project Overview
**CivicFix** is a full-stack MERN platform that enables citizens to report local community problems with photographs and map/GPS locations, administrators to review, prioritize, and dispatch complaints within their jurisdiction, and maintenance teams to execute repairs and submit photographic completion evidence for administrative verification before closure.

*(Disclaimer: CivicFix is an independent prototype built for the Frigga Cloud Software Developer Intern technical assessment. It does not claim integration with official government or municipal complaint systems.)*

## 2. Problem Statement
Local community issues (potholes, broken streetlights, water leaks, garbage accumulation, drainage blockages) often lack structured tracking, clear ownership, and verifiable proof of completion—leading to unresolved complaints or premature closures without evidence.

## 3. Project Objectives
- Provide a transparent 7-step complaint lifecycle from submission to verified resolution.
- Enforce strict server-side role-based access control across **Citizen**, **Administrator**, and **Maintenance Team** accounts.
- Preserve before-and-after photographic evidence, immutable audit logs, and real-time in-app notifications.
- Calculate all dashboard metrics and reports directly from live MongoDB records.

## 4. Social Impact
Empowers residents across towns and cities to report civic hazards effortlessly, improves maintenance team accountability through photographic evidence, and enables data-driven resource prioritization.

## 5. Main Features
- **Citizen Portal:** Register/login, submit complaints with JPEG/PNG/WebP photos and optional GPS/OpenStreetMap coordinates, search & filter complaints, track timeline + before/after photos, receive notifications, withdraw eligible complaints, or request reopening on resolved issues.
- **Administrator Portal:** Jurisdiction-scoped dashboard statistics, complaint review (approve, reject with reason, flag duplicate, recategorize), team management & provisioning, team dispatch with priority (`LOW`/`MEDIUM`/`HIGH`/`URGENT`), completion evidence verification (`RESOLVED` or `REVISION_REQUIRED`), CSV report generator, map marker overview, and activity audit logs.
- **Maintenance Portal:** View assigned work orders (with citizen private contact info masked), accept assignments (`IN_PROGRESS`), upload progress updates/photos, upload completion photo (`AWAITING_VERIFICATION`), and resubmit revisions when requested.

## 6. User Roles & Permissions
1. **Citizen (`CITIZEN`):** Publicly registerable role. Accesses only their own complaints.
2. **Administrator (`ADMIN`):** Provisioned by admin/seed only. Scoped to authorized city jurisdiction. Controls approvals, priority, team assignment, and final resolution verification.
3. **Maintenance Team (`MAINTENANCE`):** Provisioned by admin/seed only. Accesses only their own assigned tasks and cannot mark complaints `RESOLVED`.

## 7. Complaint Workflow
`SUBMITTED` → Admin Review (`APPROVED` / `REJECTED` / `DUPLICATE_REVIEW`) → Admin Assignment (`ASSIGNED`) → Team Accepts (`IN_PROGRESS`) → Completion Upload (`AWAITING_VERIFICATION`) → Admin Verification (`RESOLVED` or `REVISION_REQUIRED`). Citizens may withdraw eligible complaints (`WITHDRAWN`) or request reopening on resolved complaints (`REOPEN_REQUESTED`).

## 8. Technology Stack
- **Frontend:** React 18, Vite 5, Tailwind CSS 3, React Router v6, Axios, React Hook Form, Zod, Leaflet & OpenStreetMap (`react-leaflet`).
- **Backend:** Node.js (ESM), Express.js, Mongoose, JWT (`HttpOnly` cookies), `bcryptjs`, Zod, Multer 2 + `file-type` + Cloudinary, Helmet, CORS, `express-rate-limit`, `express-mongo-sanitize`.
- **Database & Media:** MongoDB Atlas & Cloudinary.
- **Testing:** Vitest, Supertest, `mongodb-memory-server`, React Testing Library.

## 9. System Architecture & Database Design

### 9.1 System Architecture Overview
CivicFix uses a **three-tier client–server architecture** with a clear separation between the browser interface, the backend API, and persistent storage:

1. **Frontend (`client/`):** A React 18 single-page application (SPA) built with Vite and Tailwind CSS. It renders role-specific dashboards for **Citizens**, **Administrators**, and **Maintenance Teams**, validates form inputs with **React Hook Form + Zod**, displays interactive maps via **Leaflet + OpenStreetMap**, and communicates with the backend through a centralized **Axios** client (`withCredentials: true` for `HttpOnly` cookie sessions).
2. **Backend (`server/`):** A modular Node.js + Express.js REST API (`routes` → `middleware` → `controllers` → `services` → `models`). Incoming requests pass through security middleware (`helmet`, `cors`, rate limiting, `express-mongo-sanitize`, CSRF origin validation), JWT authentication and role guards, Zod schema validation, and Multer + `file-type` image verification before reaching business controllers and centralized error handling.
3. **Database (`MongoDB` via `Mongoose`):** Stores six structured collections (`Users`, `Complaints`, `Assignments`, `WorkUpdates`, `Notifications`, and `ActivityLogs`) with schema validation, references, and indexes.
4. **External & Media Services:** **Cloudinary** stores uploaded problem, progress, and completion photographs via backend-authenticated upload streams (with an explicit local `/uploads` fallback allowed only in non-production development). **OpenStreetMap** provides map tiles through Leaflet for optional location pinning and admin complaint map views.

### 9.2 Architecture Diagram

```mermaid
flowchart TB
    Users["Users (Citizen, Admin, Maintenance Team)"] --> ReactUI["React 18 Frontend (Vite, Tailwind CSS, React Router, RHF + Zod)"]
    ReactUI -->|"Map & Tiles"| OSM["OpenStreetMap via Leaflet"]
    ReactUI -->|"API Calls (withCredentials)"| ApiService["Axios API Layer (client/src/services/api.js)"]
    ApiService -->|"REST JSON & Multipart Upload"| SecurityMW["Express Security Layer (Helmet, CORS, Rate Limit, Mongo Sanitize, CSRF)"]
    SecurityMW --> RouteMW["Route Middleware (JWT Auth, RBAC, Zod Validation, Multer + file-type)"]
    RouteMW --> Controllers["Controllers (Auth, Complaints, Admin, Maintenance, Notifications, Users)"]
    Controllers --> Forensics["Image Forensics Service (exifr EXIF/AI Scan, sha256 & dHash)"]
    Forensics --> Storage["Cloudinary Storage (or Local /uploads in Dev Fallback)"]
    Controllers --> AuditSvc["Audit & Notification Service (auditService.js)"]
    Controllers --> Models["Mongoose Core Models (Users, Complaints, Assignments, WorkUpdates)"]
    AuditSvc --> LogModels["Mongoose Audit Models (Notifications, ActivityLogs)"]
    Models --> MongoDB[("MongoDB Database")]
    LogModels --> MongoDB
    Controllers -->|"Validated JSON / Error Handler"| ApiService
    ApiService -->|"UI State, Toasts & Timelines"| ReactUI
```

### 9.3 Complaint Lifecycle Workflow
Every complaint follows a server-enforced state machine (`ALLOWED_STATUS_TRANSITIONS` in `server/utils/constants.js`):

1. **Citizen submits a complaint (`SUBMITTED`):** The citizen enters title, category, description, area/city/state, optional map/GPS coordinates, and uploads an original photograph (`beforeImage`). The server validates the image, generates a unique ID (`CFX-YYYY-XXXXXX`), saves the complaint, logs activity, and notifies the citizen and city administrators.
2. **Admin reviews the complaint (`APPROVED` / `REJECTED` / `DUPLICATE_REVIEW`):** An administrator within the same city jurisdiction inspects the details, photo authenticity badge, and location. They can approve the complaint, reject it with a mandatory reason, or flag it for duplicate review.
3. **Complaint gets assigned (`ASSIGNED`):** The administrator assigns an `APPROVED` complaint to an active maintenance team member in the same city and sets a priority (`LOW`, `MEDIUM`, `HIGH`, or `URGENT`), creating an `Assignment` record and notifying both citizen and worker.
4. **Maintenance team performs repair (`IN_PROGRESS`):** The assigned maintenance worker accepts the work order (recording `acceptedAt`) and can post progress descriptions and optional progress photos, triggering notifications for citizen, admin, and worker.
5. **Maintenance team uploads completion evidence (`AWAITING_VERIFICATION`):** The maintenance worker submits completion notes and a required after-work photograph (`afterImage`). The backend verifies the image is not a duplicate of the citizen's `beforeImage` and sends it for admin review. *(Maintenance workers cannot directly mark a complaint `RESOLVED`.)*
6. **Admin verifies the work (`RESOLVED` or `REVISION_REQUIRED`):** The administrator compares the before-and-after photographs side by side. Approving marks the complaint `RESOLVED` (recording `resolvedAt` and completing the assignment); rejecting requires remarks and sets `REVISION_REQUIRED` so the maintenance team can fix and resubmit.
7. **Withdrawals & Reopen Requests (Supported Exceptions):** Citizens can withdraw eligible early-stage complaints (`SUBMITTED`, `DUPLICATE_REVIEW`, `APPROVED` → `WITHDRAWN`) while preserving audit history, or request reopening on a `RESOLVED` complaint (`REOPEN_REQUESTED`) for admin review.

### 9.4 Technology Responsibilities

| Technology | Layer | Responsibility in CivicFix |
|---|---|---|
| **React 18 & Vite 5** | Frontend | Component-based UI, fast local bundling, and production SPA build (`client/dist`) |
| **Tailwind CSS 3 & Lucide** | Frontend | Responsive utility styling and consistent UI icons across desktop/mobile |
| **React Router v6** | Frontend | Client routing and role-aware route protection (`ProtectedRoute.jsx`) |
| **React Hook Form & Zod** | Frontend | Accessible form state handling and client-side schema validation |
| **Axios** | Frontend | HTTP client configured with `withCredentials: true` for cookie authentication |
| **Leaflet & OpenStreetMap** | Frontend / Maps | Interactive map pin selection, optional GPS capture, and admin marker views |
| **Node.js & Express.js** | Backend | REST API server, routing, security middleware pipeline, and centralized error handling |
| **MongoDB & Mongoose** | Database | Persistent storage and schema/index enforcement across all 6 collections |
| **JWT & bcryptjs** | Auth / Security | Password hashing (cost factor 12) and `HS256` token signing inside `HttpOnly` cookies |
| **Zod (Backend)** | Validation | Strict request body/param/query validation (`.strict()` blocks unexpected fields) |
| **Multer 2 & file-type** | File Upload | In-memory multipart parsing (5 MB max) and binary magic-byte inspection |
| **exifr, jpeg-js & pngjs** | Image Forensics | EXIF/AI metadata scanning plus `sha256` and `dHash` duplicate-photo detection |
| **Cloudinary** | Media Storage | Cloud image storage via backend-signed upload streams (secrets never sent to React) |
| **Vitest, Supertest & RTL** | Testing | Automated API/DB integration tests (`mongodb-memory-server`) and React UI tests |

### 9.5 Security Architecture
CivicFix enforces security on the backend rather than relying on frontend checks:
- **Authentication:** Passwords are hashed with `bcryptjs` (salt factor 12) and excluded from default queries (`select: false`). JWTs are pinned to `HS256`, stored in `HttpOnly` cookies (`SameSite=Lax` in dev; `SameSite=None; Secure=true` in production), and `getJwtSecret()` fails fast on startup if `JWT_SECRET` is missing, short, or a placeholder outside test mode.
- **Role-Based Access Control (RBAC):** Every protected route uses `protect` and `authorizeRoles(...)`. Public registration strictly assigns `CITIZEN`, while `ADMIN` and `MAINTENANCE` accounts can only be provisioned by an administrator (or non-production seed script).
- **Cookie & CSRF Protection:** State-changing requests (`POST`, `PATCH`, `DELETE`) authenticated via browser cookies pass through `csrfOriginCheck`, which checks `Origin` and `Referer` against `CLIENT_URL` and rejects missing headers outside test mode (while exempting explicit `Authorization: Bearer` requests).
- **CORS & Security Headers:** `helmet()` sets HTTP security headers, and `cors` enforces a strict origin allowlist (`CLIENT_URL`), returning `403` for untrusted origins.
- **Rate Limiting & Payload Protection:** `express-rate-limit` throttles general `/api` traffic (`300` req / 15 min) with a stricter limiter on `/api/auth/register` and `/api/auth/login` (`20` req / 15 min). `express-mongo-sanitize` mitigates NoSQL injection, and JSON payloads are capped at `1mb`.
- **Input Validation:** Backend Zod `.strict()` schemas validate request fields, coordinates, enums, and MongoDB ObjectIds, rejecting mass-assignment attempts.
- **Secure Image Uploads:** Multer stores uploads in memory (5 MB limit, max 5 files), `file-type` verifies actual JPEG/PNG/WebP magic bytes, and `imageForensicsService` blocks explicit AI-generator metadata tags and reused duplicate photos.
- **Jurisdiction & Privacy Restrictions:** Administrators can only access complaints, teams, reports, `duplicateOf` links, and activity logs within their assigned `city`, and cannot alter their own `city`/`state` via profile updates. Citizens can only view their own complaints, and maintenance teams only see assigned work orders with citizen `email` and `phone` masked.

### 9.6 Technical Documentation & Collections
See detailed technical docs:
- [Project Setup Guide](PROJECT_SETUP.md)
- [Testing Report](TESTING_REPORT.md)
- [Code0 Usage Log](CODE0_USAGE.md)
- [System Architecture](docs/architecture.md)
- [REST API Documentation](docs/api-documentation.md)
- [Security Implementation](docs/security.md)
- [Detailed QA Matrix](docs/testing-report.md)

MongoDB collections: `Users`, `Complaints`, `Assignments`, `WorkUpdates`, `Notifications`, `ActivityLogs`.

## 10. Folder Structure
```text
CivicFix/
├── client/          # React + Vite + Tailwind CSS + Leaflet frontend
├── server/          # Express + Mongoose + Zod + Vitest backend
├── docs/            # Architecture, API, security, and testing docs
├── screenshots/     # Application screenshots
├── .env.example     # Environment variable template
├── .gitignore       # Excludes node_modules, .env secrets, build artifacts
├── CODE0_USAGE.md   # Code0 VS Code extension activity log
└── README.md
```

## 11. Installation & Environment Configuration

### Prerequisites
- Node.js `v20+` (verified on `v24.15.0`)
- MongoDB Atlas URI (or local MongoDB)
- Cloudinary account credentials (or set `ALLOW_LOCAL_UPLOAD_FALLBACK=true` in `server/.env` for local offline demos)

### Setup Commands
```powershell
# 1. Install dependencies
cd server
npm install
cd ../client
npm install

# 2. Configure environment files
cd ..
Copy-Item .env.example server\.env
Copy-Item .env.example client\.env
```
Edit `server\.env` with your `MONGO_URI`, a strong 64-byte `JWT_SECRET`, and Cloudinary credentials (or `ALLOW_LOCAL_UPLOAD_FALLBACK=true` for local demo). Edit `client\.env` to keep `VITE_API_URL=http://localhost:5000/api`.

### Seed Demo Accounts (Optional for Local Demo)
```powershell
cd server
npm run seed
```
Demo credentials created for **Bengaluru** jurisdiction (password `CivicFix@2026`):
- Admin: `admin@civicfix.demo`
- Maintenance: `team.roads@civicfix.demo` / `team.utilities@civicfix.demo`
- Citizen: `citizen@civicfix.demo`

## 12. Running Locally
```powershell
# Terminal 1 - Backend (http://localhost:5000)
cd server
npm run dev

# Terminal 2 - Frontend (http://localhost:5173)
cd client
npm run dev
```

## 13. Testing Instructions
```powershell
# Backend API, DB & Security tests (24 tests across 6 files)
cd server
npm test

# Frontend component & form tests (4 tests across 1 file)
cd ../client
npm test
```
*(Verified total: **28 tests passed across 7 test files**, plus a passing Vite production build.)*

## 14. Deployment Guide (Vercel + Render + MongoDB Atlas + Cloudinary)
See [PROJECT_SETUP.md](PROJECT_SETUP.md) for full step-by-step instructions. Deployment configurations are included in [`render.yaml`](render.yaml) and [`client/vercel.json`](client/vercel.json).
1. **Database:** Create a MongoDB Atlas cluster with a least-privilege `readWrite` user and copy `MONGO_URI`.
2. **Backend (Render):** Deploy `server/` as a Web Service (`npm install`, start command `npm start`). Set `NODE_ENV=production`, `MONGO_URI`, `JWT_SECRET`, `CLIENT_URL=<your-vercel-url>`, `COOKIE_SECURE=true`, `ALLOW_LOCAL_UPLOAD_FALLBACK=false`, and `CLOUDINARY_*` variables. Probe `/api/health`.
3. **Frontend (Vercel):** Deploy `client/` (`npm run build`, output `dist`). Set `VITE_API_URL=<your-render-url>/api`.

*(Live demonstration link: Not yet deployed — requires your external Vercel/Render/Atlas/Cloudinary accounts.)*

## 15. Screenshots & Code0 Usage

Genuine screenshots captured from the running application are stored in [`screenshots/`](screenshots/):

| Role | Screenshot | File |
|---|---|---|
| Citizen | Dashboard | [`01-citizen-dashboard.png`](screenshots/01-citizen-dashboard.png) |
| Citizen | Report Problem Form | [`02-citizen-create-complaint.png`](screenshots/02-citizen-create-complaint.png) |
| Citizen | Complaint Details & Photo | [`03-citizen-complaint-details.png`](screenshots/03-citizen-complaint-details.png) |
| Citizen | 6-Step Progress Tracker | [`04-citizen-complaint-status.png`](screenshots/04-citizen-complaint-status.png) |
| Admin | Jurisdiction Dashboard | [`05-admin-dashboard.png`](screenshots/05-admin-dashboard.png) |
| Admin | All Complaints Management | [`06-admin-complaint-management.png`](screenshots/06-admin-complaint-management.png) |
| Admin | Review & Authenticity Inspection | [`07-admin-approval-review.png`](screenshots/07-admin-approval-review.png) |
| Admin | Maintenance Team Assignment | [`08-admin-worker-assignment.png`](screenshots/08-admin-worker-assignment.png) |
| Admin | Completed Evidence Verification | [`13-admin-completed-verification.png`](screenshots/13-admin-completed-verification.png) |
| Maintenance | Team Dashboard | [`09-maintenance-dashboard.png`](screenshots/09-maintenance-dashboard.png) |
| Maintenance | Assigned Complaints | [`10-maintenance-assigned-complaints.png`](screenshots/10-maintenance-assigned-complaints.png) |
| Maintenance | Progress Update Form | [`11-maintenance-progress-update.png`](screenshots/11-maintenance-progress-update.png) |
| Maintenance | Completion Before/After Upload | [`12-maintenance-before-after-upload.png`](screenshots/12-maintenance-before-after-upload.png) |

### Code0 AI Development Experience
During development and verification, the **Code0 VS Code Extension** was used manually inside Visual Studio Code across three focused review activities:
1. **Architecture and database schema review** (state transitions, MongoDB indexing, and cross-city duplicate reference validation).
2. **React map and image upload review** (OpenStreetMap/GPS fallback behavior, object URL cleanup, and client-side file validation).
3. **Backend security and testing review** (JWT secret validation and `HS256` pinning, CSRF/Origin checks, production seed safeguards, IDOR/cross-city authorization, and upload security test coverage).

Every Code0 suggestion was independently verified against the source code and automated test suite before deciding whether to apply changes, relevant security and validation fixes were implemented, and all outcomes are documented in [`CODE0_USAGE.md`](CODE0_USAGE.md).

## 16. Known Limitations & Future Enhancements
- **Known Limitations:** In-app notifications only (no SMTP email sender); admin jurisdiction operates at city granularity; local disk upload fallback is strictly non-production.
- **Future Enhancements:** Email/SMS notifications, multi-city ward polygons, and automated duplicate image similarity detection.

## 17. License
MIT License.
