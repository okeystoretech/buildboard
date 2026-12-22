import { Suspense } from "react";
import { redirect } from "next/navigation";
import { PrimeiroAcesso } from "@/components/login/primeiro-acesso";
import { Card } from "@/components/ui/card";
import { primeiraRota } from "@/lib/nav";
import { sessaoAtual } from "@/lib/sessao";

// Fora do shell, como a porta: a pergunta da senha vem antes de qualquer tela.
// Le o cookie, logo atras de uma fronteira: so a pergunta espera o pedido.
async function Pergunta() {
  const s = await sessaoAtual();
  if (s === null) redirect("/login");
  // Respondida uma vez, a pergunta nao volta.
  if (!s.usuario.precisaTrocarSenha) redirect(primeiraRota(s.ferramentas));
  return <PrimeiroAcesso nome={s.usuario.nome} />;
}

export default function Pagina() {
  return (
    <main className="min-h-screen bg-surface text-on-surface grid place-items-center px-gutter-md py-gutter-lg">
      <div className="w-full max-w-sm flex flex-col gap-gutter-lg">
        <h1 className="font-headline text-headline-md">Primeiro acesso</h1>
        <Card>
          <Suspense fallback={<p className="font-body text-body-md text-on-surface-variant">Abrindo…</p>}>
            <Pergunta />
          </Suspense>
        </Card>
      </div>
    </main>
  );
}
