/* The game's persistence (its own state and what the hero finds while the person is away) and the push
   notification bookkeeping. Nothing here touches the plan: the game is a mirror of life, never the other way round. */
import { and, desc, eq, gte, inArray, isNull, sql } from "drizzle-orm";
import type { Db } from "./client";
import * as t from "./schema";
import { awayFinds, MAX_WAITING } from "@/domain/finds";

/* ---------------------------------------------------------------- game state */
export async function loadGameState(db: Db, userId: string): Promise<Record<string, unknown> | null> {
  const [r] = await db.select({ state: t.gameStates.state }).from(t.gameStates).where(eq(t.gameStates.userId, userId));
  return (r?.state as Record<string, unknown>) ?? null;
}

export async function saveGameState(db: Db, userId: string, state: Record<string, unknown>, claimed: string[]) {
  await db.transaction(async (tx) => {
    await tx.insert(t.gameStates).values({ userId, state }).onConflictDoUpdate({ target: t.gameStates.userId, set: { state, updatedAt: new Date() } });
    if (claimed.length) await tx.update(t.gameFinds).set({ claimedAt: new Date() }).where(and(eq(t.gameFinds.userId, userId), inArray(t.gameFinds.id, claimed), isNull(t.gameFinds.claimedAt)));
  });
}

/* ---------------------------------------------------------------- finds */
/** Writes what the hero found since the last visit (idempotent: one find per window, never past the waiting cap). */
export async function generateFinds(db: Db, userId: string, lastSeen: Date | null, now = new Date()): Promise<number> {
  const finds = awayFinds(userId, lastSeen, now);
  if (!finds.length) return 0;
  const [w] = await db.select({ n: sql<number>`count(*)::int` }).from(t.gameFinds).where(and(eq(t.gameFinds.userId, userId), isNull(t.gameFinds.claimedAt)));
  const room = Math.max(0, MAX_WAITING - (w?.n ?? 0));
  if (!room) return 0;
  const rows = await db
    .insert(t.gameFinds)
    .values(finds.slice(0, room).map((f) => ({ userId, kind: f.kind, window: f.window, foundAt: f.foundAt })))
    .onConflictDoNothing()
    .returning({ id: t.gameFinds.id });
  return rows.length;
}

export async function waitingFinds(db: Db, userId: string) {
  return db
    .select({ id: t.gameFinds.id, kind: t.gameFinds.kind, foundAt: t.gameFinds.foundAt })
    .from(t.gameFinds)
    .where(and(eq(t.gameFinds.userId, userId), isNull(t.gameFinds.claimedAt)))
    .orderBy(t.gameFinds.foundAt);
}

export async function findsSince(db: Db, userId: string, since: Date) {
  const rows = await db.select({ kind: t.gameFinds.kind }).from(t.gameFinds).where(and(eq(t.gameFinds.userId, userId), isNull(t.gameFinds.claimedAt), gte(t.gameFinds.foundAt, since)));
  return { chests: rows.filter((r) => r.kind === "bau").length, keys: rows.filter((r) => r.kind === "chave").length };
}

/* ---------------------------------------------------------------- push */
export async function getAppKey<T>(db: Db, name: string, create: () => T): Promise<T> {
  const [hit] = await db.select({ value: t.appKeys.value }).from(t.appKeys).where(eq(t.appKeys.name, name));
  if (hit) return hit.value as T;
  /* two first requests at once: one insert wins and both read the winner */
  await db.insert(t.appKeys).values({ name, value: create() as unknown as Record<string, unknown> }).onConflictDoNothing();
  const [r] = await db.select({ value: t.appKeys.value }).from(t.appKeys).where(eq(t.appKeys.name, name));
  return r!.value as T;
}

export async function saveSubscription(db: Db, userId: string, s: { endpoint: string; p256dh: string; auth: string }) {
  await db.insert(t.pushSubscriptions).values({ userId, ...s }).onConflictDoUpdate({ target: t.pushSubscriptions.endpoint, set: { userId, p256dh: s.p256dh, auth: s.auth } });
}

export async function removeSubscription(db: Db, userId: string, endpoint: string) {
  await db.delete(t.pushSubscriptions).where(and(eq(t.pushSubscriptions.userId, userId), eq(t.pushSubscriptions.endpoint, endpoint)));
}

export async function dropEndpoint(db: Db, endpoint: string) {
  await db.delete(t.pushSubscriptions).where(eq(t.pushSubscriptions.endpoint, endpoint));
}

export async function subscriptionsOf(db: Db, userId: string) {
  return db.select().from(t.pushSubscriptions).where(eq(t.pushSubscriptions.userId, userId));
}

/** People with at least one subscription (the daily job walks them). */
export async function subscribedUsers(db: Db): Promise<string[]> {
  const rows = await db.selectDistinct({ userId: t.pushSubscriptions.userId }).from(t.pushSubscriptions);
  return rows.map((r) => r.userId);
}

/** Claims today's slot; false when this person already got (or is getting) today's notification. */
export async function claimNotification(db: Db, userId: string, day: string, kind: string, text: string): Promise<boolean> {
  const r = await db.insert(t.notificationLog).values({ userId, day, kind, text }).onConflictDoNothing().returning({ day: t.notificationLog.day });
  return r.length === 1;
}

export async function markSent(db: Db, userId: string, day: string, sent: number) {
  await db.update(t.notificationLog).set({ sent }).where(and(eq(t.notificationLog.userId, userId), eq(t.notificationLog.day, day)));
}

export async function lastNotification(db: Db, userId: string) {
  const [r] = await db.select().from(t.notificationLog).where(eq(t.notificationLog.userId, userId)).orderBy(desc(t.notificationLog.day)).limit(1);
  return r ?? null;
}
