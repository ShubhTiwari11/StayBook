# Using the StayBook API

The [route table](../README.md#api-reference) covers public, guest and administrator endpoints. All examples below use an isolated local service with a populated catalog. Requires Bash, curl, Node and jq.

```bash
base=http://127.0.0.1:5050/api
creds=$(node -e "const {randomUUID}=require('node:crypto');console.log(JSON.stringify({name:'Test Guest',email:randomUUID()+'@example.com',password:randomUUID()}))")
curl -fsS "$base/auth/register" -H 'Content-Type: application/json' -d "$creds" >/dev/null
token=$(curl -fsS "$base/auth/login" -H 'Content-Type: application/json' -d "$creds" | jq -er '.data.token')
start=$(node -p 'new Date(Date.now()+30*86400000).toISOString().slice(0,10)')
end=$(node -p 'new Date(Date.now()+32*86400000).toISOString().slice(0,10)')
room=$(curl -fsS "$base/rooms/available?guests=1&checkIn=$start&checkOut=$end&limit=1" | jq -er '.data[0]._id')
key=$(node -p 'crypto.randomUUID()')
payload=$(jq -nc --arg room "$room" --arg checkIn "$start" --arg checkOut "$end" '{room:$room,checkIn:$checkIn,checkOut:$checkOut,guests:1}')
reserve() {
  curl -fsS "$base/bookings" -H "Authorization: Bearer $token" \
    -H "Idempotency-Key: $key" -H 'Content-Type: application/json' -d "$payload" | jq -er '.data._id'
}
booking=$(reserve)
test "$booking" = "$(reserve)" && echo 'Same booking ID'
curl -fsS -X PATCH "$base/bookings/$booking/cancel" -H "Authorization: Bearer $token" | jq '.data.status'
unset creds token
```

- Public registration always creates a guest. Login returns an HS256 Bearer token. Each protected request resolves the current user and role. Guests can read, change and cancel their own bookings. Changing price, role or owner through a booking payload is unsupported.
- `checkIn` and `checkOut` must be real `YYYY-MM-DD` calendar dates, with checkout exclusive, no past check-in for new stays and at most 365 nights. Timezone-bearing timestamps are rejected. `guests` must fit the current room.
- Dated search accepts `room` for one ID or `page`/`limit` for ordered results. Limits are 1–100. Omitting pagination keeps the original complete-result contract. A search is advisory; another guest can win before submission.
- `Idempotency-Key` accepts 1–128 ASCII letters, digits or `._:-`. Use a new UUID per intent and keep it through network failures and 503 retries. Success and replay both return `201` and `data._id`; a different payload with a previously successful key returns `409`. Keys are user-scoped and retained with bookings. A new key is needed to rebook after cancellation.
- JSON errors contain `success:false`, `message`, and optionally `errors`. Malformed JSON: 400; bad token: 401; forbidden: 403; missing: 404; conflict: 409; validation: 422; throttling: 429; transient database contention: 503. Date conflicts can include `errors[0].nextAvailable`. Include the `X-Request-Id` response header when reporting a problem.
- Login and registration share 30 requests per IP per 15 minutes. Booking mutations share 60 per authenticated user per minute per process. `GET /api/cache-stats` is admin-only. `GET /api/ready` requires MongoDB, not Redis.
