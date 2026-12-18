# Code0 AI Development Tool Usage Log

This document records the **manual** usage of the **Code0 VS Code Extension** inside Visual Studio Code during the architecture, frontend, and security verification phases of **CivicFix**.

> **Disclosure:** All three activities below were executed manually by the developer in the VS Code Code0 extension UI (not via automated CLI execution). Each suggestion from Code0 was independently checked against the actual codebase and test suite; not every optional suggestion was implemented where existing behavior already satisfied project requirements.

---

## Activity 1: Architecture & Database Schema Review

### 1. Objective
Review CivicFix's core complaint lifecycle state machine, MongoDB schema design, query indexes, duplicate-linking behavior, and audit log retention before finalizing the backend.

### 2. Files Reviewed
- `server/models/Complaint.js`
- `server/models/Assignment.js`
- `server/models/WorkUpdate.js`
- `server/models/User.js`
- `server/utils/constants.js`
- `server/utils/jurisdiction.js`
- `server/controllers/adminController.js`
- `server/controllers/maintenanceController.js`

### 3. What Code0 Helped Identify
- **Confirmed Issues / Risks:**
  - `duplicateOf` linking inside `adminController.reviewComplaint` validated that the referenced complaint existed, but did not verify that the referenced original complaint belonged to the administrator's own city jurisdiction.
  - Case-insensitive `city` filtering across admin queries (`exactCaseInsensitiveRegex`) relies on regex matching rather than normalized lowercase city keys, which can limit index efficiency at large scale.
- **Optional Improvements (Not All Implemented):**
  - Separating `REOPEN_REQUESTED` vs. `APPROVED` transitions cleanly and reviewing `ASSIGNED -> ASSIGNED` reassignment history tracking.
  - Evaluating denormalized fields (`assignedTeamId`, `currentAssignmentId`, `latestAfterImage`) on `Complaint` against `Assignment` and `WorkUpdate` for consistency under concurrent updates.
  - Adding a composite index for `User` queries and considering archival/TTL or retention policies for `ActivityLogs` as volume grows.

### 4. What I Independently Verified
- Verified `ALLOWED_STATUS_TRANSITIONS` and `assertStatusTransition` in `server/utils/constants.js` and `server/utils/jurisdiction.js`: confirmed that `MAINTENANCE` users are blocked from setting `RESOLVED` directly, and `RESOLVED` can only be reached from `AWAITING_VERIFICATION` by an `ADMIN`.
- Verified existing Mongoose indexes on `Complaint`, `Assignment`, `WorkUpdate`, `Notification`, `ActivityLog`, and `User`, including `{ citizenId: 1, createdAt: -1 }`, `{ city: 1, status: 1, createdAt: -1 }`, and `{ entityType: 1, entityId: 1, timestamp: -1 }`.
- Independently reproduced and confirmed the missing `assertAdminJurisdiction(req.user, original.city)` check for `duplicateOf` in `server/controllers/adminController.js`.

### 5. Outcome
- Added `assertAdminJurisdiction(req.user, original.city)` for `duplicateOf` references in `server/controllers/adminController.js` and covered it with an automated cross-city test in `server/tests/admin.test.js`.
- Retained the current `Complaint` denormalized fields (`assignedTeamId`, `currentAssignmentId`, `latestAfterImage`), city regex helpers, and permanent `ActivityLog` retention as appropriate for the prototype's scale and audit requirements.

---

## Activity 2: React Map & Image Upload Review

### 1. Objective
Review the interactive OpenStreetMap location picker and client-side image upload component for GPS permission handling, map stability, preview lifecycle management, and form accessibility.

### 2. Files Reviewed
- `client/src/components/MapSelector.jsx`
- `client/src/components/ImageUploader.jsx`

### 3. What Code0 Helped Identify
- **Already Handled Correctly:**
  - Object URL cleanup (`URL.revokeObjectURL`) inside the `useEffect` cleanup function in `ImageUploader.jsx` was already preventing memory leaks when selected images change or unmount.
  - Client-side file type (`image/jpeg`, `image/png`, `image/webp`), 5 MB per-file size validation, and maximum file count enforcement were already implemented accurately.
- **Optional UX & Accessibility Improvements:**
  - Adding an explicit loading/in-progress disabled state while `navigator.geolocation.getCurrentPosition` is resolving, and ensuring clear feedback if GPS permission is denied or unavailable.
  - Stabilizing map re-centering (`RecenterMap`) so user pan/zoom interactions are not unexpectedly overridden if props re-render, and disabling click/keyboard selection cleanly in `readOnly` mode.
  - Generating stable preview keys instead of relying solely on array index (`idx`) when removing images, adding upload/processing feedback, and enhancing ARIA labels/keyboard accessibility on interactive upload dropzones and removal buttons.

