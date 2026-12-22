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
        // O modulo aberto e um CARIMBO: bloco de tinta pousado na folha, com
        // a sombra dura de ferrugem, a mesma do painel que ele abre. Em repouso nao ha forma nenhuma, so
        // tinta media: numa barra de papel, a caixa em repouso seria sujeira.
        // O ponto e o furo de alfinete do carimbo: so no ativo, e a unica
        // coisa que o distingue a dois metros da tela, quando o bloco inteiro
        // ja virou uma mancha. A cor sai do par do BLOCO
        // (`on-secondary`), justamente porque o bloco inverte entre os temas: com
        // um tom fixo o ponto sumia dentro do chip claro do noturno.
        const gatilho = cn(
          "flex items-center gap-gutter-sm px-gutter-md py-2 rounded-sm min-h-touch font-body text-label-lg whitespace-nowrap transition-colors duration-state-change ease-state-change",
          ativo
            ? "carimbo-ativo bg-secondary text-on-secondary"
            : "text-on-surface-variant hover:text-on-surface hover:bg-surface-container",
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
              {ativo ? <span className="size-1.5 shrink-0 rounded-full bg-on-secondary" aria-hidden /> : null}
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
              // Sem isto o ativo do grupo seria so a cor.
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
              {ativo ? <span className="size-1.5 shrink-0 rounded-full bg-on-secondary" aria-hidden /> : null}
              {grupo.grupo}
              {contador === undefined ? null : (
                <BadgeNumeric
                  valor={contador}
                  className={ativo ? "bg-on-secondary text-secondary" : undefined}
                />
              )}
              <ChevronDown
                className={cn(
                  "size-4 shrink-0 transition-transform duration-state-change",
                  estaAberto && "rotate-180",
                )}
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
              //
              // left-0: o menu nasce ancorado NO PROPRIO gatilho. O conceito
              // que originou este desenho ancorava os quatro menus num recuo
              // fixo da esquerda, e o painel do ultimo modulo abria a 600px do
              // botao que o abriu.
              <div className="absolute top-full left-0 z-20 pt-gutter-xs">
                {/* O painel e FOLHA, nao o bloco do botao: lista longa com
                    descricao pede fundo de leitura, e um bloco de tinta de
                    23rem por quatro itens vira uma mancha. O vinculo com o
                    gatilho fica na sombra de ambar, que os dois tem. A borda
                    de 2px e a unica coisa que o botao nao tem: ele assenta na
                    barra lisa, o painel cobre conteudo que rola e precisa do
                    proprio fio. Opaco sempre — nunca transparencia por cima
                    do quadro. */}
                <div
                  id={idMenu}
                  className="carimbo-ativo w-[23rem] max-w-[calc(100vw-3rem)] flex flex-col rounded-lg fio-painel bg-surface-container-lowest text-on-surface overflow-hidden"
                >
                  {grupo.itens.map((item, i) => {
                    const itemAtivo = pathname === item.href || pathname.startsWith(`${item.href}/`);
                    const Icone = item.icone;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        aria-current={itemAtivo ? "page" : undefined}
                        onClick={() => setAberto(null)}
                        className={cn(
                          "flex items-start gap-gutter-sm px-gutter-md py-gutter-sm font-body transition-colors duration-state-change ease-state-change",
                          // O pesponto costura um item ao seguinte. No
                          // primeiro nao ha costura: ali e a borda da folha.
                          i > 0 && "costura-topo",
                          // Quem marca o item ativo e a barra de ambar na
                          // beirada, nao o fundo: numa lista com descricao, o
                          // fundo tingido compete com o texto que ele deveria
                          // destacar. Os inativos levam a mesma barra em
                          // transparente para o rotulo nao escorregar 4px.
                          "border-l-4",
                          itemAtivo
                            ? "border-primary bg-surface-container-high"
                            : "border-transparent hover:bg-surface-container-low",
                        )}
                      >
                        <Icone className="size-5 shrink-0 mt-0.5" aria-hidden />
                        <span className="flex flex-col min-w-0 gap-0.5">
                          <span className="flex items-center gap-gutter-sm">
                            <span className="text-label-lg truncate">{item.rotulo}</span>
                            {item.emBreve ? (
                              // A pagina abre, mas ainda e placeholder. Dizer
                              // isto antes do clique custa uma etiqueta e
                              // poupa a viagem de quem procurava a ferramenta.
                              <span className="shrink-0 rounded-sm border border-on-surface-variant px-1.5 py-px text-label-sm text-on-surface-variant">
                                em breve
                              </span>
                            ) : null}
                            {item.contador === undefined ? null : (
                              <BadgeNumeric valor={item.contador} className="ml-auto shrink-0" />
                            )}
                          </span>
                          <span className="text-body-sm text-pretty text-on-surface-variant">
                            {item.descricao}
                          </span>
                        </span>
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
          <span className="font-body text-label-sm text-on-surface-variant px-gutter-sm uppercase tracking-wider">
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
                  "flex items-center gap-gutter-sm px-gutter-sm py-2.5 rounded-sm min-h-touch font-body transition-colors duration-state-change ease-state-change",
                  ativo
                    ? "carimbo-ativo bg-secondary text-on-secondary text-label-lg"
                    : "text-on-surface-variant text-body-md hover:bg-surface-container",
                )}
              >
                <Icone className="size-5 shrink-0" aria-hidden />
                {/* Na gaveta o rotulo vai sozinho: a descricao do menu e para
                    o ponteiro, que tem tempo e largura. No celular ela empurra
                    a lista para fora da tela e o dedo perde o alvo.
                    E o rotulo QUEBRA em vez de truncar: com `truncate`, a
                    etiqueta "em breve" tomava a largura e sobrava "Ficha
                    tecnica e modelag..." — o nome da ferramenta perdia para o
                    aviso sobre ela. */}
                <span className="flex flex-wrap items-center gap-x-gutter-sm gap-y-0.5 min-w-0">
                  <span>{item.rotulo}</span>
                  {item.emBreve ? (
                    <span className="shrink-0 rounded-sm border border-current px-1.5 py-px text-label-sm opacity-80">
                      em breve
                    </span>
                  ) : null}
                </span>
                {item.contador === undefined ? null : <BadgeNumeric valor={item.contador} className="ml-auto shrink-0" />}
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
