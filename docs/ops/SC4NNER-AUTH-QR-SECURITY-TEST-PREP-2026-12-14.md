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


## 11. Full PNG/JPEG decoder candidate review — 2026-12-14 (source-only)

### Recommendation, not an integration approval

For an isolated integration proof-of-concept, the strongest current Node + Worker-compatible candidates found are exact pins:

- `@jimp/pngjs@2.3.0` for PNG decode.
- `@jimp/jpeg-js@2.3.0` for JPEG decode.

Both package manifests expose a browser-specific ESM entry as well as Node ESM/CommonJS entries and declare Node >=22, compatible with SC4NNER's Node >=22.13 requirement. SC4NNER's `build.mjs` bundles the shared `worker.mjs` with esbuild `platform: "browser"`; the browser conditional should therefore be resolved in the Worker bundle. `@jimp/pngjs` explicitly provides a browser Uint8Array adapter without Buffer polyfills. `@jimp/jpeg-js` accepts Uint8Array/ArrayBuffer and has no runtime dependencies. This is a source/package review, not a build or runtime test.

### Decoder properties and strictness caveats

**PNG — `@jimp/pngjs`**

- `readHeader()` parses the IHDR dimensions before allocation; enforce the existing 12-megapixel policy before calling `decode()`.
- `decode(bytes, { checkCRC: true })` decompresses the PNG pixel stream and returns RGBA pixels; its internal inflater caps output at the image's expected scanline size.
- Important: its documented browser-like behavior tolerates a missing IEND, trailing bytes and a bad zlib checksum. Keep the separate strict candidate validator in front of it; do not treat a successful decode as proof that all PNG container rules passed.
- Its parser inflates compressed metadata chunks (`iCCP`, `zTXt`, `iTXt`) with a 16 MiB per-chunk cap. That is not a total-per-file metadata cap. For untrusted uploads, reject those compressed ancillary chunks or add a strict aggregate metadata budget before invoking the decoder. The label artwork flow does not need those metadata payloads.
- The package depends on `pako ^1.0.11`; the current SC4NNER lock already contains pako 1.0.11 through the PDF dependency tree. Still add the decoder as a direct, exact-pinned dependency if approved; do not rely on a transitive import.

**JPEG — `@jimp/jpeg-js`**

- `decodeJpeg(bytes, options)` returns decoded RGBA pixels as a Uint8Array and exposes resolution and memory limits.
- For strict upload validation, test with `tolerantDecoding: false`, `allowTruncated: false`, `maxResolutionInMP: 12`, and a deliberately bounded `maxMemoryUsageInMB` (initial test budget: 96 MiB; verify against Worker memory/CPU before adoption).
- Important: the decoder explicitly accepts a missing EOI marker even when `allowTruncated` is false. Retain the candidate validator's explicit SOI/EOI and segment-framing checks before decoding.
- License is multi-part (BSD-3-Clause, Apache-2.0 and IJG notices). Preserve the package's LICENSE, NOTICE and IJG notice in the shipped dependency/attribution record.

Do not import `@pdf-lib/upng` directly just because it is already nested under `pdf-lib`; it is an old transitive dependency and is not a stable direct API contract.

### Integration contract

1. Strictly decode canonical Base64 into a bounded Uint8Array; verify declared MIME equals file signature.
2. Run the current strict PNG/JPEG container validator first.
3. Read dimensions before pixel allocation; reject zero/oversized dimensions and enforce the 12 MP cap.
4. Fully decode pixels using the pinned format-specific decoder; verify output dimensions and exact RGBA byte length.
5. For PNG, reject compressed metadata chunks or apply a bounded aggregate metadata policy before decoder parsing.
6. Keep image validation in the shared `src/label-config.ts` path used by the worker and Node server. The client `Image.decode()` remains UX only, never the server trust boundary.
7. Align Node and Worker POST limits in bytes using `TextEncoder().encode(raw).byteLength`; preserve the existing per-image 300,000 decoded-byte ceiling and JSON payload ceiling. No character-count checks.
8. Keep optional compliance reminders non-blocking; this security fix must not reintroduce a save/preview/PDF/print gate.

### Required proof before code acceptance

- Pin exact versions and inspect the lockfile diff; run npm audit and license/NOTICE review.
- Run the full repository `npm run typecheck`, `npm run build`, and `npm test` on a complete local checkout before any source push, then verify exact-head CI.
- Exercise the actual Worker/browser bundle and Node server with the same synthetic fixtures.
- PNG fixtures: truecolor, palette, grayscale, alpha, 16-bit, interlaced, bad CRC, missing IEND, trailing data, bad zlib checksum, truncated IDAT, excessive dimensions, APNG policy, and compressed metadata expansion cases.
- JPEG fixtures: baseline, progressive, grayscale, CMYK/YCCK, malformed segment lengths, bad Huffman/entropy data, truncated scan, missing EOI, oversized dimensions and memory-limit rejection.
- Test API direct POST bypass: malformed or undecodable artwork returns 400 before insert/update; existing labels remain unchanged. Test UTF-8 byte-limit boundaries on both adapters.
- Record decode time and peak memory at the chosen maximum dimensions in the actual Worker runtime. If 12 MP cannot fit the runtime budget, reduce the cap rather than relaxing the memory limit.

### Current execution boundary

