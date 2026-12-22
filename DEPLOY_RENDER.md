# Deploy SahooMart AI on Render

This project is pre-configured to deploy on **Render** as a **single unified Web Service** (free tier friendly) where the Express backend serves:
- `/api/v1/*` — REST API
- `/api/docs` — Swagger API Docs
- `/uploads/*` — Uploaded product/profile images
- `/*` — Built React/Vite frontend (`apps/frontend/dist`)

Using a single Web Service ensures same-origin HttpOnly cookies, Socket.IO, and `/uploads/*` image URLs work automatically with zero CORS issues.

---

## Step 1: Allow Render IPs in MongoDB Atlas
1. Open **MongoDB Atlas** → **Security** → **Network Access**.
2. Click **Add IP Address** → **Allow Access from Anywhere** (`0.0.0.0/0`).
3. Confirm. (Render uses dynamic outbound IPs.)

---

## Step 2: Push Your Project to GitHub
Your `.env`, `node_modules/`, and `dist/` are already ignored in `.gitignore`. Run in `d:\Subhrajit`:

```powershell
git init
git add .
git commit -m "Prepare SahooMart AI for Render deployment"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

---

## Step 3: Deploy on Render (Blueprint — Fastest)
1. Sign in at [render.com](https://render.com) with your GitHub account.
2. Click **New +** → **Blueprint**.
3. Select your GitHub repository. Render will automatically detect [render.yaml](render.yaml).
4. Fill in the two prompted secrets:
   - **`MONGODB_URI`** — Your MongoDB Atlas connection string.
   - **`ADMIN_SETUP_CODE`** — Your secret code for Super Admin signup (e.g. a strong passphrase).
5. Click **Apply**.

> **Prefer manual setup instead of Blueprint?**
> Click **New +** → **Web Service** → select your repo, then set:
> - **Runtime:** `Node`
> - **Build Command:** `npm install --include=dev && npm run build`
> - **Start Command:** `npm start`
> - **Health Check Path:** `/api/v1/health`
> - Add the env vars listed in `render.yaml` (`NODE_ENV=production`, `USE_IN_MEMORY_DB=false`, `MONGODB_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `COOKIE_SECURE=true`, `COOKIE_SAME_SITE=lax`, `ENABLE_DEMO_ACCOUNTS=true`, `ALLOW_PAYMENT_SIMULATOR=true`, `ALLOW_ADMIN_SIGNUP=true`, `ADMIN_SETUP_CODE`).

---

## Step 4: Verify Live Deployment
Once the deploy turns **Live**, open:
- App: `https://<your-service>.onrender.com`
- Health check: `https://<your-service>.onrender.com/api/v1/health`
- API docs: `https://<your-service>.onrender.com/api/docs`

---

## Optional Production Notes
- **Python AI Microservice (`apps/ai-service`):** Out of the box, the backend runs its built-in Node AI fallback engine (`AI_ENGINE_MODE=auto`), so everything (Mission Studio, Assistant, Gift Finder, Trust Lens, Compare) works immediately on a single free service. If you also want the FastAPI service running, uncomment `sahoomart-ai-engine` in `render.yaml` and set `AI_SERVICE_URL` on `sahoomart-ai`.
- **Uploaded Images Persistence:** Render's **Free** tier filesystem resets on redeploy/restart. For permanent uploaded images, either attach a Render **Persistent Disk** (paid plans) mounted at `/opt/render/project/src/apps/backend/uploads` or switch uploads to Cloudinary/S3 later.
- **Security Hardening for Real Customers:** When going live with real payments/customers, add your Razorpay keys (`PAYMENT_PROVIDER=razorpay`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`) and set `ALLOW_PAYMENT_SIMULATOR=false`, `ENABLE_DEMO_ACCOUNTS=false`, and `ALLOW_ADMIN_SIGNUP=false`.
- **Free Tier Cold Start:** Render free Web Services sleep after ~15 minutes of inactivity; the first request after sleep takes ~30–60 seconds to wake up.
