/* Hero previews are cut from licensed packs: served only to signed-in people, never from /public. */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { currentUser } from "@/auth/session";

const ALLOWED = /^(m-(orig|topete|buzz|coque|afro|longo|dreads)|f-(cacheado|longo|chanel|rabo|trancas))$/;

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await currentUser())) return new Response(null, { status: 401 });
  const { id } = await params;
  if (!ALLOWED.test(id)) return new Response(null, { status: 404 });
  const png = await readFile(path.join(process.cwd(), "private-assets", "heroes", `${id}.png`));
  return new Response(new Uint8Array(png), { headers: { "content-type": "image/png", "cache-control": "private, max-age=86400" } });
}
