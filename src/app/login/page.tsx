import { Suspense } from "react";
import { redirect } from "next/navigation";
import Image from "next/image";
import { FormularioLogin } from "@/components/login/formulario-login";
import { Card } from "@/components/ui/card";
import { contarUsuarios, sessaoAtual } from "@/lib/sessao";

// Fora do grupo (app) de proposito: a porta nao tem o shell. Quem ainda nao
// entrou nao pode ver a navegacao, nem a busca, nem o nome de quem usa.
// O formulario depende do pedido — do cookie, para mandar para dentro quem ja
// entrou, e do banco, para saber se a casa esta vazia. Fica atras de uma
// fronteira; a marca e o titulo saem prerenderizados.
async function Porta() {
  if ((await sessaoAtual()) !== null) redirect("/painel");
  return <FormularioLogin vazio={(await contarUsuarios()) === 0} />;
}

export default function Pagina() {
  return (
    <main className="min-h-screen bg-surface text-on-surface grid place-items-center px-gutter-md py-gutter-lg">
      <div className="w-full max-w-sm flex flex-col gap-gutter-lg">
        <div className="flex items-center gap-gutter-sm">
          <Image src="/marca-buildboard.png" alt="" width={40} height={40} aria-hidden className="rounded-md" />
          <span className="flex flex-col">
            <span className="font-headline text-headline-md">
              Build.<strong className="text-primary">Board</strong>
            </span>
            <span className="font-body text-body-sm text-on-surface-variant">Gestão de confecção</span>
          </span>
        </div>
        <Card>
          <Suspense fallback={<p className="font-body text-body-md text-on-surface-variant">Abrindo…</p>}>
            <Porta />
          </Suspense>
        </Card>
      </div>
    </main>
  );
}
