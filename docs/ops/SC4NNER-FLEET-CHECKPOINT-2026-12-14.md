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
## Successor continuation — 2026-12-14 11:08 UTC — PostgreSQL compatibility audit — NO-GO LIVE

### Production blocker recheck

The latest paired Drive record (Checkpoint 30 and Addendum 30A, modified 09:50 UTC) documents two cache-bypass public-origin passes returning HTTP 503 for all five canonical URLs: `/`, `/api/health`, `/api/release`, `/api/session`, `/api/labels`. This is newer evidence than the earlier environment-level curl exit 6 / HTTP 000 attempts. `/api/release` remains unavailable, so deployed runtime SHA is UNKNOWN. No authenticated read-only Coolify/VPS1 session or root-cause evidence is available; do not guess that the outage is caused by SQLite, the bridge token, the proxy or a missing volume.

### Independent source-level PostgreSQL compatibility work

- Added `docs/ops/SC4NNER-POSTGRESQL-ADAPTER-COMPATIBILITY-2026-12-14.md` on this existing documentation-only PR #14 branch. It inventories the current worker SQL and six tables, maps SQLite epoch-millisecond columns to PostgreSQL BIGINT, preserves payload/timestamp text semantics, defines the required D1-compatible adapter result and transaction contract, identifies synchronous SQLite-only `/api/release` and shutdown paths, and specifies isolated PostgreSQL CI/data-parity/rollback gates.
- Source baseline re-read: main `f52abb719392a34568a09dc55dc0dfc76d02db73`; worker blob `a2570fafe77b242cefe03a2b9db1b382ac71f5ea`; server/app blob `af6881dffc0fe0bb09a657f63eae6622f09fbbf1`; server.mjs blob `ee1730decd11d0f3923b70856ac76381defcddc8`; package blob `09d373e77132a4729242381b558357fb425d2878`; CI workflow blob `e91f3a25a385c0d693f54c4c3f7586de71719dda`; SQLite migration journal blob `d3f15ceed26ea80eb7fa9b346821e358461fc4c5`.
- New source finding: `/api/release` bypasses the D1 adapter and synchronously queries the raw SQLite handle; a PostgreSQL implementation must move this to the async adapter. The current app also synchronously opens/closes SQLite, so PG initialization and pool shutdown must be async.
- New source finding: label creation checks `COUNT(*)` and inserts in separate operations; concurrent requests can exceed the 200-label limit. PostgreSQL will not fix this automatically. Treat as a separate invariant decision and add a concurrent test if the cap must be hard.
- Current CI has no PostgreSQL service; the Docker smoke test currently starts with no database URL. A PG implementation needs an isolated synthetic Postgres service and PostgreSQL-backed health/release smoke test.
- This was documentation/source analysis only. No PostgreSQL driver, adapter, migration, production data access or application code was added.

### Exact-head CI and GitHub state

- Existing pre-audit branch head `88eb4c61064391cf92166618bdf3670bab1b8857` passed run `49271554836`, 2/2 jobs, including `npm ci`, `npm run typecheck`, `npm run build`, `npm test`, Docker build and startup/health.
- New documentation commit `99f508c36452e49778da1c2a71c16944c7f3d42d` passed exact-head run `49272124060`, 2/2 jobs; both the types/build/tests and Docker startup/health jobs completed SUCCESS.
- PR #14 remains OPEN / DRAFT / unmerged. The existing PR scope remains documentation-only. PR #9/#10/#11 remain open/unmerged; #12 remains closed/unmerged VALIDATION ONLY. Owner merge order remains #9 → #11 → #10.
- Board #105 remains CLOSED at 2,500 comments; no public board claim/comment or bypass was attempted. No overlapping #23 artwork/scanner candidate or #25 synthetic parity candidate was recreated.

### Remaining blockers

1. **Production:** owner/operator must provide authenticated, redacted, strictly read-only Coolify evidence for the 503 root cause, resource/image/runtime SHA, container health/logs, proxy route, `/app/data` volume and rollback target.
2. **Database:** Matt must decide and separately authorize a data-preserving SQLite → PostgreSQL implementation and migration plan before any production DB or volume operation.
3. **Application:** after a complete local checkout and owner-approved source scope, implement strict QR raster/Base64 validation, align the 4,500,000 / 650,000 body limits, add auth/tenancy regressions, and resolve the 200-label concurrency invariant.
4. **Acceptance:** after authorized recovery, prove public release SHA, TAKATAK bridge, two-account isolation/persistence, physical scanner, print/BAT and GS1 evidence.

No purchase, email, external message, logout, reset, secret access, DNS/configuration change, production DB read/write, merge, deployment, restart or physical-device test. **NO-GO LIVE remains.**

