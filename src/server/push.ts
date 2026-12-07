import "server-only";
/* Web Push: the VAPID key pair is generated on first use and kept in the database (no key is ever pasted anywhere),
   and the daily job composes one message per person in the hero's voice (src/domain/notify.ts). Payloads carry only
   the message and the page to open; the browser's push service sees encrypted bytes. */
import webpush from "web-push";
import { eq } from "drizzle-orm";
import type { Db } from "@/db/client";
import * as t from "@/db/schema";
import * as game from "@/db/game-repo";
import { safetyPaused } from "@/db/repo";
import { dayRange, hasReview, instancesBetween, planSnapshot } from "@/db/plan-repo";
import { compose } from "@/domain/notify";
import { addDays, localDay } from "@/domain/plan";
import { reviewWindow } from "@/domain/review";
import { hash } from "@/domain/finds";

type Vapid = { publicKey: string; privateKey: string };
/* the contact the push services may use about abuse; the project's public repository, not a personal address */
const SUBJECT = "https://github.com/guilhermeprates2258/life-quest";

export async function vapid(db: Db): Promise<Vapid> {
  return game.getAppKey<Vapid>(db, "vapid", () => webpush.generateVAPIDKeys());
}

export async function sendTo(db: Db, userId: string, payload: { title: string; body: string; url: string; tag?: string }): Promise<number> {
  const keys = await vapid(db);
  const subs = await game.subscriptionsOf(db, userId);
  let ok = 0;
  for (const s of subs) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), {
        vapidDetails: { subject: SUBJECT, publicKey: keys.publicKey, privateKey: keys.privateKey },
        TTL: 12 * 3600,
        urgency: "normal",
      });
      ok++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      /* the browser unsubscribed or the subscription expired: forget it */
      if (code === 404 || code === 410) await game.dropEndpoint(db, s.endpoint);
    }
  }
  return ok;
}

/** Composes and sends today's message for one person; returns what happened (for the job's log). */
export async function notifyOne(db: Db, userId: string, now = new Date()): Promise<string> {
  const s = await planSnapshot(db, userId);
  if (!s.planConfirmedAt) return "sem-plano";
  if (await safetyPaused(db, userId)) return "pausa";
  const tz = s.timezone;
  const { date: today } = localDay(now, tz);
  const seen = s.lastSeenAt;
  const daysAway = seen ? Math.max(0, Math.floor((Date.parse(today) - Date.parse(localDay(seen, tz).date)) / 86_400_000) - 1) : 0;
  await game.generateFinds(db, userId, seen, now);
  const last = await game.lastNotification(db, userId);
  const since = last ? last.createdAt : seen ?? new Date(now.getTime() - 86_400_000);
  const [todayRows, yRows, newFinds, hero] = await Promise.all([
    instancesBetween(db, userId, dayRange(today, tz).from, dayRange(today, tz).to),
    instancesBetween(db, userId, dayRange(addDays(today, -1), tz).from, dayRange(addDays(today, -1), tz).to),
    game.findsSince(db, userId, since),
    db.select({ name: t.heroes.name }).from(t.heroes).where(eq(t.heroes.userId, userId)),
  ]);
  const win = reviewWindow(today, s.reviewWeekday);
  const reviewDue = new Date(today + "T12:00:00Z").getUTCDay() === s.reviewWeekday && !(await hasReview(db, userId, win.weekStart));
  const first = todayRows.find((r) => r.status === "scheduled");
  const n = compose({
    daysAway,
    heroName: hero[0]?.name ?? "",
    todayCount: todayRows.length,
    firstToday: first ? { time: new Intl.DateTimeFormat("pt-BR", { timeZone: tz, hour: "2-digit", minute: "2-digit" }).format(first.start), title: first.title } : null,
    yesterday: { done: yRows.filter((r) => r.status === "done").length, planned: yRows.length },
    newFinds,
    reviewDue: !!reviewDue,
    seed: hash(`${userId}:${today}`),
  });
  if (!n) return "nada";
  if (!(await game.claimNotification(db, userId, today, n.kind, `${n.title} — ${n.body}`))) return "ja-enviada";
  const sent = await sendTo(db, userId, { title: n.title, body: n.body, url: n.url, tag: "lq-dia" });
  await game.markSent(db, userId, today, sent);
  return sent ? n.kind : "sem-entrega";
}

export async function notifyAll(db: Db, now = new Date()) {
  const users = await game.subscribedUsers(db);
  const out: Record<string, number> = {};
  for (const u of users) {
    try {
      const r = await notifyOne(db, u, now);
      out[r] = (out[r] ?? 0) + 1;
    } catch {
      out.erro = (out.erro ?? 0) + 1;
    }
  }
  return { people: users.length, result: out };
}
