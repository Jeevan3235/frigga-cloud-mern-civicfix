# CivicFix REST API Documentation

Base URL (local): `http://localhost:5000/api`
Authentication: HttpOnly cookie `civicfix_token` (or `Authorization: Bearer <token>` for API testing).

---

## Health
- `GET /health` — Returns API status, environment, and server timestamp.

## Authentication (`/api/auth`)
- `POST /auth/register` — Public citizen registration (`CITIZEN` role enforced; rejects extra fields).
- `POST /auth/login` — Authenticates active user and sets HttpOnly cookie (rate-limited).
- `POST /auth/logout` — Clears auth cookie.
- `GET /api/auth/me` — Returns authenticated user profile (`401` if unauthenticated).

## Complaints (`/api/complaints`)
- `POST /complaints` *(CITIZEN)* — Multipart form (`beforeImage` required + `title`, `category`, `description`, `area`, `city`, `state`, optional `latitude`, `longitude`).
- `GET /complaints/my` *(CITIZEN)* — Paginated list of caller's own complaints (`q`, `status`, `category`, `page`, `limit`).
- `GET /complaints` *(ADMIN)* — Paginated jurisdiction-scoped complaints (`q`, `status`, `category`, `priority`, `page`, `limit`).
- `GET /complaints/:id` *(Owner CITIZEN / Jurisdiction ADMIN / Assigned MAINTENANCE)* — Full complaint details, assignments, work updates, and audit timeline (masks citizen email/phone from maintenance).
- `PATCH /complaints/:id` *(Owner CITIZEN)* — Edit when `SUBMITTED`, withdraw (`action: "WITHDRAW"`), or request reopening (`action: "REOPEN"` when `RESOLVED`).
- `DELETE /complaints/:id` *(Owner CITIZEN)* — Soft-withdraws complaint when status permits (`SUBMITTED`, `DUPLICATE_REVIEW`, `APPROVED`), preserving audit history.

## Administration (`/api/admin` — `ADMIN` role only, city jurisdiction enforced)
- `PATCH /admin/complaints/:id/review` — `decision`: `APPROVE | REJECT | DUPLICATE | APPROVE_REOPEN | REJECT_REOPEN` (+ optional `category`).
- `POST /admin/complaints/:id/assign` — Assigns active maintenance member in jurisdiction (`teamId`, `priority`, `notes`).
- `PATCH /admin/complaints/:id/verify` — Verifies `AWAITING_VERIFICATION` completion (`APPROVE` → `RESOLVED`, `REJECT` → `REVISION_REQUIRED` with mandatory `remarks`).
- `GET /admin/dashboard` — Live MongoDB aggregations (totals, resolution rate, avg resolution hours, category/priority breakdowns).
- `GET /admin/reports` — Filtered report records (`startDate`, `endDate`, `status`, `category`, `priority`).
- `GET /admin/teams` / `POST /admin/teams` / `PATCH /admin/teams/:id/toggle-active` — Manage jurisdiction staff accounts.
- `GET /admin/activity-logs` — Paginated jurisdiction audit trail.

## Maintenance (`/api/maintenance` — `MAINTENANCE` role only)
- `GET /maintenance/assignments` — Assigned work orders for the authenticated maintenance user.
- `POST /maintenance/assignments/:id/accept` — Accepts `ASSIGNED` task → `IN_PROGRESS`.
- `PATCH /maintenance/assignments/:id/status` — Updates work status (`IN_PROGRESS` only; never `RESOLVED`).
- `POST /maintenance/work-updates` — Multipart upload (`updateType`: `PROGRESS` with optional `progressImages`, or `COMPLETION` with required `afterImage` → `AWAITING_VERIFICATION`).

## Notifications & Profile
- `GET /api/notifications` / `PATCH /api/notifications/:id/read` / `PATCH /api/notifications/read-all`
- `GET /api/users/profile` / `PATCH /api/users/profile`
