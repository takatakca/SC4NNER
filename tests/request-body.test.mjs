import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { request as httpRequest } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import worker, { readBoundedUtf8RequestText } from "../dist/server/index.js";
import { createApp } from "../server/app.mjs";

const TOKEN = ["jeton", "de", "test", "provisionnement"].join("-");
const WRONG_TOKEN = ["jeton", "de", "test", "incorrect"].join("-");
const bridgeEnv = {
  TRUSTED_PROXY_HOPS: "0",
  TAKATAK_SC4NNER_LAUNCH_URL: "http://localhost/launch",
  TAKATAK_SC4NNER_EXCHANGE_URL: "http://localhost/exchange",
  TAKATAK_SC4NNER_SERVICE_TOKEN: TOKEN,
};

const streamRequest = (chunks, headers = {}) =>
  new Request("http://local.test/api/test", {
    method: "POST",
    headers,
    body: new ReadableStream({
      start(controller) {
        for (const chunk of chunks) controller.enqueue(chunk);
        controller.close();
      },
    }),
    duplex: "half",
  });

const exactJson = (base, targetBytes) => {
  const probe = JSON.stringify({ ...base, padding: "" });
  const missing = targetBytes - Buffer.byteLength(probe);
  assert.ok(missing >= 0, "target must fit base JSON");
  const text = JSON.stringify({ ...base, padding: "x".repeat(missing) });
  assert.equal(Buffer.byteLength(text), targetBytes);
  return text;
};

const start = async (dbPath, targetWorker = worker, env = bridgeEnv) => {
  const app = createApp({ dbPath, worker: targetWorker, env });
  await new Promise((resolve) => app.server.listen(0, "127.0.0.1", resolve));
  const origin = `http://127.0.0.1:${app.server.address().port}`;
  return { app, origin };
};

const rawPost = (origin, path, body, headers = {}) =>
  new Promise((resolve, reject) => {
    const url = new URL(path, origin);
    const req = httpRequest(
      {
        hostname: url.hostname,
        port: url.port,
        path: url.pathname + url.search,
        method: "POST",
        headers,
      },
      (res) => {
        const chunks = [];
        res.on("data", (chunk) => chunks.push(chunk));
        res.on("end", () =>
          resolve({
            status: res.statusCode,
            body: Buffer.concat(chunks).toString("utf8"),
          }),
        );
      },
    );
    req.on("error", reject);
    for (const chunk of Array.isArray(body) ? body : [body]) req.write(chunk);
    req.end();
  });

const mintSession = (dbPath) => {
  const secret = "a1".repeat(32);
  const token = createHash("sha256").update(secret).digest("hex");
  const db = new DatabaseSync(dbPath);
  db.prepare(
    "INSERT OR REPLACE INTO sessions(token,owner,display_name,expires) VALUES(?,?,?,?)",
  ).run(token, "sc4nner", "essai", Date.now() + 28_800_000);
  db.close();
  return `__Host-label_session=${secret}`;
};

const label = {
  title: "Miel test",
  payload: {
    product: { name: "Miel test", sku: "TEST-250", size: "250 g" },
    config: {
      widthMm: 200,
      heightMm: 80,
      seamMm: 5,
      dpi: 300,
      orientation: "ladder",
      theme: "honey",
      brand: "TEST",
      nameFr: "Miel",
      ingredientsFr: "Miel",
      business: "Entreprise test",
      origin: "",
      grade: "",
      colour: "",
      storage: "",
      notes: "",
      lot: "",
      bestBefore: "",
    },
  },
};

test("reader borné: octets UTF-8, Content-Length, UTF-8 fatal et transport", async () => {
  const enc = new TextEncoder();
  assert.equal(
    await readBoundedUtf8RequestText(streamRequest([enc.encode("a".repeat(4096))]), 4096),
    "a".repeat(4096),
  );
  await assert.rejects(
    readBoundedUtf8RequestText(streamRequest([enc.encode("a".repeat(4097))]), 4096),
    (error) => error?.status === 413,
  );
  assert.equal(
    await readBoundedUtf8RequestText(streamRequest([enc.encode("😀".repeat(1024))]), 4096),
    "😀".repeat(1024),
  );
  await assert.rejects(
    readBoundedUtf8RequestText(streamRequest([enc.encode("😀".repeat(1024) + "é")]), 4096),
    (error) => error?.status === 413,
  );

  let acquired = 0;
  const declared = {
    headers: new Headers({ "Content-Length": "4097" }),
    body: {
      getReader() {
        acquired += 1;
        throw new Error("reader should not be acquired");
      },
    },
  };
  await assert.rejects(
    readBoundedUtf8RequestText(declared, 4096),
    (error) => error?.status === 413,
  );
  assert.equal(acquired, 0);

  await assert.rejects(
    readBoundedUtf8RequestText(
      streamRequest([enc.encode("x".repeat(4097))], { "Content-Length": "1" }),
      4096,
    ),
    (error) => error?.status === 413,
  );
  await assert.rejects(
    readBoundedUtf8RequestText(streamRequest([Uint8Array.from([0xc3, 0x28])]), 4096),
    (error) => error?.status === 400 && error?.code === "INVALID_UTF8",
  );

  const transport = new Request("http://local.test/api/test", {
    method: "POST",
    body: new ReadableStream({
      start(controller) {
        controller.error(new Error("transport boom"));
      },
    }),
    duplex: "half",
  });
  await assert.rejects(readBoundedUtf8RequestText(transport, 4096), /transport boom/);
});

