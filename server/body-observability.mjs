const BODY_EVENT_REASONS = new Set([
  "BODY_TOO_LARGE",
  "INVALID_UTF8",
  "INVALID_JSON",
  "UNSUPPORTED_MEDIA_TYPE",
]);
const normalizeMethod = (value) => {
  const method = String(value || "").toUpperCase();
  return /^(GET|HEAD|POST|PUT|PATCH|DELETE|OPTIONS)$/.test(method)
    ? method
    : "OTHER";
};
const normalizePath = (value) => {
  if (
    value === "/api/provision" ||
    value === "/api/labels" ||
    value === "/api/logout"
  )
    return value;
  return typeof value === "string" && value.startsWith("/api/")
    ? "/api/*"
    : "/other";
};
const safeBytes = (value) =>
  Number.isSafeInteger(value) && value >= 0 ? value : null;

export function createBoundedBodyLogger({
  warn = console.warn,
  now = Date.now,
  windowMs = 60_000,
  maxKeys = 32,
} = {}) {
  const lastByKey = new Map();
  return (event = {}) => {
    const method = normalizeMethod(event.method);
    const path = normalizePath(event.path);
    const status =
      Number.isInteger(event.status) && event.status >= 400 && event.status <= 599
        ? event.status
        : 500;
    const reason = BODY_EVENT_REASONS.has(event.reason)
      ? event.reason
      : "BODY_REJECTED";
    const key = `${method}|${path}|${status}|${reason}`;
    const stamp = Number(now());
    const prior = lastByKey.get(key);
    if (
      Number.isFinite(stamp) &&
      prior !== undefined &&
      stamp - prior < windowMs
    )
      return false;

    if (!lastByKey.has(key) && lastByKey.size >= maxKeys) {
      let oldestKey = null;
      let oldestAt = Infinity;
      for (const [candidate, at] of lastByKey) {
        if (at < oldestAt) {
          oldestAt = at;
          oldestKey = candidate;
        }
      }
      if (oldestKey !== null) lastByKey.delete(oldestKey);
    }
    lastByKey.set(key, Number.isFinite(stamp) ? stamp : 0);

    const payload = {
      event: "request_body_rejected",
      method,
      path,
      status,
      reason,
    };
    const limitBytes = safeBytes(event.limitBytes);
    const observedBytes = safeBytes(event.observedBytes);
    if (limitBytes !== null) payload.limitBytes = limitBytes;
    if (observedBytes !== null) payload.observedBytes = observedBytes;
    warn("[sc4nner] request body", payload);
    return true;
  };
}
