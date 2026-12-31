import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import worker from "../dist/server/index.js";
export function fixture() {
  const db = new DatabaseSync(":memory:");
  db.exec(
    readFileSync(
      new URL("../drizzle/0000_labels.sql", import.meta.url),
      "utf8",
    ).replaceAll("--> statement-breakpoint", ""),
  );
  // La colonne du nom d'affichage V1, comme la migration 0001 en production.
  db.exec(
    readFileSync(
      new URL("../drizzle/0001_v1_display_name.sql", import.meta.url),
      "utf8",
    ),
  );
  // La table des réglages (code maître d'override haché), migration 0002.
  db.exec(
    readFileSync(
      new URL("../drizzle/0002_settings.sql", import.meta.url),
      "utf8",
    ),
  );
  const DB = {
    prepare(sql) {
      let args = [];
      return {
        bind(...x) {
          args = x;
          return this;
        },
        async first() {
          return db.prepare(sql).get(...args) || null;
        },
        async all() {
          return { results: db.prepare(sql).all(...args) };
        },
        async run() {
          const r = db.prepare(sql).run(...args);
          return { meta: { changes: Number(r.changes) } };
        },
      };
    },
    batch(statements) {
      return Promise.all(statements.map((x) => x.run()));
    },
  };
  return {
    DB,
    // Session forgée en base (la connexion locale n'existe plus) : le
    // cookie vaut le secret, la base garde son empreinte SHA-256.
    mintSession(owner, displayName = "test") {
      const secret = "b2".repeat(32);
      const token = createHash("sha256").update(secret).digest("hex");
      db.prepare(
        "INSERT OR REPLACE INTO sessions(token,owner,display_name,expires) VALUES(?,?,?,?)",
      ).run(token, owner, displayName, Date.now() + 28800000);
      return secret;
    },
  };
}
test("session protégée, cookie, CSRF, owner scoping and logout", async () => {
  const env = fixture();
  const req = (path, body, options = {}) =>
    worker.fetch(
      new Request("https://labels.test/api/" + path, {
        method: body ? "POST" : "GET",
        headers: {
          "oai-authenticated-user-id": "owner-a",
          ...(body
            ? {
                Origin: "https://labels.test",
                "Content-Type": "application/json",
              }
            : {}),
          ...options,
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      }),
      env,
    );
  assert.equal((await req("labels")).status, 401);
  // La route de l'ancien compte local a disparu : garde de session.
  assert.equal(
    (await req("login", { username: "test", password: "Test-Only-Password" }))
      .status,
    401,
  );
  const cookie = `__Host-label_session=${env.mintSession("owner-a")}`;
  assert.equal(
    (await req("labels", undefined, { Cookie: cookie })).status,
    200,
  );
  assert.equal(
    (
      await req("labels", undefined, {
        Cookie: cookie,
        "oai-authenticated-user-id": "owner-b",
      })
    ).status,
    401,
  );
  assert.equal(
    (await req("session", undefined, { "oai-authenticated-user-id": "" }))
      .status,
    401,
  );
  // Écriture d'une autre origine : refusée même avec la session.
  assert.equal(
    (
      await req(
        "labels",
        { title: "bad", payload: {} },
        { Cookie: cookie, Origin: "https://evil.test" },
      )
    ).status,
    403,
  );
  assert.equal(
    (await req("labels", { title: "bad", payload: {} }, { Cookie: cookie }))
      .status,
    400,
  );
  await req("logout", {}, { Cookie: cookie });
  assert.equal(
    (await req("labels", undefined, { Cookie: cookie })).status,
    401,
  );
});

test("complete form flow: session, server save, reload, vector PDF and scanner", async () => {
  const { JSDOM } = await import("jsdom");
  const env = fixture();
  let cookie = `__Host-label_session=${env.mintSession("qa-owner")}`,
    download;
  const create = () => {
    const dom = new JSDOM(
      readFileSync(new URL("../index.html", import.meta.url), "utf8"),
      { url: "https://labels.test", runScripts: "outside-only" },
    );
    const w = dom.window;
    w.TextEncoder = TextEncoder;
    w.TextDecoder = TextDecoder;
    w.Blob = Blob;
    w.URL.createObjectURL = (b) => {
      download = b;
      return "blob:qa";
    };
    w.URL.revokeObjectURL = () => {};
    w.HTMLAnchorElement.prototype.click = function () {};
    w.fetch = async (path, opts = {}) => {
      const res = await worker.fetch(
        new Request("https://labels.test" + path, {
          ...opts,
          headers: {
            ...opts.headers,
            Origin: "https://labels.test",
            "oai-authenticated-user-id": "qa-owner",
            Cookie: cookie,
          },
        }),
        env,
      );
      if (res.headers.has("Set-Cookie"))
        cookie = res.headers.get("Set-Cookie").split(";")[0];
      return res;
    };
    w.eval(readFileSync(new URL("../dist/client.js", import.meta.url), "utf8"));
    return dom;
  };
  const wait = async (fn) => {
    for (let i = 0; i < 200; i++) {
      if (fn()) return;
      await new Promise((r) => setTimeout(r, 10));
    }
    throw Error("UI condition timed out");
  };
  let dom = create(),
    w = dom.window,
    d = w.document;
  await wait(
    () => !d.querySelector("#app").hidden && d.querySelector("#preview svg"),
  );
  d.querySelector("#size").value = "250 g";
  d.querySelector("#size").dispatchEvent(
    new w.Event("input", { bubbles: true }),
  );
  d.querySelector("#save").click();
  await wait(() =>
    d.querySelector("#messages").textContent.includes("sauvegardée"),
  );
  assert.equal(d.querySelector("#saved").options.length, 2);
  d.querySelector("#pdf").click();
  await wait(() => !!download);
  assert.equal((await download.text()).slice(0, 4), "%PDF");
  d.querySelector("#scan").value = "AISSA";
  d.querySelector("#scan").dispatchEvent(new w.Event("input"));
  assert.match(d.querySelector("#scan-result").textContent, /correspondante/);
  // Lecteur clavier : chaque lecture finit par Entrée ; la suivante doit
  // remplacer la précédente et non s'y ajouter (issue #13).
  const field = d.querySelector("#scan");
  const scannerTypes = (code) => {
    field.setRangeText(code, field.selectionStart, field.selectionEnd, "end");
    field.dispatchEvent(new w.Event("input"));
  };
  const enter = () =>
    field.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Enter" }));
  field.value = "";
  for (const code of ["AISSA", "AISSA", "AUTRE", "AISSA"]) {
    scannerTypes(code);
    enter();
    assert.equal(field.value, code);
    assert.match(
      d.querySelector("#scan-result").textContent,
      code === "AISSA" ? /correspondante/ : /En attente/,
    );
  }
  // A previous match is not evidence for an edited or newly loaded label.
  const result = d.querySelector("#scan-result");
  for (const id of ["sku", "gtin"]) {
    const control = d.querySelector("#" + id);
    const old = control.value;
    control.value = id === "sku" ? "AUTRE" : "036000291452";
    control.dispatchEvent(new w.Event("input", { bubbles: true }));
    assert.equal(field.value, "");
    assert.doesNotMatch(result.textContent, /correspondante/);
    control.value = old;
    control.dispatchEvent(new w.Event("input", { bubbles: true }));
    scannerTypes("AISSA");
    enter();
    assert.match(result.textContent, /correspondante/);
  }
  d.querySelector("#new").click();
  assert.equal(field.value, "");
  assert.doesNotMatch(result.textContent, /correspondante/);
  dom.window.close();
  dom = create();
  w = dom.window;
  d = w.document;
  await wait(
    () =>
      !d.querySelector("#app").hidden &&
      d.querySelector("#saved").options.length === 2,
  );
  d.querySelector("#saved").selectedIndex = 1;
  d.querySelector("#saved").dispatchEvent(new w.Event("change"));
  await wait(() => d.querySelector("#size").value === "250 g");
  assert.equal(d.querySelector("#brand").value, "MIEL AISSA");
  const count = await env.DB.prepare(
    "SELECT count(*) AS total FROM labels",
  ).first();
  assert.equal(count.total, 1);
  d.querySelector("#logout").click();
  await wait(() => cookie === "__Host-label_session=");
  dom.window.close();
});

test("logo visible, preset miel et points à vérifier facultatifs", async () => {
  const { JSDOM } = await import("jsdom");
  const env = fixture();
  let cookie = `__Host-label_session=${env.mintSession("qa-owner")}`;
  const create = () => {
    const dom = new JSDOM(
      readFileSync(new URL("../index.html", import.meta.url), "utf8"),
      { url: "https://labels.test", runScripts: "outside-only" },
    );
    const w = dom.window;
    w.TextEncoder = TextEncoder;
    w.TextDecoder = TextDecoder;
    w.Blob = Blob;
    w.URL.createObjectURL = () => "blob:qa";
    w.URL.revokeObjectURL = () => {};
    w.fetch = async (path, opts = {}) => {
      const res = await worker.fetch(
        new Request("https://labels.test" + path, {
          ...opts,
          headers: {
            ...opts.headers,
            Origin: "https://labels.test",
            "oai-authenticated-user-id": "qa-owner",
            Cookie: cookie,
          },
        }),
        env,
      );
      if (res.headers.has("Set-Cookie"))
        cookie = res.headers.get("Set-Cookie").split(";")[0];
      return res;
    };
    w.eval(readFileSync(new URL("../dist/client.js", import.meta.url), "utf8"));
    return dom;
  };
  const wait = async (fn) => {
    for (let i = 0; i < 200; i++) {
      if (fn()) return;
      await new Promise((r) => setTimeout(r, 10));
    }
    throw Error("UI condition timed out");
  };
  let dom = create(),
    w = dom.window,
    d = w.document;
  await wait(
    () => !d.querySelector("#app").hidden && d.querySelector("#preview svg"),
  );
  // Le champ logo est là dès l'ouverture (section 1), outils masqués sans logo.
  assert.ok(d.querySelector("#logo-file"));
  assert.equal(d.querySelector("#logo-tools").hidden, true);
  // Les réglages du directeur (code maître) ont disparu avec le mécanisme
  // de contournement (ordre du propriétaire, 2026-11-27).
  assert.equal(d.querySelector("#admin-settings"), null);
  // Preset miel : on repart d'ingrédients libres, puis on coche le preset.
  const hp = d.querySelector("#honeyPreset");
  hp.checked = false;
  hp.dispatchEvent(new w.Event("change", { bubbles: true }));
  d.querySelector("#ingredientsFr").value = "Miel, eau";
  d.querySelector("#ingredientsFr").dispatchEvent(
    new w.Event("input", { bubbles: true }),
  );
  hp.checked = true;
  hp.dispatchEvent(new w.Event("change", { bubbles: true }));
  await wait(
    () => d.querySelector("#ingredientsFr").value === "Miel / Honey",
  );
  assert.equal(d.querySelector("#noBestBefore").checked, true);
  await wait(() => d.querySelector("#bestBefore").disabled === true);
  // Sauvegarde : aucun prérequis ne bloque, le panneau ne propose que
  // des points à vérifier facultatifs, sans aucun contournement.
  d.querySelector("#size").value = "250 g";
  d.querySelector("#size").dispatchEvent(
    new w.Event("input", { bubbles: true }),
  );
  d.querySelector("#save").click();
  await wait(() =>
    d.querySelector("#messages").textContent.includes("sauvegardée"),
  );
  assert.match(
    d.querySelector("#overrides").textContent,
    /Points à vérifier \(facultatif\)/,
  );
  assert.equal(d.querySelector("#overrides [data-override]"), null);
  assert.equal(d.querySelector("#pdf").disabled, false);
  // Logo posé par l'API (le même payload que le formulaire enverrait) :
  // il doit survivre à la sauvegarde et apparaître dans l'aperçu.
  const { labels } = await (await w.fetch("/api/labels")).json();
  assert.equal(labels.length, 1);
  const savedLabel = labels[0];
  const TINY_PNG =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
  const upd = await w.fetch("/api/labels", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      id: savedLabel.id,
      version: savedLabel.version,
      title: savedLabel.title,
      payload: {
        product: savedLabel.payload.product,
        config: {
          ...savedLabel.payload.config,
          logoImage: TINY_PNG,
          logoRatio: 1,
          logoWidthMm: 30,
          noBestBefore: true,
          bestBefore: "2027-06-30",
        },
      },
    }),
  });
  assert.equal(upd.status, 200);
  dom.window.close();
  dom = create();
  w = dom.window;
  d = w.document;
  await wait(
    () =>
      !d.querySelector("#app").hidden &&
      d.querySelector("#saved").options.length === 2,
  );
  d.querySelector("#saved").selectedIndex = 1;
  d.querySelector("#saved").dispatchEvent(new w.Event("change"));
  await wait(() => d.querySelector("#preview svg image"));
  assert.equal(d.querySelector("#logo-tools").hidden, false);
  assert.ok(
    d.querySelector("#logo-thumb").src.startsWith("data:image/png"),
  );
  // « Sans date d'expiration » : aucune date imprimée malgré le champ rempli.
  assert.ok(
    !d.querySelector("#preview svg").textContent.includes("Meilleur avant"),
  );
  dom.window.close();
});

