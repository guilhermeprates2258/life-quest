import Link from "next/link";
import { AuthForm } from "@/components/AuthForm";
import { signIn } from "@/app/actions";

export const metadata = { title: "Entrar · Life Quest" };

export default function Page() {
  return (
    <main className="shell">
      <div className="top"><Link className="brand" href="/">LIFE QUEST</Link></div>
      <h1>Bem-vindo <em>de volta</em></h1>
      <p className="lead">Você continua exatamente de onde parou.</p>
      <div className="panel"><AuthForm action={signIn} mode="entrar" /></div>
      <p className="small center">Ainda não tem conta? <Link href="/criar-conta">Criar agora</Link></p>
    </main>
  );
}
