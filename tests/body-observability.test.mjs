import { test } from "node:test";
import assert from "node:assert/strict";
import { createBoundedBodyLogger } from "../server/body-observability.mjs";

test("observabilité body: débit borné, route normalisée et aucun secret émis", () => {
  let clock = 1_000;
  const seen = [];
  const log = createBoundedBodyLogger({
    now: () => clock,
    warn: (...args) => seen.push(args),
    windowMs: 60_000,
    maxKeys: 4,
  });
  const event = {
    method: "POST",
    path: "/api/private/customer/123",
    status: 413,
    reason: "BODY_TOO_LARGE",
    limitBytes: 4_096,
    observedBytes: 4_097,
    body: "SECRET_BODY",
    authorization: "Bearer SECRET_TOKEN",
    cookie: "SECRET_COOKIE",
    email: "secret@example.com",
    token: "SECRET_TOKEN",
    masterIdentityId: "secret-identity",
  };

  assert.equal(log(event), true);
  assert.equal(log(event), false);
  assert.equal(seen.length, 1);
  const [prefix, payload] = seen[0];
  assert.equal(prefix, "[sc4nner] request body");
  assert.deepEqual(payload, {
    event: "request_body_rejected",
    method: "POST",
    path: "/api/*",
    status: 413,
    reason: "BODY_TOO_LARGE",
    limitBytes: 4_096,
    observedBytes: 4_097,
  });
  const serialized = JSON.stringify(seen);
  for (const forbidden of [
    "SECRET_BODY",
    "SECRET_TOKEN",
    "SECRET_COOKIE",
    "secret@example.com",
    "secret-identity",
  ])
    assert.equal(serialized.includes(forbidden), false);

  clock += 60_000;
  assert.equal(log(event), true);
  assert.equal(seen.length, 2);
});

test("observabilité body: valeurs non approuvées deviennent des catégories sûres", () => {
  const seen = [];
  const log = createBoundedBodyLogger({
    warn: (...args) => seen.push(args),
    now: () => 5_000,
    maxKeys: 1,
  });
  assert.equal(
    log({
      method: "post-with-user-data",
      path: "/customer/alice@example.com",
      status: 999,
      reason: "attacker-controlled reason SECRET",
      limitBytes: -1,
      observedBytes: Number.NaN,
    }),
    true,
  );
  assert.deepEqual(seen[0][1], {
    event: "request_body_rejected",
    method: "OTHER",
    path: "/other",
    status: 500,
    reason: "BODY_REJECTED",
  });
  assert.equal(JSON.stringify(seen).includes("alice@example.com"), false);
  assert.equal(JSON.stringify(seen).includes("SECRET"), false);
});
