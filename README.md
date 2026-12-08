# MyzFlow

**Smart Store & Financial Management** — *Manage Your Store. Understand Your Money.*

MyzFlow is a responsive full-stack web app for Indonesian small shops (toko kelontong, sembako, small retail). One app, one backend and one database serve the phone at the counter and the laptop at home: a sale recorded on a phone shows up on the laptop immediately.

It covers sales (with a cashier screen), purchasing, inventory with multi-level units, the cash book, customer credit (*piutang*), supplier debt (*utang*), financial reports, an audit log and a recoverable trash. The UI is available in **Bahasa Indonesia and English** (switch any time, defaults to the browser language), and a store can keep its books in **Rupiah (IDR) or US Dollar (USD)**. The code and docs are in English.

**🔗 Live demo: [myzflow.vercel.app](https://myzflow.vercel.app)**: click **"Coba dengan akun demo"** on the login page (shared demo store; data may be reset). A skippable guided tour starts on the first visit.

📖 **User guide:** [English](docs/GUIDE.md) · [Bahasa Indonesia](docs/PANDUAN.md), also available in the app under **Guide / Panduan**.

> Built by **m7ynzla** as a portfolio project. The full requirements audit and every design decision are in [PROJECT_SPEC.md](PROJECT_SPEC.md).

---

## Contents

1. [Features](#features)
2. [Tech stack](#tech-stack)
3. [Architecture](#architecture)
4. [Database structure](#database-structure)
5. [Installation](#installation)
6. [Environment variables](#environment-variables)
7. [Running locally](#running-locally)
8. [Testing](#testing)
9. [Security](#security)
10. [Deployment](#deployment)
11. [Screenshots](#screenshots)
12. [Known limitations & future improvements](#known-limitations--future-improvements)

---

## Features

| Area | What it does |
|---|---|
| **Dashboard** | Cash balance (total and per method), sales, cash in/out, receivables, payables, product counts, low/out-of-stock counts; cash-flow and sales charts; recent sales and activity; best sellers; low-stock and due-date alerts. Period filter: today, this week, month, year, custom range. |
| **Cashier / sales** | Product search (also accepts barcode-scanner input), cart with units (e.g. sell rice per *ons*, *kg* or *karung*), line and transaction discounts, mixed payments (cash + QRIS + transfer), automatic change (*kembalian*), unpaid remainder becomes a receivable, printable 58/80 mm receipt, CSV export. |
| **Corrections** | Editing a sale voids the original and books a corrected copy **in one database transaction**; voiding returns stock and cancels the money. Both stay visible for the audit trail. |
| **Purchasing** | Stock in from suppliers, cash out for the paid part, payable for the rest; product cost updated by moving weighted average (used for COGS). |
| **Inventory** | Category → product → units → stock. Integer stock in the base unit, so unit conversion never rounds. Manual adjustments (add / remove / set) need a reason. Every change is a ledger row with before / change / after. Low-stock and out-of-stock pages. |
| **Income & expenses** | Two views of one cash book. Sales, purchases and debt payments post automatically (read-only, linked to their source); manual entries can be edited or moved to the trash. |
| **Receivables & payables** | Partial payments, settlement, payment voiding, due dates with reminders, customer and supplier management. |
| **Reports** | Daily, weekly, monthly, yearly and custom: omzet, cash in/out, net cash flow, COGS, gross profit, estimated net profit, best and worst sellers, breakdown by category. Print / save as PDF and CSV export. |
| **Trash** | Soft-deleted master data and manual entries, with restore and permanent delete (refused when history still needs the row). |
| **Activity log** | Who did what, when, with the changed fields before → after. |
| **Settings** | Store profile, time zone (WIB/WITA/WIT), receipt footer, income/expense categories, profile, password, theme, JSON backup and CSV exports. |
| **Onboarding** | Skippable 11-step guided tour (spotlight + cards, navigates across pages, keyboard: ← → Esc) that starts once for the demo account; in-app user guide generated from the same source as `docs/PANDUAN.md` and `docs/GUIDE.md`. |
| **Language & currency** | Indonesian / English UI (cookie, falls back to `Accept-Language`), English guide and tour, localized dates. Rupiah or US Dollar per store, chosen at sign-up and locked once the store has data. |
| **Settings** | Split into tabs: Language, Account & security, App theme, Other settings (store profile, preferences, cash categories, export). |
| **UX** | Loading skeletons, top progress bar, button spinners, subtle motion (off with reduced motion), light and dark mode (saved per device), collapsible sidebar, mobile drawer and bottom tab bar, card lists instead of tables on phones, installable as a PWA. |

### Money rules (the part that is easy to get wrong)

- **Omzet ≠ profit.** Omzet is the value of sales; cash in is money actually received; COGS (HPP) is frozen per sale line at the moment of sale; gross profit = omzet − COGS; estimated net profit = gross profit + other revenue − operating expenses.
- **Money is an integer in the smallest unit**: whole rupiah for IDR, cents for USD. No floats anywhere.
- **Every rupiah exists once.** All money movements live in one `cash_entries` ledger. A sale paid by QRIS is one entry; a credit sale creates a receivable and *no* cash; the later payment is the cash entry. Manual entries cannot use the system categories ("Penjualan", "Pembelian stok"…), which prevents double counting.
- **Balances are never stored.** Cash balance is always `SUM(in) − SUM(out)`. Stock is cached on the product but only changes together with an `inventory_movements` row, and the tests check that the cache always equals the ledger.
- Change given back to a customer is not income. Buying stock is not an expense (it becomes COGS when sold). Owner's capital is not revenue.

## Tech stack

| Layer | Choice | Why |
|---|---|---|
| Framework | **Next.js 16** (App Router), **React 19**, **TypeScript** (strict) | One codebase for UI and backend: Server Components render data, Server Actions handle mutations. One deploy, one source of truth. |
| Database | **PostgreSQL** | ACID transactions, check constraints, partial unique indexes, strong aggregation. |
| Local database | **PGlite** (Postgres compiled to WASM) | Real Postgres with zero install: `npm install` is enough. Also powers the test suite in memory. |
| ORM | **Drizzle ORM** + drizzle-kit | Type-safe, close to SQL, file-based migrations. |
| Auth | Hand-rolled sessions: **scrypt** (Node built-in) + `sessions` table + HttpOnly cookie | No third-party service, easy to audit, no native add-ons. |
| Validation | **Zod** | Every service validates its own input on the server. |
| UI | **Tailwind CSS 4**, **Radix UI** primitives, **lucide** icons, **Geist** font | Accessible primitives, owned components, one design-token file for both themes. |
| Charts | **Recharts** | Responsive, themeable through CSS variables. |
| Tests | **Vitest** against in-memory PGlite | Business logic is tested on a real Postgres with the real migrations. |

## Architecture

```
Browser (phone / laptop)
   │  HTML (React Server Components) + Server Actions
   ▼
src/app/                 Pages and client forms (UI only)
   │
src/server/actions/      "use server": re-check the session, call a service,
   │                     turn errors into friendly messages, revalidate pages
src/server/services/     Business logic: (ctx, input) → result
   │                     Zod validation · store scoping · db.transaction()
src/server/db/           Drizzle schema, connection (PGlite or node-postgres), migrations
```

- **Services know nothing about HTTP.** They receive `ctx = { db, userId, storeId }` and are called the same way by pages, actions, route handlers, the seed script and the tests.
- **`storeId` always comes from the session**, never from user input, and every query filters on it. A test proves one store cannot read or change another store's data.
- **Atomicity:** a sale writes the header, lines, stock movements, cash entries, receivable and audit log in one transaction. If any line has insufficient stock, nothing is written.
- **Concurrency:** stock changes use a single conditional `UPDATE … SET stock = stock + Δ WHERE stock + Δ >= 0`; debt payments lock the debt row before checking the remaining balance.
- **Time zones:** timestamps are stored in UTC; days, weeks and months are computed in the store's zone (WIB/WITA/WIT), so a sale at 23:30 lands on the right day.

```
src/
├─ app/
│  ├─ (auth)/            login, register
│  ├─ (app)/             every signed-in page (dashboard, sales, inventory, …)
│  └─ api/               CSV export, JSON backup
├─ components/           design system (ui/), app shell, charts, forms
├─ lib/                  pure helpers shared by client and server (money, dates, units)
└─ server/
   ├─ auth/              password hashing, session cookie, getAuth()
   ├─ actions/           server actions
   ├─ services/          business logic
   └─ db/                schema & client
drizzle/                 SQL migrations
scripts/                 migrate, seed
tests/                   unit + integration tests
```

## Database structure

23 tables, UUID primary keys, money as `bigint` whole rupiah, quantities as `integer` base units, `timestamptz` everywhere. Every business table has `store_id` (indexed), so multi-store is a UI change, not a schema change.

```mermaid
erDiagram
  users ||--o{ store_members : ""
  stores ||--o{ store_members : ""
  users ||--o{ sessions : ""
  stores ||--|| store_settings : ""
  stores ||--o{ product_categories : ""
  product_categories ||--o{ products : ""
  products ||--o{ product_units : ""
  products ||--o{ inventory_movements : "stock ledger"
  stores ||--o{ customers : ""
  stores ||--o{ suppliers : ""
  customers ||--o{ sales : ""
  sales ||--o{ sale_items : ""
  products ||--o{ sale_items : ""
  suppliers ||--o{ purchases : ""
  purchases ||--o{ purchase_items : ""
  customers ||--o{ receivables : ""
  sales ||--o| receivables : "unpaid part"
  receivables ||--o{ receivable_payments : ""
  suppliers ||--o{ payables : ""
  purchases ||--o| payables : "unpaid part"
  payables ||--o{ payable_payments : ""
  stores ||--o{ cash_categories : ""
  cash_categories ||--o{ cash_entries : "cash ledger"
  stores ||--o{ activity_logs : "audit"
```

Key constraints: `CHECK (stock_qty >= 0)`, `CHECK (paid <= total)`, positive amounts on every ledger row, unique invoice numbers per store, unique category names and SKUs per store among non-deleted rows (partial unique indexes). Full column list: [PROJECT_SPEC.md §5](PROJECT_SPEC.md#5-desain-database).

## Installation

Requirements: **Node.js 20.9+** (developed on Node 24) and npm. No database server is needed for local development.

```bash
git clone https://github.com/<your-username>/MyzFlow.git
cd MyzFlow
npm install
cp .env.example .env.local     # Windows PowerShell: Copy-Item .env.example .env.local
npm run setup                  # creates the local database and the demo store
```

## Environment variables

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | Production | PostgreSQL connection string. Leave empty locally to use PGlite in `./.data/pglite`. |
| `PGLITE_DIR` | No | Folder for the local PGlite database. |
| `DATABASE_POOL_MAX` | No | Max connections in the `pg` pool (default 5). |
| `DEMO_LOGIN` | No | `true` shows a "Coba dengan akun demo" button on the login page. |
| `DEMO_EMAIL`, `DEMO_PASSWORD` | No | The demo account created by `npm run db:seed` (defaults `demo@myzflow.app` / `demo12345`). |

No secrets live in the repository. `.env*` files are git-ignored except `.env.example`.

## Running locally

```bash
npm run dev            # http://localhost:3000
```

Sign in with the demo account (or register a new store). The demo store "Toko Berkah Jaya" has 21 products in 9 categories, suppliers, customers and about 60 days of sales, purchases, expenses, credit sales and payments.

| Script | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build / server |
| `npm test` | All tests |
| `npm run typecheck` / `npm run lint` | TypeScript / ESLint |
| `npm run db:generate` | New migration from schema changes |
| `npm run db:migrate` | Apply migrations |
| `npm run db:seed` | Create the demo store (`-- --reset` to rebuild it) |
| `npm run db:users` | List accounts and their stores (never prints password hashes) |
| `npm run docs:guide` | Regenerate `docs/PANDUAN.md` and `docs/GUIDE.md` from `src/lib/guide.ts` |
| `npm run i18n:check` | List UI text missing an English translation |
| `npm run screenshots` | Regenerate the README screenshots (dev server must be running) |

> PGlite is a single-process database: stop `npm run dev` before running `db:migrate` or `db:seed` against the local database.

## Testing

```bash
npm test
```

70 tests in 5 files, run against a fresh in-memory Postgres with the real migrations:

- **`tests/business.test.ts`** follows the scenario list from the spec: categories and products with units, opening stock, adjustments, selling in mixed units, stock decreasing, overselling refused with nothing half-written, manual income/expenses and the resulting balance, system categories refused in manual entries, credit sales, partial payment, overpayment refused, settlement, voiding payments then the sale, old receivables without cash effect, purchases on credit with weighted-average cost, purchase voids, daily/weekly/monthly/yearly reports (omzet, COGS, gross/net profit, cash flow), delete → trash → restore → purge, purge refused for products with history, sale correction (and a failed correction leaving the original intact), stock-equals-ledger reconciliation for every product, the audit log, input validation, and isolation between two stores.
- **`tests/auth.test.ts`**: password hashing, registration, duplicate email (including different letter case and two simultaneous sign-ups), "account not found" before sign-up, wrong vs right password, lockout after 5 failed attempts, one store per account, sessions, and password change signing out other devices.
- **`tests/security.test.ts`**: CSV formula injection, password spraying by IP, sign-up limits, no plain-text passwords or session tokens at rest, and a second store attempting every write and read path.
- **`tests/i18n-currency.test.ts`**: IDR/USD formatting and parsing, translations and message patterns, a USD store end to end, and the currency lock.
- **`tests/lib.test.ts`**: money formatting, unit conversion, cart arithmetic and change, and time-zone-correct periods (late-evening sales, Monday weeks, leap years, invalid dates).

Responsive layout, light/dark mode and the main flows (register, login, demo login, cashier with change, sale detail, receipt) were checked by hand in a browser at 375 px (mobile) and 1280 px (desktop), plus an automated pass that loads 20 pages at 375 px and fails on horizontal overflow. There are no automated end-to-end browser tests yet (see below).

## Security

| Threat | Protection |
|---|---|
| Stolen database | Passwords hashed with **scrypt** (salted, memory-hard); session tokens stored only as SHA-256 hashes. |
| Session theft | Cookie is `HttpOnly`, `SameSite=Lax`, `Secure` in production; 30-day sliding expiry; logout deletes the session; changing the password signs out every other device. |
| Reading/changing another shop's data | `storeId` comes from the session, never from input; every query filters on it. Tests try every write and read path from a second store. |
| Brute force & password spraying | 5 failed logins per email and 30 per IP address per 15 minutes; 5 sign-ups per IP per hour. Stored in the database, so limits hold across serverless instances. |
| Duplicate accounts | Unique index on the lower-cased email; a race between two sign-ups yields exactly one account (tested). |
| Injection | Drizzle parameterised queries; Zod validation on every service input; React escaping; CSV cells starting with `= + - @` are neutralised (formula injection). |
| CSRF / clickjacking | Server Actions check the request origin; `frame-ancestors 'none'` + `X-Frame-Options: DENY`; `nosniff`, strict referrer policy, HSTS. |
| Public demo account | Its email and password cannot be changed, so visitors cannot lock each other out. Its data can be edited; reseed with `npm run db:seed -- --reset`. |
| Error leakage | Unexpected errors are logged on the server and shown to users as a generic message. |

Login tells the user when an email has no account yet and links to sign-up. This is a deliberate UX choice for small-shop owners; sign-up reveals whether an email is taken anyway, and the rate limits above stop automated guessing.

`npm audit --omit=dev` reports 0 vulnerabilities in production dependencies (the dev-only `drizzle-kit` pulls an `esbuild` advisory that affects its local dev server, not the deployed app).

## Deployment

Recommended: **Vercel + Neon** (both have free tiers).

1. In [Vercel](https://vercel.com), import the GitHub repository (framework: Next.js, no settings to change).
2. In the project, open **Storage → Create Database → Neon** and connect it. Vercel adds `DATABASE_URL` (and `DATABASE_URL_UNPOOLED`) automatically.
3. Optionally add `DEMO_LOGIN=true` under **Settings → Environment Variables**.
4. Deploy. The `vercel-build` script runs `db:migrate` before `next build`, so the schema is always up to date. Without a database the build fails with a clear message instead of starting a broken app.
5. Optional demo data, from your machine:
   ```bash
   npx vercel link
   npx vercel env pull .env.production.local
   DOTENV_CONFIG_PATH=.env.production.local npm run db:seed
   ```

Any other Node host works the same way (`npm run db:migrate && npm run build && npm start`) with `DATABASE_URL` pointing at PostgreSQL. PGlite is for local development and tests only.

## Screenshots

| Dashboard (light) | Dashboard (dark) |
|---|---|
| ![Dashboard, light mode](docs/screenshots/dashboard-light.png) | ![Dashboard, dark mode](docs/screenshots/dashboard-dark.png) |

| Monthly report | Product detail & stock ledger |
|---|---|
| ![Monthly report](docs/screenshots/report-monthly.png) | ![Product detail](docs/screenshots/product-detail.png) |

| Sales | Receivables |
|---|---|
| ![Sales list](docs/screenshots/sales.png) | ![Receivables](docs/screenshots/receivables.png) |

| Mobile dashboard | Mobile cashier | Receipt |
|---|---|---|
| <img src="docs/screenshots/mobile-dashboard.png" width="260" alt="Mobile dashboard"> | <img src="docs/screenshots/mobile-cashier.png" width="260" alt="Mobile cashier"> | <img src="docs/screenshots/receipt.png" width="360" alt="Receipt"> |

Screenshots are generated by `npm run screenshots` (Playwright driving the locally installed Edge/Chrome against the demo store).

## Known limitations & future improvements

Honest list of what v1 does **not** do yet (also in [PROJECT_SPEC.md](PROJECT_SPEC.md)):

- **Restore from backup** is not implemented; the JSON backup can be downloaded but must be restored by an admin.
- **Images** (product photos, store logo, expense receipts) need object storage and are not implemented.
- **One user per store.** The schema has `store_members.role` for staff accounts and multiple stores, but there is no UI for inviting staff or switching stores.
- **Two currencies, no conversion.** A store uses IDR or USD; there are no exchange rates between stores.
- Voiding a purchase returns stock but does not rewind the weighted-average cost.
- PDF export uses the browser's print dialog ("Save as PDF") rather than a generated file.
- Online only: the PWA can be installed but does not work offline, by design (stock and cash must stay consistent with the server).
- No automated end-to-end (Playwright) tests yet; business logic is covered by integration tests.

Next on the roadmap: staff accounts with roles, store switcher, product images, restore from backup, barcode scanning with the phone camera, Playwright tests, offline queue for the cashier.

---

© 2026 m7ynzla. All rights reserved.
