import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/auth/session";
import { ClearLocal } from "@/components/ClearLocal";

export default async function Home({ searchParams }: { searchParams: Promise<{ apagado?: string; saiu?: string }> }) {
  if (await currentUser()) redirect("/jornada");
  const { apagado, saiu } = await searchParams;
  return (
    <main className="shell">
      {(apagado || saiu) && <ClearLocal />}
      <div className="grow" />
      <p className="kicker center">Sua vida é a aventura</p>
      <h1 className="center" style={{ fontSize: "clamp(40px, 12vw, 56px)", letterSpacing: ".04em" }}>LIFE QUEST</h1>
      <p className="lead center">Descubra para onde você quer ir, transforme isso em passos que cabem na sua semana e veja o seu herói avançar quando a sua vida real avança.</p>
      {apagado && <p className="okmsg center" role="status">Sua conta e todos os seus dados foram apagados.</p>}
      <div className="grow" />
      <Link className="btn" href="/criar-conta">Começar jornada</Link>
      <Link className="btn ghost" href="/entrar">Já tenho conta</Link>
      <p className="small center">Desenvolvimento pessoal, não terapia. <Link href="/ajuda">Precisa de ajuda agora?</Link></p>
    </main>
  );
}
