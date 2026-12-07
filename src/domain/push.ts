/* Which push endpoints the server will ever send to: only the browsers' own push services. A subscription is data
   the browser hands over, so without this list anyone could make the server POST to an address of their choice. */
const HOSTS = [/^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^web\.push\.apple\.com$/, /^[a-z0-9-]+\.notify\.windows\.com$/, /^push\.services\.mozilla\.com$/];
const B64URL = /^[A-Za-z0-9_-]+={0,2}$/;

export type Subscription = { endpoint: string; p256dh: string; auth: string };

export function validSubscription(x: unknown): Subscription | null {
  const o = (x ?? {}) as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };
  if (typeof o.endpoint !== "string" || o.endpoint.length > 1000) return null;
  let u: URL;
  try { u = new URL(o.endpoint); } catch { return null; }
  if (u.protocol !== "https:" || u.port || !HOSTS.some((h) => h.test(u.hostname))) return null;
  const p = o.keys?.p256dh, a = o.keys?.auth;
  if (typeof p !== "string" || typeof a !== "string" || !B64URL.test(p) || !B64URL.test(a) || p.length < 80 || p.length > 100 || a.length < 16 || a.length > 32) return null;
  return { endpoint: o.endpoint, p256dh: p, auth: a };
}
