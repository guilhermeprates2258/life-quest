import Link from "next/link";
import { HELP_RESOURCES } from "@/domain/safety";

export const metadata = { title: "Ajuda agora · Life Quest" };

export default async function Page({ searchParams }: { searchParams: Promise<{ pausa?: string }> }) {
  const { pausa } = await searchParams;
  return (
    <main className="shell">
      <div className="top"><Link className="brand" href="/">LIFE QUEST</Link></div>
      {pausa && <p className="okmsg" role="status">O jogo está em pausa. Quando quiser continuar, volte para a <Link href="/jornada">sua jornada</Link> e escolha seguir.</p>}
      <h1>Se está difícil agora, <em>fale com alguém</em></h1>
      <p className="lead">O Life Quest ajuda a organizar direção e rotina, mas não substitui cuidado profissional. Se você está pensando em se machucar ou não está conseguindo lidar com o que sente, procure ajuda agora.</p>
      <div className="help">
        <ul>
          {HELP_RESOURCES.map((r) => (
            <li key={r.name}><b>{r.name}</b>: {r.contact}</li>
          ))}
        </ul>
        <p className="small">Em perigo imediato, ligue para o serviço de emergência do seu país.</p>
      </div>
      <p className="small">Conversar com um psicólogo, médico ou alguém de confiança também é um passo da jornada.</p>
    </main>
  );
}
