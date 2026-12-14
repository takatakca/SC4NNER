# SC4NNER — Authentication, tenancy and QR-upload security test preparation

Date: 2026-12-14  
Scope: independent, documentation-only continuation on the existing PR #14 branch.  
Production status: NO-GO LIVE. No real accounts, production database, secrets, V1 writes, Coolify changes, merges or deployments were used.

## 1. Baseline and exact-head CI

Main at review: f52abb719392a34568a09dc55dc0dfc76d02db73.

| PR | Exact head at review | Workflow run | Result |
|---|---|---:|---|
| #9 | 256033b66815b6db6e7761723996bf695ca12b63 | 49013977201 | 2/2 jobs SUCCESS |
| #11 | 2fac2c61a46018212d4a46ad894154936c166406 | 48459711761 | 2/2 jobs SUCCESS |
| #10 | 9f49898744c3a8b9ac372ec68b1b0e015f4f09bc | 49236864559 | 2/2 jobs SUCCESS |
| #14 previous head | f680e3bb4cd444b70dcfd6d58417c35777f1933b | 49223424325 | 2/2 jobs SUCCESS |

The current PR #14 branch received a documentation-only worklog claim commit 3027de870d404951da8ab22c577580d6d57b8160. Its new exact-head CI must be checked after this document and the final worklog entry are committed.

PR #11 remains stacked on the prior #9 base 06551fcbf2194fc58673bb35c857f76b9f07d0f0. Comparing that base with current #9 head shows one commit ahead, limited to docs/BLOCAGES.md, docs/ORDRE-FUSION.md and docs/README.md. Preserve the owner order #9 → #11 → #10; no merge or rebase is authorized here. PR #12 remains closed, unmerged and VALIDATION ONLY. PR #14 remains OPEN/DRAFT.

## 2. Authentication and tenancy — existing coverage

Source reviewed: worker.mjs, server/app.mjs, tests/server.test.mjs, tests/provision.test.mjs and tests/studio.test.mjs.

Existing tests exercise:
- TAKATAK V1 launch, state mismatch rejection and successful server-to-server code exchange;
- product, entitlement and expired-session rejection;
- synthetic identities A and B, with A's saved label invisible to B;
- unauthenticated access rejection, cookie-backed session, logout revocation;
- owner-scoped label reads and optimistic update filtering by label ID, session owner and version;
- foreign Origin rejection;
- provision bearer validation, invalid identity/email/product rejection, idempotent upsert and per-identity email association.

Relevant source locations:
- worker.mjs: owner/session resolution around lines 200–232; V1 callback around lines 340–440; body checks around lines 442–451; owner-scoped label operations around lines 467–526.
- server/app.mjs: per-deployment WORKSPACE_ID around line 139.
- tests/server.test.mjs: V1 identity A/B flow around lines 217–358.
- tests/studio.test.mjs: session, owner scope, CSRF and logout around lines 67–134.
- tests/provision.test.mjs: bearer, validation and idempotence scenarios.

## 3. Additional synthetic authentication/tenancy matrix

Use only disposable local fixtures, a fake V1 HTTP service, mock service tokens and synthetic identity IDs. Never create a real TAKATAK account or send requests to production.

| Case | Fixture/action | Required result |
|---|---|---|
| State absent, malformed, mismatch | callback with missing/invalid state or cookie | reject; no exchange; no session |
| State replay / expiry | replay callback or use expired state cookie | reject; no second session |
| Code replay | submit same fake V1 code twice | V1 contract must allow one successful exchange only |
| Cookie absent / altered / expired | GET labels | 401; no label disclosure |
| Logout | logout then reuse old cookie | 401 |
| A/B isolation | A creates label; B lists and attempts update using A's ID/version | B sees none; update has no effect |
| Cross-site mutation | foreign Origin or Sec-Fetch-Site=cross-site | 403 |
| Missing Origin on mutation | omit Origin | 403 |
| Provisioning | missing/wrong bearer, invalid identity/email/product, oversized body | 401/400/413; no unintended upsert |
| Provision replay | same identity provisioned twice | one link; second operation is idempotent |
| Workspace spoof | client supplies alternate owner/workspace fields | ignored; scope comes from server session |
| Inventory permission | view_inventory grant, deny, suspended membership, inactive profile, custom role, workspace spoof | allow only current effective grant; read-only; zero stock mutation |
| Session switching | A → B → logout → A | each session shows only its own identity and labels |

The existing tests cover several positive and negative cases. The additional rows are proposed acceptance cases, not claims of execution.

## 4. QR / uploaded artwork validation — source finding

