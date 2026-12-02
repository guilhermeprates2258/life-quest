import Link from "next/link";
import { db } from "@/db/client";
import { safetyPaused } from "@/db/repo";
import { loopUser } from "../guard";

export const metadata = { title: "Mundo · Life Quest" };
export const dynamic = "force-dynamic";

/** The game runs as its own document (its own strict CSP) inside the app frame, above the tab bar. */
export default async function Page() {
  const { u } = await loopUser();
  if (await safetyPaused(db(), u.userId)) {
    return (
      <main className="shell app">
        <h1>O jogo está em <em>pausa</em></h1>
        <p className="lead">Ele volta quando você escolher continuar. Enquanto isso, o seu dia segue normalmente.</p>
        <Link className="btn" href="/jornada">Continuar quando quiser</Link>
        <Link className="btn ghost" href="/ajuda">Onde buscar ajuda</Link>
      </main>
    );
  }
  return <iframe className="world" src="/jogo?app=1" title="O mundo do seu herói" />;
}
