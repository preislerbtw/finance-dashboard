# Finance Dashboard

![React](https://img.shields.io/badge/React-20232A?logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-339933?logo=nodedotjs&logoColor=white)
![Python](https://img.shields.io/badge/Python-3776AB?logo=python&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-2496ED?logo=docker&logoColor=white)

A full-stack personal finance application to track income and expenses, organize transactions by category, and keep monthly spending under control.

![Dashboard](docs/screenshots/DashboardMenuScrenshoot.png)

## Features

- **Authentication:** registration and login with JWT, passwords hashed with bcrypt
- **Password recovery:** single-use email link that expires in 30 minutes
- **Income & expense tracking:** full transaction management
- **Custom categories:** create and organize your own categories
- **Budgets:** monthly and per-category spending limits
- **Monthly limit:** a spending limit for each month that starts empty every month, with a button to add extra money to it. The dashboard balance shows how much of it is left
- **Savings goals:** target amounts, deadlines and progress tracking
- **Monthly reports:** charts, highlights and a comparison with the previous month, printable as PDF
- **Report history:** browse the report of any past month, with balance, income and expenses at a glance
- **Monthly email report:** sent automatically on the last day of the month
- **Receipt scanning:** reads a receipt photo with Google Gemini and suggests a category
- **Import & export:** CSV/OFX bank statement import with duplicate detection, and CSV export

## Roadmap

- [x] Authentication and password recovery
- [x] Categories, transactions and budgets
- [x] Monthly limit with extra money
- [x] Savings goals
- [x] CSV export and CSV/OFX import
- [x] Duplicate detection
- [x] Receipt scanning with AI
- [x] Monthly email report
- [x] Report history by month
- [ ] AI categorization for imported statements

## Tech Stack

| Category | Technologies |
| :--- | :--- |
| **Frontend** | React, TypeScript, Vite, Tailwind CSS, React Router, Recharts |
| **Backend** | Node.js, Express, TypeScript, Zod |
| **Scanner** | Python, FastAPI, Google Gemini |
| **Database** | PostgreSQL |
| **Auth** | JWT, bcryptjs |
| **Email** | Resend |
| **Infrastructure** | Docker Compose, GitHub Actions, Vercel, Supabase, Render |

## Project Structure

```text
finance-dashboard/
├── .github/workflows/  # Monthly report scheduler
├── backend/            # Express API
│   ├── db/             # Schema and migration
│   ├── src/
│   └── tests/
├── frontend/           # React app
├── scanner/            # Receipt scanning service (FastAPI)
├── docs/               # Architecture, API and deployment guides
│   └── screenshots/
├── docker-compose.yml
└── README.md
```

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) 22+
- [Docker](https://www.docker.com/) and Docker Compose
- Python 3.10+ (only for receipt scanning)

### Installation

1. **Clone the repository**

   ```bash
   git clone https://github.com/preislerbtw/finance-dashboard.git
   cd finance-dashboard
   ```

2. **Create a `.env` file in the project root**

   ```env
   PORT=3333
   JWT_SECRET=your_jwt_secret
   DATABASE_URL=postgresql://finance:finance@localhost:5433/finance

   # email features
   RESEND_API_KEY=your_resend_api_key
   CRON_SECRET=your_cron_secret
   APP_URL=http://localhost:5173
   # EMAIL_FROM=Finanças <no-reply@yourdomain.com>
   ```

3. **Start the database**

   ```bash
   docker compose up -d db
   ```

4. **Run the backend**

   ```bash
   cd backend
   npm install
   npm run db:migrate
   npm run dev
   ```

5. **Run the frontend** (in another terminal)

   ```bash
   cd frontend
   npm install
   npm run dev
   ```

6. **Open the app** at [http://localhost:5173](http://localhost:5173)

> After pulling updates that add tables, run `npm run db:migrate` again. It only creates what is missing and never deletes data.

### Receipt scanner (optional)

Create `scanner/.env`, using the same `JWT_SECRET` as the backend:

```env
JWT_SECRET=your_jwt_secret
GEMINI_API_KEY=your_gemini_api_key
```

Then run:

```bash
cd scanner
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

## Monthly Limit

The **Monthly limit** card on the dashboard is set for each month. Every month starts without a limit, so you define it again when the month begins. The limit is the total money you have for the month, including what you already spent.

- **Edit (pencil):** replaces the month's limit.
- **+ Add:** sums extra money you received to the month's limit.
- **Balance:** when a limit is set, the dashboard balance shows how much of it is left (limit minus expenses). Without a limit, it shows income minus expenses.

## Reports

The **Reports** page shows the summary of a month compared with the previous one: income, expenses, balance, top spending categories and highlights. At the bottom, the **history** lists every month of the year (with a year selector), and clicking a month opens its report.

Reports are calculated from your transactions, so editing an old transaction updates its month automatically.

### Monthly email

A GitHub Actions workflow calls the API daily from the 28th to the 31st, and the email is only sent on the last day of the month. Add `CRON_SECRET` and `API_URL` to the repository secrets.

To test it locally, with the backend running:

```bash
curl -X POST "http://localhost:3333/api/cron/monthly-report?force=1" -H "Authorization: Bearer YOUR_CRON_SECRET"
```

> Without a verified domain, Resend only delivers to your own account email.

## Database

| Table | Description |
| :--- | :--- |
| `users` | User accounts |
| `categories` | Financial categories |
| `transactions` | Income and expenses |
| `monthly_limits` | Spending limit of each month |
| `budgets` | Per-category limits |
| `goals` | Savings goals |

> 💡 Amounts are stored as **integers in cents** to avoid floating-point precision issues.

## Documentation

- [Architecture](docs/architecture.md)
- [API reference](docs/api.md)
- [Deployment](docs/deploy.md)

## Author

**Jorge Preisler** — [@preislerbtw](https://github.com/preislerbtw)

If you find this project useful, consider giving it a ⭐!