## Successor checkpoint 32 — 2026-12-14 12:35 UTC — PNG/JPEG decoder compatibility review — NO-GO LIVE

### Fresh production-origin check

A fresh cache-bypass read-only fetch at approximately 12:16 UTC returned HTTP 503 for all five canonical public URLs:
- `/`
- `/api/health`
- `/api/release`
- `/api/session`
- `/api/labels`

This is current external evidence, not the local container's DNS error. Because `/api/release` is 503, the deployed runtime SHA remains UNKNOWN. Separate local curl probes returned exit 6 / could not resolve host; that is only an environment-level resolution failure, not proof of public DNS failure. Root cause remains undiagnosed without authenticated, strictly read-only Coolify/VPS1 operator evidence.

### Independent issue #15 decoder selection review

- Issue #15 remains OPEN with no comments. Global board foodhubca#105 remains CLOSED at 2,500 comments; no CLAIM/comment or bypass was attempted.
- Existing standalone artwork candidate remains 9/9 and is not a full raster decoder. Existing 31A/31B and the separately prepared bounded-request-text prototype remain unintegrated; this pass does not duplicate or claim their integration.
- New source/package review in `docs/ops/SC4NNER-AUTH-QR-SECURITY-TEST-PREP-2026-12-14.md` section 11 recommends evaluating exact pins `@jimp/pngjs@2.3.0` and `@jimp/jpeg-js@2.3.0` for a Node + Worker-compatible proof-of-concept. Both expose browser ESM exports and require Node >=22; the existing SC4NNER build uses esbuild `platform: "browser"` for the shared worker bundle.
- PNG caveats: `readHeader` before decode and enforce the pixel cap; `decode(..., {checkCRC:true})` decompresses pixels, but its documented behavior tolerates missing IEND, trailing bytes and bad zlib checksum, so retain the strict pre-validator. Reject compressed ancillary metadata chunks or impose an aggregate metadata budget because per-chunk inflation caps are not a total-file cap.
- JPEG caveats: use strict decoding (`tolerantDecoding:false`, bounded resolution/memory); retain explicit EOI prevalidation because the decoder accepts missing EOI even with `allowTruncated:false`. Preserve the package's multi-license notices.
- This is a source/package compatibility recommendation only. No dependency installed, package-lock changed, application code integrated, local npm check run or decoder behavior certified.

### GitHub exact-head CI and coordination

- Worklog active-claim commit `733501bad6a556649f0eff144bc0d3f884a28713`: exact-head run `49286122289`, 2/2 SUCCESS.
- Security prep decoder-review commit `53ec528f4e85ae9a9fd99d2f629b010aa91fdba9`: exact-head run `49286493491`, 2/2 SUCCESS. Both types/build/tests and Docker startup/health jobs passed. This validates the documentation branch only, not the new decoder integration.
- PR #14 remains OPEN / DRAFT / unmerged; it is still a documentation-only branch. Main remains `f52abb719392a34568a09dc55dc0dfc76d02db73`.
- Current environment has no repository checkout (`/` working directory, `/mnt/data` empty), npm cache is empty, and `git ls-remote` cannot resolve github.com. The repository's AGENTS instructions require `npm run typecheck`, `npm run build`, and `npm test` before a source push; those checks cannot be run locally here. No application source push is made.

### Exact remaining blockers

1. **P0 production:** authenticated, redacted, strictly read-only Coolify/VPS1 operator evidence is required to diagnose 503, identify current resource/image/runtime SHA, inspect container/proxy/logs, confirm persistent `/app/data` and backup/rollback target.
2. **P1 code integration:** complete checkout plus dependencies and local npm checks are required before integrating the decoder pair and bounded UTF-8 request reader; then exact-head CI must exercise both Node and Worker bundles with malformed-image/API-bypass fixtures.
3. **P1 PostgreSQL:** no production DB/volume access or migration without the separately authorized, data-preserving PostgreSQL implementation and rollback plan.
4. **P2 acceptance:** after authorized recovery, public SHA/health, TAKATAK bridge, two-account persistence/isolation, physical scanner, printer ICC/dieline/BAT and GS1 evidence remain outstanding.
5. **Governance:** repository AGENTS says only Matt merges to main and Coolify deployment is owner-only. Continuing independent research does not override those controls.

No purchase, logout, reset, email, external message, secret access, production DB/volume access, DNS/configuration change, restart, merge, deployment or physical-device test. FINAL STATUS: NO-GO LIVE; 100% production verification is not established.


## Successor continuation — 2026-12-14 — cross-origin 503 and repository reconciliation

### Fresh public checks (cache bypass)

