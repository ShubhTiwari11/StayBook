# StayBook

**[Live demo ↗](https://staybook-a2jz.onrender.com)** · [GitHub repository](https://github.com/ShubhTiwari11/StayBook) · [Screenshots](#screenshots) · [Run locally](#run-locally)

![React 18](https://img.shields.io/badge/React-18-149ECA?logo=react&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-Runtime-417E38?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-REST_API-303030?logo=express&logoColor=white)
![MongoDB Atlas](https://img.shields.io/badge/MongoDB-Atlas-00684A?logo=mongodb&logoColor=white)
![Render](https://img.shields.io/badge/Render-Deployment-303030?logo=render&logoColor=white)

StayBook is a full-stack hotel reservation app. Guests can find rooms available for their dates, see the cost of a stay, and manage their reservations. Hotel staff can manage inventory and review booking activity from an admin dashboard. The backend handles the key booking problem: two guests can see the same room as available, but only one can reserve an overlapping stay.

[Architecture and sequence diagrams](ARCHITECTURE.md) · [API examples](docs/API.md) · [Benchmarks](BENCHMARKS.md) · [Engineering audit](ENGINEERING_AUDIT.md) · [Interview guide](docs/INTERVIEW.md)

[Production deployment and rollback checklist](docs/RELEASE.md)

**Measured locally:** with 3,000 rooms and eight concurrent clients, the original comparison put filtered listing P95 at 13.61 ms before, 5.08 ms after and 2.56 ms on preloaded keys. The pre-merge repeat measured 9.85, 6.40 and 3.03 ms respectively. Dated availability always reads MongoDB. These are short local trials, not production measurements.

## Key features

- **Room discovery:** Browse room galleries and amenities; search by stay dates and guest count, then filter by room type and maximum nightly price.
- **Reservation management:** Book, edit, or cancel a stay. My Bookings shows upcoming, completed, and cancelled stays. Confirmations include a booking reference, a print view, and a text download.
- **Authentication and access control:** Guest registration and login, bcrypt password hashing, JWT authentication, booking ownership checks, and admin-only access to room management and reports.
- **Hotel operations:** Create, update, or deactivate rooms; filter bookings; review booking totals, monthly booked revenue, occupancy by room type, and popular rooms. Reservation totals are calculated server-side; the app does not collect payments.

## Booking integrity

- **Date boundaries:** Stays use UTC dates with an exclusive checkout. A guest can check in on the day another checks out. A conflict returns `409` and suggests the next available range when one is found.
- **Concurrent writes:** On replica sets, a transaction updates the room first and commits the booking and nightly claims together. A unique `{ room, date }` index rejects duplicate nights. Standalone MongoDB retains the original atomic room lock.
- **Retries:** `POST /api/bookings` accepts an optional `Idempotency-Key`. A replay returns the same reservation; changing the request under the same guest and key returns `409`.
- **Edits and cancellations:** An edit keeps the original claims until the new dates are saved. A cancellation preserves the booking record and releases its nights. The API validates room capacity and calculates the total from the nightly rate and number of nights.

Prefer a replica set. On standalone MongoDB an interrupted write can still leave a stale lock or claim requiring manual reconciliation. Existing orphan records are not automatically deleted.

## Technology stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 18, Vite, React Router, Tailwind CSS, Axios, Recharts |
| Backend | Node.js, Express REST API, express-validator, Helmet, express-rate-limit, Pino |
| Database | MongoDB, Mongoose, transactions, compound indexes, aggregation pipelines, optional Redis catalog cache |
| Authentication | `jsonwebtoken` for Bearer access tokens, bcrypt for password hashing |
| Testing | Node.js test runner, Supertest, Postman and Newman |
| Delivery | Docker Compose for local development, GitHub Actions for CI, single-service Render configuration |

## System architecture

```mermaid
flowchart LR
    Browser["Browser: React SPA"]
    Atlas[("MongoDB Atlas")]

    subgraph Render["Render Web Service"]
        Static["Express: static assets and SPA fallback"]
        API["Express: REST routes and validation"]
        Auth["JWT verification and role checks"]
        Services["Controllers and domain services"]
        Models["Mongoose models"]
        API -->|Protected routes| Auth
        API -->|Public routes| Services
        Auth -->|Authorized requests| Services
        Auth -->|Load current user| Models
        Services --> Models
        Services <-->|Catalog metadata only| Redis[(Optional Redis)]
    end

    Browser <-->|HTML, JavaScript and CSS| Static
    Browser <-->|Same-origin JSON API| API
    Models <-->|Queries and writes| Atlas
```

Routes and middleware handle HTTP, authentication, and request validation. Services handle pricing, availability, booking ownership, and reporting. Express serves the compiled frontend and handles browser refreshes on React Router routes while keeping API errors as JSON.

## Database design

| Model | Stores | Relationships and indexes |
| --- | --- | --- |
| `User` | Name, email, bcrypt password hash, and `guest` or `admin` role | One user can own many bookings; email is unique |
| `Room` | Room number, type, nightly rate, capacity, amenities, and active flag | One room can have many bookings and room-night claims; room number is unique |
| `Booking` | User, room, check-in, checkout, guest count, total price, and status | References one user and one room; indexed by user and by room/date range |
| `RoomOccupancy` | Room, booking, and the UTC date of a claimed night | A booking can claim several nights; a unique `(room, date)` index allows only one claim per room-night |

Bookings move from `confirmed` to `cancelled` or `completed`. Past confirmed stays are marked completed when bookings are read. Deactivating a room preserves its booking history and is blocked while it has confirmed stays that have not checked out.

## API reference

Protected routes require `Authorization: Bearer <token>`. **Owner or admin** is checked against the requested booking.

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Report service health; returns `503` if the database is unavailable |
| `GET` | `/api/live`, `/api/ready` | Public | Process liveness and MongoDB ping respectively |
| `GET` | `/api/cache-stats` | Admin | Per-process hits, misses, bypasses, failures and connection state |
| `POST` | `/api/auth/register` | Public | Create a guest account |
| `POST` | `/api/auth/login` | Public | Sign in and receive an access token |
| `GET` | `/api/auth/me` | Signed in | Return the current user |
| `GET` | `/api/rooms` | Public | List active rooms with `type`, `capacity`, `maxPrice`, `page`, and `limit` filters |
| `GET` | `/api/rooms/available` | Public | Required `checkIn`, `checkOut`, `guests`; optional `type`, `maxPrice`, `room`, `page`, `limit` |
| `GET` | `/api/rooms/:id` | Public | Retrieve an active room |
| `POST` | `/api/rooms` | Admin | Create a room |
| `PUT` | `/api/rooms/:id` | Admin | Update a room |
| `DELETE` | `/api/rooms/:id` | Admin | Deactivate a room without deleting its data |
| `POST` | `/api/bookings` | Signed in | Reserve a room with `room`, `checkIn`, `checkOut`, and `guests` |
| `GET` | `/api/bookings/my` | Signed in | List the caller's bookings, paginated |
| `GET` | `/api/bookings` | Admin | List all bookings; filter by `status`, `room`, or an overlapping `from`/`to` range |
| `GET` | `/api/bookings/:id` | Owner or admin | Retrieve a booking |
| `PUT` | `/api/bookings/:id` | Owner or admin | Change dates or guest count on a confirmed booking |
| `PATCH` | `/api/bookings/:id/cancel` | Owner or admin | Cancel a confirmed booking and release its room-nights |
| `GET` | `/api/reports/summary` | Admin | Summarize booking counts by status and non-cancelled booking totals |
| `GET` | `/api/reports/revenue` | Admin | Report booked revenue by check-in month; accepts `from` and `to` |
| `GET` | `/api/reports/occupancy` | Admin | Report occupancy by room type; accepts `from` and `to` |
| `GET` | `/api/reports/popular-rooms` | Admin | Rank the top five rooms by non-cancelled bookings |

Use `YYYY-MM-DD` for stay dates. API responses use a `success` flag with `data` on resource responses and a `message` on errors. Validation failures return `422` and can include field-level `errors`. See the [Postman collection](postman/StayBook.postman_collection.json) for example payloads and request sequences.

## Project structure

```text
StayBook/
├── client/
│   ├── src/          # React pages, components, API client, and auth context
│   └── tests/        # Frontend regression tests
├── src/
│   ├── app.js        # Express middleware, API routing, and SPA serving
│   ├── server.js     # Database connection, index initialization, and HTTP startup
│   ├── config/       # Environment and MongoDB configuration
│   ├── routes/       # REST endpoint definitions
│   ├── controllers/  # HTTP request and response handlers
│   ├── middleware/   # Authentication, authorization, validation, and errors
│   ├── services/     # Booking, room, auth, and reporting logic
│   ├── models/       # Mongoose schemas and indexes
│   └── seed/         # Insert-only initializer and guarded local demo reset
├── tests/            # API integration, concurrency, and deployment checks
├── postman/          # API collection and local environment template
├── docs/screenshots/ # Screenshots from the live app
└── .env.example      # Local environment template
```

## Run locally

### Docker Compose (recommended for transactional bookings)

From the checkout, using Docker Compose v2 and OpenSSL:

```bash
export JWT_SECRET="$(openssl rand -hex 32)"
docker compose up --build -d --wait
docker compose exec api npm run db:init -- --database=staybook
curl -fsS http://127.0.0.1:5050/api/ready
```

Open `http://127.0.0.1:5050`. Compose starts a one-member replica set and Redis. Published ports 5050, 27941 and 16394 bind to loopback. Keep the secret stable for existing sessions. `docker compose down` retains the MongoDB volume. This is a development network with no database authentication.

### Native Node.js

**Prerequisites:** Node.js 24 recommended, npm, and a running local MongoDB instance.

```bash
git clone https://github.com/ShubhTiwari11/StayBook.git
cd StayBook
npm ci
npm ci --prefix client --include=dev
cp .env.example .env
```

Configure the root `.env` using [`.env.example`](.env.example). Generate your own JWT signing secret, for example with `node -p "require('node:crypto').randomBytes(32).toString('hex')"`.

| Variable | Local configuration |
| --- | --- |
| `MONGO_URI` | Connection string for your local MongoDB instance. Include the database name; the template targets `staybook`. |
| `JWT_SECRET` | Required signing secret; use a random value of at least 32 characters. |
| `NODE_ENV` | `development` for local development. |
| `PORT` | API port; defaults to `5050`. |
| `JWT_EXPIRES_IN` | Optional access-token lifetime; defaults to `1d`. |
| `REDIS_URL` | Optional `redis://` or `rediss://` URL; leave blank for MongoDB only. Use a dedicated Redis instance or logical DB per environment. |
| `LOG_LEVEL` | Pino level; default `info`, `silent` for measurements. |
| `VITE_API_URL` | Optional development-only override in `client/.env.local`; needed only if Vite should use a different API URL. |

Initialize the catalog. The name passed to `--database` must match the name in `MONGO_URI`.

```bash
npm run db:init -- --database=staybook
```

The initializer adds missing rooms without overwriting existing records. To provision an administrator, set `INIT_ADMIN_EMAIL` and `INIT_ADMIN_PASSWORD` for that command; the password must be at least 16 characters and at most 72 bytes. Guests can register through the app. Keep all credentials out of Git.

Start both processes from the repository root, in separate terminals:

```bash
npm start                     # API: http://localhost:5050
npm run dev --prefix client    # Frontend: http://localhost:5173
```

Vite proxies `/api` to port `5050` by default. For a single-server smoke test, run `npm run build --prefix client` and then `NODE_ENV=production npm start`; open `http://localhost:5050`.

**Optional demo reset:** `npm run seed -- --confirm-reset=staybook_dev` permanently clears users, rooms, bookings, and occupancy claims before loading sample data. It accepts only a disposable loopback `staybook_dev` database in development, or `staybook_test` in test with `--confirm-reset=staybook_test`. Use a single loopback host without URI credentials or options. Use `db:init` for Atlas.

## Testing

```bash
npm run build --prefix client  # Enables the compiled-SPA deployment checks
npm test                       # API, concurrency, and deployment tests
npm test --prefix client       # Frontend regression tests
```

For the full integration suite with the Compose services running, use the following instead of plain `npm test`:

```bash
TEST_MONGO_URI=mongodb://127.0.0.1:27941/staybook_test \
TEST_REDIS_URL=redis://127.0.0.1:16394 REQUIRE_REPLICA=1 npm test
node bench/report.js
```

`TEST_MONGO_URI` accepts a single `127.0.0.1` server with an explicit port and database; tests force a direct connection. `TEST_REDIS_URL` enables the real cache checks. `REQUIRE_REPLICA=1` fails if transaction checks cannot run. The crash test kills only its own child and may take over a minute. See [benchmark instructions](BENCHMARKS.md) for regenerating samples.

- [API tests](tests/api.test.js) cover authentication and permissions, availability, price calculation, concurrent booking attempts from separate Node.js processes, and rebooking after cancellation. The suite creates and drops a uniquely named local test database. Use `TEST_MONGO_URI` only for an alternative test server.
- [Deployment tests](tests/deployment.test.js) verify the initializer's target guard, SPA refreshes, asset caching, and separate JSON API responses. SPA checks require a frontend build.
- [Frontend tests](client/tests/stay.test.js) cover search parameters, date validation, and currency formatting.

Import the [collection](postman/StayBook.postman_collection.json) and [local environment](postman/StayBook.postman_environment.json) into Postman, or run `npm run test:postman` with the API running. Set `baseUrl` to the local API origin and use a disposable database: the workflow writes users, rooms, and bookings. Use the local demo administrator or set Postman's `adminEmail` and `adminPassword` locally to an administrator you provisioned.

## Deployment

The [live app](https://staybook-a2jz.onrender.com) runs on Render with MongoDB Atlas for persistence. Render builds the frontend and starts Express in the same Web Service. The browser uses relative `/api` URLs, so the frontend needs no separate host or production API URL.

| Render setting | Value |
| --- | --- |
| Service root | Repository root |
| Build command | `npm ci && npm ci --prefix client --include=dev && npm run build --prefix client` |
| Start command | `npm start` |
| Health check | `/api/health` |
| Environment | `NODE_ENV=production`, `MONGO_URI` with the Atlas database name, and `JWT_SECRET` |

Use Node.js 24 and let Render supply `PORT`. Configure the Atlas credentials and signing secret in Render's environment settings. Give the database user `readWrite` access to the application database and allowlist the service's [Render outbound IP ranges](https://render.com/docs/outbound-ip-addresses) in Atlas. To add the catalog, run `db:init` from a machine with Atlas access; initialization is not part of the build or startup. The first request after idle time may take longer on Render's free plan.

## Screenshots

Captured from the live app.

| Home and stay search | Filtered room results | Reservation preview |
| --- | --- | --- |
| ![StayBook homepage with the date and guest search form](docs/screenshots/home.jpg) | ![Available double rooms filtered for two guests](docs/screenshots/room-search.jpg) | ![Reservation panel with available dates and a two-night price breakdown](docs/screenshots/reservation.jpg) |

## Author

**Shubh Tiwari** · [GitHub @ShubhTiwari11](https://github.com/ShubhTiwari11)

Licensed under the [MIT License](LICENSE). Illustrative room photography is sourced from [Unsplash](https://unsplash.com/license).
