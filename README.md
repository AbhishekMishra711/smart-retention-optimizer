# Retention — Causal Uplift & Campaign Budget Optimizer

An end-to-end Data Science & MERN decision platform that identifies **whose behavior actually changes because of a marketing offer** (Causal Uplift), rather than wasting discounts on customers who would buy anyway.

## Architecture

- **`ml-service/`** — Standalone Python FastAPI inference & training layer (`X-Learner`, `DR-Learner`, `R-Learner`, `T-Learner`, `HurdleSpendUplift`, `SHAP`, and `Budget Optimizer`) trained on the 42,613-customer Hillstrom Randomized Controlled Trial.
- **`website/server/`** — Standalone Node.js + Express + MongoDB Atlas gateway with `express-rate-limit` and `ML_SERVICE_BASE_URL` proxy routing.
- **`website/client/`** — React + Vite + Tailwind CSS v4 frontend.

## Observed Test Benchmarks (10,654 Held-Out Customers)

- **Best Conversion Model:** `X_Learner` (Qini `6.7976` vs `3.2980` Propensity Baseline)
- **Best Spend Model:** `Spend_Hurdle_Uplift` (Qini `490.9787` vs `191.2071` Propensity)
- **Policy ROI (`$500` budget, `$0.25`/contact, `45%` margin):**
  - **Uplift Optimizer:** `+$512.74` net profit (`+102.55%` ROI)
  - **Propensity Baseline:** `+$292.56` net profit (`+58.51%` ROI)
  - **Send to Everyone:** `-$236.88` net loss (`-8.89%` ROI)

## Local Development

1. **ML Service (`ml-service/`):**
   ```powershell
   cd ml-service
   ..\.venv\Scripts\python.exe run_pipeline.py
   ..\.venv\Scripts\python.exe -m uvicorn api.main:app --host 127.0.0.1 --port 8000
   ```
2. **Backend Gateway (`website/server/`):**
   ```powershell
   cd website/server
   npm install
   node index.js
   ```
3. **Frontend (`website/client/`):**
   ```powershell
   cd website/client
   npm install
   npm run dev
   ```

## Separate Deployment Guide

1. **Deploy `ml-service/` on FastAPI Cloud (`fastapicloud.com`):**
   - `ml-service/pyproject.toml` already defines `entrypoint = "api.main:app"` and `api/main.py` auto-trains `artifacts/` on first boot if absent.
   - From `smart-retention-optimizer/ml-service`:
     ```powershell
     ..\.venv\Scripts\fastapi.exe login
     ..\.venv\Scripts\fastapi.exe deploy
     ```
   - Or connect `AbhishekMishra711/smart-retention-optimizer` in the FastAPI Cloud dashboard with Root Directory `ml-service`.
   - Copy the live FastAPI Cloud URL (e.g. `https://<your-app>.fastapicloud.dev`).
2. **Deploy `website/server/` on Render (Web Service):**
   - Root Directory: `website/server`
   - Build Command: `npm install`
   - Start Command: `node index.js`
   - Env Vars: `ML_SERVICE_BASE_URL=<your-ml-service-url>`, `MONGODB_URI=<your-atlas-uri>`
3. **Deploy `website/client/` on Vercel:**
   - Root Directory: `website/client`
   - Env Var: `VITE_API_BASE_URL=<your-website-server-url>`
