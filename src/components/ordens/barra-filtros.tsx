"use client";

import { Check, Maximize2, Minimize2 } from "lucide-react";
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
 * Quadro, busca, Tags e Tela cheia numa fileira so, e depois dela os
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
 * O botao de quadros abre a fileira e a busca vem logo a direita dele (pedido
 * de 22/12/2026): primeiro se diz em que quadro, depois o que procurar nele. A
 * busca e o mesmo termo da topbar, e nao um segundo: digitar numa enche a
 * outra, e nao ha duas respostas para "o que esta filtrado". Nova coluna saiu
 * daqui na mesma data: virou o "+" no vao depois da ultima coluna do quadro.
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
  //
  // Desligado e folha com fio `outline`, e nao contorno `outline-variant`: sobre
  // a mesa azul aquele fio dava 1,2:1 e o chip se lia como desativado (critica
  // de 22/12/2026). Ligado ganha o visto, alem da cor — o estado nao depende so
  // dela. 36px no mouse, 44px no toque: o tablet da oficina usa o dedo.
  const pilula = (ligada: boolean) =>
    cn(
      "flex cursor-pointer select-none items-center gap-2 rounded-md border px-3 min-h-9 [@media(pointer:coarse)]:min-h-touch",
      "font-body text-label-lg transition-colors duration-state-change ease-state-change",
      "ring-offset-surface has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary has-[:focus-visible]:ring-offset-2",
      ligada
        ? "border-transparent"
        : "border-outline bg-surface-container-lowest text-on-surface hover:bg-surface-container-low",
    );

  return (
    <div className="flex flex-col gap-gutter-sm">
      {/* Duas fileiras: em cima o que muda o quadro, embaixo o que muda a
          vista dele. Numa fileira so eram onze controles com o mesmo peso. */}
      <div className="flex flex-wrap items-center gap-gutter-sm">
        <SeletorQuadro quadros={quadros} atual={quadroAtual} />
        <SearchInput
          rotulo="Buscar lote no quadro por peça ou referência"
          placeholder="Buscar peça ou referência..."
          value={termo}
          onChange={(e) => definirTermo(e.target.value)}
          className="w-64"
        />
        <BotaoTags tags={tags} />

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
      </div>

      <div className="flex flex-wrap items-center gap-gutter-sm">
        <span className="font-body text-label-sm uppercase tracking-wider text-on-surface-variant">Filtrar</span>
        {/* O filtro que acha o atraso leva o vermelho do atraso: o ponto
            desligado, o chip inteiro ligado. E o unico chip cheio da casa. */}
        <label className={cn(pilula(filtro.soAtrasadas), filtro.soAtrasadas && "bg-atrasado text-on-atrasado")}>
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
                  {marcada ? (
                    <Check className="size-4 shrink-0" aria-hidden />
                  ) : (
                    <span aria-hidden className={cn("size-2 shrink-0 rounded-full", cor.ponto)} />
                  )}
                  {t.nome}
                </label>
              );
            })}
          </fieldset>
        )}

        {/* A contagem e o que impede o filtro de esconder card em silencio:
            sem ela, "sumiu um lote" e indistinguivel de "esta filtrado". */}
        <p aria-live="polite" className="ml-auto font-body text-body-sm text-on-surface-variant tabular-nums">
          {filtrando ? `${mostrando} de ${total} ${total === 1 ? "referência" : "referências"}` : `${total} ${total === 1 ? "referência" : "referências"}`}
        </p>

        {filtrando ? (
          <Button variant="secondary" onClick={() => aoFiltrar({ ...FILTRO_VAZIO, termo: filtro.termo })}>
            Limpar filtros
          </Button>
        ) : null}
      </div>
    </div>
  );
}
