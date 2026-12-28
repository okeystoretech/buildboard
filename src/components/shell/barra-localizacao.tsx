"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRightFromLine, ChevronRight, Moon, Sun } from "lucide-react";
import { useTema } from "@/components/use-tema";
import { sair } from "@/lib/acoes-sessao";
import { resolverLocalizacao } from "@/lib/nav";
import { cn } from "@/lib/utils";

// Limiar de rolagem antes de recolher e delta minimo para ignorar micro-oscilacoes
// de trackpad ou bounce no topo da pagina.
const LIMIAR_RECOLHER = 32;
const DELTA_MINIMO = 6;

// As acoes da barra (tema e Sair), na altura dela: icone e rotulo curto.
const ACAO_BARRA =
  "flex h-8 items-center gap-1.5 rounded-md px-gutter-sm font-body text-label-sm font-medium text-on-trilho-variant transition-colors duration-state-change ease-state-change motion-reduce:transition-none hover:bg-surface-container hover:text-on-trilho [@media(pointer:coarse)]:h-10";

const BARRA_BASE =
  "nao-imprime sticky top-0 z-20 flex h-10 w-full items-center border-b border-outline-variant bg-trilho px-gutter-md text-on-trilho lg:px-gutter-xl";

/**
 * Barra superior de localizacao: mostra a secao e a rota atual a partir de
 * NAVEGACAO, recolhe automaticamente ao rolar para baixo alem do limiar e
 * reaparece ao rolar para cima, voltar ao topo, trocar de rota ou receber foco.
 */
export function BarraLocalizacao() {
  const pathname = usePathname();
  const { alternar } = useTema();
  // Guarda o pathname em que a barra foi recolhida: trocar de rota faz
  // `recolhida` voltar a false sem precisar chamar setState em useEffect.
  const [recolhidaEm, setRecolhidaEm] = useState<string | null>(null);
  const ultimoY = useRef(0);
  const raf = useRef<number | null>(null);

  const recolhida = recolhidaEm === pathname;

  useEffect(() => {
    ultimoY.current = window.scrollY;

    const atualizar = () => {
      raf.current = null;
      const atualY = Math.max(0, window.scrollY);
      const delta = atualY - ultimoY.current;

      if (atualY <= LIMIAR_RECOLHER) {
        setRecolhidaEm(null);
        ultimoY.current = atualY;
        return;
      }

      if (Math.abs(delta) < DELTA_MINIMO) return;

      if (delta > 0) {
        setRecolhidaEm(pathname);
      } else {
        setRecolhidaEm(null);
      }
      ultimoY.current = atualY;
    };

    const aoRolar = () => {
      if (raf.current !== null) return;
      raf.current = window.requestAnimationFrame(atualizar);
    };

    window.addEventListener("scroll", aoRolar, { passive: true });
    return () => {
      window.removeEventListener("scroll", aoRolar);
      if (raf.current !== null) window.cancelAnimationFrame(raf.current);
    };
  }, [pathname]);

  const { ferramenta, trilha } = resolverLocalizacao(pathname);

  const Icone = ferramenta?.icone ?? null;

  return (
    <div
      onFocus={() => setRecolhidaEm(null)}
      className={cn(
        BARRA_BASE,
        "border-t border-t-outline-variant/40 lg:border-t-0 transition-transform duration-surface-enter ease-surface-enter motion-reduce:transition-none",
        recolhida ? "-translate-y-full pointer-events-none" : "translate-y-0",
      )}
    >
      {/* Rota sem trilha ainda mostra a barra: e nela que mora o Sair. */}
      <nav aria-label="Localização" className="flex min-w-0 flex-1 items-center gap-gutter-sm">
        {Icone ? <Icone className="size-4 shrink-0 text-on-trilho-variant" aria-hidden /> : null}
        <ol className="flex min-w-0 items-center gap-1.5 overflow-hidden">
          {trilha.map((passo, indice) => {
            const ultimo = indice === trilha.length - 1;
            const estiloTexto = passo.mono ? "font-mono text-mono-sm" : "font-body text-label-sm";
            return (
              <Fragment key={`${indice}-${passo.rotulo}`}>
                {indice > 0 ? (
                  <li aria-hidden className="flex shrink-0 items-center text-on-trilho-variant/70">
                    <ChevronRight className="size-3.5" />
                  </li>
                ) : null}
                <li className={cn("min-w-0", ultimo ? "shrink-0 max-w-full" : "truncate")}>
                  {ultimo ? (
                    <span
                      aria-current="page"
                      className={cn(
                        estiloTexto,
                        "block truncate font-semibold text-on-trilho",
                      )}
                    >
                      {passo.rotulo}
                    </span>
                  ) : passo.href ? (
                    <Link
                      href={passo.href}
                      className={cn(
                        estiloTexto,
                        "block truncate rounded-sm text-on-trilho-variant transition-colors duration-state-change ease-state-change hover:text-on-trilho hover:underline underline-offset-4",
                      )}
                    >
                      {passo.rotulo}
                    </Link>
                  ) : (
                    <span className={cn(estiloTexto, "block truncate text-on-trilho-variant")}>
                      {passo.rotulo}
                    </span>
                  )}
                </li>
              </Fragment>
            );
          })}
        </ol>
      </nav>
      {/* Tema e Sair sairam do rodape da barra lateral para ca (28/12/2026),
          a direita e com rotulo: a vista em toda tela, aberta ou recolhida a
          barra, e no celular sem abrir a gaveta. La o rotulo do tema some (o
          nome fica no aria-label) para a trilha nao espremer. */}
      <div className="ml-gutter-md flex shrink-0 items-center gap-gutter-xs">
        {/* Dois botoes trocados por CSS, e nao um que escolhe o icone pelo
            estado: o tema mora no localStorage, que o servidor nao le, entao
            o botao unico descia do servidor com o icone e o rotulo errados
            ate a hidratacao. `display: none` tira o escondido da arvore de
            acessibilidade, e quem ouve a tela encontra um botao so. */}
        <button type="button" onClick={alternar} aria-label="Modo noturno" title="Modo noturno" className={cn(ACAO_BARRA, "dark:hidden")}>
          <Moon className="size-4" aria-hidden />
          <span className="hidden sm:inline">Modo noturno</span>
        </button>
        <button type="button" onClick={alternar} aria-label="Modo claro" title="Modo claro" className={cn(ACAO_BARRA, "hidden dark:flex")}>
          <Sun className="size-4" aria-hidden />
          <span className="hidden sm:inline">Modo claro</span>
        </button>
        <form action={sair}>
          <button type="submit" className={ACAO_BARRA}>
            <ArrowRightFromLine className="size-4" aria-hidden />
            Sair
          </button>
        </form>
      </div>
    </div>
  );
}

/**
 * Reserva a altura da barra durante o prerender estatico com cacheComponents,
 * evitando salto de layout quando o pathname hidrata no cliente.
 */
export function BarraLocalizacaoFallback() {
  return <div aria-hidden className={cn(BARRA_BASE, "border-t border-t-outline-variant/40 lg:border-t-0")} />;
}
