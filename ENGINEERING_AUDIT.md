# StayBook engineering audit

**Scope:** public `main` at `0c7e745`, then the `feature/staybook-backend-engineering` revisions. Review covered React routing, API calls, state, booking and inventory screens, Express routing, controllers, middleware, domain services, Mongoose models, validators, startup and shutdown, initializers, package manifests, tests, Postman examples and deployment instructions. No production data or deployment was involved.

**Assessment:** the original system already prevented many double bookings. The important missing guarantee was *all-or-nothing publication*, not another lock. The preferred configuration now uses a MongoDB replica set. A second important distinction is that cached catalog data never gives permission to book.

## Findings by priority

| Priority | Finding in the original code | Disposition |
|---|---|---|
| Critical | No verified bypass of room-night uniqueness or cross-user authorization in the exercised cases. | Retained the unique index, role lookup and ownership checks. This is not a penetration test. |
| High | The standalone lock had no expiration. A crash after the nightly bulk write could strand both a lock and claims. Saving status and releasing nights were separate writes. | Transactional room-first write, occupancy, booking and cleanup on replica sets. Real process interruption tested. Standalone risk remains; no unsafe timeout takeover. |
| High | A lost success response had no durable client intent. Resubmission could produce a misleading conflict or a new reservation after cancellation. | User-scoped partial unique key index, payload comparison and same-ID replay. Cross-room races tested. |
| High | An admin could lower capacity below a confirmed guest count. | Check under the same serialization boundary as reservation writes. Returns 409. |
| Medium | The filtered listing and cross-room overlap lookup both scanned entire collections. The detail screen fetched all available rooms. | Added measured partial indexes, lean reads, optional dated pages, single-room lookup and deduplicated exclusion IDs. Preserved legacy unpaged API. |
| Medium | Admin inventory stopped at 100 rooms and reported that page length as the total. | Pagination follows the existing admin pattern. Chrome test reaches room 101. |
| Medium | The summary counted past confirmed bookings until a booking endpoint happened to update them. | Summary derives effective completion by UTC checkout. Regression creates a past stay and reads the report first. |
| Medium | ISO timestamps could shift the intended stay day; password length was measured in characters despite bcrypt's 72-byte limit. | Strict calendar input and byte validation on registration. Login remains compatible with pre-existing hashes. |
| Medium | Unexpected errors and seed output could log sensitive content. No request correlation or ping-based readiness. | Allowlisted Pino fields, no raw error/body/credential logging, generated request IDs, separate live/ready probes and bounded shutdown. |
| Medium | Only auth routes were throttled. Local test configuration could select a non-local MongoDB deployment. | Added user-scoped booking mutation limits and constrained integration fixtures to direct loopback connections. Limits are process-local. |
| Low | Duplicated stay validation and unneeded hydration/projection fields. No Docker or hosted workflow in the original tree. | Shared validator, narrowed queries, reproducible image and Actions verification. |

## Existing strengths retained

The original [`bookingService`](src/services/bookingService.js) already checked strict interval overlap, suggested alternate dates, supported adjacent checkouts, calculated prices server-side, handled edits and cancellation, and respected records predating nightly claims. The atomic owner lock worked across processes. The original tests already raced eight requests and launched two Node processes. Authentication used bcrypt, signed JWTs, guest-only registration, current-user lookup, role guards and owner checks. The frontend had guarded routes, loading/error states, a submission guard and client calendar validation. The insert-only initializer and guarded local reset served distinct purposes. None of these required a rewrite.

## Verification