Relevant code:
- client.ts lines 566–581 checks the browser File MIME type, 300,000-byte size, then calls Image.decode().
- src/label-config.ts line 415 defines DATA_IMAGE as a regex for PNG/JPEG data URLs.
- src/label-config.ts lines 424–432 checks string type, 450,000-character ceiling and regex only.
- tests/server.test.mjs currently demonstrates a tiny PNG accepted and GIF rejected; it does not establish strict server-side byte signature validation or a complete barcodeImage security suite.

A local Node 22.16.0 source-equivalent reproduction of the exact DATA_IMAGE/placedImage predicate produced:
- valid tiny PNG accepted;
- SVG data URL and external HTTPS URL rejected;
- over-limit data URL rejected;
- HTML bytes disguised as image/png accepted;
- invalid base64 padding in the middle accepted;
- all-padding base64 accepted.

Result: 4/7 expected outcomes matched; the three invalid-content cases were accepted by the current regex predicate. This is a validator-level reproduction, not a full application/API test and not evidence of code execution.

Required test cases before certification:
1. Valid PNG and JPEG with correct signatures and decodable raster content.
2. Wrong MIME/signature pairs, HTML or script text disguised as PNG/JPEG, SVG, external URLs and other data schemes.
3. Invalid Base64 alphabet, misplaced padding, impossible padding and empty payload.
4. Decoded byte count at, below and above the approved limit.
5. Pixel dimensions and decompression-bomb safeguards; agree the maximum dimensions before implementation.
6. Direct API POST bypassing the browser file picker.
7. barcodeImage-specific persistence, reload, preview and PDF export.
8. Confirm uploaded QR artwork remains inert image content: no script execution, navigation, remote fetch or authentication semantics.
9. Keep QR artwork upload distinct from login QR, OAuth codes and barcode scan verification.

The server should perform strict Base64 decoding, validate PNG/JPEG magic bytes, enforce the decoded-byte ceiling and apply an approved pixel/dimension limit before persistence. Do not treat a file extension, browser MIME string or data URL prefix as proof of file content.

## 5. Request-size limit mismatch

server/app.mjs declares MAX_BODY_BYTES = 4,500,000 and its readBody guard uses that value. worker.mjs independently rejects POST Content-Length or raw request text above 650,000.

A boundary simulation using the current 300,000-byte individual image limit gives approximately 400,022 characters for one PNG data URL:
- one maximum-size image plus 2 KB metadata: about 402,022; below the worker cap;
- two maximum-size image data URLs plus 2 KB metadata: about 802,044; below the Node adapter cap but above the worker cap;
- four maximum-size image data URLs plus 2 KB metadata: about 1,602,088; below the Node adapter cap but above the worker cap.

This is a source-level compatibility finding; no production upload was attempted. Resolve the intended limit consistently across Node adapter, worker and label-config validation, then test the exact boundaries. Do not simply raise limits without reviewing memory, request parsing and stored payload limits.

## 6. Owner-only Coolify inspection checklist — read-only

The existing PR #14 runbook remains authoritative. The owner/operator should capture a redacted evidence receipt containing:

1. Existing resource name, server and canonical domain.
2. Repository URL, branch, build pack, Dockerfile path and auto-deploy setting.
3. Current deployment state, image digest, source commit SHA and deployment timestamp.
4. Container state, restart count, healthcheck result and first relevant startup/runtime error with timestamp.
5. Public host → proxy/router → service → internal port 3000 mapping.
6. Internal GET /api/health and public GET /api/health, /api/release, /api/session and /api/labels results.
7. /api/release commit compared with the expected source SHA; do not infer a served SHA from GitHub main or a successful build.
8. Persistent volume name and active mount target, specifically /app/data; confirm the existing volume is attached and not replaced by an empty volume.
9. Required environment-variable NAMES and presence status only. Never copy values, tokens, cookies or database strings.
10. Latest deploy/build/runtime log timestamps and available rollback image/database pair.

Do not restart, redeploy, edit variables, change DNS, attach/detach volumes, reset the service, or open production customer data during this read-only pass.

## 7. SQLite → PostgreSQL backup / parity / rollback evidence checklist

The current checked source still uses node:sqlite and /app/data/sc4nner.db. The project deployment requirement is PostgreSQL on Coolify. The previous synthetic SQLite/WAL rehearsal (16/16) is useful evidence for the backup method only; it is not PostgreSQL integration, production backup or restore proof.

