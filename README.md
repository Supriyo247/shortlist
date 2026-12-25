# Shortlist — Smart Internship & Job Application Tracker

Shortlist helps a job seeker answer two questions every morning: **which applications are still active, and who needs a follow-up today?**

It is a production-grade, full-stack MERN application. A user registers once and manages a private pipeline — **Saved → Applied → OA → Interview → Offer / Rejected** — while Shortlist's built-in assistant logic ranks what needs attention, suggests the next action for every application, detects stale applications, drafts follow-up emails, and reports pipeline conversion and stipend insights.

![Shortlist dashboard](docs/screenshots/dashboard.png)

| Login | Add / Edit | Mobile |
| --- | --- | --- |
| ![Login](docs/screenshots/login.png) | ![Application form](docs/screenshots/application-form.png) | ![Mobile dashboard](docs/screenshots/mobile.png) |

## Features

### Core
- **Authentication** — register/login with JWT; passwords hashed with bcrypt; auth endpoints rate-limited
- **Private data** — every application belongs to one user; the API only ever returns or modifies the logged-in user's own records (proven by an automated cross-user isolation test)
- **Full CRUD** — company, role, location, stipend, stage, applied date, follow-up deadline, job link and notes, edited in a modal that never loses typed data on a failed save
- **Search, filter and sort** — search by company/role/location, click a pipeline stage to filter, sort by smart priority, deadline, applied date or newest
- **Pipeline dashboard** — list and board views with proportional stage meters, a dark theme and locally bundled Manrope typography. Filters preserve full-pipeline insights and duplicate detection

### Smart assistant (`client/src/utils/insights.js`, unit-tested)
- **Smart priority ranking** — overdue and due-today items first, then offers, interviews, OAs and stale applications; rejected sink to the bottom
- **Next-action suggestions** — "Interview today — revise", "Finish the OA today", "Send a follow-up", "Decide on offer now", computed per application
- **Stale detection** — applications sitting in Applied for over 14 days with no deadline are flagged for a follow-up
- **Due now queue** — one click shows everything overdue, due today, or stale
- **Follow-up email generator** — one click copies a polite, personalised follow-up email (company, role, days since applying) to the clipboard
- **Duplicate warning** — adding the same company + role twice warns before saving
- **Insights** — Applied→OA, OA→Interview and Interview→Offer conversion rates, plus highest and average stipend

### Production engineering
- **Security** — Helmet headers, CORS allow-list, 100kb JSON body limit, input validation (express-validator) plus Mongoose schema validation, whitelisted fields only, secrets via environment variables, fail-fast startup if config is missing or the production JWT secret is weak
- **Database** — compound indexes matching the dashboard queries (`user+status`, `user+deadline`)
- **Operations** — `/api/health` reports database connectivity and uptime, graceful shutdown on SIGTERM/SIGINT, the Express server hosts the built React app in production so the product deploys as one service
- **Docker** — multi-stage `Dockerfile` (non-root user, healthcheck) and `docker-compose.yml` with MongoDB, a named volume and a database healthcheck
- **CI** — GitHub Actions runs the full test suite and the production build on every push and pull request
- **Tests** — 15 API tests (auth, validation, CRUD, search, stats, cross-user isolation) against an in-memory MongoDB, plus 7 unit tests for the smart-assistant logic

## Technologies Used

| Layer | Technology |
| --- | --- |
| Frontend | React 18, React Router, Axios, Vite |
| Backend | Node.js, Express.js |
| Database | MongoDB with Mongoose |
| Auth & security | JWT, bcryptjs, Helmet, express-rate-limit |
| Validation | express-validator + Mongoose schemas |
| Testing | Node.js test runner, Supertest, mongodb-memory-server |
| DevOps | Docker, Docker Compose, GitHub Actions |

## Application Architecture

```
Shortlist/
├── client/                      # React frontend (Vite)
│   └── src/
│       ├── components/          # Navbar, ApplicationModal, StatusBadge, ProtectedRoute
│       ├── context/             # AuthContext — session state for the whole app
│       ├── pages/               # Login, Register, Dashboard
│       ├── services/            # api.js — shared Axios instance with JWT interceptor
│       └── utils/               # insights.js — smart priority/actions/conversion (+ tests)
├── server/                      # Node.js + Express API
│   ├── src/
│   │   ├── config/              # MongoDB connection
│   │   ├── controllers/         # auth + application request handlers
│   │   ├── middleware/          # JWT protection, validation, central error handler
│   │   ├── models/              # User and Application Mongoose schemas + indexes
│   │   ├── routes/              # Route definitions with validation rules
│   │   ├── app.js               # Express app: security, API, static hosting (testable)
│   │   ├── server.js            # Entry point: env checks, listen, graceful shutdown
│   │   └── seed.js              # Demo account + sample pipeline
│   └── tests/                   # API tests (in-memory MongoDB)
├── Dockerfile                   # Multi-stage production image
├── docker-compose.yml           # App + MongoDB with healthchecks
└── .github/workflows/ci.yml     # Tests + build on every push
```

