/* Data access. Every function that reads or writes personal data takes the signed-in person's id and filters by it:
   there is no function that returns another person's rows (R1.3). The id always comes from the server-side session,
   never from the request body. */
import { and, asc, desc, eq, gt, isNull, sql } from "drizzle-orm";
import type { Db } from "./client";
import * as t from "./schema";
import type { Readiness } from "@/domain/motivation";
import type { OnboardingSnapshot } from "@/domain/onboarding";
import type { DiscoveryStep, Turn } from "@/domain/discovery";

/* ---------------------------------------------------------------- accounts and sessions */
export async function createUser(db: Db, email: string, passwordHash: string): Promise<string | null> {
  const rows = await db.insert(t.users).values({ email: email.trim(), passwordHash }).onConflictDoNothing().returning({ id: t.users.id });
  if (!rows[0]) return null;
  await db.insert(t.profiles).values({ userId: rows[0].id });
  return rows[0].id;
}

export async function findUserByEmail(db: Db, email: string) {
  const rows = await db.select().from(t.users).where(sql`lower(${t.users.email}) = lower(${email.trim()})`).limit(1);
  return rows[0] ?? null;
}

export async function createSession(db: Db, userId: string, tokenHash: string, expiresAt: Date) {
  await db.insert(t.sessions).values({ userId, tokenHash, expiresAt });
}

export async function userForSession(db: Db, tokenHash: string): Promise<{ userId: string; email: string } | null> {
  const rows = await db
    .select({ userId: t.users.id, email: t.users.email })
    .from(t.sessions)
    .innerJoin(t.users, eq(t.users.id, t.sessions.userId))
    .where(and(eq(t.sessions.tokenHash, tokenHash), gt(t.sessions.expiresAt, new Date())))
    .limit(1);
  return rows[0] ?? null;
}

export async function deleteSession(db: Db, tokenHash: string) {
  await db.delete(t.sessions).where(eq(t.sessions.tokenHash, tokenHash));
}

export async function purgeExpiredSessions(db: Db) {
  await db.delete(t.sessions).where(sql`${t.sessions.expiresAt} < now()`);
}

/** R1.4: removes the account and, through ON DELETE CASCADE, every row that belongs to it. */
export async function deleteAccount(db: Db, userId: string) {
  await db.delete(t.users).where(eq(t.users.id, userId));
}

/* ---------------------------------------------------------------- onboarding */
export async function latestWheel(db: Db, userId: string) {
  const rows = await db.select().from(t.wheelAssessments).where(eq(t.wheelAssessments.userId, userId)).orderBy(desc(t.wheelAssessments.createdAt)).limit(1);
  return rows[0] ?? null;
}

export async function onboardingSnapshot(db: Db, userId: string): Promise<OnboardingSnapshot & { heroRow: typeof t.heroes.$inferSelect | null; wheelComplete: boolean }> {
  const [profile] = await db.select().from(t.profiles).where(eq(t.profiles.userId, userId));
  const [hero] = await db.select().from(t.heroes).where(eq(t.heroes.userId, userId));
  const wheel = await latestWheel(db, userId);
  const marks = await db.select({ k: t.importanceMarks.microKey }).from(t.importanceMarks).where(eq(t.importanceMarks.userId, userId));
  const [disc] = await db.select().from(t.discoverySessions).where(and(eq(t.discoverySessions.userId, userId), eq(t.discoverySessions.status, "concluida"))).limit(1);
  const importanceDone = marks.length > 0;
  return {
    agreedAt: profile?.agreedAt ?? null,
    displayName: profile?.displayName ?? null,
    birthYear: profile?.birthYear ?? null,
    hero: hero ? { model: hero.model, name: hero.name } : null,
    heroRow: hero ?? null,
    scores: wheel ? (wheel.scores as (number | null)[]) : null,
    wheelComplete: Boolean(wheel?.complete),
    importance: importanceDone ? marks.map((m) => m.k).filter((k) => k !== NONE_MARK) : null,
    readiness: (profile?.readiness as Readiness | null) ?? null,
    discoveryDone: Boolean(disc),
  };
}

/* "No area marked" is a valid answer; it is stored as a marker row so resume does not ask again. */
const NONE_MARK = "__nenhuma__";

export async function acceptAgreement(db: Db, userId: string) {
  await db.update(t.profiles).set({ agreedAt: new Date(), updatedAt: new Date() }).where(and(eq(t.profiles.userId, userId), isNull(t.profiles.agreedAt)));
}

export async function saveProfile(db: Db, userId: string, displayName: string, birthYear: number) {
  await db.update(t.profiles).set({ displayName: displayName.replace(/\s+/g, " ").trim(), birthYear, updatedAt: new Date() }).where(eq(t.profiles.userId, userId));
}

export type HeroInput = Omit<typeof t.heroes.$inferInsert, "userId" | "updatedAt">;

export async function saveHero(db: Db, userId: string, hero: HeroInput) {
  await db
    .insert(t.heroes)
    .values({ ...hero, userId })
    .onConflictDoUpdate({ target: t.heroes.userId, set: { ...hero, updatedAt: new Date() } });
}

/** Saves the wheel being filled in. A new assessment row is created only when the latest one is complete (history);
    otherwise the draft row is updated, so partial progress survives closing the app. */