test("studio libre : mode libre, fond, sauvegarde des positions, relecture et PDF", async () => {
  const { JSDOM } = await import("jsdom");
  const env = fixture();
  let cookie = `__Host-label_session=${env.mintSession("qa-owner")}`,
    download;
  const create = () => {
    const dom = new JSDOM(
      readFileSync(new URL("../index.html", import.meta.url), "utf8"),
      { url: "https://labels.test", runScripts: "outside-only" },
    );
    const w = dom.window;
    w.TextEncoder = TextEncoder;
    w.TextDecoder = TextDecoder;
    w.Blob = Blob;
    w.URL.createObjectURL = (b) => {
      download = b;
      return "blob:qa";
    };
    w.URL.revokeObjectURL = () => {};
    w.HTMLAnchorElement.prototype.click = function () {};
    w.fetch = async (path, opts = {}) => {
      const res = await worker.fetch(
        new Request("https://labels.test" + path, {
          ...opts,
          headers: {
            ...opts.headers,
            Origin: "https://labels.test",
            "oai-authenticated-user-id": "qa-owner",
            Cookie: cookie,
          },
        }),
        env,
      );
      if (res.headers.has("Set-Cookie"))
        cookie = res.headers.get("Set-Cookie").split(";")[0];
      return res;
    };
    w.eval(readFileSync(new URL("../dist/client.js", import.meta.url), "utf8"));
    return dom;
  };
  const wait = async (fn) => {
    for (let i = 0; i < 200; i++) {
      if (fn()) return;
      await new Promise((r) => setTimeout(r, 10));
    }
    throw Error("UI condition timed out");
  };
  let dom = create(),
    w = dom.window,
    d = w.document;
  await wait(
    () => !d.querySelector("#app").hidden && d.querySelector("#preview svg"),
  );
  // Passage en mode libre : les éléments du modèle sont posés sur le
  // canevas, chacun dans un groupe déplaçable.
  d.querySelector("#free-mode").click();
  await wait(() => d.querySelector("#preview svg [data-el]"));
  assert.equal(d.querySelector("#free-tools").hidden, false);
  assert.ok(d.querySelectorAll("#preview svg [data-el]").length >= 4);
  // Fond de couleur choisi par l'utilisateur.
  const bg = d.querySelector("#bg-colour");
  bg.value = "#102030";
  bg.dispatchEvent(new w.Event("input", { bubbles: true }));
  await wait(() => d.querySelector('#preview svg rect[fill="#102030"]'));
  // Sauvegarde sans poids net saisi et sans aucune vérification complétée :
  // rien ne bloque, les positions partent avec le modèle.
  d.querySelector("#save").click();
  await wait(() =>
    d.querySelector("#messages").textContent.includes("sauvegardée"),
  );
  const { labels } = await (await w.fetch("/api/labels")).json();
  assert.equal(labels.length, 1);
  const savedConfig = labels[0].payload.config;
  assert.equal(savedConfig.background, "#102030");
  assert.ok(savedConfig.elements.length >= 4);
  const barcodeEl = savedConfig.elements.find((e) => e.kind === "barcode");
  assert.ok(barcodeEl);
  assert.equal(typeof barcodeEl.x, "number");
  assert.equal(typeof barcodeEl.y, "number");
  // Le PDF se produit depuis le canevas libre.
  d.querySelector("#pdf").click();
  await wait(() => !!download);
  assert.equal((await download.text()).slice(0, 4), "%PDF");
  dom.window.close();
  // Relecture après rechargement : le modèle revient en mode libre, avec
  // ses éléments déplaçables et son fond.
  dom = create();
  w = dom.window;
  d = w.document;
  await wait(
    () =>
      !d.querySelector("#app").hidden &&
      d.querySelector("#saved").options.length === 2,
  );
  d.querySelector("#saved").selectedIndex = 1;
  d.querySelector("#saved").dispatchEvent(new w.Event("change"));
  await wait(() => d.querySelector("#preview svg [data-el]"));
  assert.equal(d.querySelector("#free-tools").hidden, false);
  assert.ok(d.querySelector('#preview svg rect[fill="#102030"]'));
  dom.window.close();
});

