# StayBook architecture

One Express service serves a React SPA and a REST API. Controllers adapt HTTP to services, validators check request shape, and Mongoose maps application records to MongoDB. Keeping room administration and booking writes together makes their consistency boundary explicit. No broker or distributed Redis lock is required.

## Reserving the same room

```mermaid
sequenceDiagram
    participant A as API process A
    participant DB as MongoDB replica set
    participant B as API process B
    A->>DB: Begin transaction, increment room revision
    B->>DB: Begin transaction, increment same revision
    DB-->>B: Write conflict, retry transaction
    A->>DB: Check request key, capacity and overlap
    A->>DB: Claim nights and insert booking
    A->>DB: Commit with majority write concern
    B->>DB: Retry against new room state
    alt Same guest, key and request
        DB-->>B: Existing booking
    else Different request for overlapping dates
        DB-->>B: Conflict, return 409 with suggestion
    end
```

**Why write first?** Snapshot reads alone can allow two writers to make decisions from old data. [`roomWriteLock.js`](src/services/roomWriteLock.js) modifies a shared room document first. MongoDB detects contention even for an administrator reducing capacity or deactivating inventory. The driver's transaction helper retries transient conflicts within a 10 s budget. Callbacks must be repeatable: no notifications, Redis calls or parallel session operations. Mongoose transaction async-local storage propagates the session, including bulk writes. Population happens after commit.

**Two independent constraints.** `RoomOccupancy(room,date)` uniquely identifies each UTC night in `[checkIn, checkOut)`. `Booking(user,requestKey)` uniquely identifies a successful creation intent, even if two processes target different rooms. A partial index excludes unkeyed bookings. The stored request digest covers normalized room ID, dates and guest count, not current price or mutable reservation fields. A replay returns the current resource, including later edits or cancellation. Failed transactions consume no key. The UI reuses a key for same-form retries while mounted when browser UUID generation is available.

**Why keep the overlap check?** Legacy bookings may have no claims. Searching and writing therefore check both representations. An edit acquires new nights before pruning obsolete ones; cancellation changes status and releases the claims in the same transaction. Room prices come from MongoDB; edits recalculate at the current price. A booking uses up to 365 claim documents, trading write cost for a simple constraint. Occupancy cleanup and lazy completion occur during booking reads. The summary computes effective completion independently.

**Crash recovery.** An uncommitted transaction is invisible. After process death the database can retain conflicting locks until transaction expiry; clients may receive 503 and should retry with the original key and backoff. Recovery is not instant. A standalone server cannot roll back multiple documents. Its original owner-token lock deliberately does not expire; stealing a timed-out lock could re-admit a paused writer. Stop all writers, back up and reconcile confirmed stays against claims before any manual repair. Never delete locks or claims on a timer. Existing stale locks block writes even after changing topology.

## Catalog cache

```mermaid
flowchart TD
    Request --> D{Dated search or reservation?}
    D -->|Yes| Mongo[(MongoDB)]
    D -->|Catalog GET| R{Redis ready?}
    R -->|No| Mongo
    R -->|Yes| K[Read generation and normalized key]
    K -->|Hit| Response
    K -->|Miss| Mongo
    K -->|Error| Mongo
    Mongo -->|Catalog miss only| Fill[Set original generation key, TTL 30 s]
    Fill --> Response
    Mongo -->|Live read or write| Response
    Admin[Committed room mutation] --> Rotate[Replace generation with fresh UUID]
```

[`catalogCache.js`](src/services/catalogCache.js) stores public room metadata only. One generation per database invalidates all list variants and details without scanning Redis. An old in-flight read cannot refill a newer generation. Redis errors bypass caching, offline queueing is disabled and commands have a 100 ms timeout. An unavailable Redis instance, failed invalidation, direct database edit or crash between commit and invalidation can leave **metadata** stale until TTL expiry. A cold cache or many unique filters can cost more than MongoDB alone. There is no stampede lock. Redis never determines available inventory, booking ownership, final price or whether to accept a reservation.

## Operations

- Preserve the unique room-number, email and room-night indexes. Mongoose initialization creates new indexes; it does not remove existing ones. On a pre-existing DB, review the old `user_1` after validating the replacement `{user:1,checkIn:-1,_id:-1}` against real history queries. Do not run destructive index synchronization as part of startup.
- Readiness pings MongoDB. Redis is optional. Pino logs server-generated request IDs, HTTP method, matched route pattern, status and duration, not raw URLs, headers or bodies. Counters and rate limits are local to a process.
- SIGTERM/SIGINT stops acceptance, drains HTTP, closes Redis and disconnects MongoDB. A 15 s deadline prevents an indefinite hang. A single local replica member is a transaction test environment, not failover protection.
