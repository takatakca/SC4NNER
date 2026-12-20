# SC4NNER — PostgreSQL adapter compatibility audit

**Date:** 2026-12-14  
**Scope:** documentation-only source audit of the current `main` branch.  
**Decision:** PostgreSQL implementation is not present in `main`; this note is a design and migration contract, not an implementation, database migration, or production certification.

## 1. Verified source baseline

Current `main` at review: `f52abb719392a34568a09dc55dc0dfc76d02db73`.

Source blobs read directly from GitHub:

| File | Blob SHA | Finding |
|---|---|---|
| `server/app.mjs` | `af6881dffc0fe0bb09a657f63eae6622f09fbbf1` | Opens `node:sqlite` synchronously; applies SQLite migrations; wraps it in a D1-shaped adapter. |
| `server.mjs` | `ee1730decd11d0f3923b70856ac76381defcddc8` | Starts app with `SC4NNER_DB_PATH` / `./data/sc4nner.db`. |
| `worker.mjs` | `a2570fafe77b242cefe03a2b9db1b382ac71f5ea` | Uses the D1-style query surface and positional `?` placeholders. |
| `package.json` | `09d373e77132a4729242381b558357fb425d2878` | Runtime dependencies contain `pdf-lib`; no PostgreSQL driver. |
| `.github/workflows/ci.yml` | `e91f3a25a385c0d693f54c4c3f7586de71719dda` | CI has Node checks and a SQLite-backed Docker smoke test; no PostgreSQL service. |
| `tests/server.test.mjs` | `216013c4dcbade7547a5f609dd37a10fdd4efec9` | HTTP integration tests seed sessions directly through `node:sqlite`. |
| `drizzle/meta/_journal.json` | `d3f15ceed26ea80eb7fa9b346821e358461fc4c5` | Journal explicitly declares `dialect: sqlite`. |

The SQLite path is configured as `/app/data/sc4nner.db` in the Docker runtime. No production database, volume, backup or customer data was accessed during this audit.

## 2. Current table inventory and PostgreSQL type mapping

The SQLite migrations create the following tables. The `_migrations` registry is created by `openDatabase()` rather than by the numbered SQL files.

| Table | Current columns | PostgreSQL target type / preservation rule |
|---|---|---|
| `labels` | `id TEXT PK`, `owner TEXT`, `title TEXT`, `payload TEXT`, `version INTEGER DEFAULT 1`, `updated_at TEXT` | Keep text columns as `TEXT`; keep `payload` as the exact serialized JSON text, not `JSONB`; `version` remains `INTEGER`. |
| `sessions` | `token TEXT PK`, `owner TEXT`, `expires INTEGER`, later nullable `display_name TEXT` | `expires` must be `BIGINT`: the application stores `Date.now()` epoch milliseconds, which exceed signed 32-bit `INTEGER`. Keep token hashes and active sessions unchanged. |
| `login_limits` | `owner TEXT PK`, `count INTEGER`, `until_at INTEGER` | `until_at` must be `BIGINT` if it stores epoch milliseconds; confirm observed source/data semantics before conversion. `count` remains `INTEGER`. |
| `settings` | `key TEXT PK`, `value TEXT` | Keep both columns as `TEXT`; preserve empty strings and all stored values. |
| `linked_accounts` | `master_identity_id TEXT PK`, `email TEXT`, nullable `display_name TEXT`, `product_code TEXT DEFAULT 'sc4nner'`, `entitlement TEXT DEFAULT 'sc4nner_free'`, `created_at TEXT`, `updated_at TEXT` | Keep text columns and defaults exactly. Do not create a second identity directory or infer foreign keys. |
| `_migrations` | `name TEXT PK`, `applied_at TEXT` | Preserve every applied migration name and timestamp. Use a PostgreSQL-specific migration runner/manifest; do not treat the SQLite journal as PostgreSQL metadata. |

### Type and data rules

- SQLite `INTEGER` is signed 64-bit. PostgreSQL `INTEGER` is signed 32-bit. In particular, `sessions.expires` and `login_limits.until_at` cannot be copied to PostgreSQL `INTEGER` without overflow.
- Keep `labels.payload` as `TEXT` for the first migration. Converting to `JSONB` can normalize key order/formatting and would not preserve the exact source bytes used by current JSON parsing and parity checks.
- Keep ISO timestamp strings (`updated_at`, `created_at`, `applied_at`) as `TEXT` for an exact, reversible first cutover. The application currently writes `Date.prototype.toISOString()`; do not silently change serialization or ordering semantics during database migration.
- Preserve `NULL` separately from empty string, defaults, Unicode, payload bytes, token hashes, integer epoch values and all rows in all six tables.
- The current schema has no declared foreign keys. Do not add cascades or identity constraints during a parity migration: `owner` may be a deployment workspace or a TAKATAK V1 identity, and the local link table is not a complete identity authority.

