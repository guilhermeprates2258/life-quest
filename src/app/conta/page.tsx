import Link from "next/link";
import { requireUser } from "@/auth/session";
import { DeleteAccount } from "./delete";
import { signOut } from "@/app/actions";

export const metadata = { title: "Conta · Life Quest" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const u = await requireUser();
  return (
    <main className="shell">
      <div className="top"><Link className="brand" href="/jornada">LIFE QUEST</Link><Link className="small" href="/jornada">Voltar</Link></div>
      <h1>Sua <em>conta</em></h1>
      <p className="small">{u.email}</p>
      <div className="panel stack">
        <span className="kicker">Seus dados</span>
        <p className="lead">Só você vê suas respostas, sua roda e o que a IA guardou. Você pode baixar tudo num arquivo.</p>
        <a className="btn ghost" href="/conta/exportar" download>Baixar meus dados (JSON)</a>
      </div>
      <div className="panel stack">
        <span className="kicker" style={{ color: "var(--danger)" }}>Apagar conta</span>
        <p className="lead">Apaga a conta e tudo que está guardado: roda, respostas, metas, XP. Não dá para desfazer.</p>
        <DeleteAccount />
      </div>
      <form action={signOut}><button className="btn ghost">Sair</button></form>
    </main>
  );
}
