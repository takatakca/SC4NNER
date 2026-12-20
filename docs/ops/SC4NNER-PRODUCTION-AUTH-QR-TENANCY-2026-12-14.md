# SC4NNER — Production origin, repository mapping, auth/QR/tenant verification prep

Date: 2026-12-14  
Scope: read-only production-origin verification and static repository/test preparation. No test accounts created, no authentication attempted, no production data read or changed, no secrets accessed.

## 1. Live public-origin evidence

A single user-directed TinyFish browser run performed 13 direct GET navigations. Run record: https://agent.tinyfish.ai/runs/13fa52f0-0071-4e70-a8d8-099ef3692aae

| Origin / endpoint set | Exact paths checked | Result |
|---|---|---|
| Canonical SC4NNER `https://sc4nner.takatak.ca` | `/`, `/api/health`, `/api/release`, `/api/session`, `/api/labels` | 5 page-rendered Coolify 503 responses |
| Temporary SC4NNER alias `https://wrvtkwi27yopptbhidsbm3jn.31.220.96.134.sslip.io` | `/`, `/api/health`, `/api/release` | 3 page-rendered Coolify 503 responses |
| Legacy ChatGPT Sites `https://takatak-etiquettes.takatak-ca.chatgpt.site` | `/` | Login gate page; title “Log in to access”; 401 state suggested by asset name, but no DevTools status line exposed |
| TAKATAK V1 identity `https://takatak.ca` | `/`, `/api/health`, `/api/ready`, `/api/health/ready` | 4 page-rendered Coolify 503 responses |

Total: 13 requests; 12 rendered the Coolify “Site not available / 503 Service Unavailable” page, 1 rendered the legacy login gate. All hosts resolved and loaded over HTTPS; no TLS/certificate/DNS/connection error was observed. The browser page showed the 503 status in its body; this was not a DevTools status-line capture. No API returned JSON and no application endpoint was reached. No redirect to an interactive sign-in was followed.

The Coolify proxy page itself lists possible causes: domain not attached to an available resource / DNS points elsewhere, app stopped/deploying/crashed, or health check failing. This observation does not identify which cause applies.

**Live runtime SHAs remain UNKNOWN** for both SC4NNER and TAKATAK V1. No `/api/release`, release header, or other application response was available. Do not substitute GitHub main SHA for a live deployment SHA.

## 2. Repository and deployment mapping reconciled from source

| Component | Repository | Source role | GitHub main SHA read this pass |
|---|---|---|---|
| SC4NNER studio | `takatakca/SC4NNER` | Separate Node/SQLite label application | `f52abb719392a34568a09dc55dc0dfc76d02db73` |
| Master identity / dashboard | `takatakca/takatak-v1` | Identity, account, entitlement, tenant membership and inventory authority | `d807861abd15748d081d37f6f33cae568382ae65` |
| Knowledge search | `takatakca/knowledgeAI` | Optional public reference search only | Not a SC4NNER deployment |
| Legacy publication | ChatGPT Sites | Historical studio, now login-gated | Not canonical |
| Temporary host | sslip.io alias above | Historical alias to SC4NNER Coolify resource | Not a separate code repository |
| Management plane | `https://coolify.takatak.ca` | Coolify management console only | Not a public product origin |

SC4NNER `DEPLOY.md` documents the historical Coolify resource as app `sc4nner`, repository `takatakca/SC4NNER`, branch `main`, vps1, persistent volume `sc4nner-data` mounted at `/app/data`, and `SOURCE_COMMIT` supplied by Coolify. This is historical configuration evidence only; no current Coolify resource mapping was accessible.

The source code for the master bridge is in V1 main, not in a separate SC4NNER branch:
- V1 PR #291 — initial SC4NNER launch/exchange/dashboard bridge; merged 2026-11-14; merge commit `69837d2ac5c912c2bc8aa48c3369aec484621ca8`.
- V1 PR #298 — account confirmation, ProviderAccount provisioning, /api/provision and email in exchange; merged 2026-11-21; merge commit `0589700bb7569db9847a30e1ff7506a0b204b488`.
- V1 PR #397 — launch/login redirects use public origin rather than container bind host; merged 2026-11-26; merge commit `ae9e36734c0bcf8ff0fc160463984478bf7790d2`.