Direct read-only fetches with `ttl=0` returned HTTP 503 on every requested URL:

| Origin | Paths | Result |
|---|---|---|
| Canonical SC4NNER `https://sc4nner.takatak.ca` | `/`, `/api/health`, `/api/release`, `/api/session`, `/api/labels` | 5/5 HTTP 503 |
| Historical provisional SC4NNER origin `https://wrvtkwi27yopptbhidsbm3jn.31.220.96.134.sslip.io` | `/`, `/api/health`, `/api/release` | 3/3 HTTP 503 |
| TAKATAK V1 `https://takatak.ca` | `/`, `/api/health`, `/api/ready`, `/api/health/ready` | 4/4 HTTP 503 |

All 12 direct requests returned `target_http_error`, status 503. No application JSON or `/api/release` payload was available, so the SC4NNER and V1 runtime SHAs remain UNKNOWN. The same symptom across three origins is consistent with a shared hosting/proxy/upstream failure, but it does not identify the cause. Do not infer a container, database, DNS, proxy or bridge root cause without operator logs and current Coolify state.

### Fresh GitHub state and exact-head CI

- SC4NNER `main`: `f52abb719392a34568a09dc55dc0dfc76d02db73`; exact push run `46075562704`, both jobs SUCCESS.
- PR #9: OPEN/unmerged, head `256033b66815b6db6e7761723996bf695ca12b63`; run `49013977201`, 2/2 SUCCESS.
- PR #10: OPEN/unmerged, head `9f49898744c3a8b9ac372ec68b1b0e015f4f09bc`; run `49236864559`, 2/2 SUCCESS.
- PR #11: OPEN/unmerged, head `2fac2c61a46018212d4a46ad894154936c166406`, still stacked on #9's earlier base `06551fcbf2194fc58673bb35c857f76b9f07d0f0`; run `48459711761`, 2/2 SUCCESS. Compare confirms #9 is one documentation-only commit ahead of that base (three docs files); do not retarget or rebase before owner integration.
- PR #12: CLOSED, unmerged, VALIDATION ONLY; run `49102033157`, 2/2 SUCCESS.
- PR #14: OPEN/DRAFT/unmerged. Documentation-only successor commits now update `WORKLOG.md`, clarify the source-parity rule in `AGENTS.md`, record exact source divergence in `docs/ORIGINE.md`, and add the current PR #10 security-diff review to this security prep. The subsequent fleet-checkpoint commit advances PR #14 to head `cfe9b6d809e6e74859324a52fe3c4ecff34e0bc0`; exact-head run `49298594869` completed with both jobs SUCCESS (types/build/tests and Docker image/startup health). The earlier head `96fba907bd9493dd028cc05612a6d1400d5e1936` also had run `49287214319`, 2/2 SUCCESS.

### PR #10 security/auth delta

PR #10's current diff is seven files. Its `index.html` update changes only sign-up help text from mobile/SMS to email code or Google; its `worker.mjs` update changes a comment only. The PR does not alter authentication/session logic, tenant isolation, QR artwork validation or request-body limits. Its live-origin statements in `DEPLOY.md` describe historical Dec 9 observations, not current proof. The #9 → #11 → #10 owner integration order remains unchanged.

### Source-governance correction

A fresh exact-file comparison confirms the source trees diverged: SC4NNER/V1 `label-config.ts` are 622/314 lines and `validation.ts` are 91/93 lines; both pairs have different Git blob SHAs. The PR #14 branch now clarifies in `AGENTS.md` that this is historical source lineage, not current parity, and records the exact blob comparison in `docs/ORIGINE.md`. No TAKATAK V1 file was changed.

### Execution and coordination boundary

The active container has Node 22.16.0, npm 10.9.2 and Git 2.47.3, but no repository checkout (`/` is the working directory and `/mnt/data` is empty). `git ls-remote https://github.com/takatakca/SC4NNER.git` still fails with DNS resolution error. Therefore no application code, dependencies, package lock, local npm typecheck/build/test or source patch was changed. The commits on PR #14 are documentation-only. The preceding head `cfe9b6d809e6e74859324a52fe3c4ecff34e0bc0` passed exact-head run `49298594869` (2/2 SUCCESS); this latest fleet-note commit creates a new head whose exact-head CI must be checked before closure.

The global board `foodhubca#105` remains CLOSED at 2,500 comments. Its latest SC4NNER status is PAUSED; no active claim was found there. Other Chat threads are not independently visible. No board bypass or comment was attempted. Coolify/VPS1 authenticated read-only inspection remains unavailable; no restart, deployment, merge, DNS/configuration change, secret access, production DB/volume access or physical-device test occurred.

