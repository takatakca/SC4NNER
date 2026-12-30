import html from "./index.html";
import client from "./dist/client.js";
import { labelConfigInput } from "./src/label-config.ts";
import { imagesAllowed } from "./src/image-check.ts";
import { normalizeGtin } from "./src/validation.ts";
import { createBoundedBodyLogger } from "./server/body-observability.mjs";
const encoder = new TextEncoder();
const logBodyEvent = createBoundedBodyLogger();
const hex = (b) =>
  Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, "0")).join(
    "",
  );
const digest = async (v) =>
  hex(await crypto.subtle.digest("SHA-256", encoder.encode(v)));
// base64url sans Buffer : même code sous Node et sous Cloudflare Workers.
const b64url = (bytes) => {
  let s = "";
  const b = new Uint8Array(bytes);
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return btoa(s).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
};
// Comparaison sans fuite de temps, même forme que la vérification du mot de passe.
const safeEqualText = (a, b) => {
  if (typeof a !== "string" || typeof b !== "string") return false;
  let diff = a.length ^ b.length;
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++)
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
};
const bodyError = (status, code, limitBytes, observedBytes) =>
  Object.assign(new Error(code), {
    status,
    code,
    ...(Number.isFinite(limitBytes) ? { limitBytes } : {}),
    ...(Number.isFinite(observedBytes) ? { observedBytes } : {}),
  });
export async function readBoundedUtf8RequestText(req, maxBytes) {
  const declared = req.headers.get("Content-Length");
  if (declared && /^\d+$/.test(declared)) {
    const declaredBytes = Number(declared);
    if (Number.isSafeInteger(declaredBytes) && declaredBytes > maxBytes)
      throw bodyError(413, "BODY_TOO_LARGE", maxBytes, declaredBytes);
  }
  if (!req.body) return "";
  const reader = req.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk =
        value instanceof Uint8Array ? value : new Uint8Array(value);
      size += chunk.byteLength;
      if (size > maxBytes) {
        try {
          await reader.cancel();
        } catch {
          // Le dépassement reste prioritaire sur une erreur d'annulation.
        }
        throw bodyError(413, "BODY_TOO_LARGE", maxBytes, size);
      }
      chunks.push(chunk);
    }
  } finally {
    try {
      reader.releaseLock();
    } catch {
      // Aucun effet sur la classification de la requête.
    }
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw bodyError(400, "INVALID_UTF8");
  }
}
const isJsonContentType = (value) =>
  typeof value === "string" &&
  value.split(";", 1)[0].trim().toLowerCase() === "application/json";
// Une adresse TAKATAK V1 : https obligatoire, sauf localhost (essais en local).
const httpsUrl = (raw) => {
  try {
    const u = new URL(raw);
    if (u.username || u.password) return null;
    if (u.protocol === "https:") return u;
    if (
      u.protocol === "http:" &&
      (u.hostname === "localhost" || u.hostname === "127.0.0.1")
    )
      return u;
  } catch {
    /* pas une adresse */
  }
  return null;
};
const STATE_COOKIE = "__Host-sc4nner_state";
const SESSION_COOKIE = "__Host-label_session";
const STATE_RE = /^[A-Za-z0-9_-]{43}$/;
const IDENTITY_RE = /^[A-Za-z0-9-]{8,64}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const validEmail = (v) =>
  typeof v === "string" && v.trim().length <= 254 && EMAIL_RE.test(v.trim());
