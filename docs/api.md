# API Reference

Base URL: `/api` (locally `http://localhost:3333/api`). Requests and responses are JSON, and all amounts are **integers in cents**.

**Authentication:** protected routes need the header `Authorization: Bearer <token>`, where the token comes from register or login.

**Errors:** validation errors return `400` with `{ "error": "Dados inválidos", "details": [...] }`. Other errors return `{ "error": "message" }` with the matching status (`401`, `404`, `409`, `429`...).

Health check: `GET /health` → `{ "status": "ok" }` (outside `/api`).

## Auth

| Method | Route | Body | Notes |
| :--- | :--- | :--- | :--- |
| POST | `/auth/register` | `nome`, `email`, `senha` (min. 6) | `201`, returns the session. Default categories are created |
| POST | `/auth/login` | `email`, `senha` | Returns the session with a 7-day token |
| POST | `/auth/forgot-password` | `email` | Always answers the same message, whether the email exists or not |
| POST | `/auth/reset-password` | `token`, `senha` (min. 6) | `204`. The token comes from the email link and is valid for 30 minutes |

**Rate limits (per 15 minutes):** 100 requests per IP on register, login and reset; 5 on forgot-password; 8 *failed* logins per email.

## Categories

| Method | Route | Body |
| :--- | :--- | :--- |
| GET | `/categories` | |
| POST | `/categories` | `nome`, `tipo` (`receita` \| `despesa`), `cor` (optional) |
| PUT | `/categories/:id` | any of `nome`, `tipo`, `cor` |
| DELETE | `/categories/:id` | |

## Transactions

| Method | Route | Body / query |
| :--- | :--- | :--- |
| GET | `/transactions` | query: `month` (`YYYY-MM`), `categoryId`, `q` (text search), all optional |
| POST | `/transactions` | `categoryId`, `tipo`, `valorCentavos` (> 0), `data` (`YYYY-MM-DD`), `descricao`, `pago` |
| PUT | `/transactions/:id` | any of the fields above (partial update) |
| DELETE | `/transactions/:id` | |
| POST | `/transactions/import` | `{ "items": [ ... ] }`, 1 to 500 transactions with the same fields as above. Returns `{ "imported": n }` |
| GET | `/transactions/export` | query: `month` (optional). Returns a CSV file |

## Budgets and settings

| Method | Route | Body / query |
| :--- | :--- | :--- |
| GET | `/budgets` | query: `month` (required). Limit and amount spent per category |
| PUT | `/budgets/:categoryId` | `limiteCentavos` |
| DELETE | `/budgets/:categoryId` | |
| GET | `/settings` | |
| PUT | `/settings` | `limiteMensalCentavos` (overall monthly limit) |

## Goals

| Method | Route | Body |
| :--- | :--- | :--- |
| GET | `/goals` | |
| POST | `/goals` | `nome`, `valorAlvoCentavos`, `valorAtualCentavos` (optional), `prazo` (optional date) |
| PUT | `/goals/:id` | any of `nome`, `valorAlvoCentavos`, `prazo` |
| POST | `/goals/:id/deposit` | `valorCentavos`. Positive adds, negative withdraws |
| DELETE | `/goals/:id` | |

## Dashboard

| Method | Route | Query | Returns |
| :--- | :--- | :--- | :--- |
| GET | `/dashboard/summary` | `month` | Total income, total expenses, balance, and totals per category |
| GET | `/dashboard/monthly` | `year` (`YYYY`) | 12 items: `mes`, `receitasCentavos`, `despesasCentavos` |
| GET | `/dashboard/daily` | `month` | One item per day: `dia`, `despesasCentavos` |

Example response of `/dashboard/summary?month=2026-12`:

```json
{
  "month": "2026-12",
  "totalReceitasCentavos": 500000,
  "totalDespesasCentavos": 320000,
  "saldoCentavos": 180000,
  "despesasPorCategoria": [
    { "categoryId": "…", "nome": "Mercado", "cor": "#f97316", "total": 120000 }
  ],
  "receitasPorCategoria": []
}
```

## Monthly report (scheduler)

| Method | Route | Auth |
| :--- | :--- | :--- |
| POST | `/cron/monthly-report` | `Authorization: Bearer <CRON_SECRET>` (not a user token) |

Sends each user the report of the current month by email. Outside the last day of the month it answers `{ "pulado": true }` and sends nothing. Add `?force=1` to send immediately (useful for testing). Response: `{ "pulado", "enviados", "falhas" }`.

## Scanner service

Separate service, reached through `/scan/*`.

| Method | Route | Auth | Notes |
| :--- | :--- | :--- | :--- |
| GET | `/scan/health` | none | `{ "ok": true }` |
| POST | `/scan/receipt` | Bearer user token | `multipart/form-data` with `foto` (JPG, PNG or WEBP, up to 5 MB) and `categorias` (JSON list of category names) |

Response: `estabelecimento`, `data`, `totalCentavos`, `categoria` (only one of the given names, or `null`) and `itens` (`descricao`, `quantidade`, `valorCentavos`).

Errors: `415` unsupported type, `413` too large, `422` not a receipt or unreadable, `429` free AI limit reached, `502` AI unavailable.