The current V1 main tree contains `src/app/api/experiences/sc4nner/{launch,launch/confirm,exchange,inventory,switch}`, the authorize page, access/provisioning modules and the inventory permission tests. The tail of V1 `docs/SC4NNER_BRIDGE.md` still says “Not merged, not deployed”; that status text is stale relative to the merged PRs and current main tree. SC4NNER `DEPLOY.md` also contains a historical 2026-11-13 “V1 bridge code ready, not in service” statement; the source integration was subsequently merged. This corrects repository mapping only; it does not prove V1 or SC4NNER is currently deployed.

### CI evidence (not production evidence)

- SC4NNER main exact SHA `f52abb7...`: run `46075562704`, 2/2 jobs success (Docker image/start smoke; types/build/tests).
- V1 main exact SHA `d807861...`: latest check-runs inspected on 2026-12-14 (`49227997117`, `49228003231` and companion validate/deploy/reconcile/staging jobs) concluded `skipped`; no green exact-main CI attestation established in this pass.
- SC4NNER PR #10 documentation branch current before this update: `e2143d835d6b16fe131db40936a7aebf3e85d2cd`; run `49230725814` completed success. This is documentation-branch CI only.
- SC4NNER PRs #9, #10, #11 remain open/unmerged; #14 remains open/draft; #12 remains closed/unmerged VALIDATION ONLY. Owner-only merge order #9 → #11 → #10 remains unchanged.

SC4NNER `server/app.mjs` derives the `/api/release` commit field from a valid 40-character `SOURCE_COMMIT`. Because `/api/release` returned only the Coolify proxy page, this pass cannot compare the live commit with SC4NNER main. V1 `takatak.ca` readiness/release metadata was likewise unavailable.

## 3. Authenticated-flow contract — static source review only

The SC4NNER/V1 bridge is a two-repository flow. Relevant current-main paths:
- SC4NNER: `worker.mjs`, `server/app.mjs`, `tests/server.test.mjs`, `tests/provision.test.mjs`, `tests/studio.test.mjs`.
- V1: `src/app/api/experiences/sc4nner/launch/route.ts`, `launch/confirm/route.ts`, `exchange/route.ts`, `inventory/route.ts`, `switch/route.ts`; `src/lib/experiences/sc4nner-experience-access.ts`, `sc4nner-provisioning.ts`, `sc4nner-inventory-access.ts`, `sc4nner-inventory-permissions.ts`.

Expected flow and gates from source:
1. SC4NNER `GET /auth/start` creates a 32-byte random base64url state (43 characters) and a `__Host-sc4nner_state` cookie with HttpOnly, Secure, SameSite=Lax, 600-second lifetime; redirects to V1 launch.
2. V1 `GET /api/experiences/sc4nner/launch` validates the 43-character state, requires a session, syncs profile and redirects to the authorize page. GET does not issue a launch code.
3. Authorize page shows the identified account and offers “Changer de compte”. V1 `POST /launch/confirm` checks same-origin consent POST, current session and that submitted account ID equals the displayed/current user ID; a stale account confirmation returns to authorize without issuing a code.
4. Confirmation creates a hashed, random one-time launch code with a 90-second TTL and triggers the provider-copy/provisioning call. Provider copy is keyed by (identityId, source=sc4nner); provisioning is idempotent.
5. SC4NNER callback validates code/state shape and state cookie equality, exchanges code server-to-server with the bearer service token, and validates product `sc4nner`, entitlement `sc4nner_free`, identity shape and expiry. Session lifetime is capped at 12 hours; session secret is random and only its SHA-256 digest is stored. Cookie is `__Host-label_session`, HttpOnly, Secure, SameSite=Strict.
6. V1 exchange consumes the launch code once with an atomic `usedAt IS NULL` update. Invalid, expired, used, wrong-product, wrong-entitlement or inactive-identity codes must be refused.
7. Logout deletes the session row for the matching token and owner and expires the session cookie.

