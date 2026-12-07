/* What the hero finds while the person is away: the day is cut in 8-hour windows and each window may hold a key or a
   chest (decided by a hash of the person and the window, so it is the same no matter when it is computed). The hero
   only searches while the person keeps showing up: two days without opening the app and it stops. */
export const WINDOW_MS = 8 * 3_600_000;
export const SEARCH_LIMIT_MS = 48 * 3_600_000;
/** unclaimed finds stop piling up past this */
export const MAX_WAITING = 6;

export type FindKind = "bau" | "chave";

export const windowOf = (at: Date) => Math.floor(at.getTime() / WINDOW_MS);
export const windowStart = (w: number) => new Date(w * WINDOW_MS);

/** FNV-1a: a small, stable string hash (not for security; only to make the roll repeatable). */
export function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}

/** About one find a day on average: 1 in 5 windows a chest, 3 in 20 a key. */
export function roll(userId: string, w: number): FindKind | null {
  const r = hash(`${userId}:${w}`) % 100;
  return r < 20 ? "bau" : r < 35 ? "chave" : null;
}

/** Whether the hero is still searching at a moment, given when the app was last opened. */
export const searching = (lastSeen: Date | null, at: Date) => !!lastSeen && at.getTime() - lastSeen.getTime() <= SEARCH_LIMIT_MS;

/** The completed windows after the last visit in which the hero was still searching, with what each one holds. */
export function awayFinds(userId: string, lastSeen: Date | null, now: Date): { window: number; kind: FindKind; foundAt: Date }[] {
  if (!lastSeen) return [];
  const out: { window: number; kind: FindKind; foundAt: Date }[] = [];
  /* the first full window after the visit, up to the last one that has ended */
  for (let w = windowOf(lastSeen) + 1; w < windowOf(now); w++) {
    const mid = new Date(windowStart(w).getTime() + WINDOW_MS / 2);
    if (!searching(lastSeen, windowStart(w))) break;
    const k = roll(userId, w);
    if (k) out.push({ window: w, kind: k, foundAt: mid });
  }
  return out;
}