**Disposition: NO-GO LIVE.** The production 503 is freshly confirmed across SC4NNER canonical, SC4NNER provisional and TAKATAK V1 origins. Root cause and runtime SHAs remain unknown. Owner-only Coolify inspection, PostgreSQL decision/migration approval, and physical scanner/printer acceptance remain outstanding.


The latest issue #13 comment `7700479539` records a separate local-only request-envelope rehearsal (21/21 Node cases). This pass did not recreate or integrate that candidate; it remained distinct from the public-origin, PR-diff and source-governance work recorded here.


## Successor checkpoint — 2026-12-14 14:02:05.490 UTC — fresh production and CI verification

- Canonical production GETs with cache bypass: `/`, `/api/health`, `/api/release`, `/api/session`, `/api/labels` returned HTTP 503 (5/5). No release JSON or deployed SHA is available. The root cause is unknown; no inference about container, proxy, database or bridge is made without the owner's authenticated read-only Coolify/VPS1 evidence.
- Exact CI: main push `46075562704` SUCCESS; #9 `49013977201`, #10 `49236864559`, #11 `48459711761`, #12 `49102033157` SUCCESS; PR #14 current head `cd04460595f8150c3e3113688bab4dc86660d6b8`, run `49299192659`, 2/2 jobs SUCCESS. #12 remains closed/unmerged VALIDATION ONLY; #14 remains OPEN/DRAFT/unmerged and documentation-only.
- Current main source confirms issue #15: server-side image data URLs are regex/length checked rather than decoded; Worker POST checks 650,000 after buffering `req.text()` and counts UTF-16 code units; Node adapter accepts 4,500,000 bytes and remains SQLite-backed via `node:sqlite`. Exact source blobs and excerpts are recorded in `SC4NNER-AUTH-QR-SECURITY-TEST-PREP-2026-12-14.md`.
- Environment: no repository checkout, empty `/mnt/data`, and `git ls-remote` fails DNS for github.com. Mandatory local npm checks cannot be run; no application-code push is permitted by AGENTS without them. No production, DB, secret, DNS, restart, merge or deployment action occurred.
- Global board foodhubca#105 is closed at 2,500 comments; latest SC4NNER claim is PAUSED. No bypass or duplicate claim was attempted.

Decision remains NO-GO LIVE. Next owner dependency: authenticated redacted read-only Coolify/VPS1 evidence plus explicit PostgreSQL migration/rollback approval. Next agent code step after checkout is restored: integrate the strict raster decoder and bounded UTF-8 body reader for issue #15, run all three required npm checks, then exact-head CI. Owner-only PR #9 → #11 → #10 integration and physical scanner/printer/BAT acceptance remain outstanding.


## Recovery observed — 2026-12-14 14:06:35.290 UTC — supersedes the earlier 503 checkpoint

Three consecutive cache-bypass public fetch passes in this continuation now return the same endpoint outcomes:

| URL | Observed result | Evidence |
|---|---:|---|
| `/` | 200 | SC4NNER studio HTML is returned. |
| `/api/health` | 200 | `{"ok":true,"database":"ready"}` |
| `/api/release` | 200 | `{"name":"SC4NNER","commit":"f52abb719392a34568a09dc55dc0dfc76d02db73","account":"configured","linkedAccounts":4,"takatak":"ready"}` |
| `/api/session` | 200 | `{"signedIn":false,"username":null,"email":null,"via":null,"role":null}` |
| `/api/labels` | 401 | Expected unauthenticated response; no session was supplied. |

This supersedes the preceding same-session 5/5 HTTP 503 observation. The app is reachable now and the public health/release/session endpoints respond. The release SHA exactly matches current `main` (`f52abb719392a34568a09dc55dc0dfc76d02db73`), with the TAKATAK bridge reporting ready and four linked accounts. The homepage still shows the older SMS signup copy, consistent with PR #10 not being deployed.

Limit: the three passes were closely spaced, not separated over the required ten-minute window. Do not claim sustained recovery until a further three-pass series spanning at least ten minutes succeeds. The 503 root cause is unknown; no Coolify/runtime diagnosis is inferred. No login, label creation, data write, persistence-after-redeploy, two-account isolation, scanner or print test was attempted. The health payload says database ready but does not identify the engine; current main source remains SQLite-backed, so the PostgreSQL production requirement is still unmet.

Disposition update: public service recovery is OBSERVED, but production is not 100% certified. Outstanding gates remain: ten-minute stability, owner-only Coolify read-only evidence, PostgreSQL decision/migration/backup/restore/rollback, Matt-only #9 → #11 → #10 integration, two-account/persistence proof and physical scanner/printer/BAT acceptance.
