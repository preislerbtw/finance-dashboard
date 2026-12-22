# Deployment

| Part | Host |
| :--- | :--- |
| Frontend | Vercel |
| Backend (Express) | Render |
| Scanner (FastAPI) | Render |
| Database | Supabase (PostgreSQL) |
| Monthly report scheduler | GitHub Actions |
| E-mail | Resend |

> The free plan of Render puts services to sleep after a while, so the first request can take a while.

## 1. Database (Supabase)

1. Create a project and copy the PostgreSQL **connection string**.
2. Apply the schema from your machine, with that string in the `DATABASE_URL` variable of your local `.env`:

   ```bash
   cd backend
   npm run db:migrate
   ```

## 2. Backend (Render)

Create a **Web Service** from the repository.

| Setting | Value |
| :--- | :--- |
| Root Directory | `backend` |
| Build Command | `npm install && npm run build` |
| Start Command | `npm start` |

Environment variables:

| Variable | Description |
| :--- | :--- |
| `NODE_ENV` | `production` |
| `JWT_SECRET` | Long random text. **Must be the same one used by the scanner** |
| `DATABASE_URL` | Supabase connection string |
| `CORS_ORIGINS` | Address of the site on Vercel (comma-separated if more than one) |
| `TRUST_PROXY` | Number of proxies in front of the API, so rate limiting sees the real client IP |
| `RESEND_API_KEY` | Resend API key |
| `EMAIL_FROM` | Sender, e.g. `Finanças <no-reply@yourdomain.com>`. Needs a verified domain |
| `APP_URL` | Address of the site on Vercel (used in the password reset link) |
| `CRON_SECRET` | Long random text that protects the report endpoint |

Generate secrets with:

```bash
node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"
```

## 3. Scanner (Render)

Create another **Web Service**.

| Setting | Value |
| :--- | :--- |
| Root Directory | `scanner` |
| Build Command | `pip install -r requirements.txt` |
| Start Command | `uvicorn main:app --host 0.0.0.0 --port $PORT` |

Environment variables: `JWT_SECRET` (same as the backend), `GEMINI_API_KEY`, and optionally `ALLOWED_ORIGINS` and `GEMINI_MODEL`.

## 4. Frontend (Vercel)

1. Import the repository and set the **Root Directory** to `frontend` (framework: Vite).
2. Edit the rewrites in `frontend/vercel.json` so they point to your Render services:

   ```json
   { "source": "/scan/:path*", "destination": "https://YOUR-SCANNER.onrender.com/scan/:path*" },
   { "source": "/api/:path*",  "destination": "https://YOUR-BACKEND.onrender.com/api/:path*" }
   ```

   The scanner address in the repository is still a placeholder (`SEU-SCANNER`), so receipt scanning only works in production after you replace it.

## 5. Monthly report (GitHub Actions)

The workflow `.github/workflows/relatorio-mensal.yml` calls the backend every day from the 28th to the 31st at 20:00 (Fortaleza time). The backend only sends the e-mail on the last day of the month.

In the repository, go to **Settings → Secrets and variables → Actions** and create:

| Secret | Value |
| :--- | :--- |
| `CRON_SECRET` | The same value used on Render |
| `API_URL` | The backend address, e.g. `https://YOUR-BACKEND.onrender.com` |

To test without waiting for the end of the month, open **Actions → Relatório mensal → Run workflow**. Outside the last day, the expected answer is `"pulado": true`, which confirms the secret and the URL are right.

Notes:

- The workflow file must be on the default branch for the schedule to run.
- GitHub may pause scheduled workflows in repositories with no activity for 60 days. If that happens, re-enable it in the **Actions** tab.
- If the backend is asleep, the workflow retries. The e-mail uses an idempotency key, so a retry does not send it twice.

## 6. E-mail (Resend)

- Without a verified domain, Resend only delivers to the email of your own Resend account. Other users will not receive password recovery or reports.
- To send to everyone, verify a domain in the Resend dashboard and set `EMAIL_FROM` with an address on that domain.

## Local development

Local setup is described in the [README](../README.md#getting-started). To test the report locally:

```bash
curl -X POST "http://localhost:3333/api/cron/monthly-report?force=1" -H "Authorization: Bearer YOUR_CRON_SECRET"
```

## Checklist

- [ ] Schema applied on Supabase
- [ ] Backend and scanner running on Render, with the same `JWT_SECRET`
- [ ] `frontend/vercel.json` pointing to the real Render addresses
- [ ] `CORS_ORIGINS` and `APP_URL` set to the Vercel address
- [ ] GitHub secrets `CRON_SECRET` and `API_URL` created
- [ ] Workflow tested with *Run workflow*