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

## Successor recheck — 2026-12-14 09:23 UTC

**Decision: NO-GO LIVE.** This successor pass re-read the latest Drive handoff (checkpoint 28 / addendum 28A), the current GitHub repository instructions, the existing PRs and issue #13. It did not restart work already completed in checkpoints 18, 23, 24, 25 or 28.

### Fresh GitHub state and exact-head CI

- `main`: `f52abb719392a34568a09dc55dc0dfc76d02db73` (unchanged).
- PR #9: OPEN, unmerged; head `256033b66815b6db6e7761723996bf695ca12b63`.
- PR #10: OPEN, unmerged; head `9f49898744c3a8b9ac372ec68b1b0e015f4f09bc`.
- PR #11: OPEN, unmerged; head `2fac2c61a46018212d4a46ad894154936c166406`, still stacked on #9 predecessor `06551fcbf2194fc58673bb35c857f76b9f07d0f0`.
- PR #12: CLOSED, unmerged, VALIDATION ONLY.
- PR #14: OPEN, DRAFT, unmerged; current head `1533d9e87ab4c32efef6ae5057a1c8b4d5e42d84`.
- Owner-only integration order remains #9 → #11 → #10. No merge, rebase, deployment or restart.

Exact commit-associated Actions runs were re-read; each has both jobs completed SUCCESS:

| Ref | Exact run | Jobs |
|---|---:|---:|
| main | 46075562704 | 2/2 SUCCESS |
| PR #9 | 49013977201 | 2/2 SUCCESS |
| PR #10 | 49236864559 | 2/2 SUCCESS |
| PR #11 | 48459711761 | 2/2 SUCCESS |
| PR #14 | 49252635708 | 2/2 SUCCESS |

For PR #14, the jobs are the Docker image/startup-health job and the types/build/tests job. This is CI evidence only, not production deployment, runtime SHA, PostgreSQL, account isolation or physical print evidence.

### Coordination / duplicate-work control

- Agent board issue #105 is CLOSED at 2,500 comments. GitHub reports commenting disabled above the limit; no attempt to post or bypass it was made. The last SC4NNER board status remains PAUSED (comment 7689044029, 05:49:47 UTC).
- The latest issue #13 comment is checkpoint 25 (comment 7690511957, 07:04:24 UTC). Existing checkpoint 23 artwork/scanner/geometry candidate and checkpoint 25 synthetic SQLite-to-PostgreSQL parity candidate remain local-only; they were not recreated, pushed or claimed as merged.
- No new branch, PR, code patch, CI rerun or public comment was created in this pass.

### Fresh public-origin attempt

A fresh direct GET was attempted for `/`, `/api/health`, `/api/release`, `/api/session` and `/api/labels` at `https://sc4nner.takatak.ca`. All five returned curl exit 6 / HTTP 000, Could not resolve host, from this execution environment. The Web reader also could not open the five URLs. These are environment-level failures before HTTP; they do not establish public DNS failure and are not a fresh HTTP 503. Current HTTP status, TLS/certificate, page content and deployed runtime SHA remain UNKNOWN. The 00:32 EST 503 observation remains historical only.

### Source / security / architecture status

- Current main still imports `node:sqlite` / `DatabaseSync` and stores `SC4NNER_DB_PATH=/app/data/sc4nner.db`; the checked package has no PostgreSQL runtime driver. The PostgreSQL-on-Coolify requirement is not implemented in current main.
- The QR/artwork server validator remains a PNG/JPEG data-URL regex plus a character limit. The previously reproduced malformed HTML-as-PNG, misplaced Base64 padding and all-padding cases remain uncorrected.
- The Node adapter limit remains 4,500,000 bytes while the worker POST guard remains 650,000. No application patch was pushed.
- Full local checkout and required `npm run typecheck`, `npm run build`, `npm test` could not be executed because this environment cannot resolve GitHub. Per `AGENTS.md`, no source push was attempted without those checks. The additional auth/tenancy matrix remains prepared, not executed as a new application suite.

### Exact remaining blockers

1. Owner/operator supplies an authenticated, redacted, strictly read-only Coolify receipt: source/branch, image digest and runtime SHA, container/health/logs, proxy route, `/app/data` volume, variable names/presence only, and rollback target.
2. Owner decides and separately authorizes a data-preserving SQLite → PostgreSQL migration, backup/restore, real PostgreSQL integration, parity and rollback plan.
3. After approved source work and a complete checkout, implement strict raster/Base64 validation and align request-byte limits; add API-bypass and auth/tenancy regressions; run all required local checks and exact-head CI.
4. After authorized recovery, prove canonical health/release SHA, TAKATAK bridge, two-account isolation and label persistence.
5. Separately obtain real scanner/printed-label/jar acceptance, printer ICC/dieline/bleed/spot-color and signed BAT, plus GS1 certificate confirmation.
6. Matt alone decides and performs #9 → #11 → #10 merge/deploy sequence.

No production DB access, migration, DNS/config change, secret access, logout, reset, purchase, email, external message, merge, deployment, restart or physical-device test was performed. `inntime.ca` was not accessed. **NO-GO LIVE remains.**