test("panneau Connaissances : références avec source, rien dans l'étiquette", async () => {
  const { JSDOM } = await import("jsdom");
  const { createServer } = await import("node:http");
  // Faux catalogue public : une référence valide, une hors provenance.
  let lastUrl = "";
  const upstream = createServer((req, res) => {
    lastUrl = req.url || "";
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        total: 2,
        results: [
          {
            title: "Guide code-barres",
            section: "guides",
            excerpt: "<b>pas du HTML</b>",
            source_url:
              "https://github.com/takatakca/knowledgeAI/blob/main/guides/x.md",
          },
          {
            title: "Hors provenance",
            source_url: "https://exemple.test/x",
          },
        ],
      }),
    );
  });
  await new Promise((r) => upstream.listen(0, "127.0.0.1", r));
  const env = {
    ...fixture(),
    KNOWLEDGE_AI_API_URL: `http://127.0.0.1:${upstream.address().port}`,
  };
  const cookie = `__Host-label_session=${env.mintSession("qa-know")}`;
  const dom = new JSDOM(
    readFileSync(new URL("../index.html", import.meta.url), "utf8"),
    { url: "https://labels.test", runScripts: "outside-only" },
  );
  const w = dom.window,
    d = w.document;
  w.TextEncoder = TextEncoder;
  w.TextDecoder = TextDecoder;
  w.fetch = (path, opts = {}) =>
    worker.fetch(
      new Request("https://labels.test" + path, {
        ...opts,
        headers: {
          ...opts.headers,
          Origin: "https://labels.test",
          "oai-authenticated-user-id": "qa-know",
          Cookie: cookie,
        },
      }),
      env,
    );
  w.eval(readFileSync(new URL("../dist/client.js", import.meta.url), "utf8"));
  const wait = async (fn) => {
    for (let i = 0; i < 300; i++) {
      if (fn()) return;
      await new Promise((r) => setTimeout(r, 10));
    }
    throw Error("UI condition timed out");
  };
  await wait(() => !d.querySelector("#app").hidden);
  assert.ok(d.querySelector("#knowledge summary"), "panneau visible");
  const before = d.querySelector("#brand").value;
  d.querySelector("#knowledge-q").value = "code-barres";
  d.querySelector("#knowledge-form").dispatchEvent(
    new w.Event("submit", { cancelable: true }),
  );
  await wait(() => d.querySelectorAll("#knowledge-results li").length > 0);
  const items = d.querySelectorAll("#knowledge-results li");
  assert.equal(items.length, 1, "la source étrangère est écartée");
  const link = items[0].querySelector("a");
  assert.equal(link.textContent, "Guide code-barres");
  assert.match(link.href, /^https:\/\/github\.com\/takatakca\/knowledgeAI\//);
  assert.equal(link.rel, "noopener noreferrer");
  // L'extrait est du texte, jamais du HTML interprété.
  assert.equal(items[0].querySelector("b"), null);
  assert.match(items[0].textContent, /<b>pas du HTML<\/b>/);
  assert.match(lastUrl, /q=code-barres/);
  // Aucun champ d'étiquette n'a bougé.
  assert.equal(d.querySelector("#brand").value, before);
  dom.window.close();
  await new Promise((r) => upstream.close(r));
});

