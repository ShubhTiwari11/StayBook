# Production deployment and rollback checklist

**Decision boundary:** approval to merge is separate from approval to deploy. This checklist is for an operator; none of the production steps have been run. The rehearsal used `main` at `0c7e745` and synthetic local databases. Confirm the actual production version independently.

## Before merge

- [ ] Confirm the exact reviewed feature SHA has a green `Verify StayBook` workflow and no new base changes. Recheck the comparison if `main` moved.
- [ ] **Turn off Render auto-deploy for `main` before merging** unless a production rollout is separately approved. Check deploy hooks, preview environments and any other integrations. Do not create a preview pointing at the production database.
- [ ] Record the current Render deploy ID, commit, build/start settings, Node version, environment variable names and secret-manager references. Do not paste secret values into tickets or logs.

## Before any production write

- [ ] Confirm backup/export availability for the Atlas tier. Take a consistent backup and demonstrate restore to a separate database. Record recovery point, rollback owner and allowed downtime. If a tested restore is unavailable, stop.
- [ ] Rehearse on a restricted staging copy or synthetic equivalent using the same Atlas tier and network policy. Confirm replica-set or supported transaction topology, primary reads, transaction privileges, index creation, quota/headroom and Render egress allowlisting. `hello` and `/api/ready` alone do **not** prove a transaction can commit. Verify creation, keyed replay, overlap rejection, cancellation and rebooking **in staging**.
- [ ] Confirm the existing Atlas URI names the intended application database, uses TLS and primary reads; preserve the existing secret and signing expiration. Do not use Compose's `staytest`, direct loopback options, or a destructive seed command in production.
- [ ] Review existing records and indexes read-only. Check room numbers and emails for duplicate keys, confirmed intervals for overlaps, references to missing rooms/users, stranded `writeLock` values, nonnumeric `inventoryRevision`, partial night coverage and claims referencing missing, cancelled or different stays. Legacy bookings with no claims still block via overlap checks. Investigate any inconsistency before rollout. Never expire or delete claims by age alone.
- [ ] Inspect `bookings`, `rooms`, `users` and `roomoccupancies` with `getIndexes()` on the confirmed database. Preserve unique email, room number and `(room,date)` constraints. Check for existing `requestKey` strings duplicated per user or incompatible index options. The new partial unique index ignores records lacking a string key. New revision and digest fields are additive. No data reset, collection replacement or bulk backfill is required for clean legacy data.
- [ ] Allow time for startup index builds. Verify `user_1_requestKey_1` is unique with the string partial filter, the `(user,checkIn desc,_id desc)` history index and both partial search indexes exist. Keep `user_1` through the rollback window. Do not run `syncIndexes()` or remove unknown indexes automatically.

## Approved rollout only

- [ ] Use the existing single Render **Node** service, Node 24, repository root. Build: `npm ci && npm ci --prefix client --include=dev && npm run build --prefix client`. Start: `npm start`. Set `NODE_ENV=production`, preserve `MONGO_URI`, `JWT_SECRET` (at least 32 characters), `JWT_EXPIRES_IN`; let Render assign `PORT`. Use `/api/ready` for readiness, `/api/live` for process liveness. `/api/health` remains available.
- [ ] Start with `REDIS_URL` absent or blank. If enabling later, use a dedicated logical DB, TLS where required, and bounded memory. Verify hits and misses via admin `GET /api/cache-stats`. Check that a room edit invalidates list/detail metadata in staging. Dated searches and reservations never depend on Redis.
- [ ] Arrange a maintenance window and pause mutations externally. Drain in-flight work and avoid serving writes from both releases. Old instances ignore idempotency keys, do not rotate Redis generations and can return new internal fields. Confirm no abandoned locks before cutover. If write isolation cannot be guaranteed, postpone.
- [ ] Deploy only the approved SHA manually. Confirm successful startup and indexes, `GET /api/ready` returns 200 with `status: UP`, SPA/deep links and static assets work, anonymous protected reads return 401, and a normal authorized read works. Use read-only production smoke checks; do not run the load harness, test collection, initializer or reset on production.
- [ ] Resume writes after these checks. Compare 5xx/503, 409/429 patterns, P95, booking success, lock contention, Atlas connections/storage and cache failures against pre-release behavior. Review request IDs without capturing tokens or bodies. Monitor at least through the next UTC checkout boundary.

## Rollback / stop conditions

- [ ] Immediately pause writes on a confirmed double booking, missing claims, data exposure, repeated startup/readiness failures or sustained database errors. Preserve logs, timelines and a fresh consistent backup. If only cache behavior is affected, disable `REDIS_URL`, restart the same build, and confirm uncached reads before considering an application rollback.
- [ ] Prefer a forward fix once keyed bookings exist. **Do not blindly restore the old public API.** In the local rollback rehearsal `0c7e745` read new bookings and rejected overlaps but also returned `requestKey` and `requestHash` digests to authorized readers. It ignores idempotency keys and can expose `inventoryRevision`. These are not raw credentials. Require a compatibility build that hides internal fields and preserves replay semantics, or keep affected routes offline until resolved.
- [ ] If reverting before new writes, restore the recorded Render deploy and its original environment and health path (`/api/health` on the old build). Drain all candidate workers first. Keep Redis disabled. Preserve new fields and indexes. Application rollback does not undo database writes.
- [ ] If new writes occurred, reconcile every affected reservation and claim against the latest database while mutations remain paused. Account for retries after lost acknowledgements. Never restore an earlier snapshot over newer reservations without a tested reconciliation plan, explicit data-loss approval and a retained current backup.
- [ ] Recheck readiness, SPA, authentication, representative legacy and current bookings, overlapping dates in staging, and counts of orphan claims and locks. Reopen only after the owner signs off. Record the resulting SHA, deployment time, incident findings and any follow-up before re-enabling automation.