## 4. QR, barcode and access-control distinction

The current SC4NNER UI explicitly offers “Code-barres / QR en image” as a PNG/JPEG file upload. The server-side `placedImage` accepts only `data:image/png|jpeg;base64` with a 450,000-character maximum; placed elements are capped at 40. The package has no QR encoder/decoder dependency. `barcodeImage` is artwork; it is not an authentication credential or authorization route.

The “Tester une lecture de scanner” input calls `barcodeMatchesScan`, which compares the scanned string to product SKU or a 12/13-digit GTIN (with zero-padding). It does not decode QR content, validate a URL, authenticate a user or grant access. A QR reader returning a URL is not expected to pass this SKU/GTIN match.

Preparation requirements:
- Reject SVG/HTML/remote URL data, malformed base64, oversized image payloads and invalid image ratios; confirm no file upload becomes executable markup or a navigation/action.
- Confirm uploaded QR artwork is never interpreted as a session token, access URL or authorization grant.
- Test barcode scan matching only for expected SKU/GTIN and negative cases (wrong SKU, wrong GTIN, whitespace, URL payload, arbitrary text). Keep physical scanner verification separate.
- Do not represent the QR artwork upload or local scanner field as a QR login/access-control feature.

## 5. Multi-tenancy and access-control contract

SC4NNER source:
- Server deployment uses fixed `WORKSPACE_ID` (default `sc4nner`); a V1 session owner is the master identity ID from the validated exchange.
- Label list queries filter `WHERE owner=?`; insert writes `sessionOwner`; update filters by `id AND owner AND version`. This is the core label isolation boundary.
- Non-GET writes reject a mismatched Origin and cross-site fetch metadata. Unauthenticated label access is 401; logout deletes the matching token/owner session.
- `POST /api/provision` requires the shared bearer service token, validates identity/email/product/entitlement and upserts a linked-account copy; it does not create a separate identity directory.

V1 inventory bridge:
- `POST /api/experiences/sc4nner/inventory` is bearer-protected and read-only.
- The V1 resolver verifies active master identity and profile, then reads active memberships; paused/archived clients and inactive memberships are excluded.
- Effective `view_inventory` is calculated from role/custom-role/role override plus grants minus denials. Tenant scope comes from each membership, not a client-provided workspace ID.
- Inventory is read-only; it does not change stock. Caps: 25 workspaces and 200 products per workspace.

Shared service token is the server-to-server boundary. It must never be sent to the browser or written to logs. Verify that SC4NNER always derives `masterIdentityId` from its validated session, never from a client-controlled request field.

## 6. Existing test evidence and remaining gaps

Existing SC4NNER tests (source reviewed; not executed in this pass):
- `tests/server.test.mjs`: fake V1 exchange, state mismatch, cookie/session creation, two synthetic identities with label isolation, expired/wrong product/entitlement, origin checks and no-session behavior.
- `tests/provision.test.mjs`: missing/wrong bearer token, malformed payload, idempotence, per-identity email mapping and independent account links.
- `tests/studio.test.mjs`: owner scoping, cross-origin write rejection, logout, DOM-simulated save/reload/PDF/scanner behavior.

Existing V1 tests (source reviewed; not executed in this pass):
- `scripts/sc4nner-provisioning-tests.ts`: authorize decisions, identity-specific payloads, callback URL derivation and static route/schema/migration assertions.
- `scripts/sc4nner-inventory-bridge-tests.ts`: pure effective-permission cases and static assertions for membership tenant scope and read-only access.