**Request flow:** React → Axios (attaches JWT) → Helmet/CORS/rate-limit → route validation → `protect` middleware verifies the token and loads the user → controller runs a Mongoose query scoped to that user → JSON response → React re-renders, with `insights.js` ranking and annotating the list.

**Data model:** `users` (name, unique email, hashed password) and `applications` (owner reference, company, role, location, stipend, stage enum, applied date, follow-up deadline, job URL, notes, timestamps).

## Setup and Installation

### Prerequisites
- Node.js 24 and npm
- MongoDB locally (`mongodb://127.0.0.1:27017`) **or** a free MongoDB Atlas cluster
- Or just Docker (see Deployment)

### Local development

```bash
npm install
npm run install:all
```

Copy `server/.env.example` to `server/.env`:

```env
NODE_ENV=development
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/shortlist
JWT_SECRET=change_this_to_a_long_random_string
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
```

Optionally seed the local demo account (resets its sample applications), then start both servers:

```bash
npm run seed
npm run dev
```

- Frontend: http://localhost:5173 (Vite proxies `/api` to Express)
- API: http://localhost:5000 — health check at `GET /api/health`
- Demo login: **demo@shortlist.dev / demo1234**

## API Reference

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | No | Register and receive a JWT |
| POST | `/api/auth/login` | No | Login and receive a JWT |
| GET | `/api/auth/me` | Yes | Current logged-in user |
| GET | `/api/applications?search=&status=&sort=` | Yes | Own applications with search/filter/sort |
| POST | `/api/applications` | Yes | Create an application |
| GET | `/api/applications/:id` | Yes | Get one own application |
| PUT | `/api/applications/:id` | Yes | Update an own application |
| DELETE | `/api/applications/:id` | Yes | Delete an own application |
| GET | `/api/applications/stats` | Yes | Stage counts + deadlines in the next 7 days |
| GET | `/api/health` | No | Service and database health |

Errors return a consistent JSON shape — `{ "message": "..." }` — with correct status codes: 400 validation, 401 unauthenticated, 404 not found (including other users' records), 409 duplicate email or duplicate application, 429 rate-limited, 500 server error without leaking internals.

## Testing

```bash
npm test
```

Runs 15 API tests against an in-memory MongoDB (no local database needed) and 7 unit tests for the smart-assistant logic. Manual checks: register → seed demo → add/edit/delete → stage filter → Due now → copy follow-up email → duplicate prevention (adding the same company + role twice returns 409) → logout/login persistence → invalid submissions show clear errors.

## Deployment

### Docker (recommended)

```bash
echo "JWT_SECRET=$(openssl rand -hex 32)" > .env
docker compose up --build
```

Open http://localhost:5000 — one container serves the API and the built React app, MongoDB runs alongside with a persistent volume.

### Any Node host (Render, Railway, a VPS…)

1. Create a MongoDB Atlas cluster and copy its connection string.
2. Set environment variables: `NODE_ENV=production`, `MONGO_URI`, `JWT_SECRET` (32+ characters), `CLIENT_URL` (your public URL).
3. Build command: `npm install && npm run install:all && npm run build`
4. Start command: `npm start`

## AI Development Experience — Code0

I used the **Code0 (CodeZero) VS Code extension** during development for codebase understanding, API and component review, debugging and test design. Code0 indexes the repository and works through a plan I approve before it changes code, which kept me in control of every change. For each task I reviewed the suggestion, verified it by running the app or tests myself, and only then kept it. The full log with exact prompts is in [CODE0_LOG.md](CODE0_LOG.md).

1. **Architecture review** — traced the request flow from React to MongoDB; Code0 ranked seven structural problems, the top one being client-only duplicate prevention.
2. **Duplicate prevention** — I approved Code0's plan to add a case-insensitive unique index on (user, company, role), a tailored 409 message, and regression tests.
3. **Debugging** — my own test run caught the 409 message showing hex collation keys instead of company/role; Code0 fixed it to use the submitted values, and all 19 original tests passed.
4. **Smart-insights review** — verified the priority scoring and stale detection, and documented untested edge cases (invalid dates, the exact 14-day boundary).
5. **Auth security review** — confirmed no route leaks another user's data, and documented the password-minimum, rate-limit and account-enumeration weaknesses below.

## Known Limitations

- The JWT is stored in `localStorage`; httpOnly cookies with CSRF protection would be the next hardening step.
- No email verification, password reset or refresh-token rotation yet.
- Follow-up reminders are in-app only; no email/push notifications or background jobs yet.
- The list endpoint returns all of a user's applications; pagination would be needed at much larger scale.
- Password minimum is 6 characters, registration reveals whether an email is already registered, and the auth rate limiter uses an in-memory store (per-process, resets on restart).
- Invalid dates in the insights logic are not specially handled and can display "Invalid Date"; the exact 14-day stale boundary is untested.

## Future Improvements

- Deadline reminders by email, Kanban drag-and-drop board, resume attachment per application, and conversion charts over time.
