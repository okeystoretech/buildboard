"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Maximize2, Minimize2, SlidersHorizontal, X } from "lucide-react";
import { BotaoTags } from "@/components/ordens/botao-tags";
import { SeletorQuadro } from "@/components/ordens/seletor-quadro";
import { ACAO_BARRA } from "@/components/shell/barra-localizacao";
import { useBusca } from "@/components/shell/contexto-busca";
import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/search-input";
import { MARCAS, corDaMarca } from "@/lib/marcas";
import { corDaEtapa, type QuadroNaTela, type TagNaTela } from "@/lib/ordens";
import { FILTRO_VAZIO, quantosFiltros, temFiltro, type FiltroOrdens } from "@/lib/quadro";
import { cn } from "@/lib/utils";

/**
 * As acoes e os filtros do quadro.
 *
 * Quadro e Tela cheia moram na barra superior, a direita da busca. Em tela cheia
 * a barra superior fica do lado de fora, e os tres viram uma fileira no
 * alto do quadro, na mesma ordem. O termo e um so (useBusca): nao ha duas
 * respostas para "o que esta filtrado".
 *
 * Os filtros moram numa gaveta na direita, que uma aba presa a borda da tela
 * abre (29/12/2026, da imagem que a casa mandou): as colunas ficam com a largura
 * toda. Fechada ela nao mostra o que esta ligado, e por isso a aba acende e diz
 * quantos: filtro escondido nao pode esconder card em silencio.
 *
 * Filtrar e esconder o que ja esta na tela: nenhum filtro daqui volta ao
 * servidor. Trocar de quadro, sim — aquilo e navegacao, ver SeletorQuadro.
 */
