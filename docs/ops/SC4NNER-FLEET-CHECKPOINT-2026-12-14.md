# SC4NNER — Fleet checkpoint 2026-12-14

**Decision: NO-GO LIVE.** This note records the current independent pass. It is read-only with respect to production.

## Repository and pull-request state

- SC4NNER main: `f52abb719392a34568a09dc55dc0dfc76d02db73`.
- TAKATAK V1 main: `d807861abd15748d081d37f6f33cae568382ae65`.
- PR #9: OPEN, not merged; head `256033b66815b6db6e7761723996bf695ca12b63`.
- PR #10: OPEN, not merged; head `9f49898744c3a8b9ac372ec68b1b0e015f4f09bc`.
- PR #11: OPEN, not merged; head `2fac2c61a46018212d4a46ad894154936c166406`, based on its stacked predecessor `06551fcbf2194fc58673bb35c857f76b9f07d0f0`.
- PR #12: CLOSED, not merged, VALIDATION ONLY.
- PR #14: OPEN, DRAFT, not merged. This pass keeps its scope documentation-only.
- Owner-only integration order remains #9 → #11 → #10. No merge or deployment was performed.

## Exact-head CI reviewed

| Ref | Run | Result |
|---|---:|---|
| SC4NNER main | 46075562704 | SUCCESS, 2/2 jobs |
| PR #9 | 49013977201 | SUCCESS, 2/2 jobs |
| PR #10 | 49236864559 | SUCCESS, 2/2 jobs |
| PR #11 | 48459711761 | SUCCESS, 2/2 jobs |
| PR #14 preceding documentation head | 49252307028 | SUCCESS, 2/2 jobs |

The jobs cover npm ci, typecheck, build, tests, Docker build and container startup/health. CI success is not proof of production deployment, runtime SHA, database architecture, identity isolation or physical print acceptance. The current PR #14 head will receive its own exact-head CI after this documentation-only checkpoint.

## Fresh public-origin probe — 2026-12-14 09:12 UTC

Five direct GET attempts were made against `https://sc4nner.takatak.ca`:

| Path | Result |
|---|---|
| `/` | curl exit 6, HTTP 000 |
| `/api/health` | curl exit 6, HTTP 000 |
| `/api/release` | curl exit 6, HTTP 000 |
| `/api/session` | curl exit 6, HTTP 000 |
| `/api/labels` | curl exit 6, HTTP 000 |

The error was “Could not resolve host” from this execution environment. The Web reader also could not open the five URLs. These results establish no HTTP response and do not prove public NXDOMAIN, public DNS failure or a new 503. The last HTTP 503 record in the Drive history is the earlier 00:32 HNE checkpoint; it remains historical. No current HTTP status, TLS/certificate, application title or runtime SHA is certified.

The connected Browser tool also reported that access requires the originating browser context. No authenticated Coolify/VPS1 session was available. Therefore container state, proxy route, logs, persistent volume, secrets-presence checklist and rollback target remain owner-only evidence.

## Database and data preservation

Current checked SC4NNER source remains SQLite-backed:
- `server/app.mjs` imports `node:sqlite` / `DatabaseSync`.
- `server.mjs` / Docker runtime use `/app/data/sc4nner.db`.
- The production requirement is PostgreSQL on Coolify.

No production DB was accessed. No PostgreSQL migration, production backup, restore or rollback was performed. The synthetic SQLite/WAL backup rehearsal 16/16 from checkpoint 18 and the synthetic parity candidate 28/28 from checkpoint 25 are not PostgreSQL integration or production restore proof. Owner must first identify the actual volume and decide the data-preserving migration approach; then run real PostgreSQL integration, repeatable isolated restore/parity, and image+database rollback proof before any production change.

## Repository source divergence

Read-only comparison found:
- SC4NNER `src/label-config.ts`: 622 lines; V1 `src/lib/inventory/label-config.ts`: 314 lines.
- SC4NNER `src/validation.ts`: 91 lines; V1 `src/lib/inventory/validation.ts`: 93 lines, with different check-digit logic/messages.
- Existing `docs/ORIGINE.md` records the functional divergence from 2026-11-14 and 2026-11-27. The general statement in `AGENTS.md` that the engines are the same must not be treated as proof of current file parity.
- No TAKATAK V1 file was changed. Do not mirror changes blindly; require explicit owner direction and tests for both apps.

## Independent security findings still open

1. SC4NNER QR/artwork server validation uses a PNG/JPEG data-URL regex and length bound; the source-equivalent local reproduction accepted HTML disguised as PNG, misplaced Base64 padding and all-padding Base64. Strict decode, real raster signature, decoded-byte limit and approved dimension/pixel bounds remain unimplemented.
2. Request-size limits conflict: Node adapter 4,500,000 bytes versus worker POST 650,000; multiple valid 300 KB artwork uploads can pass Node and fail at worker. No code fix was pushed.
3. Authentication/tenant source tests cover V1 exchange, state, sessions, origin, owner scoping and A/B isolation; additional replay/cookie/workspace spoof/inventory cases remain a prepared matrix, not a new executed application suite.

## Remaining release gates

1. Owner/operator: authenticated, strictly read-only Coolify receipt for resource, image/digest/SHA, container/health/logs, proxy mapping, volume `/app/data`, required variable names/presence and rollback target. No secret values.
2. Owner: explicit decision and authorization for SQLite → PostgreSQL migration, consistent backup, isolated restore/parity, real PostgreSQL CI and rollback.
3. After approved source work: strict QR image validation and aligned request-body limits; exact-head CI and security regressions.
4. After authorized runtime recovery: verify canonical public health/release SHA, TAKATAK bridge readiness, two authorized identities, label save/reload/persistence and cross-account isolation.
5. Separately: real scanner with printed code and finished jar; printer-specified ICC, dieline, bleed/spot-color and signed BAT; GS1 certificate confirmation for Miel Aïssa.

## Safety record

No merge, deployment, restart, DNS change, secret access, production DB read/write, migration, reset, logout, email, external message, purchase or disconnect. `inntime.ca` was not accessed. NO-GO LIVE remains.
