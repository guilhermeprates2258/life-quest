"use server";
/* Server actions. Each one reads the person from the server-side session (never from the form), validates its input
   with the same rules the domain tests cover, and only then writes. */
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import * as repo from "@/db/repo";
import { dummyHash, hashPassword, validatePassword, verifyPassword } from "@/auth/password";
import { EMAIL_RE, normalizeEmail, rateLimited, resetRateLimit } from "@/auth/tokens";
import { currentUser, endSession, requireUser, startSession } from "@/auth/session";
import { validateProfile, validateImportance } from "@/domain/onboarding";
import { validateHero } from "@/domain/hero";
import { MICRO_COUNT, isMicroKey } from "@/domain/taxonomy";
import { READINESS_KEYS, type Readiness } from "@/domain/motivation";
import { discoveryTurn } from "@/ai/discovery-agent";
import { provider } from "@/ai/provider";
import { nextAction } from "@/domain/discovery";

export type FormState = { error?: string; field?: string; email?: string; name?: string } | undefined;

async function clientKey(): Promise<string> {
  const h = await headers();
  return (h.get("x-forwarded-for") ?? "").split(",")[0]!.trim() || "local";
}

/* ---------------------------------------------------------------- accounts */
export async function signUp(_: FormState, form: FormData): Promise<FormState> {
  const email = normalizeEmail(String(form.get("email") ?? ""));
  const password = String(form.get("password") ?? "");
  if (!EMAIL_RE.test(email)) return { error: "Confira o e-mail.", field: "email", email };
  const bad = validatePassword(password, email);
  if (bad) return { error: bad, field: "password", email };
  if (rateLimited("signup:" + (await clientKey()), 10)) return { error: "Muitas tentativas. Espere alguns minutos.", email };
  const id = await repo.createUser(db(), email, await hashPassword(password));
  /* same message whether or not the email exists elsewhere would hide sign-up errors; an existing account is told to sign in */
  if (!id) return { error: "Já existe uma conta com esse e-mail. Entre com a sua senha.", field: "email", email };
  await startSession(id);
  redirect("/jornada");
}

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const email = normalizeEmail(String(form.get("email") ?? ""));
  const password = String(form.get("password") ?? "");
  const key = "signin:" + email;
  if (rateLimited(key) || rateLimited("signin-ip:" + (await clientKey()), 30)) return { error: "Muitas tentativas. Espere 15 minutos e tente de novo.", email };
  const user = EMAIL_RE.test(email) ? await repo.findUserByEmail(db(), email) : null;
  const ok = await verifyPassword(password, user?.passwordHash ?? (await dummyHash()));
  if (!user || !ok) return { error: "E-mail ou senha não conferem.", email };
  resetRateLimit(key);
  await startSession(user.id);
  redirect("/jornada");
}

export async function signOut() {
  await endSession();
  redirect("/");
}

export async function deleteMyAccount(_: FormState, form: FormData): Promise<FormState> {
  const u = await requireUser();
  if (String(form.get("confirm") ?? "").trim().toUpperCase() !== "APAGAR") return { error: "Digite APAGAR para confirmar." };
  await repo.deleteAccount(db(), u.userId);
  await endSession();
  redirect("/?apagado=1");
}

/* ---------------------------------------------------------------- onboarding steps */
export async function acceptAgreement() {
  const u = await requireUser();
  await repo.acceptAgreement(db(), u.userId);
  revalidatePath("/jornada");
}

export async function saveProfile(_: FormState, form: FormData): Promise<FormState> {
  const u = await requireUser();
  const name = String(form.get("name") ?? "");
  const age = Number(form.get("age"));
  const birthYear = new Date().getUTCFullYear() - age;
  const v = validateProfile(name, birthYear);
  if (!v.ok) return { error: v.message, field: v.field, name };
  await repo.saveProfile(db(), u.userId, name, birthYear);
  revalidatePath("/jornada");
  return undefined;
}

export async function saveHero(input: unknown): Promise<FormState> {
  const u = await requireUser();
  const v = validateHero((input ?? {}) as Record<string, never>);
  if (!v.ok) return { error: v.message };
  await repo.saveHero(db(), u.userId, v.hero);
  revalidatePath("/jornada");
  return undefined;
}

/** Autosaves the wheel while it is filled in; `complete` is decided here, not by the client. */
export async function saveWheel(scores: unknown): Promise<FormState> {
  const u = await requireUser();
  if (!Array.isArray(scores) || scores.length !== MICRO_COUNT || !scores.every((s) => s === null || (Number.isInteger(s) && s >= 0 && s <= 10))) return { error: "Notas inválidas." };
  const complete = scores.every((s) => s !== null);
  await repo.saveWheel(db(), u.userId, scores as (number | null)[], complete);
  return undefined;
}

