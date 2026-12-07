/* The daily notification job (Vercel Cron, once a day at 11:00 UTC = 8:00 in Brasília). When CRON_SECRET is set the
   request must carry it (Vercel sends it); without it the job is still safe to call: every person gets at most one
   notification a day, enforced by the database, so an extra call sends nothing new. */
import { db } from "@/db/client";
import { notifyAll } from "@/server/push";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("forbidden", { status: 403 });
  const r = await notifyAll(db());
  return Response.json(r, { headers: { "cache-control": "no-store" } });
}