Before any migration, require:
1. Owner identifies the actual SQLite file and persistent volume; confirm WAL/SHM/journal state.
2. Produce a consistent backup with SQLite Online Backup API or an approved quiesced backup. Do not copy only the .db file while WAL is active.
3. Record backup timestamp, file sizes and SHA-256 manifest without customer contents.
4. Restore into an isolated environment and run PRAGMA integrity_check.
5. Compare migration ledger and all six application tables: labels, sessions, login_limits, settings, linked_accounts and migration metadata.
6. Compare row counts plus deterministic per-primary-key row digests; preserve payload TEXT bytes, Unicode, NULL versus empty string, defaults, 64-bit epoch timestamps, identity IDs and session expiry semantics.
7. Validate PostgreSQL schema, constraints, indexes, parameterized queries, transaction atomicity, concurrent writes, idempotent migration and real PostgreSQL integration tests.
8. Repeat restore and parity from the exact backup; prove that a changed, missing, duplicate or truncated row is detected.
9. Define rollback as the previous application image plus its matching database state. Keep the original SQLite volume intact and read-only until owner-approved acceptance.
10. Obtain separate explicit authorization before any production migration, maintenance window, write freeze, deployment or rollback.

No production database access or migration was performed.

## 8. Competitor check — 2026-12-14, public pages only

The existing PR #10 benchmark already covers ReciPal and Labelify. This continuation adds adjacent alternatives:

| Product | Public positioning / differentiator | Implication for SC4NNER |
|---|---|---|
| Food Label Maker | CFIA bilingual nutrition labels, 500k+ ingredient database, automated allergen identification, recipe analysis/costing, high-resolution PDF/vector artwork; enterprise SSO/RBAC. FR-CA FAQ publishes approximately CAD $49/month or $39.90/month annualized. | Strong food-compliance and recipe-analysis competitor; not evidence of the same free-form tactile package canvas. |
| MenuSano | Canadian nutrition analysis and recipe costing; CFIA/FDA/UK labels, front-of-package labels, ingredient/allergen tools, custom design and vector/PDF export. Pricing page currently displays CAD $29/$59/$99 monthly and $199/$499/$999 yearly, before HST; download and seat limits vary by plan. | Direct Canadian competitor on recipe/nutrition/FOP workflows; SC4NNER should not claim those capabilities. |
| BarTender | Industrial label design/print automation, barcode and RFID support, dynamic forms, printer fleet support, ERP/API integration, print history and role-based approvals. No public price established in this review. | Stronger benchmark for production printing and enterprise label operations, not nutrition analysis. |
| ReciPal | Official page lists USD $29 per recipe, $59/month Business and $129/month Business Plus; recipe nutrition analysis, FDA/CFIA formats, costing and inventory features. | Existing benchmark retained; avoid stale third-party pricing. |
| GS1 Canada verification | Physical verification tests location, magnification, quiet zones, HRI/scanned-code match, GTIN ownership and reflectance profile; provides A–F grading/certification. | SC4NNER's software preflight or input-field scan is not physical barcode verification or certification. |

Sources:
- https://foodlabelmaker.com/fr-ca/categorie-faq/abonnement-et-tarification/
- https://foodlabelmaker.com/en-ca/pricing/
- https://www.menusano.com/pricing/
- https://www.menusano.com/menusano-features-list/
- https://www.bartendersoftware.com/product/capabilities/print
- https://www.recipal.com/pricing
- https://www.gs1ca.org/barcode-scan-verification/

Positioning recommendation, not an implementation decision: preserve SC4NNER as a French-first label layout and barcode/print workflow for existing product data. Do not claim automated nutrition calculation, FOP compliance, GS1 certification or physical scanner acceptance. No pricing, product scope or owner decision was changed.

## 9. Public-origin recheck and limitations

Fresh GET attempts from this session against https://sc4nner.takatak.ca/ and the five canonical paths returned curl exit 6 / HTTP 000 because this environment could not resolve the hostname. The web reader could not open the canonical endpoints, the sslip alias or the takatak.ca health route. A local git clone also failed resolving github.com.

These are environment-level access failures, not proof of public DNS failure or a fresh HTTP 503. The prior documented 503 observation at 00:32 EST remains historical. No current public HTTP status, TLS result, deployed SHA or runtime database state is asserted.

## 10. Next actions and authorization boundary

1. Owner/operator supplies the redacted read-only Coolify receipt in section 6.
2. Owner decides and separately authorizes the data-preserving PostgreSQL migration plan.
3. Prepare strict image validation and align the 650,000 / 4,500,000 request ceilings on an authorized existing branch, with tests first.
4. Run the complete synthetic auth/tenancy and QR API tests against isolated fixtures and real PostgreSQL CI; do not create production test users.
5. Recheck exact-head CI after every documentation or source commit; no blind reruns.
6. Only after authorized recovery: verify public health/release SHA, then two-account acceptance, then separate physical scanner and print/BAT evidence.

No email, external message, purchase, reset, disconnect, merge, deployment, DNS change, secret access or production/database change was performed. inntime.ca was not accessed. Final status remains NO-GO LIVE.
