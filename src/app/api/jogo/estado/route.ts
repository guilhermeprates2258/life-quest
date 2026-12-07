/* The game saves its own state here (inventory, gold spent, shop stock, infusions, scenario) and claims what the hero
   found while the person was away. Same-origin only; the state is size-capped (here and in the database) and never
   read by the plan. */
import { currentUser } from "@/auth/session";
import { db } from "@/db/client";
import { saveGameState } from "@/db/game-repo";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const MAX = 60_000;

export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin || origin !== new URL(req.url).origin) return new Response("forbidden", { status: 403 });
  if (!(req.headers.get("content-type") ?? "").startsWith("application/json")) return new Response("unsupported", { status: 415 });
  const u = await currentUser();
  if (!u) return new Response("unauthorized", { status: 401 });
  const text = await req.text();
  if (text.length > MAX) return new Response("too large", { status: 413 });
  let body: { state?: unknown; claimed?: unknown };
  try { body = JSON.parse(text); } catch { return new Response("bad json", { status: 400 }); }
  const state = body.state;
  if (!state || typeof state !== "object" || Array.isArray(state)) return new Response("bad state", { status: 400 });
  const claimed = Array.isArray(body.claimed) ? body.claimed.filter((x): x is string => typeof x === "string" && UUID.test(x)).slice(0, 20) : [];
  await saveGameState(db(), u.userId, state as Record<string, unknown>, claimed);
  return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
}
