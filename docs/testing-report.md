# CivicFix Automated Testing Report

## 1. Test Environment
- **Runtime:** Node.js `v24.15.0` (Windows)
- **Backend Runner:** Vitest `v2.1.9` + Supertest + `mongodb-memory-server` (real Mongoose operations; external Cloudinary upload stream mocked in `server/tests/setup.js` while keeping real `multer` + `file-type` magic-byte verification)
- **Frontend Runner:** Vitest `v2.1.9` + React Testing Library + `jsdom` (Axios API calls mocked cleanly per URL)

## 2. Backend Test Cases Executed (`cd server && npm test`)

| Suite | Test Case | Expected Result | Actual Result | Status |
|---|---|---|---|---|
| `auth.test.js` | Valid citizen registration | 201 Created, `role: CITIZEN`, `HttpOnly` cookie set | Passed (583ms) | PASS |
| `auth.test.js` | Privilege escalation attempt (`role: ADMIN` in register body) | 400 Rejected by Zod `.strict()` | Passed | PASS |
| `auth.test.js` | Duplicate email registration | 409 Conflict | Passed (443ms) | PASS |
| `auth.test.js` | Invalid email & weak password | 400 Validation Error | Passed | PASS |
| `auth.test.js` | Valid login & wrong password | 200 OK with cookie / 401 Unauthorized | Passed (332ms) | PASS |
| `auth.test.js` | Unauthenticated requests to `/api/auth/me` and `/api/complaints/my` | 401 Unauthorized | Passed | PASS |
| `citizen.test.js` | Submit complaint with valid JPEG magic bytes & view own list | 201 Created (`SUBMITTED`, `CFX-YYYY-...`), 200 list | Passed (435ms) | PASS |
| `citizen.test.js` | Reject missing fields & spoofed `.jpg` text buffer | 400 Validation / Magic-byte rejection | Passed | PASS |
| `citizen.test.js` | Prevent citizen from viewing another citizen's complaint | 403 Forbidden | Passed (347ms) | PASS |
| `citizen.test.js` | Withdraw eligible complaint & request reopen on `RESOLVED` | `WITHDRAWN` / `REOPEN_REQUESTED` | Passed | PASS |
| `citizen.test.js` | Reject AI-tagged JPEG & block same-citizen duplicate active photo reuse | 400 Rejected (`AI-generated` / `Duplicate`), stores `sha256` | Passed | PASS |
| `admin.test.js` | Review, reject with reason, assign team, verify completion, dashboard stats | Full workflow + real DB counts | Passed (832ms) | PASS |
| `admin.test.js` | Prevent cross-role & cross-jurisdiction admin actions | 403 Forbidden | Passed (498ms) | PASS |
| `admin.test.js` | Cross-city isolation across view, `duplicateOf`, assign, verify, teams, dashboard, reports | 403 cross-city / isolated results | Passed (589ms) | PASS |
| `maintenance.test.js` | View assignments (email masked), accept, progress, completion upload, team isolation | 403 cross-team, `AWAITING_VERIFICATION`, never `RESOLVED` | Passed (1146ms) | PASS |
| `maintenance.test.js` | Reject completion `afterImage` if identical/near-identical to `beforeImage` | 400 Rejected (`identical or visually identical`) | Passed (475ms) | PASS |
| `maintenance.test.js` | Block maintenance IDOR across view, status, progress, completion & list | 403 Forbidden / empty list | Passed (610ms) | PASS |
| `database.test.js` | CRUD, population, enum & unique index constraints across all 6 models | All constraints enforced | Passed (629ms) | PASS |
| `security.test.js` | Reject missing/short/placeholder `JWT_SECRET` outside test mode | Throws error (`JWT_SECRET`) | Passed | PASS |
| `security.test.js` | Reject expired, tampered, `alg=none`, malformed JWTs & deactivated users | 401 Unauthorized | Passed (500ms) | PASS |
| `security.test.js` | Block default/weak production seeding in `seed.js` | Refuses unless explicit strong password | Passed | PASS |
| `security.test.js` | Block role escalation on register/profile/admin & admin city switch | 400 / 403 (allows normal phone edit) | Passed (828ms) | PASS |
| `security.test.js` | Block untrusted Origin/Referer & missing Origin in strict mode; allow Bearer API | 403 / 200 Bearer & safe GET | Passed | PASS |
| `security.test.js` | Upload checks: PNG/WebP pass; missing, 0-byte, SVG XSS, >5MB, >4 files fail | 201 / 400 | Passed (579ms) | PASS |

**Backend Summary:** `6 test files passed (6)` | `24 tests passed (24)`

## 3. Frontend Test Cases Executed (`cd client && npm test`)

| Suite | Test Case | Expected Result | Actual Result | Status |
|---|---|---|---|---|
| `app.test.jsx` | Login form validation & successful redirect | Validation errors shown, then redirects to `/citizen/dashboard` | Passed | PASS |
| `app.test.jsx` | Citizen registration weak password validation | Password rule error rendered | Passed | PASS |
| `app.test.jsx` | `CitizenDashboard` loading, complaint card rendering, and API error alert | Loading spinner → card → alert on error | Passed | PASS |
| `app.test.jsx` | Responsive `Navbar` visitor links | CivicFix brand + Login/Register links | Passed | PASS |

**Frontend Summary:** `1 test file passed (1)` | `4 tests passed (4)`

**Overall Automated Suite Total:** `28 tests passed across 7 test files` | Production Vite build: `Passed` (`1738` modules)

## 4. Bugs Discovered & Fixes Applied
1. **Deprecated `multer@1.x` security warning during install:** Upgraded `multer` to `^2.0.0`.
2. **Windows Application Control blocking native Rollup `.node` addon:** `vite build` failed with `ERR_DLOPEN_FAILED` on `@rollup/rollup-win32-x64-msvc`. Replaced `rollup` with `@rollup/wasm-node` (`^4.24.0`), restoring `vite build` and `vitest`.
3. **Frontend test mock ordering on concurrent mount:** `CitizenDashboard` and `AuthProvider` both call `api.get` on mount, causing `mockResolvedValueOnce` race condition. Replaced with deterministic URL-based `mockImplementation`.
4. **Security audit hardening & CORS 500 fix:** Blocked admin `city`/`state` jurisdiction changes on `PATCH /api/users/profile`, enforced production guard in `seed.js`, pinned `HS256` and rejected placeholder `JWT_SECRET` values, enforced cross-city `duplicateOf` checks, tightened missing-Origin/Referer CSRF checks on cookie sessions, and updated CORS rejection to return `403` via `AppError` instead of `500`.

## 5. Known Limitations
- Live MongoDB Atlas, live Cloudinary upload, and live Vercel/Render deployment have not yet been executed until your credentials are configured in `.env`.
- Backend automated tests use `mongodb-memory-server` and mock the outbound Cloudinary stream call while keeping real Multer/magic-byte validation active.
