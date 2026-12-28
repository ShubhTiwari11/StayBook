# StayBook interview preparation

## Resume

- Implemented MongoDB transactions and user-scoped idempotency for hotel reservations, verifying that eight concurrent retries across two Node.js processes returned one booking.
- Optimized MongoDB room listings with a partial compound index, reducing documents examined from 3,000 to 10 and local P95 latency by 62.7% at eight clients.
- Built optional Redis cache-aside with generation-based invalidation and MongoDB fallback, reducing local catalog P95 from 5.08 ms to 2.56 ms on preloaded keys.

**Evidence:** [multiprocess tests](../tests/consistency.test.js), [query plans and methodology](../BENCHMARKS.md), [measurements](../bench/results.csv), [cache implementation](../src/services/catalogCache.js), [cache tests](../tests/cache.test.js). The P95 comparisons are original versus revised without Redis, then revised without Redis versus warm Redis. Do not add the percentages together. The first comparison includes other API changes.

**Stack:** JavaScript, Node.js, Express, MongoDB, Mongoose, Redis, JWT, bcrypt, express-validator, Pino, React, Vite, Tailwind CSS, Axios, Node test runner, Supertest, Docker Compose, GitHub Actions. Playwright was used for a separate local browser check.

## 60-second explanation

StayBook is a hotel reservation app where two users may see the same room as available. The tricky part is making sure they cannot both reserve overlapping nights, even when their requests reach different Node processes. The original system had a unique room-night index, but a crash could leave a permanent lock. I kept that constraint and made the room update, booking and nightly claims one MongoDB transaction on replica sets. I also added a guest-scoped request key so a retry after a lost response returns the same booking. I tested that by racing two processes and killing a worker after it claimed nights. For performance, I used MongoDB execution plans and measured the same workloads before and after changes. With eight local clients, filtered listing P95 fell from about 14 to 5 milliseconds, then to 2.6 on warm Redis keys. Redis only stores metadata; MongoDB still decides availability and booking correctness.

## Source reading order

| File | What to explain without looking at the code |
|---|---|
| [`src/models/RoomOccupancy.js`](../src/models/RoomOccupancy.js), [`Booking.js`](../src/models/Booking.js) | Why a unique night and a unique request key solve different problems. |
| [`src/services/roomWriteLock.js`](../src/services/roomWriteLock.js) | Topology detection, revision conflicts, transaction retry, and the standalone fallback. |
| [`src/services/bookingService.js`](../src/services/bookingService.js) | Half-open ranges, claim ownership, alternate dates, status transitions and duplicate-key handling. |
| [`src/services/roomService.js`](../src/services/roomService.js), [`catalogCache.js`](../src/services/catalogCache.js) | Catalog query shape, cache key generation, invalidation, timeout and fallback. |
| [`src/services/reportService.js`](../src/services/reportService.js) | Status at checkout, aggregation, occupancy denominator and historical limitations. |
| [`src/app.js`](../src/app.js), [`auth.js`](../src/middleware/auth.js), [`server.js`](../src/server.js) | Trust boundaries, JWT verification, safe logging, startup and graceful shutdown. |
| [`RoomDetail.jsx`](../client/src/pages/RoomDetail.jsx), [`Rooms.jsx`](../client/src/pages/Rooms.jsx) | Why a button guard is not concurrency control and how paged search differs from a single-room lookup. |
| [`tests/consistency.test.js`](../tests/consistency.test.js), [`tests/worker.js`](../tests/worker.js) | Why the crash occurs at a meaningful point and which final DB assertions prove rollback. |
| [`bench/run.js`](../bench/run.js), [`bench/report.js`](../bench/report.js) | Isolation, warm-ups, wall-clock timings, percentiles, command duration and confounders. |

## 25 technical questions and answers

### 1. Why does the browser availability check not prevent double booking?
Search and submission are separate operations. Two guests can both read “free” before either writes. The database enforces ownership when the server creates the stay; disabling a button only prevents some duplicate clicks.

### 2. How do you detect partially overlapping reservations?
For two half-open intervals, overlap requires `oldStart < newEnd && oldEnd > newStart`. A stay from the 10th to 13th conflicts with the 12th to 15th. The 13th to 15th is allowed because equality at checkout is not overlap.

### 3. Why not use a unique index on room, check-in and checkout?
That rejects identical triples, not two different ranges sharing a night. Materializing one record per occupied UTC date converts an interval constraint into equality on `(room,date)`. A 30-night stay costs 30 occupancy documents and index entries.

### 4. Why use a transaction if room-night uniqueness already exists?
Uniqueness prevents duplicate claims but cannot ensure that the booking exists for every claim. A crash after claiming two nights could leave both blocked forever. The transaction commits all related writes or none; the unique index remains an independent constraint.

### 5. What does incrementing the room revision achieve?
Two transactions can read a consistent snapshot without conflicting if they write different documents. Writing the room first creates a shared conflict point for reservations, edits, cancellations and inventory changes. The cost is serialization even for disjoint dates in a popular room.

### 6. How do all queries join the transaction?
Mongoose transaction async-local storage propagates the session through awaited operations in the callback. Independent queries on a session are sequenced rather than placed in `Promise.all`. Reads that populate response information happen after commit and do not decide eligibility.

### 7. What happens if a worker dies between the claims and booking save?
The process-death test pauses at that precise boundary, kills the child and checks from another connection that no claim or booking is visible. A second process retries until it can commit. MongoDB may keep the first transaction's locks until expiry, so recovery can take over a minute.

