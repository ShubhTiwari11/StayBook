# StayBook

StayBook is a full-stack hotel room booking and reservation management app. The backend is a Node.js, Express, MongoDB and Mongoose REST API; the frontend is a React + Vite boutique-hotel experience. It covers JWT authentication, role-based access control, room management, live availability search, server-priced bookings with date-overlap conflict detection, guest booking management, and admin reports built with MongoDB aggregation pipelines.

This is a portfolio project focused on clean structure, readable code and correct booking logic. Every booking is protected at the database level against double booking, including concurrent requests.

## Features

- JWT authentication with bcrypt password hashing (1-day access tokens)
- Guest and admin roles, protected routes and admin-only management
- Room listing with filters and pagination, plus public live availability search
- Boutique-hotel frontend: home, rooms, room detail, auth, My Bookings and an existing admin area
- Room cards and galleries with deterministic, room-specific photography
- Live availability, price breakdown and total on the room detail reservation panel
- Booking creation, modification, cancellation and ownership checks
- Date-overlap conflict detection with clear `409 Conflict` responses and next available dates
- Same-day turnover support (checkout day can be another guest's check-in day)
- Database-backed double-booking prevention using a unique room-night occupancy index
- Server-calculated prices — client-supplied prices are ignored
- Automatic `completed` status for past confirmed stays, applied when bookings are read
- Soft deletion of rooms that blocks when future confirmed bookings exist
- Admin reports using MongoDB aggregation: summary, monthly revenue, occupancy, popular rooms
- Consistent JSON responses, centralized error handling and request validation
- Demo seed, API integration and cross-process concurrency tests, frontend regression tests, and a Postman collection

## Tech stack

| Layer | Technology |
| --- | --- |
| Runtime | Node.js (20.19+) |
| Backend | Express.js |
| Database | MongoDB with Mongoose |
| Auth | jsonwebtoken, bcrypt |
| Validation | express-validator |
| Security | helmet, cors, express-rate-limit |
| Config | dotenv |
| Frontend | React 18, Vite, Tailwind CSS, React Router, Axios |
| Frontend UI | lucide-react, react-hot-toast, recharts (admin) |
| Tests | Node.js test runner, supertest, MongoDB test database |
| API client | Postman (collection + environment included) |

## Project structure

```text
staybook/
├── postman/
│   ├── StayBook.postman_collection.json
│   └── StayBook.postman_environment.json
├── src/
│   ├── config/
│   │   ├── db.js               # MongoDB connection helpers
│   │   └── env.js              # dotenv loading + env validation
│   ├── controllers/            # thin HTTP layer
│   │   ├── authController.js
│   │   ├── bookingController.js
│   │   ├── reportController.js
│   │   └── roomController.js
│   ├── middleware/
│   │   ├── auth.js             # Bearer token verification
│   │   ├── role.js             # role-based authorization
│   │   ├── validate.js         # express-validator result handling
│   │   ├── rateLimiter.js      # auth route rate limiting
│   │   ├── errorHandler.js     # 404 + central error handler
│   │   └── validators/         # request validation chains
│   ├── models/
│   │   ├── User.js
│   │   ├── Room.js
│   │   ├── RoomOccupancy.js    # one document per booked room-night
│   │   └── Booking.js
│   ├── routes/
│   │   ├── index.js
│   │   ├── authRoutes.js
│   │   ├── roomRoutes.js
│   │   ├── bookingRoutes.js
│   │   └── reportRoutes.js
│   ├── seed/
│   │   └── seed.js             # npm run seed
│   ├── services/
│   │   ├── authService.js
│   │   ├── roomService.js
│   │   ├── roomWriteLock.js    # atomic MongoDB lock for writes to a room
│   │   ├── bookingService.js   # conflict detection + booking rules
│   │   └── reportService.js    # one aggregation per report
│   ├── utils/
│   │   ├── ApiError.js
│   │   ├── asyncHandler.js
│   │   ├── dates.js
│   │   ├── generateToken.js
│   │   └── pagination.js
│   ├── app.js                  # Express app (exported for tests)
│   └── server.js               # DB connection + HTTP server
├── client/                     # React + Vite frontend
│   ├── src/
│   │   ├── api/                # one module per resource + Axios instance
│   │   ├── components/         # ui, layout, room, booking and admin components
│   │   ├── context/            # AuthContext with JWT persistence
│   │   ├── hooks/              # useAuth, useDebounce, useDocumentTitle
│   │   ├── pages/              # public, auth, guest and admin pages
│   │   └── utils/              # dates, currency, errors, room copy and images
│   └── vite.config.js
├── tests/
│   └── api.test.js             # end-to-end API + concurrency tests
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

## Architecture

```text
React client (Vite, :5173)
  └── Axios instance with JWT interceptor
        └── Express app (:5050)
              ├── routes        HTTP paths + method wiring
              ├── middleware    auth, role, validation, rate limit, errors
              ├── controllers   thin request/response layer
              ├── services      business rules, pricing, conflicts, reports
              └── models        Mongoose schemas and indexes
                    └── MongoDB
```

- **Routes → controllers → services → models.** Controllers never contain booking rules; services never touch `req`/`res`.
- **Booking rules are centralised** in `src/services/bookingService.js`: overlap queries, next-available calculation, occupancy claims, status syncing and price calculation.
- **The client is a separate SPA.** It sends the JWT in `Authorization: Bearer <token>` and treats the API as the source of truth for availability and totals.
- **Errors are consistent.** Every failure returns `{ success: false, message, errors? }`, which the client normalises with `parseApiError`.

## Data model

```mermaid
erDiagram
    USER ||--o{ BOOKING : places
    ROOM ||--o{ BOOKING : "is reserved in"
    ROOM ||--o{ ROOM_OCCUPANCY : "owns nights"
    BOOKING ||--o{ ROOM_OCCUPANCY : "claims"

    USER {
        ObjectId _id PK
        string name
        string email UK
        string password "bcrypt hash, never returned"
        string role "guest | admin"
        datetime createdAt
        datetime updatedAt
    }

    ROOM {
        ObjectId _id PK
        string roomNumber UK
        string type "single | double | suite"
        number pricePerNight
        number capacity
        string[] amenities
        boolean isActive
        datetime createdAt
        datetime updatedAt
    }

    BOOKING {
        ObjectId _id PK
        ObjectId user FK
        ObjectId room FK
        date checkIn
        date checkOut
        number guests
        number totalPrice
        string status "confirmed | cancelled | completed"
        datetime createdAt
        datetime updatedAt
    }

    ROOM_OCCUPANCY {
        ObjectId _id PK
        ObjectId room FK
        date date "UTC midnight, one per night"
        ObjectId booking FK
        datetime createdAt
        datetime updatedAt
    }
```

Booking indexes:

- `{ room: 1, checkIn: 1, checkOut: 1 }` — used by availability and conflict queries
- `{ user: 1 }` — used by "my bookings"

Occupancy indexes:

- `{ room: 1, date: 1 }` **unique** — the database-level guarantee against double booking
- `{ booking: 1 }` — releases all nights for a booking in one query
- `{ date: 1, room: 1 }` — finds occupied rooms for a date range

## Getting started

### Prerequisites

- Node.js 20.19 or newer
- MongoDB running locally or a MongoDB connection string

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

```bash
cp .env.example .env
```

Then edit `.env`:

| Variable | Required | Description |
| --- | --- | --- |
| `PORT` | No | HTTP port. Defaults to `5050` in the example. |
| `NODE_ENV` | No | `development`, `test` or `production`. The API defaults to `development`; seeding requires an explicit value. |
| `MONGO_URI` | Yes | MongoDB connection string. |
| `JWT_SECRET` | Yes | Random secret used to sign tokens. Production requires at least 32 characters. |
| `JWT_EXPIRES_IN` | No | Token lifetime. Defaults to `1d`. |

> **Port note:** macOS AirPlay Receiver commonly occupies port `5000`, so `.env.example` and the Postman environment use `5050`. If you change `PORT`, update `baseUrl` in `postman/StayBook.postman_environment.json` to match.

Generate a strong JWT secret with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### 3. Seed a disposable local database (optional)

> **Warning:** Seeding permanently deletes all records in the target database’s `users`, `rooms`, `bookings`, and `roomoccupancies` collections before loading demo data. Use a disposable database.

The seed command refuses production and requires an explicit match between environment and database: `NODE_ENV=development` with `staybook_dev`, or `NODE_ENV=test` with `staybook_test`. The default `staybook` database is ineligible. Use a plain `mongodb://` URI with a single loopback host (`127.0.0.1`, `localhost`, or `[::1]`) and no credentials or query options. Pass `--confirm-reset` with the exact database name, even on the first run.

```bash
NODE_ENV=development MONGO_URI=mongodb://127.0.0.1:27017/staybook_dev \
  npm run seed -- --confirm-reset=staybook_dev
```

To use the demo data, point the local API’s `MONGO_URI` at that same database when starting it. Seeding inserts:

- 1 admin and 2 guests
- 10 rooms across single, double and suite types
- 7 bookings: past completed, past cancelled, current, and future confirmed stays
- Matching room-night occupancy documents for every confirmed seeded stay

Seed credentials:

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@staybook.test` | `Admin@1234` |
| Guest | `guest1@staybook.test` | `Guest@1234` |
| Guest | `guest2@staybook.test` | `Guest@1234` |

### 4. Start the API

```bash
npm start
```

Development mode with automatic restart:

```bash
npm run dev
```

Health check: `GET http://localhost:5050/api/health`

## API endpoints

All API responses use a consistent envelope:

```json
{
  "success": true,
  "message": "Optional message",
  "data": {}
}
```

Errors:

```json
{
  "success": false,
  "message": "Human-readable error",
  "errors": [{ "field": "checkIn", "message": "checkIn cannot be in the past" }]
}
```

`errors` is only present when there are field-level details.

### Authentication

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | Public | Register a guest account |
| POST | `/api/auth/login` | Public | Login; returns a 1-day access token |
| GET | `/api/auth/me` | Authenticated | Return the current user |

Authentication uses `Authorization: Bearer <token>`. Login failures always return the generic message `Invalid credentials`.

### Rooms

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/api/rooms` | Public | List active rooms; filters: `type`, `capacity`, `maxPrice`, `page`, `limit` |
| GET | `/api/rooms/available` | Public | Available rooms; requires `checkIn`, `checkOut`, `guests` |
| GET | `/api/rooms/:id` | Public | Get one active room |
| POST | `/api/rooms` | Admin | Create a room |
| PUT | `/api/rooms/:id` | Admin | Update room fields |
| DELETE | `/api/rooms/:id` | Admin | Soft delete (`isActive: false`); blocked by future confirmed bookings |

Availability example:

```http
GET /api/rooms/available?checkIn=2027-02-10&checkOut=2027-02-13&guests=2
```

### Bookings

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| POST | `/api/bookings` | Authenticated | Create a booking |
| GET | `/api/bookings/my` | Authenticated | Own bookings, paginated |
| GET | `/api/bookings` | Admin | All bookings; filters: `status`, `room`, `from`, `to`, `page`, `limit` |
| GET | `/api/bookings/:id` | Owner or admin | Get one booking |
| PUT | `/api/bookings/:id` | Owner or admin | Modify dates and/or guests; re-runs conflict check |
| PATCH | `/api/bookings/:id/cancel` | Owner or admin | Cancel a confirmed booking |

Create booking body:

```json
{
  "room": "6650f1c2a4b8c9d1e2f3a4b5",
  "checkIn": "2027-02-10",
  "checkOut": "2027-02-13",
  "guests": 2
}
```

`totalPrice` is calculated by the server as `nights × room.pricePerNight`. Any client-supplied `totalPrice` is ignored.

For admin booking lists, `from`/`to` match bookings that overlap the range (`booking.checkIn < to` and `booking.checkOut > from`).

### Reports (admin only)

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/api/reports/summary` | Total bookings, confirmed/cancelled/completed counts and total revenue |
| GET | `/api/reports/revenue?from=&to=` | Revenue grouped by check-in month |
| GET | `/api/reports/occupancy?from=&to=` | Occupancy rate per room type |
| GET | `/api/reports/popular-rooms` | Top 5 rooms by non-cancelled booking count |

Report defaults:

- Revenue range defaults to the last 365 days when `from`/`to` are omitted.
- Occupancy range defaults to the last 30 days when `from`/`to` are omitted.
- Revenue counts bookings with status `confirmed` or `completed`; cancelled bookings never contribute.
- Occupancy = booked room-nights ÷ available room-nights for active rooms in the period, grouped by room type.
- Popular rooms are ranked by non-cancelled booking count (revenue breaks ties).

## Booking conflict detection

The core rule lives in `src/services/bookingService.js`.

Two stays for the same room overlap when **both** are true:

```text
existing.checkIn  < new.checkOut
existing.checkOut > new.checkIn
```

Only `confirmed` bookings are considered. Cancelled bookings never block. Because the comparisons are strict, same-day turnover is allowed.

### Example

Room 103 already has a confirmed booking:

```text
Existing: Dec 20 ───────── Dec 23
```

Requesting **Dec 22 → Dec 25**:

```text
20 < 25  ✅
23 > 22  ✅  → conflict (409)
```

Requesting **Dec 23 → Dec 26**:

```text
20 < 26  ✅
23 > 23  ❌  → allowed (same-day turnover)
```

On a conflict, the API responds with `409 Conflict`, a clear message, and the next range that fits the requested number of nights:

```json
{
  "success": false,
  "message": "Room is not available from 2027-01-10 to 2027-01-13. Next available range: 2027-01-13 to 2027-01-16.",
  "errors": [
    {
      "field": "dates",
      "message": "The room already has a confirmed booking that overlaps these dates.",
      "nextAvailable": {
        "checkIn": "2027-01-13",
        "checkOut": "2027-01-16"
      }
    }
  ]
}
```

### Other booking rules

- `checkIn` cannot be in the past.
- `checkOut` must be after `checkIn`. New and edited stays are limited to 365 nights.
- `guests` must be a whole number and cannot exceed the room capacity.
- The room must exist and be active.
- Modifying a booking excludes that booking from the overlap query.
- Dates are treated as whole UTC days; time-of-day values are normalised away.
- `totalPrice` is always recalculated on create and update.

### Concurrent request handling

MongoDB enforces a **unique `{ room, date }` index** in `roomoccupancies`, with one claim per occupied UTC night. Checkout is exclusive, so another stay can start on the same day. This works on standalone MongoDB.

- A single atomic update of the room document serializes creates, edits, cancellations, and admin room changes across API processes. The lock is internal and requests return a retryable `503` if contention persists.
- Create claims nights before saving. An edit keeps its original nights until the new range is saved. Failed claims release only nights outside the original stay. Cancellation saves the new status before releasing its claims.
- Confirmed bookings from before the occupancy collection still block through the overlap query. No reseed or migration is required. Availability considers both bookings and claims; `409` includes the next range when a gap is found within a year of the requested check-in.

## Postman testing

The collection covers the full requested workflow:

```text
register → login → check availability → book → overlapping booking (409)
→ cancel → rebook same dates (201) → guest hits admin route (403)
→ request without token (401)
```

### Import and run

1. Start MongoDB and seed a dedicated demo database. The collection writes users, rooms, and bookings; point it at disposable data.
2. Start the API with `npm start`.
3. In Postman, import:
   - `postman/StayBook.postman_collection.json`
   - `postman/StayBook.postman_environment.json`
4. Select the **StayBook Local** environment.
5. Run the collection (or run folders in order: **Auth → Rooms → Bookings → Reports**).

The collection:

- Uses collection variables for tokens, ids and generated dates.
- Saves the guest and admin tokens automatically in the login test scripts.
- Generates a fresh future date range on each run, so the workflow is re-runnable.
- Asserts status codes and response shape on every request.
- Verifies that client-supplied prices are ignored.
- Verifies the `409` conflict includes a next available range.
- Verifies cancelled bookings stop blocking the dates.
- Exercises the admin-only room endpoints: `POST /api/rooms`, `PUT /api/rooms/:id`, and `DELETE /api/rooms/:id` (deactivation).

You can also run the collection headlessly with Newman:

```bash
# The API must already be running.
npm run test:postman
# Override the API origin for an isolated instance (without /api):
npm run test:postman -- --env-var baseUrl=http://localhost:5051
```

## Running the automated tests

```bash
npm test
npm --prefix client test
```

The API suite connects to local MongoDB by default (`mongodb://127.0.0.1:27017`). `TEST_MONGO_URI` can change the server or credentials. Each run uses a newly named `staybook_test_<uuid>` database and drops only that database. The frontend regression tests run without MongoDB or a browser.

The tests cover:

- Registration, validation, duplicate email and generic login errors
- JWT protection and admin-only authorization
- Room create/update/list/filter/pagination
- Availability search
- Server-side price calculation
- Overlapping booking rejection + next available range
- Same-day turnover
- Booking modification with self-exclusion from the conflict check
- Capacity, past-date and reversed-date validation
- Owner/admin booking access
- Cancellation → availability → rebooking
- Concurrent requests for the same room-night (exactly one booking wins)
- Overlapping writes from separate Node processes and an edit racing a cancellation
- The unique occupancy index rejecting duplicate room-night claims
- All four aggregation reports
- Soft-delete blocking and idempotent room deactivation
- Consistent 404/422 error envelopes
- Client search parameters after clearing filters, date validation, and currency formatting

## Design decisions

- **MVC with a service layer.** Controllers handle HTTP only; business rules (especially booking conflicts and reports) live in `src/services/`.
- **Database-level concurrency guarantee.** A unique index on `{ room, date }` in `roomoccupancies` prevents double booking without transactions, so it works on standalone MongoDB and across multiple processes.
- **Server owns pricing.** Nights are computed from normalised dates, and the price is read from the room document. The client can never set the total.
- **Strict overlap comparisons.** Using `<` and `>` rather than `<=`/`>=` is what makes same-day turnover work.
- **Availability follows confirmed bookings and occupancy claims.** A successful cancellation releases its nights so guests can rebook.
- **UTC whole-day bookings.** `src/utils/dates.js` normalises dates to UTC midnight so results do not depend on server timezone. Time-of-day booking is out of scope.
- **Statuses stay honest on read.** `syncCompletedBookings()` moves confirmed stays whose checkout has passed to `completed` and releases their occupancy, so no scheduler is required.
- **Soft delete preserves history.** Rooms are never physically deleted; deleting is blocked while future confirmed bookings exist.
- **One aggregation per report.** Report queries are kept as single readable pipelines in `reportService.js` instead of being split across multiple round trips.
- **Consistent API envelope.** Every response has `success`; errors add `message` and optional `errors`. Validation returns `422`, auth failures `401`, role failures `403`, missing resources `404`, conflicts `409`.
- **Validation at the edge, rules in the service.** express-validator rejects malformed input early; the service still validates business rules defensively.
- **Security basics.** Passwords are bcrypt-hashed and excluded from serialised users, login errors are generic, and auth routes are rate-limited. Helmet protects production pages; CORS is enabled for split-server development.
- **No unnecessary infrastructure.** No Docker, Redis, email, payments or microservices — the goal is a clear, understandable booking domain.

## Known limitations

- An abrupt process exit or an ambiguous database write can leave a room lock or a claim behind. This fails closed: dates may be held until an operator verifies the writer has stopped, reconciles its claims against persisted bookings, and clears the stale lock. There is no automatic crash repair.
- `completed` changes are applied lazily when bookings are read. There is no background scheduler.
- Prices use JavaScript numbers. A real payment system should store money as integer minor units or `Decimal128`.
- Rate limiting is in-memory and therefore resets on restart / is not shared between instances.
- Dates are day-level (UTC); hourly bookings and timezone-specific hotel policies are out of scope.
- No payment gateway, email delivery, AI features, reviews or loyalty programme.
- Room photography is illustrative, with distinct lead images for the demo rooms and shared, type-specific galleries. The app loads images from Unsplash under the [Unsplash License](https://unsplash.com/license).

## License

MIT

## Frontend

A React client lives in `client/` and calls `/api` on the same origin. During local development Vite proxies `/api` to port 5050 by default. The stack includes React + Vite, Tailwind CSS, React Router, Axios, Context API auth, `lucide-react`, `recharts` (admin) and `react-hot-toast`.

Guest-facing highlights:

- Room list with type, guest-count and price filters plus date-based live availability
- Three-column desktop room grid, room-specific photography and a fullscreen gallery
- Room detail with accurate amenity descriptions and a sticky reservation panel that shows live availability, nights and a server-priced total
- Concise validation for past dates, reversed ranges, capacity and overlapping stays
- Bookings grouped into **Upcoming / Completed / Cancelled**, with cancellation confirmation and released availability
- Confirmation screen with reference, room, dates, guests, total, print and text download

The admin area is intentionally left as the existing room/booking/report dashboard. No new admin analytics or features were added.

### Setup

```bash
cd client
npm ci
```

Set `VITE_API_URL` in `client/.env.local` only if the Vite dev client should call a different API URL. Production builds ignore this override.

### Run both servers

Use two terminals from the project root:

```bash
# Terminal 1 — API
npm start                 # http://localhost:5050

# Terminal 2 — client
cd client
npm run dev               # http://localhost:5173
```

Seed logins: guest `guest1@staybook.test` / `Guest@1234`; admin `admin@staybook.test` / `Admin@1234`.

### Production build and local smoke test

```bash
# From the repository root, with MongoDB running and MONGO_URI/JWT_SECRET configured.
npm ci && npm ci --prefix client --include=dev && npm run build --prefix client
NODE_ENV=production npm start
```

Open `http://localhost:5050` (or the configured `PORT`). Express serves `client/dist` and the JSON API. Check `/api/health`, then refresh a frontend route such as `/rooms`. A missing `/api` endpoint or asset stays a JSON 404. Run `npm test` after building to include the compiled frontend routing checks.

## Deploy on a single Render Free Web Service

Use a **Node Web Service** on the **Free** plan, with the repository root as the service root. Use a **Free (M0) MongoDB Atlas** cluster for persistence. The compiled frontend is part of the Web Service; it does not need a separate Static Site.

| Render setting | Value |
| --- | --- |
| Build command | `npm ci && npm ci --prefix client --include=dev && npm run build --prefix client` |
| Start command | `npm start` |
| Health check path | `/api/health` |
| `NODE_ENV` | `production` |
| `NODE_VERSION` | `24.24.0` |
| `MONGO_URI` | Atlas driver URI with an explicit application database, e.g. `mongodb+srv://<db-user>:<encoded-password>@<cluster>.mongodb.net/staybook?retryWrites=true&w=majority` |
| `JWT_SECRET` | A random value of at least 32 characters, e.g. generated with `openssl rand -hex 32` |
| `JWT_EXPIRES_IN` | Optional; defaults to `1d` |
| `SKIP_INSTALL_DEPS` | Optional: `true` avoids Render’s extra install step; the build command already installs both lockfiles |

Render provides `PORT`; leave it unset in the dashboard unless you need to override it. Set production secrets in the Render dashboard. Do not put them in `.env.example`, `VITE_*` variables (which are public), deployment commands, or Git. Keep local `.env` files ignored and rotate any credential exposed in Git history.

In Atlas, create a database user with `readWrite` on the application database and add the Web Service’s [regional outbound IP ranges](https://render.com/docs/outbound-ip-addresses) to the Atlas [IP access list](https://www.mongodb.com/docs/atlas/security/ip-access-list/). Use the Atlas-generated Drivers URI, keep its connection options, add the database path, and percent-encode any reserved characters in credentials. The server connects and initializes model indexes before listening.

### Initialize the Atlas database

Use the separate, insert-only initializer from a machine whose IP Atlas allows. Set `MONGO_URI` to the target Atlas database and configure `JWT_SECRET` in your local environment. Optionally supply `INIT_ADMIN_EMAIL` and a unique `INIT_ADMIN_PASSWORD` (16 or more characters, at most 72 bytes) to create the first app administrator. Those two variables are for the one-time local command only; do not add them to the Web Service.

```bash
npm run db:init -- --database=staybook
```

The confirmed name must match the database in `MONGO_URI`. The command adds missing catalog rooms and, if requested, a new administrator. It leaves existing rooms, accounts, and bookings intact, refuses to promote an existing guest, and creates no demo users or bookings. The destructive `npm run seed` command remains loopback-only. Neither command is part of the Render build or startup.

Free Render services can sleep after 15 minutes of inactivity and take about a minute to wake. The filesystem is ephemeral; Atlas holds application data. These tiers are suitable for a portfolio deployment, with no uptime guarantee.

## Screenshots

| Page | Path |
| --- | --- |
| Home | `docs/screenshots/home.png` |
| Rooms | `docs/screenshots/rooms.png` |
| Room detail | `docs/screenshots/room-detail.png` |
| My bookings | `docs/screenshots/my-bookings.png` |
| Admin dashboard | `docs/screenshots/admin-dashboard.png` |
| Admin rooms | `docs/screenshots/admin-rooms.png` |

## Client structure

```text
client/src/
├── api/          # one module per resource + Axios instance
├── components/   # ui, layout, room, booking and admin components
├── context/      # AuthContext with JWT persistence
├── hooks/        # useAuth, useDebounce, useDocumentTitle
├── pages/        # public, auth, guest and admin pages
└── utils/        # dates, currency, errors, room copy and images
```

Public pages are `/`, `/rooms`, `/rooms/:id`; guest pages are `/login`, `/register`, `/bookings`, `/bookings/:id`; admin pages are `/admin/dashboard`, `/admin/rooms` and `/admin/bookings`. Room photography is mapped to a distinct lead image per seeded room and rotated through a type-specific pool in `client/src/utils/roomImages.js`; names and amenity copy live in `client/src/utils/roomContent.js`.
