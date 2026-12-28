"use client";

import { Suspense, use } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { navegacaoPara } from "@/lib/nav";
import { useSessao } from "@/components/shell/contexto-sessao";
import { BadgeNumeric } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

/**
 * As ferramentas na barra lateral, por grupo do fluxo da confeccao.
 *
 * A mesma lista serve a barra do desktop e a gaveta do celular. Recolhida
 * (`lg:recolhido:`, so no desktop) ela vira uma coluna de icones: o rotulo sai
 * do olho mas fica no nome acessivel. Sem balao: o mouse em cima abre a barra
 * inteira, e o rotulo aparece no lugar dele. O titulo do grupo some e fica um
 * fio entre os grupos, para os icones continuarem separados pelo fluxo.
 *
 * Sem menu de grupo: sao seis ferramentas, e abrir um grupo para achar uma
 * delas seria um clique a mais para cada uma, o turno inteiro.
 */
/**
 * O ladrilho do icone: um quadrado de 32px com contorno e fundo proprios
 * (pedido da casa, 22/12/2026, sobre a referencia de um menu com o icone em
 * caixa colorida). Em repouso, gelo com fio nevoa e o icone no aco; no item
 * ativo, marinho cheio com o icone branco — o "voce esta aqui" sai do
 * ladrilho, e nao de uma barra na beirada. O hover so acende o fio.
 */
export const LADRILHO =
  "flex size-7 shrink-0 items-center justify-center rounded-md border border-outline-variant bg-surface-container-high text-on-trilho-variant transition-colors duration-state-change ease-state-change group-hover/item:border-outline";

// O ladrilho do item ativo, por cima do de repouso. Recolhida, a nevoa do ativo
// nao enche a linha (56x44, folgada demais em volta de um icone): vira um anel de
// 4px que segue o canto do ladrilho. Aberta, volta a ser a linha inteira com o nome.
const LADRILHO_ATIVO =
  "ring-trilho-container group-aria-[current=page]/item:border-primary group-aria-[current=page]/item:bg-primary group-aria-[current=page]/item:text-on-primary lg:recolhido:group-aria-[current=page]/item:ring-4";

/**
 * O selo de atraso no "Quadro de Produção": o vermelho do atraso na casca.
 *
 * Aberta, a barra mostra o numero; recolhida, um ponto no canto do ladrilho,
 * recortado da barra por um anel na cor dela. O texto para o
 * leitor de tela fica fora dos dois, porque recolhida o numero some com
 * `display: none`. Zero nao desenha nada: selo de "0 atrasados" e ruido.
 */
function Atrasadas({ promessa }: { promessa: Promise<number | null> }) {
  const n = use(promessa);
  if (!n) return null;
  return (
    <>
      <span className="sr-only">, {n === 1 ? "1 lote atrasado" : `${n} lotes atrasados`}</span>
      <span
        aria-hidden
        className="ml-auto flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-atrasado px-1.5 font-body text-label-sm tabular-nums text-on-atrasado lg:recolhido:hidden"
      >
        {n}
      </span>
      <span
        aria-hidden
        className="absolute right-[1.15rem] top-1 hidden size-2.5 rounded-full bg-atrasado ring-2 ring-trilho lg:recolhido:block"
      />
    </>
  );
}