test("ingress Node applique 4096 à provision et 4,5 Mo aux autres POST", async () => {
  let calls = 0;
  const fakeWorker = {
    async fetch() {
      calls += 1;
      return new Response(JSON.stringify({ ok: true }), {
        headers: { "Content-Type": "application/json" },
      });
    },
  };
  const { app, origin } = await start(":memory:", fakeWorker, {
    TRUSTED_PROXY_HOPS: "0",
  });
  try {
    const declared = await rawPost(origin, "/api/provision", "x".repeat(4097), {
      "Content-Length": "4097",
      "Content-Type": "application/json",
    });
    assert.equal(declared.status, 413);
    assert.equal(calls, 0);

    const chunked = await rawPost(
      origin,
      "/api/provision",
      ["x".repeat(2048), "x".repeat(2049), "tail"],
      { "Content-Type": "application/json" },
    );
    assert.equal(chunked.status, 413);
    assert.equal(calls, 0);

    const generic = await rawPost(origin, "/api/other", "{}", {
      "Content-Type": "application/json",
      "Content-Length": "2",
    });
    assert.equal(generic.status, 200);
    assert.equal(calls, 1);

    const genericTooLarge = await rawPost(
      origin,
      "/api/other",
      "x".repeat(4_500_001),
      { "Content-Type": "application/json" },
    );
    assert.equal(genericTooLarge.status, 413);
    assert.equal(calls, 1);
  } finally {
    await app.close();
  }
});

test("end-to-end: precedence transport/auth, MIME exact et JSON invalide", async () => {
  const dir = mkdtempSync(join(tmpdir(), "sc4nner-body-"));
  const dbPath = join(dir, "body.db");
  const { app, origin } = await start(dbPath);
  try {
    const provision = {
      masterIdentityId: "identite-test-body-a",
      email: "body@example.com",
      displayName: "Body Test",
    };
    const small = JSON.stringify(provision);
    let res = await rawPost(origin, "/api/provision", small, {
      "Content-Type": "application/json",
      "Content-Length": String(Buffer.byteLength(small)),
    });
    assert.equal(res.status, 401);

    const exact = exactJson(provision, 4096);
    res = await rawPost(origin, "/api/provision", exact, {
      "Content-Type": "application/json",
      Authorization: `Bearer ${TOKEN}`,
      "Content-Length": "4096",
    });
    assert.equal(res.status, 200);

    const second = exactJson(
      { ...provision, masterIdentityId: "identite-test-body-b" },
      4097,
    );
    res = await rawPost(origin, "/api/provision", second, {
      "Content-Type": "application/json",
      Authorization: `Bearer ${TOKEN}`,
      "Content-Length": "4097",
    });
    assert.equal(res.status, 413);
    assert.equal(
      (await (await fetch(origin + "/api/release")).json()).linkedAccounts,
      1,
    );

    const oversizedAnon = exactJson(
      { ...provision, masterIdentityId: "identite-test-body-c" },
      4097,
    );
    res = await rawPost(origin, "/api/provision", oversizedAnon, {
      "Content-Type": "application/json",
      Authorization: `Bearer ${WRONG_TOKEN}`,
    });
    assert.equal(res.status, 413);

    const cookie = mintSession(dbPath);
    const authHeaders = { Cookie: cookie, Origin: origin };

    res = await rawPost(origin, "/api/labels", "{}", {
      ...authHeaders,
      "Content-Type": "application/jsonx",
    });
    assert.equal(res.status, 415);

    res = await rawPost(origin, "/api/labels", "{}", {
      ...authHeaders,
      "Content-Type": "application/json; charset=utf-8",
    });
    assert.equal(res.status, 400);

    res = await rawPost(origin, "/api/labels", "{", {
      ...authHeaders,
      "Content-Type": "application/json",
    });
    assert.equal(res.status, 400);

    res = await rawPost(origin, "/api/labels", "{", {
      Origin: origin,
      "Content-Type": "application/jsonx",
    });
    assert.equal(res.status, 401);

    const db = new DatabaseSync(dbPath);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM labels").get().n, 0);
    db.close();
  } finally {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test("end-to-end: limite transport JSON 4,5 Mo reste distincte du payload 4 Mo", async () => {
  const dir = mkdtempSync(join(tmpdir(), "sc4nner-json-"));
  const dbPath = join(dir, "json.db");
  const { app, origin } = await start(dbPath);
  try {
    const cookie = mintSession(dbPath);
    const exact = exactJson(label, 4_500_000);
    let res = await rawPost(origin, "/api/labels", exact, {
      Cookie: cookie,
      Origin: origin,
      "Content-Type": "application/json",
      "Content-Length": "4500000",
    });
    assert.equal(res.status, 200);

    const tooLarge = exactJson({ ...label, title: "Autre" }, 4_500_001);
    res = await rawPost(origin, "/api/labels", tooLarge, {
      Cookie: cookie,
      Origin: origin,
      "Content-Type": "application/json",
    });
    assert.equal(res.status, 413);

    const foreignSmall = await rawPost(origin, "/api/labels", JSON.stringify(label), {
      Cookie: cookie,
      Origin: "https://example.invalid",
      "Content-Type": "application/json",
    });
    assert.equal(foreignSmall.status, 403);

    const foreignLarge = await rawPost(origin, "/api/labels", tooLarge, {
      Cookie: cookie,
      Origin: "https://example.invalid",
      "Content-Type": "application/json",
    });
    assert.equal(foreignLarge.status, 413);
  } finally {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