function response(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      ...headers,
    },
  });
}
export default {
  async fetch(req, env) {
    const url = new URL(req.url),
      path = url.pathname;
    const security = {
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "same-origin",
      "X-Frame-Options": "SAMEORIGIN",
      "Content-Security-Policy":
        "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'",
    };
    if (path === "/")
      return new Response(html, {
        headers: { ...security, "Content-Type": "text/html; charset=utf-8" },
      });
    if (path === "/app.js")
      return new Response(client, {
        headers: {
          ...security,
          "Content-Type": "text/javascript; charset=utf-8",
        },
      });
    if (path === "/robots.txt")
      return new Response("User-agent: *\nDisallow: /");
    if (!path.startsWith("/api/") && !path.startsWith("/auth/"))
      return response({ error: "Introuvable" }, 404);
    // Connexion TAKATAK V1 (même pont que BEH4VIOR) : l'inscription et
    // l'identité restent chez TAKATAK ; ici on ne garde que la session.
    const v1 = {
      launch: httpsUrl(env.TAKATAK_SC4NNER_LAUNCH_URL || ""),
      exchange: httpsUrl(env.TAKATAK_SC4NNER_EXCHANGE_URL || ""),
      token: String(env.TAKATAK_SC4NNER_SERVICE_TOKEN || "").trim(),
      product: String(env.SC4NNER_PRODUCT_CODE || "sc4nner").trim() || "sc4nner",
      entitlement:
        String(env.SC4NNER_ENTITLEMENT || "sc4nner_free").trim() ||
        "sc4nner_free",
    };
    // Lien inventaire TAKATAK : même pont, adresse déduite de l'échange
    // (.../sc4nner/exchange devient .../sc4nner/inventory), sauf adresse
    // explicite de l'hôte. Lecture seule : V1 sert le catalogue, aucune
    // donnée d'étiquette ne part vers V1.
    const inventoryOverride = httpsUrl(
      env.TAKATAK_SC4NNER_INVENTORY_URL || "",
    );
    let inventoryDerived = null;
    if (v1.exchange && /\/exchange\/?$/.test(v1.exchange.pathname)) {
      inventoryDerived = new URL(v1.exchange);
      inventoryDerived.pathname = v1.exchange.pathname.replace(
        /\/exchange\/?$/,
        "/inventory",
      );
      inventoryDerived.search = "";
      inventoryDerived.hash = "";
    }
    v1.inventory = inventoryOverride || inventoryDerived;
    const v1Ready = Boolean(v1.launch && v1.exchange && v1.token.length >= 20);
    const redirectTo = (to, cookies = []) => {
      const headers = new Headers({ Location: to, ...security });
      for (const cookie of cookies) headers.append("Set-Cookie", cookie);
      return new Response(null, { status: 303, headers });
    };
    const clearState = () =>
      `${STATE_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
    if (path === "/api/health" && req.method === "GET") {
      try {
        await env.DB.prepare("SELECT id FROM labels LIMIT 1").first();
        await env.DB.prepare("SELECT token FROM sessions LIMIT 1").first();
        return response({ ok: true, database: "ready" });
      } catch {
        return response({ ok: false, database: "unavailable" }, 503);
      }
    }
    // Provisionnement d'un compte TAKATAK lié : TAKATAK V1 appelle cet
    // endpoint serveur à serveur (jeton de service) au moment où un compte
    // identifié autorise SC4NNER. On ne crée qu'un LIEN (identité maître +
    // courriel + nom d'affichage) : l'inscription et l'identité restent
    // chez TAKATAK V1, aucun annuaire d'utilisateurs ici. Idempotent : un
    // second appel met à jour le même lien et répond created:false.
    if (path === "/api/provision" && req.method === "POST") {
      if (!env.DB) return response({ error: "Sauvegarde indisponible." }, 503);
      if (v1.token.length < 20)
        return response({ error: "Provisionnement non configuré." }, 503);
      const auth = req.headers.get("Authorization") || "";
      if (
        !auth.startsWith("Bearer ") ||
        !safeEqualText(auth.slice(7).trim(), v1.token)
      )
        return response({ error: "Non autorisé." }, 401);
      let data = null;
      let raw = "";
      try {
        raw = await readBoundedUtf8RequestText(req, 4_096);
      } catch (error) {
        if (error?.status === 413) {
          logBodyEvent({
            method: req.method,
            path,
            status: 413,
            reason: error?.code,
            limitBytes: error?.limitBytes,
            observedBytes: error?.observedBytes,
          });
          return response({ error: "Requête trop volumineuse." }, 413);
        }
        if (error?.status === 400) {
          logBodyEvent({
            method: req.method,
            path,
            status: 400,
            reason: error?.code,
          });
          return response({ error: "JSON invalide." }, 400);
        }
        throw error;
      }
      try {
        data = JSON.parse(raw);
      } catch {
        logBodyEvent({
          method: req.method,
          path,
          status: 400,
          reason: "INVALID_JSON",
        });
        return response({ error: "JSON invalide." }, 400);
      }
      const masterIdentityId =
        typeof data?.masterIdentityId === "string"
          ? data.masterIdentityId
          : "";
      const email = typeof data?.email === "string" ? data.email.trim() : "";
      const displayName =
        typeof data?.displayName === "string"
          ? data.displayName.slice(0, 80)
          : null;
      if (!IDENTITY_RE.test(masterIdentityId) || !validEmail(email))
        return response({ error: "Compte lié invalide." }, 400);
      if (data.productCode !== undefined && data.productCode !== v1.product)
        return response({ error: "Produit inattendu." }, 400);
      if (data.entitlement !== undefined && data.entitlement !== v1.entitlement)
        return response({ error: "Droit inattendu." }, 400);
      try {
        const now = new Date().toISOString();
        const inserted = await env.DB.prepare(
          "INSERT INTO linked_accounts(master_identity_id,email,display_name,product_code,entitlement,created_at,updated_at) VALUES(?,?,?,?,?,?,?) ON CONFLICT(master_identity_id) DO NOTHING",
        )
          .bind(
            masterIdentityId,
            email,
            displayName,
            v1.product,
            v1.entitlement,
            now,
            now,
          )
          .run();
        const created = inserted.meta.changes > 0;
        if (!created)
          await env.DB.prepare(
            "UPDATE linked_accounts SET email=?,display_name=?,product_code=?,entitlement=?,updated_at=? WHERE master_identity_id=?",
          )
            .bind(
              email,
              displayName,
              v1.product,
              v1.entitlement,
              now,
              masterIdentityId,
            )
            .run();
        return response({ ok: true, provisioned: true, created });
      } catch {
        return response({ error: "Sauvegarde indisponible." }, 503);
      }
    }
    // Coolify / Node : l'espace vient du serveur (WORKSPACE_ID, voir server/app.mjs).
    // Hébergement Sites : il vient de l'en-tête d'identité posé par la plateforme.
    const owner =
      env.WORKSPACE_ID || req.headers.get("oai-authenticated-user-id");
    if (!owner)
      return response({ error: "Connexion à cet espace privé requise." }, 401);
    if (!env.DB) return response({ error: "Sauvegarde indisponible." }, 503);
    if (
      req.method !== "GET" &&
      (req.headers.get("Origin") !== url.origin ||
        req.headers.get("Sec-Fetch-Site") === "cross-site")
    )
      return response({ error: "Origine refusée." }, 403);
    const cookie = (req.headers.get("Cookie") || "").match(
      /(?:^|;\s*)__Host-label_session=([a-f0-9]{64})(?:;|$)/,
    )?.[1];
    const token = cookie ? await digest(cookie) : "";
    // Une session est forgée par le serveur seulement (échange TAKATAK
    // V1) : le propriétaire est l'espace ou une identité V1.
    const sessionRow = token
      ? await env.DB.prepare(
          "SELECT owner, display_name FROM sessions WHERE token=? AND expires>?",
        )
          .bind(token, Date.now())
          .first()
      : null;
    const session =
      sessionRow &&
      (sessionRow.owner === owner || IDENTITY_RE.test(sessionRow.owner))
        ? sessionRow
        : null;
    // Les étiquettes appartiennent à la personne connectée, pas à l'espace.
    const sessionOwner = session ? session.owner : owner;
    try {
      if (path === "/api/session" && req.method === "GET") {
        // Le compte connecté affiche le courriel du compte TAKATAK lié :
        // pour une session TAKATAK V1, on lit le lien provisionné de
        // l'identité (jamais un libellé générique).
        let linkedEmail = null;
        if (session && session.owner !== owner) {
          try {
            const link = await env.DB.prepare(
              "SELECT email FROM linked_accounts WHERE master_identity_id=?",
            )
              .bind(session.owner)
              .first();
            linkedEmail = link?.email ?? null;
          } catch {
            linkedEmail = null;
          }
        }
        return response({
          signedIn: !!session,
          username: session ? session.display_name || null : null,
          email: linkedEmail,
          via: session
            ? session.owner === owner
              ? "workshop"
              : "takatak-v1"
            : null,
          // Rôles du studio : le propriétaire du compte atelier est le
          // directeur (admin) ; une identité TAKATAK V1 est un employé.
          role: session
            ? session.owner === owner
              ? "admin"
              : "employee"
            : null,
        });
      }
      // Connaissances TAKATAK (Knowledge AI) : recherche en arrière-plan
      // dans le catalogue PUBLIC de takatakca/knowledgeAI, réservée aux
      // comptes connectés du studio (les mêmes que le provisionnement).
      // Lecture seule : seule la requête de l'utilisateur part vers l'API
      // publique — jamais de donnée client ni d'identifiant — et le
      // résultat ne remplit aucun champ d'étiquette ; ce sont des
      // références avec provenance, présentées telles quelles. Base
      // surchargeable par KNOWLEDGE_AI_API_URL ; tout échec = liste vide,
      // le studio n'est jamais bloqué.
      if (path === "/api/knowledge" && req.method === "GET") {
        if (!session)
          return response({ error: "Connexion requise." }, 401);
        const q = (url.searchParams.get("q") || "").trim().slice(0, 80);
        if (!q) return response({ ok: true, total: 0, results: [] });
        const limitRaw = Number.parseInt(
          url.searchParams.get("limit") || "3",
          10,
        );
        const limit = Math.min(
          5,
          Math.max(1, Number.isFinite(limitRaw) ? limitRaw : 3),
        );
        let knowledgeBase = "https://knowledgeai-nu.vercel.app";
        try {
          const configured = new URL(String(env.KNOWLEDGE_AI_API_URL || ""));
          if (
            configured.protocol === "https:" ||
            configured.protocol === "http:"
          )
            knowledgeBase =
              configured.origin + configured.pathname.replace(/\/$/, "");
        } catch {
          // Base par défaut ci-dessus.
        }
        try {
          const upstream = await fetch(
            `${knowledgeBase}/api/search?q=${encodeURIComponent(q)}&section=all&limit=${limit}`,
            { signal: AbortSignal.timeout(4000) },
          );
          if (!upstream.ok)
            return response({ ok: false, total: 0, results: [] });
          const data = await upstream.json();
          const results = (
            Array.isArray(data?.results) ? data.results : []
          )
            .filter(
              (item) =>
                typeof item?.source_url === "string" &&
                item.source_url.startsWith(
                  "https://github.com/takatakca/knowledgeAI/",
                ),
            )
            .slice(0, limit)
            .map((item) => ({
              title: String(item.title || item.path || ""),
              section: String(item.section || ""),
              excerpt: String(item.excerpt || item.summary || "").slice(
                0,
                300,
              ),
              source_url: item.source_url,
            }));
          return response({
            ok: true,
            total: Number(data?.total) || results.length,
            results,
          });
        } catch {
          return response({ ok: false, total: 0, results: [] });
        }
      }
      // Connexion TAKATAK V1 : /auth/start lance TAKATAK, /auth/callback
      // échange le code unique contre une session. L'inscription se fait
      // sur takatak.ca (code par courriel ou Google) ; ici, on ne crée aucun compte.
      if (path === "/auth/start" && req.method === "GET") {
        if (!v1Ready)
          return response(
            { error: "Connexion TAKATAK non configurée." },
            503,
          );
        const state = b64url(crypto.getRandomValues(new Uint8Array(32)));
        const to = new URL(v1.launch);
        to.searchParams.set("state", state);
        return redirectTo(to.toString(), [
          `${STATE_COOKIE}=${state}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600`,
        ]);
      }
      if (path === "/auth/callback" && req.method === "GET") {
        if (!v1Ready) return redirectTo("/?auth=not_configured", [clearState()]);
        const code = url.searchParams.get("code") || "";
        const state = url.searchParams.get("state") || "";
        const expected = (req.headers.get("Cookie") || "").match(
          new RegExp(`(?:^|;\\s*)${STATE_COOKIE}=([A-Za-z0-9_-]+)(?:;|$)`),
        )?.[1];
        if (
          !STATE_RE.test(code) ||
          !STATE_RE.test(state) ||
          !expected ||
          !safeEqualText(state, expected)
        )
          return redirectTo("/?auth=invalid", [clearState()]);
        let v1Session = null;
        try {
          const r = await fetch(v1.exchange, {
            method: "POST",
            signal: AbortSignal.timeout(8000),
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${v1.token}`,
            },
            body: JSON.stringify({ code }),
          });
          const j = r.ok ? await r.json() : null;
          if (j && j.ok === true) v1Session = j.session;
        } catch {
          v1Session = null;
        }
        const until = v1Session ? Date.parse(v1Session.expiresAt) : NaN;
        if (
          !v1Session ||
          v1Session.productCode !== v1.product ||
          !Array.isArray(v1Session.entitlements) ||
          !v1Session.entitlements.includes(v1.entitlement) ||
          typeof v1Session.masterIdentityId !== "string" ||
          !IDENTITY_RE.test(v1Session.masterIdentityId) ||
          !(until > Date.now())
        )
          return redirectTo("/?auth=refused", [clearState()]);
        const expires = Math.min(until, Date.now() + 12 * 60 * 60 * 1000);
        const secret = hex(crypto.getRandomValues(new Uint8Array(32)));
        const name =
          typeof v1Session.displayName === "string"
            ? v1Session.displayName.slice(0, 80)
            : null;
        const statements = [
          env.DB.prepare("DELETE FROM sessions WHERE expires<?").bind(
            Date.now(),
          ),
          env.DB.prepare(
            "INSERT INTO sessions(token,owner,display_name,expires) VALUES(?,?,?,?)",
          ).bind(
            await digest(secret),
            v1Session.masterIdentityId,
            name,
            expires,
          ),
        ];
        // Le compte lié est alimenté par la session échangée : si V1 a
        // renvoyé le courriel de l'identité, le lien local le reflète
        // (même upsert que /api/provision, idempotent).
        if (validEmail(v1Session.email)) {
          const now = new Date().toISOString();
          statements.push(
            env.DB.prepare(
              "INSERT INTO linked_accounts(master_identity_id,email,display_name,product_code,entitlement,created_at,updated_at) VALUES(?,?,?,?,?,?,?) ON CONFLICT(master_identity_id) DO UPDATE SET email=excluded.email,display_name=excluded.display_name,product_code=excluded.product_code,entitlement=excluded.entitlement,updated_at=excluded.updated_at",
            ).bind(
              v1Session.masterIdentityId,
              v1Session.email.trim(),
              name,
              v1.product,
              v1.entitlement,
              now,
              now,
            ),
          );
        }
        await env.DB.batch(statements);
        const maxAge = Math.max(1, Math.floor((expires - Date.now()) / 1000));
        return redirectTo("/", [
          clearState(),
          `${SESSION_COOKIE}=${secret}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`,
        ]);
      }
      if (!session)
        return response(
          { error: "Connectez-vous pour accéder à vos étiquettes." },
          401,
        );
      let body = null;
      if (req.method === "POST") {
        if (!isJsonContentType(req.headers.get("Content-Type"))) {
          logBodyEvent({
            method: req.method,
            path,
            status: 415,
            reason: "UNSUPPORTED_MEDIA_TYPE",
          });
          return response({ error: "JSON requis." }, 415);
        }
        let raw = "";
        try {
          raw = await readBoundedUtf8RequestText(req, 4_500_000);
        } catch (error) {
          if (error?.status === 413) {
            logBodyEvent({
              method: req.method,
              path,
              status: 413,
              reason: error?.code,
              limitBytes: error?.limitBytes,
              observedBytes: error?.observedBytes,
            });
            return response({ error: "Fichier trop volumineux." }, 413);
          }
          if (error?.status === 400) {
            logBodyEvent({
              method: req.method,
              path,
              status: 400,
              reason: error?.code,
            });
            return response({ error: "JSON invalide." }, 400);
          }
          throw error;
        }
        try {
          body = JSON.parse(raw);
        } catch {
          logBodyEvent({
            method: req.method,
            path,
            status: 400,
            reason: "INVALID_JSON",
          });
          return response({ error: "JSON invalide." }, 400);
        }
      }
      if (path === "/api/logout" && req.method === "POST") {
        await env.DB.prepare("DELETE FROM sessions WHERE token=? AND owner=?")
          .bind(token, session.owner)
          .run();
        return response({ ok: true }, 200, {
          "Set-Cookie":
            "__Host-label_session=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0",
        });
      }
      if (path === "/api/labels" && req.method === "GET") {
        const { results } = await env.DB.prepare(
          "SELECT id,title,payload,version,updated_at FROM labels WHERE owner=? ORDER BY updated_at DESC LIMIT 200",
        )
          .bind(sessionOwner)
          .all();
        return response({
          labels: results.map((x) => ({
            ...x,
            payload: JSON.parse(x.payload),
          })),
        });
      }
      if (path === "/api/labels" && req.method === "POST") {
        if (
          typeof body.title !== "string" ||
          !body.title.trim() ||
          body.title.length > 160 ||
          !body.payload ||
          typeof body.payload !== "object"
        )
          return response({ error: "Étiquette invalide." }, 400);
        try {
          body.payload.config = labelConfigInput(body.payload.config);
          const p = body.payload.product;
          if (
            !p ||
            typeof p.name !== "string" ||
            !p.name.trim() ||
            p.name.length > 160 ||
            typeof p.sku !== "string" ||
            !p.sku.trim() ||
            p.sku.length > 40 ||
            typeof p.size !== "string" ||
            p.size.length > 80
          )
            return response({ error: "Produit invalide." }, 400);
          if (p.gtin) p.gtin = normalizeGtin(p.gtin);
        } catch {
          return response({ error: "Configuration invalide." }, 400);
        }
        if (!(await imagesAllowed(body.payload.config)))
          return response(
            {
              error:
                "Image endommagée, illisible ou trop grande (12 000 px par côté, 12 mégapixels par image, 48 au total).",
            },
            400,
          );
        // Plus aucun prérequis ne bloque une sauvegarde (ordre du
        // propriétaire du 2026-11-27) : la configuration validée est
        // conservée telle quelle, éléments du studio visuel compris. Les
        // anciens contournements consignés (config.overrides) ne sont plus
        // que de l'historique lu dans les vieux modèles.
        const id = body.id || crypto.randomUUID();
        if (!/^[a-f0-9-]{36}$/.test(id))
          return response({ error: "Identifiant invalide." }, 400);
        const value = JSON.stringify(body.payload);
        if (value.length > 4000000)
          return response({ error: "Étiquette trop volumineuse." }, 413);
        const now = new Date().toISOString();
        if (body.id) {
          const result = await env.DB.prepare(
            "UPDATE labels SET title=?,payload=?,version=version+1,updated_at=? WHERE id=? AND owner=? AND version=?",
          )
            .bind(body.title.trim(), value, now, id, sessionOwner, body.version)
            .run();
          if (!result.meta.changes)
            return response(
              {
                error:
                  "Cette étiquette a changé. Rechargez-la avant de sauvegarder.",
              },
              409,
            );
        } else {
          const n = await env.DB.prepare(
            "SELECT count(*) AS total FROM labels WHERE owner=?",
          )
            .bind(sessionOwner)
            .first();
          if (n.total >= 200)
            return response({ error: "Limite de 200 modèles atteinte." }, 409);
          await env.DB.prepare(
            "INSERT INTO labels(id,owner,title,payload,updated_at) VALUES(?,?,?,?,?)",
          )
            .bind(id, sessionOwner, body.title.trim(), value, now)
            .run();
        }
        const saved = await env.DB.prepare(
          "SELECT id,version,updated_at FROM labels WHERE id=? AND owner=?",
        )
          .bind(id, sessionOwner)
          .first();
        return response({ ok: true, ...saved });
      }
      // Catalogue de l'inventaire TAKATAK de la personne connectée : le
      // studio peut partir d'un produit réel, pour que le code imprimé soit
      // celui de l'inventaire. Le compte atelier n'a pas d'inventaire V1.
      if (path === "/api/inventory/products" && req.method === "GET") {
        if (session.owner === owner)
          return response({
            ok: true,
            linked: false,
            reason: "workshop",
            workspaces: [],
          });
        if (!v1Ready || !v1.inventory)
          return response({
            ok: true,
            linked: false,
            reason: "not_configured",
            workspaces: [],
          });
        let upstream = null;
        try {
          const r = await fetch(v1.inventory, {
            method: "POST",
            signal: AbortSignal.timeout(8000),
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${v1.token}`,
            },
            body: JSON.stringify({ masterIdentityId: session.owner }),
          });
          if (r.ok) upstream = await r.json();
        } catch {
          upstream = null;
        }
        if (
          !upstream ||
          upstream.ok !== true ||
          !Array.isArray(upstream.workspaces)
        )
          return response(
            { error: "Inventaire TAKATAK injoignable. Réessayez." },
            502,
          );
        return response({
          ok: true,
          linked: upstream.linked === true,
          ...(typeof upstream.reason === "string"
            ? { reason: upstream.reason }
            : {}),
          workspaces: upstream.workspaces,
        });
      }
      return response({ error: "Introuvable" }, 404);
    } catch (error) {
      console.error("labels request failed", error?.name);
      return response({ error: "Action impossible. Réessayez." }, 500);
    }
  },
};
