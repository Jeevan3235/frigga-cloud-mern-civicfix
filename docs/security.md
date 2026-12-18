# CivicFix Application Security Implementation

## 1. Authentication & Session Protection
- Passwords are hashed using `bcryptjs` (salt factor 12) and `passwordHash` is excluded from default Mongoose queries (`select: false`).
- `getJwtSecret()` rejects missing, short (`< 32` chars), and known placeholder/test secrets outside `NODE_ENV=test`, and fails fast during server startup (`server.js`).
- JWT signing and verification explicitly pin `HS256` (`algorithm: 'HS256'` / `algorithms: ['HS256']`), blocking `alg: none` and algorithm-confusion tokens.
- JWT tokens are issued inside **HttpOnly** cookies (`SameSite=Lax` in development, `SameSite=None; Secure=true` in production HTTPS).
- State-changing requests authenticated by cookies (without an `Authorization: Bearer` header) pass through `csrfOriginCheck`, verifying `Origin`/`Referer` against `CLIENT_URL` and rejecting requests missing both headers in non-test/strict mode (`403`).
- Public registration strictly enforces `role: 'CITIZEN'` and rejects unexpected fields via Zod `.strict()`.
- `seed.js` refuses to run in `NODE_ENV=production` unless `ALLOW_PRODUCTION_SEED=true` and an explicit strong non-default `SEED_DEMO_PASSWORD` are provided.

## 2. Authorization & Jurisdiction Isolation
- Every protected route requires `protect` + `authorizeRoles(...)`.
- Citizens can only view or modify complaints where `complaint.citizenId` matches their user ID.
- Administrators are restricted to their configured `city` jurisdiction via `assertAdminJurisdiction` (including `duplicateOf` complaint references), and privileged staff (`ADMIN`/`MAINTENANCE`) are blocked from altering their `city`/`state` jurisdiction via `PATCH /api/users/profile`.
- Maintenance members can only access and update assignments belonging to their own `teamId`, and citizen `email`/`phone` are stripped from maintenance views.
- State transitions are enforced by `ALLOWED_STATUS_TRANSITIONS` on the server; only Administrators can move `AWAITING_VERIFICATION` → `RESOLVED`.

## 3. Input Validation & API Hardening
- All request payloads are validated with Zod `.strict()` schemas to prevent mass assignment and unexpected properties.
- `helmet()` security headers, strict `cors` allowlist (returning `403 Forbidden` via `AppError` on untrusted origins), `express-mongo-sanitize` (NoSQL injection protection), `express.json({ limit: '1mb' })`, and `express-rate-limit` (including strict `/api/auth/login` and `/api/auth/register` limits) are active.
- Stack traces are suppressed in `NODE_ENV=production`.

## 4. File Upload Security & Image Authenticity Forensics
- Multer uses in-memory storage capped at **5 MB** per image.
- `verifyImageBuffers` inspects actual buffer **magic bytes** via `file-type` (`image/jpeg`, `image/png`, `image/webp`), rejecting spoofed extensions or MIME headers.
- `imageForensicsService` (`exifr`, `jpeg-js`, `pngjs`) scans EXIF/XMP/IPTC/C2PA metadata for AI-generator signatures (e.g., `trainedAlgorithmicMedia`, `Midjourney`, `DALL-E`, `Stable Diffusion`, `Adobe Firefly`, `ComfyUI`) and supports optional Sightengine ML scoring (`SIGHTENGINE_API_USER` / `SIGHTENGINE_API_SECRET`).
- Every uploaded image records a `sha256` and 64-bit perceptual `dHash`:
  - Citizens cannot submit duplicate active complaints using the exact same photo; visual matches in the same city flag `POSSIBLE_DUPLICATE` for Administrators.
  - Maintenance teams cannot submit a completion `afterImage` that is identical or visually near-identical (`dHash` Hamming distance `<= 5`) to the citizen's `beforeImage`.
  - Camera EXIF device/timestamp and GPS-distance mismatches (> 5 km) are surfaced to Administrators via `ImageAuthenticityBadge`.
- Cloudinary secrets remain strictly on the backend (`server/.env`) and are never exposed to React.

## 5. Database & Backup Considerations
- Credentials are stored in environment variables only (`.env` excluded in `.gitignore`).
- Production deployments should use a least-privilege MongoDB Atlas database user (`readWrite` on the `civicfix` database only), Atlas IP allowlist rules, and automated Atlas snapshots for recovery.
