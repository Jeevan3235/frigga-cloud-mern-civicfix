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
