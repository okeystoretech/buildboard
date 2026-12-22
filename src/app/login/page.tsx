import { Suspense } from "react";
import { redirect } from "next/navigation";
import Image from "next/image";
import marca from "@/components/shell/marca-buildboard.png";
import { FormularioLogin } from "@/components/login/formulario-login";
import { Oficina } from "@/components/login/oficina";
import { primeiraRota } from "@/lib/nav";
import { contarUsuarios, sessaoAtual } from "@/lib/sessao";

// Fora do grupo (app) de proposito: a porta nao tem o shell. Quem ainda nao
// entrou nao pode ver a navegacao, nem a busca, nem o nome de quem usa.
// O formulario depende do pedido — do cookie, para mandar para dentro quem ja
// entrou, e do banco, para saber se a casa esta vazia. Fica atras de uma
// fronteira; a marca, o desenho e o rodape saem prerenderizados.
async function Porta() {
  const s = await sessaoAtual();
  if (s !== null) redirect(primeiraRota(s.ferramentas));
  return <FormularioLogin vazio={(await contarUsuarios()) === 0} />;
}

/**
 * A porta, em duas colunas: de um lado quem e a casa, do outro o que fazer.
 *
 * Todo o desenho sai dos tokens da casa, nenhuma cor fixa. A referencia era
 * clara — papel e tinta —, e papel e tinta E o tema claro daqui: os mesmos
 * #F4EFE6 e #1C1917. Entao no noturno a mesma estrutura vem escura sozinha,
 * sem segunda folha de estilo e sem clarao na cara de quem trabalha no escuro.
 *
 * A coluna da esquerda some abaixo de `lg`: no telefone ela empurraria o
 * campo de usuario para fora da primeira tela, e quem abre a porta quer
 * entrar, nao ler sobre o produto.
 */
export default function Pagina() {
  // O fundo e `surface`, e nao `surface-dim` como no papel da referencia: no
  // noturno o tom mais fundo e onde mora a sombra do carimbo, e fundo e sombra
  // na mesma cor fazem o carimbo sumir — o cartao flutuaria sem pousar.
  return (
    <main className="min-h-screen bg-surface text-on-surface grid place-items-center p-gutter-md sm:p-gutter-xl">
      <section className="carimbo-porta w-full max-w-5xl overflow-hidden rounded-md border-2 border-on-surface bg-surface-container-low grid grid-cols-1 lg:grid-cols-12">
        {/* A esquerda: quem e a casa. */}
        <aside className="hidden lg:col-span-5 lg:flex flex-col justify-between gap-gutter-lg border-r-2 border-on-surface bg-surface p-gutter-xl">
          <div className="flex items-center gap-gutter-sm">
            {/* O emblema pousado sobre o papel, com o seu proprio carimbo em
                ferrugem: e a marca, que e um dos tres donos do dispositivo. */}
            <Image
              src={marca}
              alt=""
              width={40}
              height={40}
              aria-hidden
              className="size-10 shrink-0 border border-on-surface shadow-[2px_2px_0_0_hsl(var(--primary))]"
            />
            <span className="flex flex-col gap-gutter-xs leading-none">
              <span className="flex items-center gap-gutter-xs">
                <span className="font-headline text-headline-md">
                  <span className="font-bold text-on-surface">Build.</span>
                  <strong className="font-bold text-primary">Board</strong>
                </span>
                <span className="rounded-sm border border-dashed border-outline-variant px-gutter-xs py-0.5 font-mono text-mono-sm uppercase text-on-surface-variant">
                  Atelier
                </span>
              </span>
              <span className="font-mono text-mono-sm uppercase text-on-surface-variant">
                Gestão de confecção
              </span>
            </span>
          </div>

          <div className="flex items-center justify-center py-gutter-md">
            <Oficina />
          </div>

          <p className="max-w-xs font-body text-body-md text-pretty text-on-surface-variant">
            Para acompanhar cada ficha técnica, lote e oficina em tempo real.
          </p>
        </aside>

        {/* A direita: o que fazer. */}
        <div className="lg:col-span-7 flex flex-col justify-center px-gutter-lg py-gutter-xl sm:px-gutter-xl">
          <div className="mx-auto flex w-full max-w-md flex-col gap-gutter-lg">
            {/* A marca repetida so onde a coluna da esquerda nao existe: no
                telefone, sem ela, a porta nao diria de que casa e. */}
            <div className="flex items-center gap-gutter-sm lg:hidden">
              <Image
                src={marca}
                alt=""
                width={40}
                height={40}
                aria-hidden
                className="size-10 shrink-0 border border-on-surface shadow-[2px_2px_0_0_hsl(var(--primary))]"
              />
              <span className="flex flex-col leading-none">
                <span className="font-headline text-headline-md">
                  <span className="font-bold text-on-surface">Build.</span>
                  <strong className="font-bold text-primary">Board</strong>
                </span>
                <span className="font-mono text-mono-sm uppercase text-on-surface-variant">
                  Gestão de confecção
                </span>
              </span>
            </div>

            <Suspense
              fallback={
                <p className="font-body text-body-md text-on-surface-variant">
                  Abrindo…
                </p>
              }
            >
              <Porta />
            </Suspense>

            {/* Tracejado e nao fio: a costura da marca, e o rodape nao e uma
                divisao de conteudo — e a etiqueta cosida na barra. */}
            {/* Sem numero de versao: a referencia trazia um, mas aqui ele
                teria de sair de algum lugar que nao mente, e nao ha. Rotulo
                inventado numa porta e a primeira coisa a ficar velha. */}
            <footer className="border-t border-dashed border-outline-variant pt-gutter-md font-mono text-mono-sm uppercase text-on-surface-variant">
              Sessão segura // Atelier
            </footer>
          </div>
        </div>
      </section>
    </main>
  );
}