Gaps still needing explicit synthetic coverage and then owner-authorized real acceptance:
- V1 full browser sequence from login → displayed account → confirm → callback, including stale-account switch, replayed code, 90-second expiry, inactive identity, and service-token failure.
- Cross-tenant label list/update attempts using identity A's cookie against identity B's label ID; concurrent version conflict; logout and expired session.
- Inventory permission matrix: allowed/denied `view_inventory`, grant/denial precedence, custom role/role override, suspended membership, paused/archived client, inactive identity/profile, no-profile standalone path, forged client/workspace identifiers, caps and zero side effects.
- QR image upload security and inert rendering, as above; no QR authorization protocol exists in this code.
- Physical scanner, printed label, finished-container, QR reader and GS1 verifier/BAT checks are not established by unit tests.

## 7. Safe synthetic verification matrix (no test users, no production data)

Use only isolated temporary SQLite/PostgreSQL fixtures and fake V1 HTTP responses; synthetic IDs such as `identity-a` / `identity-b`, synthetic labels, and local mock bearer tokens. Never call live `/api/provision`, live inventory, production login or production label endpoints for this matrix.

| Area | Positive case | Negative / isolation case | Expected result |
|---|---|---|---|
| Launch state | valid 43-char state | missing, malformed, mismatch | reject without code/session |
| Account gate | active synthetic identity | no session, denied profile, unavailable profile sync | login / 403 / 503; no code |
| Confirm | displayed identity matches session | stale account ID, cross-origin POST | no code; 403 or authorize restart |
| One-time exchange | valid 90-second code | replay, expiry, wrong product/entitlement, inactive identity | one successful consume only |
| Session cookie | validated V1 exchange | absent, altered, expired cookie | no label access; logout revokes |
| Provisioning | valid mock bearer | missing/wrong bearer, malformed email/identity/product | 401/400; no upsert |
| Label tenancy | A saves and reads A | B lists/updates A's label; no cookie | B sees none; update denied; 401 without session |
| CSRF | same-origin save | foreign Origin / cross-site metadata | 403 |
| Inventory | active membership with view_inventory | denied permission, paused/archived client, suspended membership | only authorized tenant products returned |
| QR artwork | bounded PNG/JPEG image | SVG, HTML, URL, malformed/oversized image | accept safe image only; no execution/navigation/auth |
| Scanner input | exact SKU/GTIN | other SKU/GTIN or QR URL | only SKU/GTIN match |

No synthetic tests were executed in this pass; this is a prepared acceptance matrix, not a test result.

## 8. Blockers and next actions

P0:
1. Owner/operator performs authenticated, read-only Coolify inspection for resources bound to `sc4nner.takatak.ca`, the sslip alias and `takatak.ca`: source repo/branch, current image/source SHA, container state, health check, logs, proxy/domain mapping, volume mount and rollback reference. Do not read or copy secret values; names/status only.
2. Confirm SC4NNER persistent volume `/app/data` and existing SQLite database/WAL preservation. Project policy requires PostgreSQL on Coolify; do not migrate or redeploy until an approved data-preserving SQLite→PostgreSQL plan, backup, restore, parity and rollback exist.
3. Recover V1 and SC4NNER resources through the owner/operator. Then require exact runtime proof: SC4NNER `/api/health` and `/api/release` commit equal the approved deployed SC4NNER SHA; V1 `/api/health/ready` and `X-TAKATAK-Release` equal the approved V1 SHA. A 200 health response without the release SHA is insufficient.
4. Obtain a successful exact-main CI result for V1 main `d807861...`; the current check-runs inspected in this pass are skipped.

P1 after recovery and explicit owner authorization:
5. Execute the synthetic matrix in isolated fixtures first, with full typecheck/build/test on both repositories.
6. Only after production is healthy and Matt authorizes it, run a two-account real acceptance: account A signs in and saves a synthetic/non-customer test label; account B cannot list/read/update it; account switching shows the right identity; logout/expiry revoke; inventory exposes only memberships with view_inventory and never mutates stock.
7. Test QR artwork rendering and scanner behavior separately from access control. Physical scanner, actual label print, finished jar and GS1 verifier remain owner-operated evidence.

No email, session email, external message, purchase, reset, disconnect, test-user creation, secret access, production-data access, production write, DNS change, merge, restart or deployment was performed in this pass.