### 8. Why not just expire the original lock after 30 seconds?
A paused process might resume after another writer took over. Without fencing on every related write it could still publish stale data. Standalone mode keeps the old fail-closed policy. A replica set gives a safer rollback boundary than inventing a lease protocol.

### 9. How does idempotency handle a lost success response?
The client keeps the pending key and payload intent in sessionStorage, so it resends the original key after a remount or page reload. A partial unique index scopes the key digest to the authenticated guest; the saved request hash verifies equivalent fields. The server returns the same ID with current state, not a second booking or a byte-for-byte saved HTTP response.

### 10. What if the same key is used simultaneously on different rooms?
The room revisions do not conflict because the rooms differ. The user/key uniqueness constraint still arbitrates. On a replica set the losing transaction rolls back its own claims; the server reads the winning request and rejects mismatched input with 409.

### 11. Can an edit accidentally free an old night?
The claim upsert matches its booking ID as well as the room and day. That allows a stay to reuse its own nights but not another guest’s. New nights are acquired before obsolete claims are removed; transaction rollback preserves the original stay on conflict.

### 12. Who wins a cancellation versus a new booking?
Either serial order is valid. A new request arriving before cancellation can receive 409; after cancellation it can succeed. The test checks that final claims agree with the actual winner rather than assuming a scheduler order.

### 13. How are date and price errors avoided?
The API accepts validated calendar dates rather than local timestamps, normalizes to UTC midnight, and computes nights with exclusive checkout. Price is read from the room, multiplied and rounded server-side. For payments I would move monetary arithmetic to integer minor units or Decimal128.

### 14. Why cache the catalog but not dated search?
Room descriptions and rates change less frequently than inventory for a specific date range. A single booking can affect many search combinations, making invalidation expensive. Dated reads instead query confirmed stays and claims; booking creation independently rechecks both.

### 15. Why use a generation instead of deleting a single key?
A room edit can affect every filtered page as well as its detail endpoint. Replacing a generation invalidates all those keys cheaply. A reader that started before the edit can finish later but fills only the old generation; old entries expire after 30 seconds.

### 16. What happens if Redis fails during an update?
The room write commits to MongoDB first. Cache invalidation is best effort; when Redis is unreachable readers bypass it. A recovered server may serve old metadata until expiration. Final booking validation still uses MongoDB, so stale metadata is a display risk rather than permission to reserve.

### 17. How did you choose the listing index?
The measured filter selected active double rooms, sorted by price and then room number. A partial index excludes inactive inventory, then uses type equality before price and the tie-breaker. The measured page lookup examined ten documents instead of 3,000. Counting the matches is a separate operation.

### 18. What does a covered distinct scan mean?
For the measured confirmed-stay overlap query, MongoDB found the requested room IDs from the partial checkout/check-in/room index. It examined 1,320 keys but fetched no documents. Zero documents does not mean zero work; the nightly and room queries still have their own costs.

### 19. Why retain the legacy booking query as well as the occupancy query?
Older reservations may have no nightly records, while interrupted standalone operations can leave claims without bookings. Using their union prevents false availability. Removing one requires a verified backfill, reconciliation and guarantees about all future writers.

### 20. Where will pagination stop scaling?
Offset pagination lets the UI request numbered pages but larger offsets still require scanning earlier entries. Inserts and price edits can shift results between pages. A cursor over `(pricePerNight,roomNumber)` would bound traversal, at the cost of more complex navigation and mutable sort keys.

### 21. How did you measure performance without hiding errors?
The runner starts an ephemeral loopback API, seeds fresh data, excludes warm-ups, records all timed latencies and validates HTTP status and response shape. P95 uses the nearest ranked sample; throughput divides count by elapsed time. A failed request fails the run, and the published successful runs record zero errors.

### 22. Does 639 bookings per second mean production capacity?
No. It is aggregate local throughput at eight clients using independent rooms, one database member, no TLS or WAN and short trials. The load generator shares the API process. Hot-room contention, multi-member replication, network delay and sustained arrivals need separate measurements.

### 23. How do authentication and authorization differ here?
JWT verification authenticates a signed subject. The API loads the current user and checks roles or booking ownership rather than trusting form fields or React routing. Registration creates only guests. Local token storage remains an XSS trade-off, and server-side token revocation is not implemented.

### 24. How would you diagnose an intermittent 503?
Use the request ID to locate the status and elapsed time, then check readiness, MongoDB connectivity and contention on the requested inventory. Redis is optional, so an outage alone should increase misses or bypasses rather than fail readiness. Retry an uncertain create with its original key and backoff.

### 25. Why keep Express and MongoDB rather than copy TaskFlow’s architecture?
The core problem is allocation of a scarce resource, not scheduling a graph. MongoDB already models the data and provides unique indexes and transactional writes. Keeping one service makes the invariant easy to explain and test. Redis is optional because measurements show both warm gains and cold costs.

## Failure scenarios to rehearse

| Scenario | Response and remaining risk |
|---|---|
| Same night, different guests | One owner per room-night; loser receives 409 or transient contention error. Search suggestions are advisory. |
| Lost response after commit | Retry with the same key. A browser reload may lose the in-memory intent. |
| Worker killed mid-write | Replica transaction rolls back; temporary 503 is possible. Standalone requires reconciliation. |
| Redis offline or stale | Bypass on error; metadata can lag until expiry. Reservation validation never consults Redis. |
| Database unreachable | Readiness becomes 503. Liveness can remain 200. Never infer a failed write solely from a client timeout. |
| Concurrent admin capacity reduction | The shared room write serializes decisions. A reduction below an existing stay’s guest count is rejected. |
| Traffic spike | Per-account booking and IP auth throttles return 429. Shared distributed limits and sustained overload tests remain future work. |