export async function saveWheel(db: Db, userId: string, scores: readonly (number | null)[], complete: boolean) {
  const latest = await latestWheel(db, userId);
  if (latest && !latest.complete) {
    await db.update(t.wheelAssessments).set({ scores: scores as number[], complete }).where(and(eq(t.wheelAssessments.id, latest.id), eq(t.wheelAssessments.userId, userId)));
    return latest.id;
  }
  const [row] = await db.insert(t.wheelAssessments).values({ userId, scores: scores as number[], complete }).returning({ id: t.wheelAssessments.id });
  return row!.id;
}

export async function saveImportance(db: Db, userId: string, keys: readonly string[]) {
  await db.transaction(async (tx) => {
    await tx.delete(t.importanceMarks).where(eq(t.importanceMarks.userId, userId));
    const rows = (keys.length ? keys : [NONE_MARK]).map((microKey) => ({ userId, microKey }));
    await tx.insert(t.importanceMarks).values(rows);
  });
}

export async function importanceKeys(db: Db, userId: string): Promise<string[]> {
  const rows = await db.select({ k: t.importanceMarks.microKey }).from(t.importanceMarks).where(eq(t.importanceMarks.userId, userId));
  return rows.map((r) => r.k).filter((k) => k !== NONE_MARK);
}

export async function saveReadiness(db: Db, userId: string, readiness: Readiness) {
  await db.update(t.profiles).set({ readiness, updatedAt: new Date() }).where(eq(t.profiles.userId, userId));
}

/* ---------------------------------------------------------------- discovery */
export async function openDiscovery(db: Db, userId: string) {
  const [open] = await db.select().from(t.discoverySessions).where(and(eq(t.discoverySessions.userId, userId), eq(t.discoverySessions.status, "aberta"))).limit(1);
  if (open) return open;
  const wheel = await latestWheel(db, userId);
  const [row] = await db.insert(t.discoverySessions).values({ userId, wheelId: wheel?.id ?? null }).returning();
  return row!;
}

export async function listTurns(db: Db, userId: string, sessionId: string): Promise<(Turn & { id: string; position: number })[]> {
  const rows = await db.select().from(t.discoveryTurns).where(and(eq(t.discoveryTurns.sessionId, sessionId), eq(t.discoveryTurns.userId, userId))).orderBy(asc(t.discoveryTurns.position));
  return rows.map((r) => ({ id: r.id, position: r.position, step: r.step as DiscoveryStep, followUp: r.followUp, question: r.question, answer: r.answer }));
}

export async function addQuestion(db: Db, userId: string, sessionId: string, position: number, step: DiscoveryStep, followUp: boolean, question: string) {
  await db.insert(t.discoveryTurns).values({ userId, sessionId, position, step, followUp, question }).onConflictDoNothing();
}

export async function answerTurn(db: Db, userId: string, sessionId: string, position: number, answer: string) {
  const rows = await db
    .update(t.discoveryTurns)
    .set({ answer })
    .where(and(eq(t.discoveryTurns.sessionId, sessionId), eq(t.discoveryTurns.userId, userId), eq(t.discoveryTurns.position, position), isNull(t.discoveryTurns.answer)))
    .returning({ id: t.discoveryTurns.id });
  return rows.length === 1;
}

export async function saveInsights(db: Db, userId: string, sessionId: string, items: { evidence: string; microKey?: string | null; component?: string | null; valence?: string | null; intensity?: number | null }[]) {
  if (!items.length) return;
  await db.insert(t.insights).values(items.map((i) => ({ userId, sessionId, evidence: i.evidence, microKey: i.microKey ?? null, component: i.component ?? null, valence: i.valence ?? null, intensity: i.intensity ?? null })));
}

export async function listInsights(db: Db, userId: string) {
  return db.select().from(t.insights).where(eq(t.insights.userId, userId)).orderBy(asc(t.insights.createdAt));
}

export async function finishDiscovery(db: Db, userId: string, sessionId: string) {
  await db.update(t.discoverySessions).set({ status: "concluida", finishedAt: new Date() }).where(and(eq(t.discoverySessions.id, sessionId), eq(t.discoverySessions.userId, userId)));
  await db.update(t.profiles).set({ onboardingDoneAt: new Date(), updatedAt: new Date() }).where(eq(t.profiles.userId, userId));
}

export async function recordSafetyEvent(db: Db, userId: string, level: string, source: string) {
  await db.insert(t.safetyEvents).values({ userId, level, source });
}

/** LGPD Art. 18 (access and portability): everything stored about the person, as plain data. */
export async function exportUserData(db: Db, userId: string) {
  const [user] = await db.select({ email: t.users.email, createdAt: t.users.createdAt }).from(t.users).where(eq(t.users.id, userId));
  return {
    account: user,
    profile: (await db.select().from(t.profiles).where(eq(t.profiles.userId, userId)))[0] ?? null,
    hero: (await db.select().from(t.heroes).where(eq(t.heroes.userId, userId)))[0] ?? null,
    wheels: await db.select().from(t.wheelAssessments).where(eq(t.wheelAssessments.userId, userId)),
    importance: await importanceKeys(db, userId),
    discovery: await db.select().from(t.discoveryTurns).where(eq(t.discoveryTurns.userId, userId)),
    insights: await listInsights(db, userId),
    goals: await db.select().from(t.goals).where(eq(t.goals.userId, userId)),
    activities: await db.select().from(t.activities).where(eq(t.activities.userId, userId)),
    xp: await db.select().from(t.xpLedger).where(eq(t.xpLedger.userId, userId)),
  };
}
