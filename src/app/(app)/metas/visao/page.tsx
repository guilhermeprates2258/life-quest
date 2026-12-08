import Link from "next/link";
import { db } from "@/db/client";
import { listInsights } from "@/db/repo";
import { VisionStep } from "@/app/plano/steps";
import type { AxisKey } from "@/domain/taxonomy";
import { loopUser } from "../../guard";

export const metadata = { title: "Reescrever a visão · Life Quest" };
export const dynamic = "force-dynamic";

/** "Reescrever minha visão" is always available; a new version is saved and the old one stays as history. */
export default async function Page() {
  const { u, s } = await loopUser();
  const v = s.vision!;
  const quotes = (await listInsights(db(), u.userId)).map((i) => i.evidence).slice(0, 8);
  return (
    <main className="shell app">
      <div className="pagehead"><span className="kicker">Versão {v.version} → {v.version + 1}</span><Link href="/eu" className="linkbtn">Voltar</Link></div>
      <p className="small">A visão muda quando seus valores ou a sua vida mudam. Dificuldade muda o plano, não o destino.</p>
      <VisionStep seed={{ portrait: v.portrait, values: v.values, feared: v.feared ?? "" }} identities={v.identities as Record<AxisKey, string>} statement={v.statement ?? ""} quotes={quotes} doneHref="/eu" />
    </main>
  );
}
