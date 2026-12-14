# Finance Dashboard

A personal finance management application designed to help users track income, expenses, organize transactions, and manage their financial activities.

> **Live Demo:** [Finance Dashboard](https://finance-dashboard-demo.vercel.app)

## Features

### Current Features
- User registration and authentication
- JWT authentication
- Password hashing with bcrypt
- Income and expense tracking
- Custom financial categories
- Transaction management
- Monthly spending limits
- Financial summaries and reports

### Planned Features
- **Savings Goals:** Create financial goals, set target amounts and deadlines, and track progress.
- **CSV Export:** Export monthly transactions and financial data.
- **Bank Statement Import:** Import bank statements in CSV and OFX formats.
- **AI Categorization:** Use Google Gemini to automatically suggest transaction categories.
- **Duplicate Detection:** Identify potential duplicate transactions during imports.

## Tech Stack

| Category | Technologies |
| :--- | :--- |
| **Frontend** | React, TypeScript, Vite, Tailwind CSS |
| **Routing** | React Router |
| **Charts** | Recharts |
| **Backend** | Node.js, Express, TypeScript |
| **Database** | PostgreSQL |
| **Authentication** | JWT, bcryptjs |
| **Validation** | Zod |
| **Infrastructure** | Docker, Docker Compose, Vercel, Supabase, Render |

## Project Structure

```text
finance-dashboard/
├── backend/
│   ├── db/
│   ├── src/
│   └── package.json
├── frontend/
│   ├── public/
│   ├── src/
│   └── package.json
├── scanner/
├── docker-compose.yml
├── vercel.json
└── README.md
```

## Getting Started

### Prerequisites
- Node.js
- npm
- Docker
- Docker Compose
- PostgreSQL

### Installation

1. **Clone the repository**
   ```bash
   git clone [https://github.com/preislerbtw/finance-dashboard.git](https://github.com/preislerbtw/finance-dashboard.git)
   cd finance-dashboard
   ```

2. **Configure environment variables**
   Create a `.env` file with the following variables:
   ```env
   PORT=3333
   JWT_SECRET=your_jwt_secret
   DATABASE_URL=your_postgresql_connection_string
   ```

3. **Start the database**
   ```bash
   docker compose up -d db
   ```

4. **Install and start the backend**
   ```bash
   cd backend
   npm install
   npm run db:migrate
   npm run dev
   ```

5. **Install and start the frontend**
   Open another terminal:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

The application will be available at:
```text
http://localhost:5173
```

## Database

The application uses **PostgreSQL** with the following main tables:

| Table | Description |
| :--- | :--- |
| `users` | Stores user accounts |
| `categories` | Stores financial categories |
| `transactions` | Stores income and expenses |
| `settings` | Stores user financial settings |

> Transaction amounts are stored as integers in cents to avoid floating-point precision issues.

## Roadmap

- [x] User authentication
- [x] Financial categories
- [x] Income and expense tracking
- [x] Monthly spending limits
- [ ] Savings goals
- [ ] CSV export
- [ ] CSV bank statement import
- [ ] OFX bank statement import
- [ ] Gemini AI categorization
- [ ] Duplicate transaction detection

## Author

**preislerbtw** — [GitHub Profile](https://github.com/preislerbtw)

If you find this project useful, consider giving it a star!