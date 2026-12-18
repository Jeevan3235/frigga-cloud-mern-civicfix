# CivicFix System Architecture

## 1. High-Level Overview

CivicFix follows a decoupled 3-tier MERN architecture separating presentation, REST API business logic/security, and persistent storage:

- **Client (`client/`):** React 18 SPA built with Vite, Tailwind CSS, React Router v6, React Hook Form + Zod, Axios (`withCredentials: true`), and Leaflet + OpenStreetMap.
- **Server (`server/`):** Modular Express.js REST API (`routes` → `middleware` → `controllers` → `services` → `models`) with Zod request validation, JWT HttpOnly cookie authentication, Multer memory upload + `file-type` magic-byte inspection, and strict state-machine transition guards.
- **Persistence & Media:** MongoDB Atlas (6 collections via Mongoose) and Cloudinary (image storage via backend-signed stream uploads).

## 2. Role Boundaries & Complaint Lifecycle

```text
CITIZEN                    ADMIN (City Jurisdiction)              MAINTENANCE TEAM
   |                                  |                                   |
   |-- POST /complaints ------------->|                                   |
   |   [SUBMITTED]                    |                                   |
   |                                  |-- Review (APPROVE / REJECT / DUP) |
   |                                  |   [APPROVED]                      |
   |                                  |-- Assign Team + Priority -------->|
   |                                  |   [ASSIGNED]                      |
   |                                  |                                   |-- Accept -> [IN_PROGRESS]
   |                                  |                                   |-- Progress Updates + Photos
   |                                  |<-- Submit Completion + After Img--|
   |                                  |   [AWAITING_VERIFICATION]         |
   |                                  |-- Verify:                         |
   |                                  |     APPROVE -> [RESOLVED]         |
   |<-- Notified + Before/After View--|     REJECT  -> [REVISION_REQUIRED]|
```

## 3. Database Collections & Relationships

1. **Users:** Stores Citizens, Administrators, and Maintenance Team members (`role`, `city`/`state` jurisdiction, `isActive`, `passwordHash` excluded by default).
2. **Complaints:** Core record (`complaintId`, `citizenId` → User, `beforeImage`, `latestAfterImage`, optional `location.latitude/longitude`, `status`, `priority`, `assignedTeamId` → User).
3. **Assignments:** Audit history of team dispatches (`complaintId` → Complaint, `teamId` → User, `assignedBy` → User, `priority`, `status`).
4. **WorkUpdates:** Progress notes/images and completion evidence (`complaintId`, `assignmentId`, `teamId`, `afterImage`, `verificationStatus`, `verifiedBy`).
5. **Notifications:** Persistent in-app alerts (`recipientId`, `complaintId`, `type`, `isRead`).
6. **ActivityLogs:** Immutable audit trail (`actorId`, `actorRole`, `action`, `entityType`, `entityId`, `metadata`, `timestamp`).
