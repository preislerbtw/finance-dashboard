# Finance Dashboard

![React](https://img.shields.io/badge/React-20232A?logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-339933?logo=nodedotjs&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-2496ED?logo=docker&logoColor=white)

A full-stack personal finance application to track income and expenses, organize transactions by category, and keep monthly spending under control.

## Features

- **Authentication:** user registration and login with JWT, passwords hashed with bcrypt
- **Income & expense tracking:** full transaction management
- **Custom categories:** create and organize your own financial categories
- **Monthly spending limits:** set limits and monitor your budget
- **Reports & summaries:** overview of your financial activity

## Roadmap

- [x] User authentication
- [x] Financial categories
- [x] Income and expense tracking
- [x] Monthly spending limits
- [ ] **Savings goals:** target amounts, deadlines, and progress tracking
- [ ] **CSV export:** monthly transactions and financial data
- [ ] **Bank statement import:** CSV and OFX formats
- [ ] **AI categorization:** automatic category suggestions with Google Gemini
- [ ] **Duplicate detection:** flag potential duplicates during imports

## Tech Stack

| Category | Technologies |
| :--- | :--- |
| **Frontend** | React, TypeScript, Vite, Tailwind CSS, React Router, Recharts |
| **Backend** | Node.js, Express, TypeScript, Zod |
| **Database** | PostgreSQL |
| **Auth** | JWT, bcryptjs |
| **Infrastructure** | Docker, Docker Compose, Vercel, Supabase, Render |

## Project Structure

```text
finance-dashboard/
├── backend/            # Express API
│   ├── db/             # Migrations and database scripts
│   └── src/
├── frontend/           # React app
│   ├── public/
│   └── src/
├── scanner/            # Receipt scanning module
├── docker-compose.yml
├── vercel.json
└── README.md
```

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) 18+
- npm
- [Docker](https://www.docker.com/) and Docker Compose

> PostgreSQL runs inside Docker, so you don't need to install it locally.

### Installation

1. **Clone the repository**

   ```bash
   git clone https://github.com/preislerbtw/finance-dashboard.git
   cd finance-dashboard
   ```

2. **Configure environment variables**

   Create a `.env` file in the `backend/` folder:

   ```env
   PORT=3333
   JWT_SECRET=your_jwt_secret
   DATABASE_URL=postgresql://user:password@localhost:5432/finance_dashboard
   ```

   > Use the same credentials defined in `docker-compose.yml`.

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

## Database

| Table | Description |
| :--- | :--- |
| `users` | User accounts |
| `categories` | Financial categories |
| `transactions` | Income and expenses |
| `settings` | User financial settings |

> 💡 Transaction amounts are stored as **integers in cents** to avoid floating-point precision issues.

## Author

**Jorge Preisler** — [@preislerbtw](https://github.com/preislerbtw)

If you find this project useful, consider giving it a ⭐!