function NavConteudo({
  pathname,
  onNavegar,
  atrasadas,
}: {
  pathname: string;
  onNavegar?: () => void;
  atrasadas: Promise<number | null>;
}) {
  const { ferramentas } = useSessao();

  return (
    <nav aria-label="Navegação principal" className="flex flex-col gap-gutter-sm">
      {navegacaoPara(ferramentas).map((grupo, i) => (
        <div key={grupo.grupo} className="flex flex-col gap-gutter-xs">
          {/* Aberta, o grupo se separa pelo rotulo e pelo vao, sem fio. Recolhida
              o rotulo fica transparente e o fio aparece no lugar dele. A altura
              cai de 16px para 8px (o primeiro, sem fio, para 0) desde 28/12/2026:
              guardar os 16px espacava demais a coluna de icones. A altura anda
              junto com a largura, entao os icones deslizam em vez de saltar; e o
              botao de abrir mora no pe da barra, longe deles. nowrap porque na
              coluna de 56px o rotulo quebraria em tres linhas. */}
          <span
            className={cn(
              "relative h-4 whitespace-nowrap px-1 font-body text-label-sm uppercase tracking-wider text-on-trilho-variant transition-[color,height] duration-surface-enter ease-surface-enter motion-reduce:transition-none lg:recolhido:text-transparent",
              // top-0.5: o fio no meio do vao entre os icones (8px do nav acima,
              // 2+4px abaixo), e nao no meio dos 8px do rotulo.
              i > 0
                ? "lg:recolhido:h-2 lg:recolhido:after:absolute lg:recolhido:after:inset-x-2 lg:recolhido:after:top-0.5 lg:recolhido:after:h-px lg:recolhido:after:bg-[image:var(--traco-trilho)]"
                : "lg:recolhido:h-0",
            )}
          >
            {grupo.grupo}
          </span>
          {grupo.itens.map((item) => {
            const ativo = pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icone = item.icone;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavegar}
                title={item.rotulo}
                aria-current={ativo ? "page" : undefined}
                // O ativo e a nevoa cheia com o ladrilho em folha branca: "voce
                // esta aqui" sem cor nova, so a da mesa trazida para a barra.
                // 40px no mouse e 44px no toque (23/12/2026): com 44px em todo lugar os
                // icones da barra fechada ficavam espalhados. Sem justify-center
                // fechada: o ladrilho ja cai no mesmo x nos dois estados, e
                // centrado ele pulava para o meio da barra larga ao fechar.
                className="group/item relative flex items-center gap-3 rounded-lg px-1.5 py-1.5 min-h-10 [@media(pointer:coarse)]:min-h-touch font-body text-label-lg text-on-trilho transition-colors duration-state-change ease-state-change motion-reduce:transition-none hover:bg-surface-container aria-[current=page]:bg-trilho-container aria-[current=page]:font-semibold lg:recolhido:aria-[current=page]:bg-transparent"
              >
                <span
                  aria-hidden
                  className={`${LADRILHO} ${LADRILHO_ATIVO}`}
                >
                  <Icone className="size-[18px]" />
                </span>
                {/* Sem quebra (video de 23/12/2026): na barra ainda estreita o
                    rotulo quebrava em tres linhas e empurrava os icones de baixo.
                    Enquanto ela muda, a borda corta o texto, que esmaece junto.
                    Fechada ele fica no lugar, invisivel e cortado, e continua
                    sendo o nome do link: como sr-only ele sumia de uma vez ao
                    fechar, antes de a largura encolher (28/12/2026). */}
                <span className="min-w-0 whitespace-nowrap transition-opacity duration-surface-enter ease-surface-enter motion-reduce:transition-none lg:recolhido:opacity-0">{item.rotulo}</span>
                {item.href !== "/ordens" ? null : (
                  // Fronteira propria: a contagem e uma consulta, e a lista
                  // nao espera por ela.
                  <Suspense fallback={null}>
                    <Atrasadas promessa={atrasadas} />
                  </Suspense>
                )}
                {item.contador === undefined ? null : (
                  <BadgeNumeric valor={item.contador} className="ml-auto shrink-0 lg:recolhido:hidden" />
                )}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

// O pathname e dado da URL e nao existe durante o prerender de rota com
// parametro dinamico, como /ficha-tecnica/[referencia]. O Next exige um
// fallback para a casca estatica (blocking-prerender-client-hook).
export function Nav({ onNavegar, atrasadas }: { onNavegar?: () => void; atrasadas: Promise<number | null> }) {
  return <NavConteudo pathname={usePathname()} onNavegar={onNavegar} atrasadas={atrasadas} />;
}

// Fallback da casca: sem a sessao nao se sabe QUAIS ferramentas desenhar, e
// desenhar todas seria mostrar por um instante o que a pessoa nao alcanca.
export function NavSemAtivo() {
  return <div className="flex flex-col gap-gutter-md" aria-hidden />;
}
