import Link from "next/link";
import { AuthForm } from "@/components/AuthForm";
import { signUp } from "@/app/actions";

export const metadata = { title: "Criar conta · Life Quest" };

export default function Page() {
  return (
    <main className="shell">
      <div className="top"><Link className="brand" href="/">LIFE QUEST</Link></div>
      <h1>Crie sua <em>conta</em></h1>
      <p className="lead">Sua jornada fica salva e é só sua. Você pode baixar ou apagar tudo quando quiser.</p>
      <div className="panel"><AuthForm action={signUp} mode="criar" /></div>
      <p className="small center">Já tem conta? <Link href="/entrar">Entrar</Link></p>
    </main>
  );
}