export function BarraFiltros({
  filtro,
  aoFiltrar,
  quadros,
  quadroAtual,
  tags,
  cheia,
  aoAlternarCheia,
  mostrando,
  total,
}: {
  filtro: FiltroOrdens;
  aoFiltrar: (f: FiltroOrdens) => void;
  quadros: readonly QuadroNaTela[];
  quadroAtual: QuadroNaTela;
  tags: readonly TagNaTela[];
  // Se o quadro esta em tela cheia agora. O estado mora no quadro, nao aqui:
  // o Esc e o F11 tiram a cheia sem passar por este botao, e quem escuta o
  // evento do navegador e o dono do elemento.
  cheia: boolean;
  aoAlternarCheia: () => void;
  mostrando: number;
  total: number;
}) {
  const filtrando = temFiltro(filtro);
  const { termo, definirTermo, vaga } = useBusca();
  // A busca nao conta: ela esta a vista na barra.
  const ligados = quantosFiltros({ ...filtro, termo: "" });
  const gaveta = useRef<HTMLDialogElement>(null);
  const [aberta, setAberta] = useState(false);
  useEffect(() => {
    const el = gaveta.current;
    if (!el) return;
    if (aberta && !el.open) el.showModal();
    if (!aberta && el.open) el.close();
  }, [aberta]);
  const botaoCheia = useRef<HTMLButtonElement>(null);
  // Entrar e sair de cheia troca o botao de lugar na tela, e com isso o foco
  // cairia na pagina: ele segue o botao.
  const eraCheia = useRef(cheia);
  useEffect(() => {
    if (eraCheia.current === cheia) return;
    eraCheia.current = cheia;
    if (document.activeElement === document.body) botaoCheia.current?.focus();
  }, [cheia]);

  // Caixa de marcar e nao <button>: sao alternancias de varias escolhas
  // simultaneas, nao acoes. O <input> fica em sr-only e quem desenha e o
  // <label>, entao o teclado e o leitor de tela continuam vendo o que e.
  //
  // Pilula (29/12/2026): desligada e fio com o ponto da cor; ligada enche e ganha
  // o visto, alem da cor. 32px no mouse, 44px no toque.
  const opcao = (ligada: boolean) =>
    cn(
      "inline-flex min-w-0 max-w-full cursor-pointer select-none items-center gap-1.5 rounded-full border px-3 min-h-8 [@media(pointer:coarse)]:min-h-touch",
      "font-body text-label-lg transition-colors duration-state-change ease-state-change",
      "has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary",
      ligada ? "border-transparent" : "border-outline-variant text-on-surface hover:border-outline hover:bg-surface-container-low",
    );

  const alternar = (lista: readonly string[], id: string) =>
    lista.includes(id) ? lista.filter((x) => x !== id) : [...lista, id];

  const rotuloCheia = cheia ? "Sair da tela cheia" : "Tela cheia";
  const telaCheia = (
    <button
      ref={botaoCheia}
      type="button"
      onClick={aoAlternarCheia}
      aria-pressed={cheia}
      aria-label={rotuloCheia}
      title={rotuloCheia}
      className={cn(ACAO_BARRA, "shrink-0")}
    >
      {cheia ? <Minimize2 className="size-4" aria-hidden /> : <Maximize2 className="size-4" aria-hidden />}
    </button>
  );

  const divisor = <span aria-hidden className="h-5 w-px shrink-0 bg-outline-variant" />;
  const controles = (
    <div className="flex min-w-0 items-center gap-1.5 md:gap-gutter-sm">
      {divisor}
      <SeletorQuadro quadros={quadros} atual={quadroAtual} />
      {divisor}
      {telaCheia}
      {divisor}
    </div>
  );

  const contagem = `${filtrando ? `${mostrando} de ${total}` : total} ${total === 1 ? "referência" : "referências"}`;
  const rotuloGrupo = "mb-gutter-xs font-body text-label-lg font-semibold text-on-surface";

  return (
    <>
      {cheia || vaga === null ? null : createPortal(controles, vaga)}
      {cheia ? (
        <div className="grid shrink-0 items-center gap-gutter-md md:grid-cols-[1fr_auto_1fr]">
          <SearchInput
            rotulo="Buscar lote no quadro por peça ou referência"
            placeholder="Buscar"
            value={termo}
            onChange={(e) => definirTermo(e.target.value)}
            className="!min-h-9 !gap-1.5 !px-gutter-sm !py-0.5 md:col-start-2 md:w-72"
          />
          {controles}
        </div>
      ) : null}

      {/* So a busca muda a conta com a gaveta fechada; aberta, quem fala e o
          rodape dela, que este fica inerte. */}
      <p aria-live="polite" className="sr-only">
        {contagem}
      </p>

      <button
        type="button"
        onClick={() => setAberta(true)}
        aria-haspopup="dialog"
        aria-expanded={aberta}
        aria-label={ligados === 0 ? "Filtros" : `Filtros, ${ligados} ${ligados === 1 ? "ligado" : "ligados"}`}
        className={cn(
          "nao-imprime fixed right-0 top-1/2 z-10 flex w-9 -translate-y-1/2 flex-col items-center gap-1.5 rounded-l-lg border border-r-0 border-primary py-gutter-sm [@media(pointer:coarse)]:w-11",
          "font-body text-label-lg transition-colors duration-state-change ease-state-change",
          ligados === 0 ? "bg-surface-container-lowest text-on-surface hover:bg-surface-container" : "bg-primary text-on-primary",
        )}
      >
        {/* Icone e nome na mesma linha, deitados juntos: o icone gira com a letra. */}
        <SlidersHorizontal className="size-4 shrink-0 rotate-90" aria-hidden />
        <span className="[writing-mode:vertical-rl]">Filtros</span>
        {ligados === 0 ? null : (
          <span className="absolute -left-2.5 -top-2.5 flex h-5 min-w-5 items-center justify-center rounded-full border border-primary bg-surface-container-lowest px-1 text-label-sm tabular-nums text-on-surface">
            {ligados}
          </span>
        )}
      </button>

      <dialog
        ref={gaveta}
        // O React faz o close do dialogo de tags, que mora aqui dentro, subir ate
        // este: sem a peneira, fechar aquele fecharia os filtros junto.
        onClose={(e) => {
          if (e.target === e.currentTarget) setAberta(false);
        }}
        // Clique no fundo: o <dialog> e o alvo so quando o clique cai fora do miolo.
        onClick={(e) => {
          if (e.target === e.currentTarget) setAberta(false);
        }}
        aria-labelledby="titulo-filtros"
        className="nao-imprime my-0 ml-auto mr-0 h-dvh max-h-none w-[min(24rem,90vw)] max-w-none border-l border-outline-variant bg-surface-container-lowest p-0 text-on-surface backdrop:bg-inverse-surface/50"
      >
        <div className="flex h-full flex-col">
          <header className="flex shrink-0 items-center gap-gutter-sm border-b border-outline-variant px-gutter-md py-gutter-sm">
            <SlidersHorizontal className="size-4 text-on-surface-variant" aria-hidden />
            <h2 id="titulo-filtros" className="mr-auto font-headline text-title-md">
              Filtros
            </h2>
            <Button variant="icon" size="icon" aria-label="Fechar os filtros" onClick={() => setAberta(false)}>
              <X className="size-5" aria-hidden />
            </Button>
          </header>

          <div className="flex min-h-0 flex-1 flex-col gap-gutter-lg overflow-y-auto p-gutter-md">
            {/* O filtro que acha o atraso leva o vermelho do atraso: o ponto
                desligado, a pilula inteira ligada. */}
            <fieldset className="flex min-w-0 flex-wrap gap-gutter-sm">
              <legend className={rotuloGrupo}>Prazo</legend>
              <label className={cn(opcao(filtro.soAtrasadas), "shrink-0", filtro.soAtrasadas && "bg-atrasado text-on-atrasado")}>
                <input
                  type="checkbox"
                  checked={filtro.soAtrasadas}
                  onChange={(e) => aoFiltrar({ ...filtro, soAtrasadas: e.target.checked })}
                  className="sr-only"
                />
                {filtro.soAtrasadas ? (
                  <Check className="size-4 shrink-0" aria-hidden />
                ) : (
                  <span aria-hidden className="size-2 shrink-0 rounded-full bg-atrasado" />
                )}
                Só atrasadas
              </label>
            </fieldset>

            <fieldset className="flex min-w-0 flex-wrap gap-gutter-sm">
              <legend className={rotuloGrupo}>Marca</legend>
              {MARCAS.map((m) => {
                const marcada = filtro.marcas.includes(m.slug);
                const cor = corDaMarca(m);
                return (
                  <label
                    key={m.slug}
                    title="Mostra os lotes desta marca"
                    style={marcada ? { backgroundColor: cor.faixa, color: cor.tinta } : undefined}
                    className={cn(opcao(marcada), "shrink-0")}
                  >
                    <input
                      type="checkbox"
                      checked={marcada}
                      onChange={() => aoFiltrar({ ...filtro, marcas: alternar(filtro.marcas, m.slug) })}
                      className="sr-only"
                    />
                    {marcada ? (
                      <Check className="size-4 shrink-0" aria-hidden />
                    ) : (
                      <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ backgroundColor: cor.faixa }} />
                    )}
                    {m.nome}
                  </label>
                );
              })}
            </fieldset>

            <fieldset className="flex min-w-0 flex-wrap gap-gutter-sm">
              <legend className={rotuloGrupo}>Tags</legend>
              {tags.map((t) => {
                const marcada = filtro.tags.includes(t.id);
                const cor = corDaEtapa(t.cor);
                return (
                  <label
                    key={t.id}
                    title="Mostra os lotes com qualquer uma das tags marcadas"
                    // So quando marcada: apagada ela e contorno neutro, e as
                    // variaveis pintariam um fundo que nao deve aparecer.
                    style={marcada ? cor.style : undefined}
                    className={cn(opcao(marcada), "shrink-0", marcada && cor.pilula)}
                  >
                    <input
                      type="checkbox"
                      checked={marcada}
                      onChange={() => aoFiltrar({ ...filtro, tags: alternar(filtro.tags, t.id) })}
                      className="sr-only"
                    />
                    {marcada ? (
                      <Check className="size-4 shrink-0" aria-hidden />
                    ) : (
                      <span aria-hidden className={cn("size-2 shrink-0 rounded-full", cor.ponto)} />
                    )}
                    <span className="truncate">{t.nome}</span>
                  </label>
                );
              })}
              <BotaoTags tags={tags} />
              {/* Diz o que marcar duas faz: sem isso, quem marca a segunda tag e
                  ve mais cards acha que o filtro quebrou. */}
              {tags.length < 2 ? null : (
                <p className="basis-full font-body text-body-sm text-on-surface-variant">Mostra os lotes com qualquer uma das marcadas.</p>
              )}
            </fieldset>
          </div>

          {/* A contagem e o que impede o filtro de esconder card em silencio: sem
              ela, "sumiu um lote" e indistinguivel de "esta filtrado". */}
          <footer className="flex min-h-14 shrink-0 items-center justify-between gap-gutter-sm border-t border-outline-variant px-gutter-md py-gutter-sm">
            <p aria-live="polite" className="font-body text-body-sm text-on-surface-variant tabular-nums">
              {contagem}
            </p>
            {ligados === 0 ? null : (
              <Button variant="secondary" size="compacto" className="!rounded-full !px-3" onClick={() => aoFiltrar({ ...FILTRO_VAZIO, termo: filtro.termo })}>
                Limpar filtros
              </Button>
            )}
          </footer>
        </div>
      </dialog>
    </>
  );
}