## 3. SQL inventory and portability

The current worker issues these database operations:

| Purpose | SQL behavior |
|---|---|
| Health | `SELECT ... LIMIT 1` on `labels` and `sessions`. |
| Provisioning | Read `linked_accounts`; then `INSERT ... ON CONFLICT (...) DO UPDATE`. |
| Session resolution | Select by token and `expires > Date.now()`. |
| Callback batch | Delete expired sessions; insert the new session; optionally upsert `linked_accounts`. |
| Logout | Delete by token and owner. |
| Label listing | Owner-scoped select, ordered by ISO `updated_at`, limit 200. |
| Optimistic update | Increment `version` only when id, owner and prior version all match; uses affected-row count to return conflict. |
| Label creation | Count owner labels, enforce the 200 limit, insert, then re-read the saved row. |

The SQL features used by the worker are portable with a small adapter: `SELECT`, `INSERT`, `UPDATE`, `DELETE`, `LIMIT`, `ORDER BY`, `COUNT(*)`, and PostgreSQL-compatible `ON CONFLICT ... DO UPDATE` / `excluded.column`. The worker uses `?` positional placeholders; PostgreSQL requires `$1`, `$2`, etc.

Do not use a blind global regex to translate placeholders. The adapter must replace only parameter markers outside quoted strings, quoted identifiers, comments and dollar-quoted text, or the SQL should be converted explicitly with tests. All values remain bound parameters; never interpolate request data into SQL.

One test helper in `tests/server.test.mjs` uses SQLite-only `INSERT OR REPLACE` to seed a fixture. That is test setup, not a worker query; it must not be copied into the PostgreSQL adapter.

## 4. Required D1-compatible PostgreSQL adapter contract

The Node server currently exposes a D1-shaped surface over SQLite. A PostgreSQL adapter must preserve the exact subset used by `worker.mjs`:

| Current call | Required PostgreSQL behavior |
|---|---|
| `DB.prepare(sql)` | Return an immutable query wrapper. |
| `.bind(...values)` | Preserve order; map `undefined` to `null`, matching current Node adapter semantics. |
| `.first()` | Return the first row or `null`. |
| `.all()` | Return `{ results: rows }`. |
| `.run()` | Return `{ meta: { changes: rowCount } }`; in particular, optimistic label update must detect zero affected rows. |
| `DB.batch(statements)` | Acquire one client; execute statements sequentially inside one explicit transaction; commit all or roll back all; always release the client. |

Further requirements:

1. Use a bounded `pg.Pool` (or an equivalently maintained PostgreSQL driver), with connection settings supplied through owner-managed environment configuration. No DSN, password, token or secret belongs in source or logs.
2. Keep the Cloudflare D1 path unchanged. The PostgreSQL adapter is for the Node/Coolify runtime only.
3. PostgreSQL `COUNT(*)` is returned as `int8` by node-postgres and commonly arrives as a string. Normalize or explicitly test the conversion used by the 200-label cap and `/api/release` account count.
4. Preserve `rowCount` semantics for `UPDATE`, `INSERT` and `DELETE`. Do not infer changes from returned row arrays.
5. Keep callback cleanup + session insert + optional account upsert atomic, matching current `DB.batch()` behavior.
6. Configure connection timeout, pool shutdown and error handling; do not carry SQLite `PRAGMA journal_mode=WAL` or `busy_timeout` into PostgreSQL.

## 5. Server integration changes required before PostgreSQL can run

The current server wrapper contains SQLite-specific access outside the D1-shaped adapter:

- `createApp()` synchronously calls `openDatabase(path)`; PostgreSQL connection and migrations are asynchronous. Initialize the pool and migrations with top-level `await` before listening, or inject a fully initialized adapter into `createApp()`.
- `/api/release` currently calls synchronous `db.prepare(...).get()` directly on the SQLite handle. Route this count through the async adapter (for example `await workerEnv.DB.prepare(...).first()`) so release reporting uses the same database abstraction.
- `close()` currently calls synchronous `db.close()`. The PostgreSQL shutdown path must await the server close and then `pool.end()` (or the driver's equivalent).
- Do not silently fall back to a fresh SQLite file when the PostgreSQL URL is absent or the connection fails. A production runtime configured for PostgreSQL must fail closed and report unhealthy, not create an empty database that looks ready.
- Keep local SQLite fixtures only as an explicitly selected test adapter if needed; make the production database engine explicit.

## 6. CI and test plan before implementation is accepted

Current `.github/workflows/ci.yml` has no PostgreSQL service. The Docker smoke test starts the image with no database URL because current production code is SQLite-backed. A PostgreSQL implementation is not testable by the existing CI unchanged.

Required isolated CI work, after owner approval of the architecture:

1. Add an ephemeral PostgreSQL service matching the owner-approved production major version, with synthetic credentials and an isolated database. Never point CI at Coolify or production.
2. Run `npm ci`, `npm run typecheck`, `npm run build`, and `npm test` against both the existing SQLite test adapter (if retained) and the PostgreSQL adapter.
3. Add adapter contract tests for placeholder binding, `undefined → NULL`, first/all/run result shapes, row counts, upsert, rollback on a middle-statement failure and client release.
4. Add PostgreSQL integration tests for epoch milliseconds above 32-bit range, active/expired sessions, owner A/B label isolation, optimistic version conflict, account upsert and payload/Unicode/NULL preservation.
5. Add migration tests from a synthetic SQLite source containing all six tables, including empty tables, nulls, empty strings, Unicode payloads, active/expired sessions and 64-bit times. Verify table counts and deterministic keyed row digests after import and after a second isolated restore.
6. Make the Docker smoke job connect to the ephemeral PostgreSQL service and assert `/api/health` plus `/api/release`; a successful container start without a live database is not an acceptable PostgreSQL smoke test.
7. Keep a separate test for the existing Cloudflare/D1 adapter so the shared worker remains compatible.

### Additional existing concurrency risk

Label creation currently performs `SELECT count(*)` and then `INSERT` as separate operations. Two simultaneous requests can both observe 199 labels and both insert, exceeding the stated 200-label limit. PostgreSQL does not fix this race by itself. Decide whether the 200 cap is a hard invariant; if it is, add a serialized/atomic write design and a concurrent integration test. Do not change product behavior as part of a database-only migration without approval.

## 7. Data-preserving migration and rollback contract

This section is a future operator plan, not an authorization to run it.

1. Owner/operator identifies the actual Coolify resource, current runtime SHA, database engine, attached `/app/data` volume and backup/rollback target in authenticated read-only mode.
2. Owner separately approves the migration design and maintenance window. Do not infer approval from the PostgreSQL requirement alone.
3. Use SQLite Online Backup API or an approved quiescent snapshot. Never copy only `sc4nner.db` while WAL is active; include the migration registry and verify backup integrity.
4. Import only into an isolated PostgreSQL database using explicit table/column lists. Preserve all six tables and exact data semantics.
5. Run the existing synthetic parity candidate plus a real PostgreSQL-backed parity check on the approved isolated source/target. Compare counts and deterministic keyed digests; do not log customer payloads or secrets.
6. If any row, type, count, timestamp, nullability, payload byte or migration-registry value differs, stop; do not cut over.
7. At an owner-approved cutover, retain the original SQLite volume intact and read-only. The rollback pair must be the prior application image plus its matching SQLite volume/database state. Do not delete or repurpose the original volume.
8. Only after separate owner approval may production writes be frozen, migration run, runtime switched or rollback executed.

## 8. Exact blockers and current status

- **Production outage:** the latest Drive checkpoint 30 records two cache-bypass public-origin checks returning HTTP 503 for all five canonical paths; `/api/release` is unavailable, so the served runtime SHA is UNKNOWN. Root cause is not diagnosed because authenticated read-only Coolify/VPS1 access is unavailable.
- **PostgreSQL:** current `main` remains SQLite-backed; owner decision and separate authorization are required before production migration or cutover.
- **Application fixes:** strict QR raster/Base64 validation, aligned 4,500,000 / 650,000 request-body limits, and the additional auth/tenancy regressions remain unimplemented.
- **Physical acceptance:** scanner, printed label/jar, printer BAT and GS1 evidence remain outstanding.
- **Coordination:** issue #105 is closed/saturated at 2,500 comments; do not attempt a bypass or another public board comment. Owner-only merge/deploy order remains #9 → #11 → #10.

No application code, production database, volume, DNS, secrets, Coolify configuration, merge or deployment was changed. No email, external message, purchase, logout or reset was performed. **This audit reduces implementation ambiguity; it does not change the NO-GO LIVE decision.**
