import { currentUser } from "@/auth/session";
import { db } from "@/db/client";
import { exportUserData } from "@/db/repo";

export const dynamic = "force-dynamic";

export async function GET() {
  const u = await currentUser();
  if (!u) return new Response("Não autorizado", { status: 401 });
  const data = await exportUserData(db(), u.userId);
  return new Response(JSON.stringify(data, null, 2), {
    headers: { "content-type": "application/json; charset=utf-8", "content-disposition": 'attachment; filename="life-quest-meus-dados.json"', "cache-control": "no-store" },
  });
}
