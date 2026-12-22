"use client";

import { Maximize2, Minimize2 } from "lucide-react";
import { BotaoColunas } from "@/components/ordens/botao-colunas";
import { BotaoTags } from "@/components/ordens/botao-tags";
import { SeletorQuadro } from "@/components/ordens/seletor-quadro";
import { useBusca } from "@/components/shell/contexto-busca";
import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/search-input";
import { corDaEtapa, type QuadroNaTela, type TagNaTela } from "@/lib/ordens";
import { FILTRO_VAZIO, temFiltro, type FiltroOrdens } from "@/lib/quadro";
import { cn } from "@/lib/utils";

/**
 * A barra de cima do quadro: as acoes e o que esconde card.
 *
 * Quadro, Tags, Nova coluna e Tela cheia numa fileira so, e depois dela os
 * filtros, um botao cada.
 *
 * Os filtros viveram dentro de um painel "Filtrar" ate 18/12/2026, com um
 * contador de criterios no botao. A casa pediu de volta na barra: um clique
 * a menos, e o que esta ligado se le sem abrir nada. O custo que o painel
 * evitava continua de pe — a lista de tags nao tem teto, e quem criar a
 * vigesima faz a barra ocupar varias linhas. Ela e `flex-wrap`, entao quebra
 * em vez de estourar.
 *
 * A escala de dificuldade era o terceiro filtro e saiu na mesma data, com a
 * coluna do banco apagada junto.
 *
 * A busca abre a fileira, a esquerda do botao de quadros (pedido de
 * 22/12/2026). E o mesmo termo da busca da topbar, e nao um segundo: digitar
 * numa enche a outra, e nao ha duas respostas para "o que esta filtrado".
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
  const { termo, definirTermo } = useBusca();

  // Caixa de marcar e nao <button>: sao alternancias de varias escolhas
  // simultaneas, nao acoes. O <input> fica em sr-only e quem desenha e o
  // <label>, entao o teclado e o leitor de tela continuam vendo o que e.
  const pilula = (ligada: boolean) =>
    cn(
      "flex cursor-pointer items-center gap-2 rounded-sm px-3 py-1 font-body text-label-sm",
      "ring-offset-surface focus-within:ring-2 focus-within:ring-on-surface focus-within:ring-offset-2",
      ligada ? "" : "border border-outline-variant text-on-surface-variant",
    );

  return (
    <div className="flex flex-wrap items-center gap-gutter-sm">
      <SearchInput
        rotulo="Buscar lote no quadro por peça ou referência"
        placeholder="Buscar peça ou referência..."
        value={termo}
        onChange={(e) => definirTermo(e.target.value)}
        className="w-64"
      />
      <SeletorQuadro quadros={quadros} atual={quadroAtual} />
      <BotaoTags tags={tags} />
      <BotaoColunas quadroId={quadroAtual.id} />

      {/* Tela cheia fecha a fileira das acoes: e a unica que nao muda o quadro
          nem o que se ve dele, so o tamanho da janela em que ele cabe. O
          rotulo troca junto com o icone — icone sozinho nao diz se liga ou
          desliga. Os filtros comecam logo depois dela. */}
      <Button variant="secondary" aria-pressed={cheia} onClick={aoAlternarCheia}>
        {cheia ? (
          <Minimize2 className="size-[18px]" aria-hidden />
        ) : (
          <Maximize2 className="size-[18px]" aria-hidden />
        )}
        {cheia ? "Sair da tela cheia" : "Tela cheia"}
      </Button>

      <label className={cn(pilula(filtro.soAtrasadas), filtro.soAtrasadas && "bg-error-container text-on-error-container")}>
        <input
          type="checkbox"
          checked={filtro.soAtrasadas}
          onChange={(e) => aoFiltrar({ ...filtro, soAtrasadas: e.target.checked })}
          className="sr-only"
        />
        Só atrasadas
      </label>

      {tags.length === 0 ? null : (
        <fieldset className="flex flex-wrap items-center gap-gutter-xs">
          {/* O rotulo diz o que marcar duas faz: sem isso, quem marca a
              segunda tag e ve mais cards acha que o filtro quebrou. */}
          <legend className="sr-only">Tags — mostra os lotes com qualquer uma das marcadas</legend>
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
                className={cn(pilula(marcada), marcada && cor.pilula)}
              >
                <input
                  type="checkbox"
                  checked={marcada}
                  onChange={() =>
                    aoFiltrar({
                      ...filtro,
                      tags: marcada ? filtro.tags.filter((id) => id !== t.id) : [...filtro.tags, t.id],
                    })
                  }
                  className="sr-only"
                />
                <span aria-hidden className={cn("size-2 shrink-0 rounded-full", marcada ? cor.ponto : "bg-outline-variant")} />
                {t.nome}
              </label>
            );
          })}
        </fieldset>
      )}

      {/* A contagem e o que impede o filtro de esconder card em silencio:
          sem ela, "sumiu um lote" e indistinguivel de "esta filtrado". */}
      <p aria-live="polite" className="ml-auto font-body text-body-sm text-on-surface-variant tabular-nums">
        {filtrando ? `${mostrando} de ${total} ${total === 1 ? "ordem" : "ordens"}` : `${total} ${total === 1 ? "ordem" : "ordens"}`}
      </p>

      {filtrando ? (
        <Button variant="secondary" onClick={() => aoFiltrar({ ...FILTRO_VAZIO, termo: filtro.termo })}>
          Limpar filtros
        </Button>
      ) : null}
    </div>
  );
}
