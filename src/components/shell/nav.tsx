"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { navegacaoPara, ativoNoGrupo, somaContadores } from "@/lib/nav";
import { useSessao } from "@/components/shell/contexto-sessao";
import { BadgeNumeric } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

/** Navegação horizontal da topbar (>= lg). */
function NavTopoConteudo({ pathname }: { pathname: string }) {
  const { ferramentas } = useSessao();
  const [aberto, setAberto] = useState<string | null>(null);
  const raiz = useRef<HTMLDivElement>(null);

  // Toque e teclado nao tem "sair com o mouse": sem isto o menu fica preso
  // aberto por cima do conteudo depois de um toque fora dele.
  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => {
      if (!raiz.current?.contains(e.target as Node)) setAberto(null);
    };
    document.addEventListener("pointerdown", fora);
    return () => document.removeEventListener("pointerdown", fora);
  }, [aberto]);

  return (
    <div
      ref={raiz}
      onKeyDown={(e) => {
        if (e.key === "Escape") setAberto(null);
      }}
      className="hidden lg:flex items-center gap-gutter-xs"
    >
      {navegacaoPara(ferramentas).map((grupo) => {
        const ativo = ativoNoGrupo(grupo, pathname);
        const contador = somaContadores(grupo);
        const gatilho = cn(
          "flex items-center gap-gutter-sm px-gutter-md py-2 rounded-full min-h-touch font-body text-label-lg whitespace-nowrap transition-colors duration-state-change ease-state-change",
          // Sublinhado e nao pilula cheia: na barra, a pilula do ativo
          // competia com os botoes redondos da direita, e duas formas fortes
          // na mesma linha brigam.
          ativo
            ? "text-on-primary-container underline decoration-2 underline-offset-[0.6rem]"
            : "text-on-primary-container-variant hover:text-on-primary-container hover:bg-on-primary-container/10",
        );

        // Modulo de uma ferramenta so vira link direto: menu de uma linha e
        // atrito fingindo de estrutura.
        if (grupo.itens.length === 1) {
          const item = grupo.itens[0];
          return (
            <Link
              key={grupo.grupo}
              href={item.href}
              aria-current={ativo ? "page" : undefined}
              onFocus={() => setAberto(null)}
              onPointerEnter={(e) => e.pointerType === "mouse" && setAberto(null)}
              className={gatilho}
            >
              {item.rotulo}
            </Link>
          );
        }

        const estaAberto = aberto === grupo.grupo;
        const idMenu = `menu-${grupo.itens[0].href.slice(1)}`;
        return (
          <div
            key={grupo.grupo}
            className="relative"
            onPointerEnter={(e) => e.pointerType === "mouse" && setAberto(grupo.grupo)}
            onPointerLeave={(e) => e.pointerType === "mouse" && setAberto(null)}
          >
            <button
              type="button"
              // O gatilho nao e o link da pagina: ele CONTEM o item atual.
              // Sem isto o ativo do grupo seria so o sublinhado e a cor.
              aria-current={ativo ? "true" : undefined}
              aria-haspopup="true"
              aria-expanded={estaAberto}
              aria-controls={estaAberto ? idMenu : undefined}
              onClick={() => setAberto((g) => (g === grupo.grupo ? null : grupo.grupo))}
              // Tab para outro modulo fecha o menu que ficou para tras; o
              // proprio modulo aberto mantem o seu.
              onFocus={() => setAberto((g) => (g === grupo.grupo ? g : null))}
              className={gatilho}
            >
              {grupo.grupo}
              {contador === undefined ? null : (
                <BadgeNumeric
                  valor={contador}
                  className={ativo ? "bg-primary-container text-on-primary-container" : "bg-on-primary-container text-primary-container"}
                />
              )}
              <ChevronDown
                className={cn("size-4 shrink-0 transition-transform duration-state-change", estaAberto && "rotate-180")}
                aria-hidden
              />
            </button>

            {estaAberto ? (
              // O respiro entre o gatilho e o menu e padding de um involucro
              // transparente, nunca margem. Como margem ele vira faixa morta:
              // ao descer para escolher, o ponteiro passa por um pedaco que
              // nao e o botao nem o menu, o grupo recebe pointerleave e o menu
              // fecha na cara de quem ia clicar. Com padding, o caminho inteiro
              // do botao ate o primeiro item fica dentro do grupo.
              <div className="absolute top-full left-0 z-20 pt-gutter-xs">
                {/* Overlay opaco + borda, nunca sombra (DESIGN.md -> Regra Sem Sombra). */}
                <div
                  id={idMenu}
                  className="min-w-64 flex flex-col p-gutter-xs rounded-md bg-surface-container-lowest text-on-surface border border-outline-variant"
                >
                  {grupo.itens.map((item) => {
                    const itemAtivo = pathname === item.href || pathname.startsWith(`${item.href}/`);
                    const Icone = item.icone;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        aria-current={itemAtivo ? "page" : undefined}
                        onClick={() => setAberto(null)}
                        className={cn(
                          "flex items-center gap-gutter-sm px-gutter-sm py-2 rounded-sm min-h-touch font-body text-body-md transition-colors duration-state-change ease-state-change",
                          itemAtivo
                            ? "bg-secondary-container text-on-secondary-container"
                            : "text-on-surface hover:bg-surface-container",
                        )}
                      >
                        <Icone className="size-5 shrink-0" aria-hidden />
                        <span className="truncate">{item.rotulo}</span>
                        {item.contador === undefined ? null : (
                          <BadgeNumeric valor={item.contador} className="ml-auto" />
                        )}
                      </Link>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

// O pathname e dado da URL e nao existe durante o prerender de rota com
// parametro dinamico, como /ficha-tecnica/[referencia]. O Next exige um
// fallback para a casca estatica (blocking-prerender-client-hook). Estes dois
// desenham a MESMA barra sem item ativo, entao o que chega depois e so o
// destaque — a barra nao pisca.
export function NavTopo() {
  return <NavTopoConteudo pathname={usePathname()} />;
}

// Fallback da casca: sem a sessao nao se sabe QUAIS ferramentas desenhar, e
// desenhar todas seria mostrar por um instante o que a pessoa nao alcanca.
// Entao o fallback guarda o espaco, e a barra chega com a sessao.
export function NavTopoSemAtivo() {
  return <div className="hidden lg:flex items-center gap-gutter-xs min-h-touch" aria-hidden />;
}

/** Lista vertical da gaveta (< lg). */
function NavConteudo({ pathname, onNavegar }: { pathname: string; onNavegar?: () => void }) {
  const { ferramentas } = useSessao();

  return (
    <nav aria-label="Navegação principal" className="flex flex-col gap-gutter-lg">
      {navegacaoPara(ferramentas).map((grupo) => (
        <div key={grupo.grupo} className="flex flex-col gap-gutter-xs">
          <span className="font-body text-label-sm text-on-primary-container-variant px-gutter-sm uppercase tracking-wider">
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
                aria-current={ativo ? "page" : undefined}
                className={cn(
                  "flex items-center gap-gutter-sm px-gutter-sm py-2.5 rounded-md min-h-touch font-body transition-colors duration-state-change ease-state-change",
                  ativo
                    ? "bg-on-primary-container text-primary-container text-label-lg"
                    : "text-on-primary-container-variant text-body-md hover:bg-on-primary-container/10",
                )}
              >
                <Icone className="size-5 shrink-0" aria-hidden />
                <span className="truncate">{item.rotulo}</span>
                {item.contador === undefined ? null : <BadgeNumeric valor={item.contador} className="ml-auto" />}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

export function Nav({ onNavegar }: { onNavegar?: () => void }) {
  return <NavConteudo pathname={usePathname()} onNavegar={onNavegar} />;
}

export function NavSemAtivo() {
  return <div className="flex flex-col gap-gutter-lg" aria-hidden />;
}
