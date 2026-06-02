# RetinaAI — Production Deployment Guide

> Follow these steps in order. Each section builds on the previous one.
> Estimated total time: **45–60 minutes** on first deployment.

---

## Prerequisites

Before starting, make sure you have:
- A [GitHub](https://github.com) account with this project pushed to a repository
- A [MongoDB Atlas](https://cloud.mongodb.com) account (free tier is fine)
- A [Resend](https://resend.com) account (free tier: 3,000 emails/month)
- A [Render](https://render.com) account (free tier available)
- Your domain name (optional but recommended for branded emails)

---

## Step 1 — MongoDB Atlas (Production Database)

### 1.1 Create a production database user

1. Log into [cloud.mongodb.com](https://cloud.mongodb.com)
2. In the left sidebar → **Security** → **Database Access**
3. Click **Add New Database User**
4. Set:
   - **Authentication Method:** Password
   - **Username:** `retinaai_prod`
   - **Password:** Generate a strong random password and **save it somewhere safe**
   - **Database User Privileges:** Built-in Role → **Read and write to any database**
5. Click **Add User**

### 1.2 Whitelist all IPs (for Render hosting)

1. Left sidebar → **Security** → **Network Access**
2. Click **Add IP Address**
3. Click **Allow Access from Anywhere** (sets `0.0.0.0/0`)
   > This is required because Render uses dynamic IPs. You can restrict this later with a static IP add-on.
4. Click **Confirm**

### 1.3 Get your connection string

1. Left sidebar → **Deployment** → **Database**
2. Click **Connect** next to your cluster
3. Choose **Drivers** → Python
4. Copy the connection string. It looks like:
   ```
   mongodb+srv://retinaai_prod:<password>@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority
   ```
5. Replace `<password>` with the password you saved in Step 1.1
6. **Save this full string** — you'll need it in Step 3.

### 1.4 Set up a disk space alert (recommended)

1. Top-right corner → click the **bell icon** → **Alerts**
2. Click **Create Alert Rule** (or edit the default one)
3. Configure:
   - **Target:** Cluster
   - **Metric:** Disk Space Used (Percent)
   - **Condition:** Is Greater Than `80`
   - **Action:** Send Email → enter `mmrlfyp@gmail.com`
4. Click **Save**

---

## Step 2 — Resend (Transactional Email)

### 2.1 Create an API key

1. Log into [resend.com](https://resend.com)
2. Left sidebar → **API Keys** → **Create API Key**
3. Set:
   - **Name:** `RetinaAI-Prod`
   - **Permission:** Full Access
4. Click **Add** and copy the key (starts with `re_`)
5. **Save this key securely** — it will not be shown again.

### 2.2 Verify your domain (for branded From address)

> Skip this if you don't have a domain — you can use `onboarding@resend.dev` for testing, but it will land in spam for real patients.

1. Left sidebar → **Domains** → **Add Domain**
2. Enter your domain (e.g., `cityeyehospital.com`) → **Add**
3. Resend shows 3 DNS records (2× DKIM `TXT`, 1× SPF `TXT`)
4. Log into your domain registrar (Namecheap / GoDaddy / Cloudflare):
   - Add each record exactly as shown by Resend
   - DNS changes can take up to 24 hours to propagate
5. Return to Resend → **Verify** next to your domain
6. Once verified, your `FROM_EMAIL` can be any address like `noreply@cityeyehospital.com`

---

## Step 3 — Deploy the Backend on Render

Your project already has a `Dockerfile` in `retina_backend/` — Render will use it automatically.

### 3.1 Push your project to GitHub

Make sure your full project is pushed. The repository should have:
```
/
├── retina_backend/
│   ├── Dockerfile        ← Render uses this
│   ├── requirements.txt
│   ├── app/
│   └── models/           ← Must include dr_classifier_ssl/
└── frontend/
    ├── package.json
    └── src/
```

> **Important:** Do NOT commit `.env` files. Add `.env` to `.gitignore`.

### 3.2 Create the backend web service

1. Log into [render.com](https://render.com)
2. Click **New +** → **Web Service**
3. Connect your GitHub repository
4. Configure the service:
   - **Name:** `retinaai-backend`
   - **Region:** Choose closest to your users
   - **Branch:** `main`
   - **Root Directory:** `retina_backend`
   - **Runtime:** `Docker` (Render auto-detects the Dockerfile)
   - **Instance Type:** Free (or Starter for production — free sleeps after 15 min)

### 3.3 Add environment variables

Click the **Environment** tab and add these key-value pairs one by one:

| Key | Value |
|-----|-------|
| `MONGO_URI` | Your full Atlas connection string from Step 1.3 |
| `MONGO_DB` | `retinaai_production` |
| `SECRET_KEY` | Run `openssl rand -hex 32` in your terminal and paste the output |
| `RESEND_API_KEY` | Your Resend key from Step 2.1 (starts with `re_`) |
| `FROM_EMAIL` | `noreply@yourdomain.com` (or `onboarding@resend.dev` if no domain) |
| `APP_ENV` | `production` |
| `MODEL_PATH` | `models/dr_classifier_ssl` |
| `FRONTEND_ORIGIN` | Leave blank for now — fill in after Step 4 |

Click **Save Changes** → **Create Web Service**.

> Render will build your Docker image and deploy. First build takes 3–5 minutes.

### 3.4 Note your backend URL

Once deployed, Render gives you a URL like:
```
https://retinaai-backend.onrender.com
```
**Save this** — you need it for the frontend and for the `FRONTEND_ORIGIN` variable.

### 3.5 Update FRONTEND_ORIGIN

After you have the backend URL and before deploying the frontend:
1. Go to your backend service in Render → **Environment**
2. Set `FRONTEND_ORIGIN` to your frontend URL (you'll get this in Step 4)
3. **Manual Deploy** to restart with the updated CORS setting

---

## Step 4 — Deploy the Frontend on Render

### 4.1 Update the API URL in your frontend

In `frontend/src/api.js`, the `API` constant is currently hardcoded to `http://localhost:8000`.
For production, set it via an environment variable:

**Edit `frontend/src/api.js`:**
```js
export const API = import.meta.env.VITE_API_URL || "http://localhost:8000"
```

Commit and push this change to GitHub.

### 4.2 Create the static site

1. In Render → **New +** → **Static Site**
2. Connect your GitHub repository
3. Configure:
   - **Name:** `retinaai-frontend`
   - **Root Directory:** `frontend`
   - **Build Command:** `npm install && npm run build`
   - **Publish Directory:** `dist`

### 4.3 Add environment variable

| Key | Value |
|-----|-------|
| `VITE_API_URL` | Your backend URL from Step 3.4 (e.g., `https://retinaai-backend.onrender.com`) |

Click **Save Changes** → **Create Static Site**.

> Build takes 1–2 minutes. You'll get a URL like `https://retinaai-frontend.onrender.com`.

### 4.4 Update FRONTEND_ORIGIN in the backend

1. Go to your **backend** service in Render → **Environment**
2. Set `FRONTEND_ORIGIN` to `https://retinaai-frontend.onrender.com`
3. Click **Save Changes** → Render auto-redeploys

---

## Step 5 — Seed the Production Database

Your app ships with `seed_hospitals.py` and `seed_db.py`. Run them once against the production database.

> You need Python 3.11 installed locally and your Atlas connection string.

```bash
# In your terminal, from the retina_backend/ directory:

# Install dependencies locally (only needed for seeding)
pip install motor pymongo python-dotenv

# Create a temporary .env for the seed run
echo "MONGO_URI=mongodb+srv://retinaai_prod:<password>@cluster0.xxxxx.mongodb.net/" > .env.prod
echo "MONGO_DB=retinaai_production" >> .env.prod

# Run seed scripts
MONGO_URI="mongodb+srv://..." MONGO_DB="retinaai_production" python seed_hospitals.py
MONGO_URI="mongodb+srv://..." MONGO_DB="retinaai_production" python seed_db.py
```

---

## Step 6 — Verify Everything Works

Run through this checklist after deployment:

- [ ] Visit your frontend URL — login page loads
- [ ] Log in with a seeded admin account
- [ ] Dashboard loads and shows data
- [ ] Upload a fundus image and run a scan
- [ ] Email a scan result (check that Resend shows a delivery in its dashboard)
- [ ] Export a scan as PDF — PDF downloads correctly
- [ ] Check Atlas → **Collections** — `scans`, `patients`, `users`, `scan_images` collections exist
- [ ] MongoDB Atlas alerts are configured (Step 1.4)

---

## Common Issues & Fixes

| Problem | Fix |
|---------|-----|
| Backend returns 502 / not starting | Check Render logs → **Logs** tab. Usually a missing env variable or model file |
| Email not sending | Verify `RESEND_API_KEY` is set correctly in Render environment |
| CORS errors in browser | Make sure `FRONTEND_ORIGIN` in backend matches your exact frontend URL (no trailing slash) |
| Images not loading | GridFS images are served via the authenticated `/api/scans/{id}/image` endpoint — make sure JWT is valid |
| Free tier sleeping | Render's free tier sleeps after 15 min of inactivity. Upgrade to **Starter ($7/mo)** to prevent this for a healthcare app |
| Atlas connection timeout | Check Network Access → make sure `0.0.0.0/0` is whitelisted |

---

## Multi-Recipient Email (Already Implemented)

The app now supports sending scan reports to multiple people at once. In the **Email Scan Result** modal:

1. Enter the primary recipient in the **Primary Recipient** field
2. Type additional emails in the **CC** field and press **Enter** or click **Add** after each one
3. Each CC email appears as a chip — click ✕ to remove
4. The **Send** button shows the total count: `Send to 3 recipients`

All recipients receive the identical full clinical report in the same email thread.

---

*RetinaAI Deployment Guide — generated for City Eye Hospital*
