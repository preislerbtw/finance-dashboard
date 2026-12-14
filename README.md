Finance Dashboard

A personal finance management application for tracking income, expenses, managing financial categories, and monitoring financial activity.

Live Demo: Finance Dashboard

Repository: GitHub

Features
Current Features
User registration and authentication.
JWT-based authentication.
Password hashing with bcrypt.
Income and expense management.
Custom financial categories.
Transaction history and filtering.
Monthly spending limits.
Financial summaries and reporting.
Planned Features

Savings Goals

Create financial goals with target amounts and deadlines.
Track savings progress through progress bars.
Record contributions and monitor remaining amounts.

Transaction Import and Export

Export transactions to CSV.
Import bank statements in CSV and OFX formats.
Detect potential duplicate transactions.
Review imported transactions before saving.

AI-Powered Categorization

Use Google Gemini to analyze transaction descriptions.
Automatically suggest existing financial categories.
Allow users to review and edit suggestions before importing.
Tech Stack

Frontend

React
TypeScript
Vite
Tailwind CSS
React Router
Recharts

Backend

Node.js
Express
TypeScript
PostgreSQL
JWT
bcryptjs
Zod

Infrastructure

Docker
Docker Compose
Vercel
Project Structure
text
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

Getting Started
Prerequisites
Node.js
npm
Docker
Docker Compose
PostgreSQL
1. Clone the repository
bash
git clone https://github.com/preislerbtw/finance-dashboard.git

cd finance-dashboard

2. Configure environment variables

Create a .env file with the required configuration:

env
PORT=3333
JWT_SECRET=your_jwt_secret
DATABASE_URL=your_postgresql_connection_string

3. Start the database
bash
docker compose up -d db

4. Install and run the backend
bash
cd backend
npm install
npm run db:migrate
npm run dev

5. Install and run the frontend

Open another terminal:

bash
cd frontend
npm install
npm run dev


The frontend will be available at:

text
http://localhost:5173

Database

The application uses PostgreSQL with the following main tables:

Table	Description
users	User accounts
categories	Financial categories
transactions	Income and expenses
settings	User preferences and financial settings

Transaction amounts are stored as integers in cents to avoid floating-point precision issues.

Roadmap
User registration and authentication
Financial categories
Income and expense management
Monthly spending limits
Savings goals
CSV transaction export
CSV bank statement import
OFX bank statement import
AI-powered categorization with Gemini
Duplicate transaction detection
Author

preislerbtw

GitHub Profile

If you find this project useful, consider giving it a star.