### 4. What I Independently Verified
- Inspected `client/src/components/ImageUploader.jsx` and confirmed `URL.revokeObjectURL` executes on cleanup and that `CreateComplaintPage.jsx` and `MaintenanceComplaintDetailPage.jsx` pass `FormData` cleanly to the backend without crashing on invalid files.
- Verified `client/src/components/MapSelector.jsx` in the live browser at `http://localhost:5173`: confirmed manual map click pin placement works without forcing GPS permission, `PERMISSION_DENIED` falls back to manual selection messaging, and Admin map view renders markers cleanly.

### 5. Outcome
- Verified that `MapSelector.jsx` and `ImageUploader.jsx` work reliably across the live Citizen, Admin, and Maintenance workflows (confirmed via `client/npm run build` and live browser screenshot capture in `screenshots/`).
- Recorded the optional UX/stability polish items (geolocating disabled button state, stable preview keys, enhanced ARIA attributes) without introducing unnecessary churn into working UI components.

---

## Activity 3: Backend Security & Testing Review

### 1. Objective
Audit authentication, authorization, file upload validation, seed configuration, and test coverage across the Express backend to separate actual security vulnerabilities from missing automated test coverage.

### 2. Files Reviewed
- `server/middleware/auth.js`
- `server/middleware/upload.js`
- `server/utils/seed.js`
- `server/controllers/userController.js`
- `server/controllers/adminController.js`
- `server/app.js`
- `server/server.js`
- `server/tests/auth.test.js`
- `server/tests/admin.test.js`
- `server/tests/maintenance.test.js`
- `server/tests/citizen.test.js`

### 3. What Code0 Helped Identify
- **Actual Vulnerabilities / Hardening Gaps:**
  - `updateProfile` in `server/controllers/userController.js` allowed `ADMIN` and `MAINTENANCE` users to update `city` and `state` on `PATCH /api/users/profile`, enabling an admin to switch their own jurisdiction city.
  - `server/utils/seed.js` fell back to the default password `'CivicFix@2026'` without a `NODE_ENV === 'production'` guard and logged the password to stdout.
  - `getJwtSecret()` in `server/middleware/auth.js` accepted 32+ character placeholder strings outside test mode, was not called at startup in `server/server.js`, and did not explicitly pin `HS256` on `jwt.sign`/`jwt.verify`.
  - `csrfOriginCheck` in `server/middleware/auth.js` permitted cookie-authenticated state-changing requests when both `Origin` and `Referer` headers were absent, and `cors` rejection in `server/app.js` returned a plain `Error` (`500`) instead of `AppError(..., 403)`.
- **Missing Test Coverage (Controls Already Existed in Code):**
  - Missing automated tests for expired, tampered, unsigned (`alg=none`), malformed JWTs, and deactivated accounts (`isActive: false`).
  - Incomplete cross-city admin isolation tests across `GET /complaints/:id`, `assign` (complaint and out-of-city `teamId`), `verify`, `teams`, `dashboard`, `reports`, and `duplicateOf`.
  - Incomplete maintenance IDOR tests covering `PATCH /assignments/:id/status`, `POST /work-updates`, `GET /complaints/:id`, and `GET /maintenance/assignments`.
  - Missing tests for oversized (`> 5 MB`), empty (`0`-byte), SVG XSS, missing files, valid PNG/WebP uploads, role escalation via profile/staff endpoints, and CSRF/Origin validation.

### 4. What I Independently Verified
- Confirmed that existing upload defenses (`Multer` memory storage, `fileFilter`, `fileTypeFromBuffer` magic-byte verification, and `imageForensicsService`) and core RBAC middleware (`protect`, `authorizeRoles`) were already enforcing server-side checks.
- Confirmed each vulnerability in source code before editing, implemented targeted fixes across `auth.js`, `server.js`, `app.js`, `userController.js`, `adminController.js`, and `seed.js`, and verified that Bearer-token API calls without `Origin`/`Referer` and existing test fixtures were not broken.
- Executed the full backend (`cd server && npm test`: **6 test files passed, 24 tests passed**), frontend (`cd client && npm test`: **1 test file passed, 4 tests passed**), and production build (`cd client && npm run build`) after all code edits.

### 5. Outcome
- Fixed all identified actual vulnerabilities (jurisdiction escalation via `/profile`, production seed password guard, JWT placeholder rejection + `HS256` pinning + startup fail-fast check, strict cookie-auth `Origin`/`Referer` enforcement, CORS `403` status code, and cross-city `duplicateOf` check).
- Added comprehensive automated coverage in `server/tests/security.test.js`, `server/tests/admin.test.js`, and `server/tests/maintenance.test.js`, and updated `docs/security.md` and `TESTING_REPORT.md` with verified results.