| Check | Observed result |
|---|---|
| Original code | 29 Node test-runner tests passed on native MongoDB; four client tests and Vite build passed. |
| Revised replica set with real Redis | 40 passed, 0 failed/skipped, including nested tests. [API](tests/api.test.js), [dates](tests/dates.test.js), [consistency](tests/consistency.test.js), [cache](tests/cache.test.js), [deployment](tests/deployment.test.js), [upgrade](tests/upgrade.test.js). |
| Revised standalone with Redis | 39 passed, 0 failed/skipped. The replica-only process-death subtest is not registered on standalone. |
| Cross-process contention | Eight keyed HTTP submissions through two independent Node processes returned one reservation ID and three claims. Reuse with different details returned 409. Parallel requests with one key across two rooms yielded one 201, one 409 and three claims belonging to the winner. |
| Failure and cancellation | Artificial orphan night caused a bulk conflict without leaving partial claims. Cancellation versus creation permits either serial order; edit versus cancellation left zero claims. A worker was killed after `bulkWrite` returned, before booking save; another process rebooked with exactly one final reservation and three claims. Two local crash subtests took 77.81 and 61.48 s including setup and retries, not a recovery SLA. |
| Cache | Real Redis hits and invalidation after create/update/deactivate. Dated search changed after booking while metadata remained cached. Both connection refusal and a stalled reply through a loopback TCP proxy exercised MongoDB fallback. |
| Frontend | Four Node client tests and Vite production build passed. Additional local [Chrome smoke test](tests/browser.js) with 101 rooms verified second-page administration, dated load-more, keyed submission and cancellation. This is not full browser coverage. |
| Production-mode local API | Seeded ten synthetic rooms in an isolated DB. Verified SPA, readiness, guest registration/login, duplicate submission, cancellation, clean SIGTERM and absence of tested credentials in captured logs. |
| CI | [First hosted verification](https://github.com/ShubhTiwari11/StayBook/actions/runs/52357991606) passed on Node 24, MongoDB 8 and Redis 7.2, including the image build, health check, SPA and insert-only initialization. That revision had 38 backend tests; subsequent changes added a limiter test. See the branch's latest Actions run for current results. |
| Dependencies | `npm audit --omit=dev` for backend and `npm audit --prefix client` reported zero advisories at review time. Registry results are time-specific, not an assurance of safety. |

The first crash fixture incorrectly asserted that Node IPC supplied exactly one argument. The listener also received an undefined handle. The test now checks the message value, then performs an actual SIGKILL and database verification. [Benchmarks](BENCHMARKS.md) disclose the expanded baseline and raw test data.

### Optional local browser check

After building the client and starting the isolated Compose database as described in [README](README.md), with Chrome installed:

```bash
npm install --prefix .engineering/browser --no-save playwright@1.66.1
NODE_PATH="$PWD/.engineering/browser/node_modules" \
TEST_MONGO_URI=mongodb://127.0.0.1:27941/staybook_test node tests/browser.js
```

The browser check is separate from `npm test`. It uses a generated local admin token and blocks off-origin network requests.

## Remaining constraints

1. Standalone MongoDB lacks rollback. Existing orphan claims and stale locks require reconciliation; do not clear them on a timer. Transactions protect cooperating writes, not direct database edits. Validate indexes and backups before changing a real environment.
2. Catalog invalidation is best effort. Price or active status shown in a cached response can lag for 30 seconds, especially after missed invalidation. The database rechecks price, inventory and capacity. There is no binding price quote.
3. The client still uses localStorage for JWTs. XSS would expose them. Tokens expire but there is no centralized revocation list. Auth initialization clears the session on network errors. A pending booking key is stored in sessionStorage and reused across reloads for the same payload until success; clearing the tab session loses it. Admin reports do not preserve historical room-type changes.
4. Unpaged legacy search, large `$nin` arrays, deep offset pages, loading all guest-history pages and reporting aggregations can become expensive. Performance was measured on a single developer machine, not sustained production traffic.
5. No production rollout, live Render or Atlas verification, multi-node primary failover, payment processing or browser-wide visual regression suite. CI verifies a disposable container stack; it does not deploy.

## Pre-merge review

Two regressions were reproduced and fixed. Repeating a cancellation threw 409 inside the transaction, undoing cleanup of stale claims from a legacy interrupted cancellation. The transaction now commits that cleanup before reporting 409. A Redis connection that stopped replying blocked an in-flight GET despite the queue deadline. A separate 100 ms watchdog now closes that stalled client so callers fall back to MongoDB. Both regression checks failed before and passed after their fixes. The container health check now follows the runtime `PORT`.

The local production-mode rehearsal set `RENDER=true`, a non-default port, no Redis and an isolated MongoDB replica set. Newman passed 54 assertions across 27 requests. A separate local main → branch → main rehearsal retained the original JWT, prevented overlaps across revisions and revealed a rollback metadata concern described in the [release checklist](docs/RELEASE.md). See [repeated benchmarks](BENCHMARKS.md#pre-merge-repeats) before quoting a percentage.
