# Scaling LOOME

LOOME runs as **stateless API servers** behind a load balancer. All shared state lives in services that are built to be shared:

```
            phones / browsers
                    │
        ┌───────────▼───────────┐
        │  web (nginx)          │  app files + load balancer
        └───────────┬───────────┘
          ┌─────────┼─────────┐
       ┌──▼──┐   ┌──▼──┐   ┌──▼──┐
       │ api │   │ api │   │ api │ ... add as many as needed
       └──┬──┘   └──┬──┘   └──┬──┘
          └─────────┼─────────┘
   ┌────────────┬───┴────────┬──────────────┐
┌──▼───────┐ ┌──▼───┐  ┌─────▼─────┐  ┌─────▼──────┐
│PostgreSQL│ │Redis │  │S3 storage │  │ worker(s)  │ emails, sweeps
└──────────┘ └──────┘  └───────────┘  └────────────┘
```

| Concern | Where it lives | Why it scales |
|---|---|---|
| Users, orders, payments | PostgreSQL | Single source of truth. Indexed for every list and filter. Connection pool size per server is configurable |
| Sessions | PostgreSQL (hashed refresh tokens) + signed 15-min access tokens | Any API server can authenticate any request, so no sticky sessions are needed |
| Rate limits | Redis | Counters are shared, so limits hold across all servers |
| Catalog cache | Redis | Product lists, product pages, designers and categories are cached for 60 s. Any write by a seller, admin, order or payment invalidates all of it at once on every server |
| Background work | Redis queue (BullMQ) + worker processes | Emails and scheduled tasks never slow down a request. Failed jobs retry with backoff. Workers scale independently |
| Live updates | Redis pub/sub + server-sent events | Each API server holds its own users' open streams. An event published on any server reaches every server, which forwards it to the right browser. Streams close every 10 min so expired sessions cannot keep listening |
| Files | S3-compatible bucket (AWS S3, Cloudflare R2, MinIO) | The bucket stays private. Public images are served via `/files` with long cache headers, so a CDN can sit in front |

Without `REDIS_URL` (development), everything falls back to in-process behaviour: an in-memory cache, local rate limits, and jobs that run inline. That is only correct for a single process.

## Process roles

The same image runs as either kind of process, chosen by `PROCESS_ROLE`:

- `api`: serves HTTP. Run as many as you need.
- `worker`: runs background jobs and recurring tasks (settlement eligibility every 15 min, expiring unpaid checkouts every 5 min). Recurring tasks are registered idempotently, so running several workers is safe.
- `all`: both, for local development.

Shutdown is graceful: on `SIGTERM` a server stops accepting new requests, finishes the ones in flight (up to 20 s), then closes its database and Redis connections.

## Running the stack

```bash
cp .env.production.example .env.production   # fill in the secrets
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
# open http://localhost:8080

# more API servers or workers, no downtime:
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --scale api=6 --scale worker=2
```

nginx re-resolves the `api` service name every 10 seconds, so new replicas start receiving traffic without a restart.

The same images run on Kubernetes, ECS, Fly.io, Railway or Render. Point `DATABASE_URL`, `REDIS_URL` and the `S3_*` settings at managed services, and route the load balancer's health checks to `/api/ready`.

## Monitoring

| Endpoint | Use |
|---|---|
| `GET /api/live` | Liveness: the process is running |
| `GET /api/ready` | Readiness: database and Redis reachable (returns 503 otherwise) |
| `GET /metrics` | Prometheus metrics (request latency by route, cache hits and misses, job outcomes, Node.js runtime). Requires `Authorization: Bearer $METRICS_TOKEN` |

`loome_live_streams` shows how many live-update streams each server holds.

Every response carries an `X-Request-Id` header, which also appears on every log line for that request, so one request can be traced across the load balancer and API logs.

## Load test results

Measured on 21 Dec 2026 in the development container: **4 CPU cores shared by everything** (nginx, the API servers, a worker, PostgreSQL, Redis, file storage and the load generator itself). The run used 64 concurrent connections for 20 s, mixing product lists, filtered searches, product pages, designer pages and categories through nginx (`loadtest/browse.mjs`). The data was the fictional demo set. These figures show relative gains; they are not a capacity promise for production hardware.

| Setup | Requests/s | Median latency | 99th percentile | Failed requests |
|---|---|---|---|---|
| 1 API server, no cache | 332 | 207 ms | 267 ms | 0 |
| 3 API servers, no cache | 415 | 144 ms | 340 ms | 0 |
| 1 API server, Redis cache | 2,302 | 27 ms | 43 ms | 0 |
| 3 API servers, Redis cache | 4,552 | 15 ms | 54 ms | 0 |
| 3 API servers + cache, one server killed mid-test | 3,570 | 16 ms | 67 ms | **0** |

What the numbers show:
- **Without the cache, the database is the bottleneck.** Tripling the API servers only added about 25%, because all of them wait on the same PostgreSQL, which shares the same 4 cores.
- **The shared cache gives about 14× the throughput** with 3 servers, and keeps median latency under 20 ms.
- **Losing a server mid-load caused no failed requests.** nginx retried those requests on the remaining servers.

Run it yourself against any stack:

```bash
cd loadtest && npm install
BASE=http://localhost:8080 CONN=64 DUR=20 node browse.mjs
```

The API limits each client IP to 300 requests per minute by default, so a load test from one machine needs `RATE_LIMIT_API_PER_MIN` raised on the API servers.

### Live updates across servers

Same container, 3 API servers behind nginx, 21 Dec 2026. One customer opened 6 live streams; nginx spread them 2 per server. A seller then sent a chat message that one server handled.

| Check | Result |
|---|---|
| Streams that received the message | 6 of 6 (all three servers) |
| Time from send to delivery | 23 to 24 ms |
| Browser check: seller's open chat showed a customer's new photo message, no refresh | 225 ms |
| One API server stopped while holding open streams | Exited in 1.6 s; browsers reconnect to the others |

## Growing further

1. **Database:**
   - Use managed PostgreSQL.
   - Put PgBouncer in front (keep *servers × `DATABASE_POOL_SIZE`* under the database's connection limit).
   - Add read replicas for analytics and admin reports.
2. **CDN:** put Cloudflare or CloudFront in front of nginx. `/assets/*` and `/files/*` are already marked as long-lived and immutable.
3. **Search:** product search uses trigram indexes in PostgreSQL. Beyond hundreds of thousands of products, move search to OpenSearch or Meilisearch.
4. **Payments:** Razorpay webhooks are verified and idempotent, so any API server can receive them.
5. **Real-time chat:** done with server-sent events and Redis pub/sub. Every server receives every event today, which is fine for thousands of open streams; past that, switch to one Redis channel per user.
