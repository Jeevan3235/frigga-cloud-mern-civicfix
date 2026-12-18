# CivicFix – Developer Project Setup Guide

This guide explains how any developer can clone, configure, test, and run **CivicFix** locally and prepare it for production deployment.

---

## 1. Prerequisites
- **Node.js:** `v20+` (verified on `v24.15.0`) and **npm** (`v10+`)
- **Database:** Local MongoDB (`mongodb://127.0.0.1:27017/civicfix`) **or** a free **MongoDB Atlas** cluster
- **Image Storage:** **Cloudinary** account (or use `ALLOW_LOCAL_UPLOAD_FALLBACK=true` in development for offline testing)
- **Git**

---

## 2. Clone & Install Dependencies
```powershell
git clone https://github.com/<your-username>/frigga-cloud-mern-civicfix.git
cd frigga-cloud-mern-civicfix

# Install backend packages
cd server
npm install

# Install frontend packages
cd ../client
npm install
cd ..
```

---

## 3. Configure Environment Variables

Create `server/.env` and `client/.env` from `.env.example`:
```powershell
Copy-Item .env.example server\.env
Copy-Item .env.example client\.env
```

Generate a strong `JWT_SECRET`:
```powershell
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

### `server/.env`
```env
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb://127.0.0.1:27017/civicfix
JWT_SECRET=<paste_generated_64_byte_hex_secret>
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
COOKIE_SECURE=false
CLOUDINARY_CLOUD_NAME=<your_cloud_name>
CLOUDINARY_API_KEY=<your_api_key>
CLOUDINARY_API_SECRET=<your_api_secret>
ALLOW_LOCAL_UPLOAD_FALLBACK=true
```
*(Set `ALLOW_LOCAL_UPLOAD_FALLBACK=false` in production and supply real Cloudinary keys.)*

### `client/.env`
```env
VITE_API_URL=http://localhost:5000/api
```

---

## 4. Seed Demo Accounts (Optional)
```powershell
cd server
npm run seed
```
Creates Bengaluru jurisdiction starter accounts (password `CivicFix@2026`):
- **Admin:** `admin@civicfix.demo`
- **Maintenance:** `team.roads@civicfix.demo`, `team.utilities@civicfix.demo`
- **Citizen:** `citizen@civicfix.demo`

---

## 5. Run the Application Locally

**Terminal 1 – Backend (`http://localhost:5000`):**
```powershell
cd server
npm run dev
```

**Terminal 2 – Frontend (`http://localhost:5173`):**
```powershell
cd client
npm run dev
```

Verify health endpoint: `http://localhost:5000/api/health`
Open app: `http://localhost:5173`

---

## 6. Run Tests & Production Build
```powershell
# Backend API, DB & Security Tests (24 tests across 6 files)
cd server
npm test

# Frontend Component & Form Tests (4 tests across 1 file)
cd ../client
npm test

# Frontend Production Build
npm run build
```
*(Total automated suite: **28 tests across 7 test files**.)*

---

## 7. Production Deployment Configuration (Vercel + Render + MongoDB Atlas + Cloudinary)

1. **MongoDB Atlas:** Create a cluster, add a least-privilege database user (`readWrite` on `civicfix`), allow Render's outbound IPs (or configure network access), and copy the SRV `MONGO_URI`.
2. **Cloudinary:** Copy `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` from the Cloudinary Console.
3. **Render (Backend Web Service):**
   - Root Directory: `server` (or use `render.yaml` at repo root)
   - Build Command: `npm install`
   - Start Command: `npm start`
   - Health Check Path: `/api/health`
   - Required Env Vars: `NODE_ENV=production`, `MONGO_URI`, `JWT_SECRET`, `CLIENT_URL=https://<your-app>.vercel.app`, `COOKIE_SECURE=true`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `ALLOW_LOCAL_UPLOAD_FALLBACK=false`.
4. **Vercel (Frontend Static / Vite SPA):**
   - Root Directory: `client`
   - Framework Preset: `Vite`
   - Build Command: `npm run build`
   - Output Directory: `dist`
   - SPA Routing: Configured via `client/vercel.json`
   - Required Env Var: `VITE_API_URL=https://<your-render-service>.onrender.com/api`