This session has no complete repository checkout (`/` is the container working directory and `/mnt/data` is empty), and npm cache is empty. `git ls-remote https://github.com/takatakca/SC4NNER.git` failed with DNS resolution error 128; public-origin curl probes also failed locally with exit 6. Therefore no dependency install, local npm checks, package-lock change, source integration or code push is claimed. This section records a source-based candidate selection only; remote PR CI will validate this documentation-only update, not the new decoder behavior.

The global coordination issue foodhubca#105 remains closed at 2,500 comments; no claim/comment or bypass was attempted. SC4NNER issue #15 remains OPEN and has no comments. The standalone candidate remains 9/9 but is not a full raster decoder until these packages (or another approved decoder) are integrated and exercised.


## Successor review — PR #10 delta — 2026-12-14 13:20 UTC

A fresh exact-head review of PR #10 confirms it remains OPEN and unmerged at `9f49898744c3a8b9ac372ec68b1b0e015f4f09bc`. Its current diff contains seven files. The authentication-facing source changes are explanatory copy only:

- `index.html` changes the sign-up instruction from mobile/SMS to email code or Google, without changing the auth flow.
- `worker.mjs` changes one comment to describe the same email/Google sign-up route. The PR blob is `8f343561b43447fc327e7bf82350ae3b26f278bf`; main's blob is `a2570fafe77b242cefe03a2b9db1b382ac71f5ea`. The PR patch contains no executable auth, session, tenant, QR-upload or image-validation change in this file.
- `DEPLOY.md`, `WORKLOG.md`, `docs/TAKATAK_V1_BRIDGE.md` and the dated competitor/security note are documentation updates. The live statements in the deployment note are historical Dec 9 observations, not current production evidence.

Therefore PR #10 does not resolve the QR/image validator or request-body limit findings in this document. Current main still uses the server-side PNG/JPEG data-URL predicate and the separate 650,000-byte Worker POST cap; the Node adapter's 4,500,000-byte cap remains a separate limit. The strict decoder and UTF-8 byte-limit alignment remain unimplemented and untested in the application. No production auth, real account, V1 write, QR upload or session was exercised.

This is a static patch/source review only. PR #10 remains owner-integrated in the existing #9 → #11 → #10 order; no retarget, merge or deployment was performed.


## Successor verification — 2026-12-14 14:02:05.490 UTC — exact source readback and production probe

A fresh read of the current `main` source independently confirms the open findings in SC4NNER issue #15:

- `src/label-config.ts` blob `084c83f66a9a1b784a125e59fb72de56d8ef6610`: logo and placed-image validation still uses a data-URL regular expression plus a character-length cap (lines 269–272 and 350–353); this is not a Base64 decode or raster validation.
- `worker.mjs` blob `a2570fafe77b242cefe03a2b9db1b382ac71f5ea`: POST handling checks `Content-Length > 650000`, then buffers with `await req.text()`, then checks `raw.length > 650000` (lines 446–450). The second check is after buffering and measures JavaScript UTF-16 code units, not UTF-8 bytes.
- `server/app.mjs` blob `af6881dffc0fe0bb09a657f63eae6622f09fbbf1`: Node's adapter allows 4,500,000 bytes and imports `DatabaseSync` from `node:sqlite` (lines 6–20). The Worker and Node body ceilings are inconsistent; the current production source is still SQLite-backed.
- `client.ts` blob `06458a946cfd6e584a4fdbc42b43d43cdc8ddd01` calls `Image.decode()` in the browser (lines 578–581); this does not replace server-side validation for a direct API request.

Fresh cache-bypass production GETs at this checkpoint returned HTTP 503 on all five canonical URLs: `/`, `/api/health`, `/api/release`, `/api/session`, `/api/labels` (5/5). No `/api/release` payload was available; deployed runtime SHA remains UNKNOWN. This is a direct public HTTP result, not a local DNS error. The 503 root cause remains unproven without authenticated read-only Coolify/VPS1 evidence.

Exact-head Actions readback: main push run `46075562704` SUCCESS; PR #9 `49013977201`, #10 `49236864559`, #11 `48459711761`, #12 `49102033157` SUCCESS; current PR #14 head `cd04460595f8150c3e3113688bab4dc86660d6b8`, run `49299192659`, both jobs SUCCESS (typecheck/build/tests and Docker build/container health). These CI results validate the respective commits; PR #14 is documentation-only and no decoder/body-reader application behavior was exercised.

Execution boundary rechecked: active container has no SC4NNER checkout, `/mnt/data` is empty, and `git ls-remote https://github.com/takatakca/SC4NNER.git` fails because this environment cannot resolve `github.com`. The mandatory local `npm run typecheck`, `npm run build` and `npm test` cannot be run without checkout/dependencies. No application code, dependency, lockfile, database, production configuration or deployment was changed. The local-only candidate in issue #15 remains unintegrated; it is not repository CI or production proof.

Disposition remains NO-GO LIVE. Next: obtain the owner's redacted, authenticated, read-only Coolify/VPS1 receipt; obtain Matt's explicit PostgreSQL migration/backup/restore/rollback decision; then complete a full checkout and the required local checks before integrating the strict image decoder and bounded UTF-8 request reader. Owner-only #9 → #11 → #10 integration and real scanner/printer/BAT acceptance remain separate gates.
