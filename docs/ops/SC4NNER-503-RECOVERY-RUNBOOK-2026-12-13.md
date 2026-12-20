# SC4NNER — 503 recovery and production-readiness runbook

Created 2026-12-13 · Updated 2026-12-20 (Montréal)
Scope: SC4NNER only. Prepared from current GitHub source and paired Drive checkpoints.
Status: implementation-ready operator procedure; NOT an executed repair, deployment, migration, or production certification.

## Availability check · 20 December 2026

**Production acceptance remains on hold.** All 15 responses matched their expected HTTP status over ten minutes. The public runtime reports `f52abb719392a34568a09dc55dc0dfc76d02db73`. [The comparison with main](https://github.com/takatakca/SC4NNER/compare/f52abb719392a34568a09dc55dc0dfc76d02db73...d9dea9e3d7ea6cdd0d35ade70d6cb523d3d77764) places it two commits behind `d9dea9e3d7ea6cdd0d35ade70d6cb523d3d77764`.

Anonymous GETs to [sc4nner.takatak.ca](https://sc4nner.takatak.ca/) used no cookies and requested cache revalidation. Each cell shows HTTP status and elapsed milliseconds. Times are request starts in UTC.

| UTC | / | /api/health | /api/release | /api/session | /api/labels |
|---|---:|---:|---:|---:|---:|
| 15:19:33 | 200 · 3168 | 200 · 3110 | 200 · 3117 | 200 · 3136 | 401 · 3146 |
| 15:24:33 | 200 · 3015 | 200 · 2888 | 200 · 2889 | 200 · 2934 | 401 · 2970 |
| 15:29:33 | 200 · 2774 | 200 · 2731 | 200 · 2713 | 200 · 2735 | 401 · 2737 |

The homepage title identified SC4NNER. Health reported `ok:true` and `database:ready`. Release reported the revision above, account configured and TAKATAK ready. The session was signed out and the labels endpoint correctly refused anonymous access. This sample cannot establish uninterrupted uptime or explain the previous 503.

**Next owner check.** Compare the intended release with the running image digest and revision for each replica and its route. The Node server reads `SOURCE_COMMIT` from the environment. A matching release response alone cannot attest the image or the database engine. Preserve the volume and obtain isolated restore evidence before any approved change. If a 503 recurs, record the path and UTC time and follow Stage 1.

## Historical incident · 13 December 2026

**NO-GO for production acceptance while the public origin returns 503 or the live runtime cannot be identified.** The paired checkpoint at 2026-12-13 18:57 EST recorded HTTP 503 on the canonical origin and provisional origin. The 22:17 Drive audit repeats that observation and records that Coolify was not available in an authenticated read-only browser context. The checkpoint does not identify the root cause.

Do not infer that the 503 is caused by a missing TAKATAK token. The current source has distinct failure paths:
- The Node process opens the SQLite database during app initialization; startup can fail before the HTTP listener is available.
- GET /api/health checks DB reads and returns 503 when the DB query fails.
- The reverse proxy can also return 503 if the container is stopped, unhealthy, unreachable, or the deployment target is unavailable.
- Missing TAKATAK bridge variables are reported by /api/release as takatak: not_configured; they are not, by themselves, evidence of the root cause of a host-wide 503.

A second release gate is unresolved: current implementation and Docker image use SQLite at /app/data/sc4nner.db, while the owner-level deployment requirement calls for PostgreSQL on Coolify. Do not perform a production redeploy or call the project final until the database target and migration/rollback strategy are explicitly approved and implemented. Preserve all existing label data.

## Evidence reviewed on 13 December

- AGENTS.md: “Only the owner (Matt) merges to main.” It also states: “A green build is not a deployment; a deployment is not a print test.”
- DEPLOY.md: agents have no independent Coolify access; app is documented on vps1, branch main, with persistent storage sc4nner-data mounted at /app/data. This is historical documentation, not current Coolify readback.
- server/app.mjs: opens node:sqlite via DatabaseSync, applies SQL migrations from drizzle/, and uses SC4NNER_DB_PATH or the configured default.
- server.mjs: creates the app before calling listen; therefore a synchronous DB initialization error can prevent the listener from starting.
- Dockerfile: Node 22 Alpine, build-time typecheck/build/tests, runtime SC4NNER_DB_PATH=/app/data/sc4nner.db, non-root node user, and Docker healthcheck against /api/health.
- worker.mjs: /api/health executes DB reads; database failure yields HTTP 503. In server/app.mjs, /api/release reports commit, linked account count and bridge readiness.
- docs/TAKATAK_V1_BRIDGE.md: identity remains TAKATAK V1; SC4NNER stores its own label/session data and the inventory bridge is read-only.
- src/label-config.ts: label models contain uploaded images and free-canvas geometry; saved user content must be retained during any storage migration.
- package.json: Node >=22.13; scripts are npm run typecheck, npm run build, npm test.
- tests/studio.test.mjs: scanner test is simulated jsdom input, not physical scanner certification.
- Drive checkpoint 2026-12-13 18:57: reports 503 on canonical origin, provisional origin and TAKATAK origin for paths probed; no authenticated Coolify tab was available.
- Drive audit 2026-12-13 22:17: records main at f52abb719392a34568a09dc55dc0dfc76d02db73, PRs #9/#10/#11 open, #12 closed unmerged VALIDATION ONLY, and same production 503 / Coolify inspection blocker.
- GitHub issue #13 records scanner-test scope and explicitly says no hardware defect has yet been reproduced.

## Stage 0 — freeze and capture

1. Keep code integration separate from incident diagnosis. Do not merge PR #12; it is a closed, unmerged validation-only candidate.
2. Do not change DNS, secrets, environment variables, storage mounts, database files, or production deployment settings until the owner has inspected the current Coolify resource.
3. Capture current UTC timestamp, public origin, exact HTTP status, response headers, response body (redacting cookies/tokens), and request ID if present.
4. Record current deployed image/release identifier and last known-good release before any action.
5. Preserve the SQLite volume and take a verified backup before any storage, image, or database change. A backup is not verified until restored to an isolated test environment and expected label count/sample records can be read.

## Stage 1 — owner-operated Coolify inspection (read-only first)

In the authenticated Coolify session opened by the owner, inspect the existing SC4NNER production resource on vps1. Record, without exposing secret values:
- resource name and server;
- repository URL, branch, build pack and Dockerfile path;
- latest deployed commit/image digest and deployment state;
- auto-deploy setting;
- healthcheck result and container restart count;
- volume name, mount target and attachment to active container;
- presence/absence of required environment-variable NAMES only;
- latest deploy/build/runtime logs and timestamps;
- rollback target availability.

Do not paste environment values, tokens, cookies, database contents or customer labels into GitHub/Drive. Exact names expected by current source are documented in DEPLOY.md, .env.example and docs/TAKATAK_V1_BRIDGE.md.

### Diagnostic decision tree

A. **No running container / repeated restart**
- Inspect the first startup exception, not only the final proxy 503.
- If log points to DB open, filesystem permissions, migration SQL, or missing /app/data, stop and preserve the volume.
- If log points to image build/startup, compare image digest and SOURCE_COMMIT with last known-good release.
- Do not delete/recreate the resource or volume.

B. **Container running but Docker healthcheck failing**
- Inspect /api/health from inside the container or Coolify service terminal using an owner-operated read-only command.
- Current healthcheck is wget -qO- http://127.0.0.1:3000/api/health.
- If response is {"ok":false,"database":"unavailable"}, investigate SQLite open/read failures and mount permissions; do not change TAKATAK bridge values as a speculative fix.
- If local health is healthy but public origin is 503, inspect Traefik/router/domain/upstream target mapping; do not change DNS without explicit owner decision.

C. **Container and healthcheck healthy, but public origin 503**
- Verify route targets correct active service and internal port 3000.
- Check whether previous deployment is still being routed or active deployment is unhealthy.
- Confirm canonical host is present in service domain configuration.
- Keep provisional sslip host disabled for writes; remove it only after owner verifies no legitimate traffic/dependency remains.

D. **Health healthy; /api/release shows bridge not configured**
- Compare only presence of documented variable names with .env.example and docs/TAKATAK_V1_BRIDGE.md.
- Required current-side names are TAKATAK_SC4NNER_LAUNCH_URL, TAKATAK_SC4NNER_EXCHANGE_URL, and TAKATAK_SC4NNER_SERVICE_TOKEN. Never record values.
- Validate URL shape and service-to-service reachability using approved health/contract tests. Do not reveal or rotate token during this pass.
- Missing bridge configuration is a separate acceptance failure, not an explanation for a proxy-wide 503 without corroborating logs.

## Stage 2 — database architecture gate (must be resolved before production redeploy)

Current checked source is SQLite-backed:
- server/app.mjs imports DatabaseSync from node:sqlite.
- server.mjs defaults to ./data/sc4nner.db.
- Dockerfile sets SC4NNER_DB_PATH=/app/data/sc4nner.db and declares VOLUME /app/data.
- DEPLOY.md documents named persistent volume sc4nner-data.

This conflicts with the deployment requirement to use PostgreSQL on Coolify. Do not silently accept SQLite as production-compliant and do not simply replace the DB driver without a migration plan.

Required implementation sequence once approved:
1. Inventory every table and migration in drizzle/; map primary keys, foreign keys, unique constraints, indexes, timestamps, JSON payloads and session expiry semantics.
2. Determine actual production SQLite file and confirm its volume mount. Make a consistent backup while app is quiesced or using a database-safe backup procedure.
3. Restore backup to an isolated environment and compare table counts, migration ledger, label records, linked accounts and active sessions.
4. Implement PostgreSQL adapter and schema/migration set preserving current API contracts and transaction semantics. Use parameterized queries; do not interpolate user values.
5. Add integration tests against a real PostgreSQL service in CI. SQLite tests may remain for fast unit coverage but cannot substitute for PostgreSQL integration.
6. Implement one-time data migration with deterministic ID preservation, JSON payload fidelity, timezone handling and idempotent rerun protection.
7. Verify row counts and canonical hashes for exported payloads without placing customer content in logs.
8. Keep old SQLite volume intact and read-only until PostgreSQL restore and application acceptance tests pass. Define rollback to previous image/database pair, not just previous image.
9. Only then schedule owner-approved deployment. Never attach a fresh empty volume over existing data.

Acceptance: PostgreSQL is actual production database; migration and restore are repeatable; all existing labels and linked-account associations are preserved; health and release endpoints report healthy; rollback has been exercised in isolation.

## Stage 3 — recovery verification

Run the following GET checks after owner-approved recovery/deploy. Record UTC timestamp, HTTP status, response and release SHA for each:
- /
- /api/health
- /api/release
- /api/session (unauthenticated should report signed-out state, not a server error)
- /api/labels (unauthenticated 401 is expected; do not treat it as outage)

Expected:
- Homepage returns 200 and SC4NNER studio loads.
- /api/health returns 200 with {"ok":true,"database":"ready"}.
- /api/release returns 200 and reports exact deployed SHA; takatak is ready; account is configured when linked accounts exist.
- /api/session returns 200 with signedIn:false when no session cookie is supplied.
- /api/labels returns 401 without a session. This is expected access control, not a production outage.
- Repeat public checks at least three times over a 10-minute window; all should pass. This is an operational stability gate, not a substitute for ongoing monitoring.

## Stage 4 — PR integration gate (separate from incident recovery)

The December 12 merge plan is historical. Do not replay those merges during incident recovery.

- [#9](https://github.com/takatakca/SC4NNER/pull/9) entered main on December 16 at 20:59 UTC as `917c5b8`. [#10](https://github.com/takatakca/SC4NNER/pull/10) entered main as `d9dea9e`.
- [#11](https://github.com/takatakca/SC4NNER/pull/11) merged at 21:32 UTC on December 16 into `taktak/connaissances-nutritif`, after #9 had entered main. Its merge commit `3e4e16b` is outside the ancestry of the main revision above. Before claiming print support, Matt should compare the PDF implementation and label-engine tests with #11 and review any missing work separately.
- #12 is closed and unmerged, for validation only. #16 remains a separate draft. Only Matt merges to main.

## Stage 5 — scanner and label acceptance

Existing scanner path compares typed/scanner input against selected product SKU or GTIN. Current test coverage is simulated; it is not physical scan certification.

Required matrix:
- valid SKU exact and case-variant;
- valid UPC-A / EAN-13 including valid checksum;
- GTIN with leading zero normalization;
- empty, whitespace-only, truncated, overlong and nonnumeric GTIN;
- checksum-invalid code;
- valid code for a different product;
- wrong SKU;
- duplicate scan and rapid input burst;
- CR, LF and CRLF suffixes;
- optional prefix/suffix control characters;
- focus loss and focus restoration;
- scan while changing selected product;
- unsupported GS1/FNC1/control character behavior;
- screen-reader announcement and stale-success clearing.

Expected: positive cases match only selected product; negative/ambiguous cases never retain a stale success; scanner input never saves a label or changes inventory; no code is silently normalized if that could change its meaning. Record actual scanner model/interface, symbology, print size, substrate, jar curvature, orientation, distance, lighting and repeated outcomes. Use only test identifiers explicitly approved and not assigned to a real customer/product.

## Stage 6 — print production gate

PR #11's own text says CMYK mode is generic DeviceCMYK without ICC profile or bleed and cut path is rectangular. It is not printer-certified.

Before commercial print:
- owner supplies actual printer/manufacturer and exact template/dieline;
- obtain printer's ICC profile, bleed, trim, safe-area, spot-colour and resolution requirements;
- export one representative label and matching cut path;
- verify PDF page size, TrimBox/BleedBox, SVG dimensions, cut-path alignment, font embedding, image resolution, transparency and barcode quiet zones;
- print a 100% scale proof and approve a physical BAT;
- verify barcode scan on printed stock and finished container.

Do not invent printer settings, dimensions, ICC profile or regulatory values.

## Remaining-work table

| Priority | Work | Dependency | Acceptance |
|---|---|---|---|
| P0 | Establish cause of historical 503 in Coolify/runtime | Owner opens authenticated Coolify; logs and service view | Cause evidenced; container and route healthy |
| P0 | Resolve SQLite vs PostgreSQL production requirement | Owner confirms target; migration design and backup | PostgreSQL active; data parity and rollback proven |
| P0 | Preserve and verify existing label data | Current volume identified; safe backup | Restore rehearsal and count/hash parity |
| P1 | Reconcile public runtime with the intended revision | P0 runtime recovery | Homepage/health/release stable; exact SHA visible |
| P1 | Validate TAKATAK bridge and account isolation | Runtime healthy; both sides deployed | Two distinct identities isolated; logout/relogin works |
| P1 | Review #11 against main | Matt reviews print scope | PDF and cut-path behavior verified on intended revision |
| P1 | Scanner input matrix and hardware test | App available; approved test codes/device | All positive/negative cases pass; no stale success |
| P2 | Print vendor profile and dieline | Printer identified by owner | Approved ICC, bleed, cut path, BAT |
| P2 | Production observability and recovery drill | Stable production runtime | Alerting, backup/restore and rollback evidence |

## Risk register

| Risk | Severity | Signal | Mitigation / stop condition |
|---|---|---|---|
| Public outage persists | Critical | 503 on root/health/release | No-go; owner diagnoses runtime/proxy before release |
| Data loss from missing/replaced volume | Critical | /app/data not mounted or new empty DB | Freeze; backup/restore verification; never overwrite volume |
| SQLite violates PostgreSQL requirement | Critical | Current source imports node:sqlite | PostgreSQL migration gate before production acceptance |
| Incorrect root-cause assumption | High | Bridge variable issue mistaken for host outage | Use logs and endpoint-specific diagnosis |
| Account data leakage | High | Two identities see same label set | Verify ownership predicates with separate accounts |
| Stale scanner success | High | Previous success remains after invalid scan | Clear result before each parse; negative matrix |
| Barcode normalization corrupts value | High | Silent stripping of controls/check digit | Explicit policy and tests; reject ambiguous values |
| Print output rejected by vendor | High | Generic CMYK/no ICC/no bleed | Vendor spec + proof + BAT |
| Unapproved merge/deploy | High | Automatic deploy on main | Matt-only merge and deployment approval |
| CI mistaken for production | High | Green run without release SHA | Verify live /api/release and public endpoints |

## Operator evidence template

Record one block per check; never paste secrets or customer data.

    SC4NNER production recovery check
    Timestamp UTC:
    Operator:
    Resource/server:
    Deployment/image identifier:
    Git SHA:
    Endpoint:
    HTTP status:
    Response summary (redacted):
    Container state:
    Healthcheck:
    Database engine:
    Persistent volume name + mount target:
    Relevant log event/time:
    Action taken (read-only / owner-approved):
    Result:
    Next blocker:

## Closure checklist

- [ ] Root cause of 503 evidenced, not guessed.
- [ ] Current Coolify resource, service and runtime SHA confirmed by owner.
- [ ] Existing data volume and backup identified.
- [ ] Backup restored in isolation and parity verified.
- [ ] PostgreSQL requirement resolved and production engine verified.
- [ ] Canonical homepage, health, release and session checks pass repeatedly.
- [ ] TAKATAK bridge readiness and two-account isolation verified.
- [ ] Matt reviewed any remaining print integration work from #11.
- [ ] Scanner matrix automated and physical scanner test documented.
- [ ] Printer-specific profile/dieline and physical BAT approved.
- [ ] Rollback and restore drill completed.
- [ ] Final report separates source completion, deployed completion and physical acceptance.

**No completion claim is authorized by this runbook alone.** It is an implementation and operations handoff pending owner-only access, approval and real evidence.
