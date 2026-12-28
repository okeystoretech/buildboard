"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRightFromLine, ChevronRight } from "lucide-react";
import { sair } from "@/lib/acoes-sessao";
import { resolverLocalizacao } from "@/lib/nav";
import { cn } from "@/lib/utils";

// Limiar de rolagem antes de recolher e delta minimo para ignorar micro-oscilacoes
// de trackpad ou bounce no topo da pagina.
const LIMIAR_RECOLHER = 32;
const DELTA_MINIMO = 6;

const BARRA_BASE =
  "nao-imprime sticky top-0 z-20 flex h-10 w-full items-center border-b border-outline-variant bg-trilho px-gutter-md text-on-trilho lg:px-gutter-xl";

/**
 * Barra superior de localizacao: mostra a secao e a rota atual a partir de
 * NAVEGACAO, recolhe automaticamente ao rolar para baixo alem do limiar e
 * reaparece ao rolar para cima, voltar ao topo, trocar de rota ou receber foco.
 */
export function BarraLocalizacao() {
  const pathname = usePathname();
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
      {/* O Sair saiu do rodape da barra lateral para ca (28/12/2026), a
          direita e com o rotulo escrito: a vista em toda tela, aberta ou
          recolhida a barra, e no celular sem abrir a gaveta. */}
      <form action={sair} className="ml-gutter-md shrink-0">
        <button
          type="submit"
          className="flex h-8 items-center gap-1.5 rounded-md px-gutter-sm font-body text-label-sm font-medium text-on-trilho-variant transition-colors duration-state-change ease-state-change motion-reduce:transition-none hover:bg-surface-container hover:text-on-trilho [@media(pointer:coarse)]:h-10"
        >
          <ArrowRightFromLine className="size-4" aria-hidden />
          Sair
        </button>
      </form>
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
