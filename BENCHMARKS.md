# StayBook performance report

**Scope:** loopback HTTP, synthetic data, no production traffic. Compare [original code](https://github.com/ShubhTiwari11/StayBook/tree/0c7e745) with [the revised implementation and harness](https://github.com/ShubhTiwari11/StayBook/tree/425a11a). No requests targeted Render or Atlas.

## Results at eight clients

These are the **original** measurements. See [pre-merge repeats](#pre-merge-repeats) for variation, especially on dated search.

Milliseconds unless noted. Each arrow compares the original application with the revised application **without Redis**. The revised path includes the full set of changes, not just an index toggle.

| Endpoint | Mean | P50 | P95 | P99 | Successful requests/s |
|---|---:|---:|---:|---:|---:|
| Filtered catalog | 6.399 → 3.355 | 5.591 → 3.117 | 13.612 → 5.084 | 18.235 → 6.238 | 1,239 → 2,371 |
| Room detail | 1.763 → 1.802 | 1.615 → 1.605 | 3.264 → 3.302 | 3.683 → 3.773 | 4,507 → 4,412 |
| Dated search | 19.674 → 17.681 | 19.442 → 17.501 | 25.855 → 20.946 | 30.546 → 24.990 | 403 → 449 |
| Booking creation | 34.951 → 12.123 | 31.751 → 11.890 | 60.701 → 15.762 | 61.937 → 18.455 | 225 → 639 |

At **one client**, mean listing latency went from 2.200 to 0.804 ms; detail 0.376 to 0.356 ms; dated search 8.562 to 4.622 ms; booking 28.581 to 8.021 ms. [All 24 configurations](bench/results.csv) include both concurrency levels, total measured seconds, percentiles, throughput changes, cache counters, errors and database timings. No measured request failed: 6,120 baseline + 6,120 revised + 3,600 cold + 3,600 warm = **19,440**. These are short observations, not service-level guarantees.

**Interpretation.** At eight clients, listing P95 fell 62.7%, search P95 fell 19.0% and booking throughput rose 184.0%. Booking creation now groups multiple writes into one transaction rather than acknowledging each lock, claim, save and unlock separately. This is a plausible contributor, not an isolated causal measurement. The two versions use the same replica set. Results depend on local journaling and acknowledgement costs. Booking throughput uses different rooms, not 639 successful writes per second to a single room. Separate correctness tests exercise contention.

## Redis: cost of a miss versus benefit of reuse

Eight clients, same revised API. Cold means previously unseen **Redis keys**, not cold disk or MongoDB pages. Warm means the same keys have just been requested. Hit percentages are controlled scenarios, not estimates of real user behavior.

| Read | Mode | Mean | P95 | P99 | Requests/s | Hits / lookups | MongoDB commands/request |
|---|---|---:|---:|---:|---:|---:|---:|
| Catalog | Disabled | 3.355 | 5.084 | 6.238 | 2,371 | — | 2 |
| Catalog | Cold | 3.595 | 5.358 | 6.436 | 2,201 | 0/900 | 2 |
| Catalog | Warm | 1.344 | 2.559 | 2.941 | 5,865 | 900/900 | 0 |
| Detail | Disabled | 1.802 | 3.302 | 3.773 | 4,412 | — | 1 |
| Detail | Cold | 1.822 | 3.049 | 3.545 | 4,347 | 0/900 | 1 |
| Detail | Warm | 1.030 | 2.390 | 4.437 | 7,699 | 900/900 | 0 |

Warm catalog P95 was 49.7% below revised uncached P95. Uncached detail performance barely changed, cold misses cost extra on average, and warm detail P99 worsened. At one client, cold detail averaged 0.471 ms versus 0.356 ms without Redis. Redis is optional; enable it for repeated catalog traffic, track hit ratio and tails, and measure again at real network latency. Availability and bookings are never cached.

## MongoDB evidence

`explain('executionStats')` snapshots from fresh datasets, before timed writes. `0 ms` means below timer resolution. Document counts describe the named **query**, not an entire HTTP response.

| Query | Documents before → after | Keys before → after | Server ms | Change |
|---|---:|---:|---:|---|
| Active double rooms ≤ 8,000 ordered by price/number, limit 10 | 3,000 → 10 | 0 → 10 | 2 → 0 | Scan + sort replaced by partial compound index |
| Distinct confirmed rooms overlapping days 13–15 | 14,590 → 0 | 0 → 1,320 | 5 → 1 | Covered distinct scan over checkout, check-in and room |
| Distinct nightly claims for days 13–15 | 0 → 0 | 1,948 → 1,948 | 1 → 1 | Existing date/room index retained |

At eight clients the summed driver command duration per search went from 19.968 to 15.411 ms. The client sums successful command durations, including `getMore`; independent calls overlap, so the sum can exceed HTTP wall time. This differs from pure server execution time. The listing count still examines matching keys. The new listing index favors typed searches; unfiltered sorting and large offsets need separate profiling.

## Method and raw evidence

- Apple M1, 8 logical CPUs, 8 GiB RAM, macOS 26.6.2, Node 26.15.0, MongoDB 9.0.9 (single local replica member, 256 MiB WiredTiger cache), Redis 7.2.12. Pool maximum 10. Native processes; CI uses Node 24 and MongoDB 8, not the measurement host.
- [Harness](bench/run.js): Node fetch and Express share a process, ephemeral loopback port, command monitoring enabled, access logs silent. Fixed-count closed-loop clients at concurrency 1 and 8, no think time. Latency includes reading and parsing JSON. Pooling uses nearest-rank percentiles, arithmetic means and total requests divided by summed elapsed seconds. Counts are completion-order observations. Timed trials last fractions of a second to several seconds; no soak test, open-loop arrival model, statistical significance or WAN claims.
- Each mode seeds 3,000 rooms (2,918 active), 200 synthetic users, 14,590 stays and 26,262 claims. Rooms rotate among three categories and prices. Search varies nine date windows with capacity, type and price filters; the original complete-result API is used for both versions. Each booking is two nights on a different active room, rotating 200 signed guests, without the optional key. Guest authentication lookup is included, login hashing is not.
- Three trials per endpoint and concurrency, each with 20 untimed requests, plus one full preload pass of 300 for warm trials. Each timed trial has 300 reads or 120 creates. The warm-up includes 20 repeated keys in warm mode. Order: baseline, revised without Redis, cold, warm. Each mode uses a fresh database/namespace. Workload order and lack of randomization can bias results.
- Raw trial files: [baseline](bench/baseline.json), [revised](bench/indexed.json), [cold](bench/cold.json), [warm](bench/warm.json). These include all measured latency samples, counters, elapsed times and query plans. The earlier short baseline at `2b9f0ff` used a single guest. It was superseded by rerunning the unmodified `0c7e745` application with the final rotating-guest harness.

## Pre-merge repeats

Compared the same `0c7e745` application with the code at `ab94e4c` using the same hardware, harness, dataset, trial counts and concurrency. Ran the original order (baseline, indexed, cold, warm) and then a second uncached comparison in reverse order (indexed, baseline). The first rerun shared the workstation with review activity. No outlier was removed. All 19,440 forward and 12,240 reverse requests passed the harness response checks. The tables below show pooled P95 in ms at eight clients. Independently recomputed means, nearest-rank percentiles and throughput from raw samples.

| Workload | Forward: main → revised | Reverse run: main → revised |
|---|---:|---:|
| Filtered listing | 9.850 → 6.400 | 7.571 → 5.846 |
| Detail | 3.751 → 3.436 | 3.493 → 3.707 |
| Dated availability | 31.923 → 40.322 | 29.426 → 23.169 |
| Booking creation | 37.367 → 23.531 | 36.121 → 18.518 |

The forward repeat measured listing P95 of 6.396 ms cold and 3.028 ms warm. The listing plan still fetched 10 instead of 3,000 documents. Overlap still fetched zero documents and scanned 1,320 keys instead of reading 14,590 documents. **Dated search showed no consistent eight-client latency gain**: the first revised forward trial alone had P95 54.53 ms versus 29.62 and 29.22 ms for the other two. Its cause was not isolated. A faster indexed component does not guarantee a faster whole endpoint. Do not quote the original 19% search improvement as a repeatable expectation.

Raw [forward](bench/review/forward) and [reverse](bench/review/reverse) trials and CSVs:

```bash
node bench/report.js review/forward/baseline review/forward/indexed review/forward/cold review/forward/warm
node bench/report.js review/reverse/baseline review/reverse/indexed
```

## Reproduce

`node bench/report.js` recalculates the checked-in CSV without starting services. To repeat on a machine with Compose v2, use free loopback ports 27941 and 16394. The runner hardcodes those addresses, requires replica set `staytest`, creates random databases and drops only its own generated database. Run from the checkout in Bash. Outputs below are local and ignored. The compose versions and hardware can change timings.

```bash
set -e
export JWT_SECRET="$(openssl rand -hex 32)"
npm ci
docker compose up -d --wait mongo redis
mkdir -p .engineering
git worktree add --detach .engineering/original 0c7e745
npm ci --prefix .engineering/original
mkdir -p .engineering/original/bench
cp bench/run.js .engineering/original/bench/
node .engineering/original/bench/run.js baseline > .engineering/baseline.json
for mode in indexed cold warm; do
  node bench/run.js "$mode" > ".engineering/$mode.json"
done
node bench/report.js ../.engineering/{baseline,indexed,cold,warm}
```

Use a fresh worktree path for a repeat run. Native reproduction instead uses `mongod --replSet staytest --wiredTigerCacheSizeGB 0.25 --bind_ip 127.0.0.1 --port 27941 --dbpath <empty-directory>` with a one-member set initiated at `127.0.0.1:27941`, and `redis-server --bind 127.0.0.1 --port 16394 --save ''`. Do not point a benchmark at an existing deployment.