test("studio : tableau nutritif généré saisi, posé, sauvegardé, relu et imprimé", async () => {
  const { JSDOM } = await import("jsdom");
  const env = fixture();
  let cookie = `__Host-label_session=${env.mintSession("qa-nf")}`,
    download;
  const create = () => {
    const dom = new JSDOM(
      readFileSync(new URL("../index.html", import.meta.url), "utf8"),
      { url: "https://labels.test", runScripts: "outside-only" },
    );
    const w = dom.window;
    w.TextEncoder = TextEncoder;
    w.TextDecoder = TextDecoder;
    w.Blob = Blob;
    w.URL.createObjectURL = (b) => {
      download = b;
      return "blob:qa";
    };
    w.URL.revokeObjectURL = () => {};
    w.HTMLAnchorElement.prototype.click = function () {};
    w.fetch = async (path, opts = {}) => {
      const res = await worker.fetch(
        new Request("https://labels.test" + path, {
          ...opts,
          headers: {
            ...opts.headers,
            Origin: "https://labels.test",
            "oai-authenticated-user-id": "qa-nf",
            Cookie: cookie,
          },
        }),
        env,
      );
      if (res.headers.has("Set-Cookie"))
        cookie = res.headers.get("Set-Cookie").split(";")[0];
      return res;
    };
    w.eval(readFileSync(new URL("../dist/client.js", import.meta.url), "utf8"));
    return dom;
  };
  const wait = async (fn) => {
    for (let i = 0; i < 300; i++) {
      if (fn()) return;
      await new Promise((r) => setTimeout(r, 10));
    }
    throw Error("UI condition timed out");
  };
  let dom = create(),
    w = dom.window,
    d = w.document;
  await wait(
    () => !d.querySelector("#app").hidden && d.querySelector("#preview svg"),
  );
  const type = (id, value) => {
    const el = d.querySelector("#" + id);
    el.value = value;
    el.dispatchEvent(new w.Event("input", { bubbles: true }));
  };
  type("nf-servingFr", "1 c. à soupe (21 g)");
  type("nf-servingEn", "1 tbsp (21 g)");
  type("nf-calories", "60");
  type("nf-sugars", "17");
  type("nf-sugarsDv", "17");
  d.querySelector("#free-mode").click();
  await wait(() => !d.querySelector("#free-tools").hidden);
  d.querySelector("#add-nutrition-table").click();
  await wait(() =>
    [...d.querySelectorAll("#preview svg text")].some(
      (t) => t.textContent === "Nutrition Facts",
    ),
  );
  assert.ok(d.querySelector("#nutrition-facts").open);
  const texts = () =>
    [...d.querySelectorAll("#preview svg text")].map((t) => t.textContent);
  assert.ok(texts().includes("Calories 60"));
  assert.ok(texts().includes("17 g"));
  // Aucune quantité inventée pour les champs laissés vides.
  assert.ok(!texts().some((t) => / g$/.test(t) && t !== "17 g"));
  d.querySelector("#save").click();
  await wait(() =>
    d.querySelector("#messages").textContent.includes("sauvegardée"),
  );
  const { labels } = await (await w.fetch("/api/labels")).json();
  const saved = labels[0].payload.config;
  assert.equal(saved.nutritionFacts.sugars, "17");
  assert.equal(saved.nutritionFacts.fat, "");
  assert.ok(saved.elements.some((e) => e.kind === "nutritionTable"));
  d.querySelector("#pdf").click();
  await wait(() => !!download);
  assert.equal((await download.text()).slice(0, 4), "%PDF");
  dom.window.close();
  dom = create();
  w = dom.window;
  d = w.document;
  await wait(
    () =>
      !d.querySelector("#app").hidden &&
      d.querySelector("#saved").options.length === 2,
  );
  d.querySelector("#saved").selectedIndex = 1;
  d.querySelector("#saved").dispatchEvent(new w.Event("change"));
  await wait(() => d.querySelector("#nf-sugars").value === "17");
  assert.equal(d.querySelector("#nf-servingEn").value, "1 tbsp (21 g)");
  await wait(() =>
    [...d.querySelectorAll("#preview svg text")].some(
      (t) => t.textContent === "Nutrition Facts",
    ),
  );
  dom.window.close();
});