export async function finishWheel(): Promise<FormState> {
  const u = await requireUser();
  const w = await repo.latestWheel(db(), u.userId);
  if (!w?.complete) return { error: "Faltam áreas na roda." };
  revalidatePath("/jornada");
  return undefined;
}

export async function saveImportance(keys: unknown): Promise<FormState> {
  const u = await requireUser();
  if (!Array.isArray(keys) || !validateImportance(keys as string[], isMicroKey)) return { error: "Escolha até 6 áreas." };
  await repo.saveImportance(db(), u.userId, keys as string[]);
  revalidatePath("/jornada");
  return undefined;
}

export async function saveReadiness(value: unknown): Promise<FormState> {
  const u = await requireUser();
  if (!READINESS_KEYS.includes(value as Readiness)) return { error: "Escolha uma opção." };
  await repo.saveReadiness(db(), u.userId, value as Readiness);
  revalidatePath("/jornada");
  return undefined;
}

/* ---------------------------------------------------------------- discovery */
export interface DiscoveryView {
  position: number;
  question: string;
  counter: { step: number; total: number };
  followUp: boolean;
  quotes: string[];
  safety: "ok" | "apoio" | "crise";
  done: boolean;
}

async function wheelContext(userId: string) {
  const w = await repo.latestWheel(db(), userId);
  if (!w?.complete) throw new Error("wheel incomplete");
  return { scores: w.scores as number[], importance: await repo.importanceKeys(db(), userId) };
}

/** Returns the open question (creating the first one if needed). */
export async function discoveryState(): Promise<DiscoveryView> {
  const u = await requireUser();
  const { scores, importance } = await wheelContext(u.userId);
  const s = await repo.openDiscovery(db(), u.userId);
  let turns = await repo.listTurns(db(), u.userId, s.id);
  if (!turns.length || turns[turns.length - 1]!.answer !== null) {
    const r = await discoveryTurn(null, scores, importance, turns);
    if (r.action.kind === "done") return { position: turns.length, question: "", counter: { step: 7, total: 7 }, followUp: false, quotes: [], safety: "ok", done: true };
    await repo.addQuestion(db(), u.userId, s.id, turns.length, r.action.step, r.action.followUp, r.question!);
    turns = await repo.listTurns(db(), u.userId, s.id);
  }
  const open = turns[turns.length - 1]!;
  return { position: open.position, question: open.question, counter: { step: new Set(turns.map((t) => t.step)).size, total: 7 }, followUp: open.followUp, quotes: [], safety: "ok", done: false };
}

export async function answerDiscovery(position: unknown, answer: unknown): Promise<DiscoveryView | { error: string }> {
  const u = await requireUser();
  const text = String(answer ?? "").trim();
  if (text.length < 1 || text.length > 1500) return { error: "Escreva uma resposta de até 1500 caracteres. \"Não sei\" também vale." };
  const { scores, importance } = await wheelContext(u.userId);
  const s = await repo.openDiscovery(db(), u.userId);
  if (!(await repo.answerTurn(db(), u.userId, s.id, Number(position), text))) return { error: "Essa pergunta já foi respondida. Recarregue a página." };
  const turns = await repo.listTurns(db(), u.userId, s.id);
  const r = await discoveryTurn(provider(), scores, importance, turns);
  await repo.saveInsights(db(), u.userId, s.id, r.signals.map((x) => ({ evidence: x.evidence, microKey: x.microKey, component: x.component, valence: x.valence, intensity: x.intensity })));
  if (r.safety !== "ok") await repo.recordSafetyEvent(db(), u.userId, r.safety, "descoberta");
  const quotes = r.signals.map((x) => x.evidence);
  if (r.action.kind === "done") {
    await repo.finishDiscovery(db(), u.userId, s.id);
    revalidatePath("/jornada");
    return { position: turns.length, question: "", counter: { step: 7, total: 7 }, followUp: false, quotes, safety: r.safety, done: true };
  }
  await repo.addQuestion(db(), u.userId, s.id, turns.length, r.action.step, r.action.followUp, r.question!);
  return { position: turns.length, question: r.question!, counter: { step: r.action.index + 1, total: 7 }, followUp: r.action.followUp, quotes, safety: r.safety, done: false };
}

/** Lets the person stop the questions early; what was said stays saved. */
export async function finishDiscoveryEarly() {
  const u = await requireUser();
  const s = await repo.openDiscovery(db(), u.userId);
  const turns = await repo.listTurns(db(), u.userId, s.id);
  if (nextAction(turns).kind === "ask" && turns.filter((t) => t.answer).length < 3) return { error: "Responda ao menos 3 perguntas." };
  await repo.finishDiscovery(db(), u.userId, s.id);
  revalidatePath("/jornada");
  return undefined;
}

export async function whoAmI() {
  return currentUser();
}
