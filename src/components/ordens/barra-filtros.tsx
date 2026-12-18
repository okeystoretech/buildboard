"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Maximize2, Minimize2, SlidersHorizontal } from "lucide-react";
import { BotaoColunas } from "@/components/ordens/botao-colunas";
import { BotaoTags } from "@/components/ordens/botao-tags";
import { SeletorQuadro } from "@/components/ordens/seletor-quadro";
import { BadgeNumeric } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/field";
import {
  DIFICULDADES,
  corDaEtapa,
  type QuadroNaTela,
  type TagNaTela,
} from "@/lib/ordens";
import {
  FILTRO_VAZIO,
  quantosFiltros,
  temFiltro,
  type FiltroOrdens,
} from "@/lib/quadro";
import { cn } from "@/lib/utils";

/**
 * A barra de cima do quadro: as quatro acoes e o que se esconde.
 *
 * Quadro, Filtrar, Tags e Nova coluna numa fileira so. Antes tres delas
 * viviam no cabecalho da pagina e o Filtrar aqui, e a pessoa tinha de procurar
 * em duas alturas da tela o que e o mesmo painel de controle do quadro.
 *
 * A busca nao esta aqui — ela e a da topbar, a mesma de todas as telas, e uma
 * segunda caixa de busca na pagina so faria perguntar qual das duas vale.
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
  const idDificuldade = useId();
  const filtrando = temFiltro(filtro);
  const quantos = quantosFiltros(filtro);
  const painel = useRef<HTMLDialogElement>(null);
  const [aberto, setAberto] = useState(false);

  // Mesmo <dialog> nativo do resto do sistema: Esc, prisao de foco e inert do
  // fundo vem do navegador, e nao de um popover escrito a mao.
  useEffect(() => {
    const el = painel.current;
    if (!el) return;
    if (aberto && !el.open) el.showModal();
    if (!aberto && el.open) el.close();
  }, [aberto]);

  return (
    <div className="flex flex-wrap items-center gap-gutter-sm">
      <SeletorQuadro quadros={quadros} atual={quadroAtual} />

      {/* Um botao so para o que esconde card. Antes os tres controles ficavam
          abertos na barra, e as tags eram uma pilula cada: com as 6 da casa a
          barra ja ia inteira, e a lista nao tem teto — quem cria a vigesima
          tag quebra a barra em tres linhas. O painel nao tem esse limite. */}
      <Button
        variant={filtrando ? "primary" : "secondary"}
        aria-expanded={aberto}
        aria-haspopup="dialog"
        onClick={() => setAberto(true)}
      >
        <SlidersHorizontal className="size-[18px]" aria-hidden />
        Filtrar
        {quantos === 0 ? null : <BadgeNumeric valor={quantos} />}
      </Button>

      <dialog
        ref={painel}
        onClose={() => setAberto(false)}
        aria-label="Filtrar os lotes do quadro"
        className="m-auto w-full max-w-sm flex-col gap-gutter-md rounded-lg bg-surface-container-lowest p-gutter-lg text-on-surface backdrop:bg-inverse-surface/40 open:flex"
      >
        <h2 className="font-headline text-title-md">Filtrar</h2>

        <label htmlFor={idDificuldade} className="font-body text-label-lg text-on-surface-variant">
          Dificuldade
        </label>
        <Select
          id={idDificuldade}
          className="h-9 min-h-0 w-full py-1"
          value={filtro.dificuldade ?? ""}
          onChange={(e) => aoFiltrar({ ...filtro, dificuldade: e.target.value === "" ? null : e.target.value })}
        >
          {/* Vazio e "todas", e nao "Indefinida" — que e uma das quatro. */}
          <option value="">Todas</option>
          {DIFICULDADES.map((d) => (
            <option key={d.id} value={d.id}>
              {d.nome}
            </option>
          ))}
        </Select>

        <label
          className={cn(
            "flex cursor-pointer items-center gap-2 self-start rounded-sm border px-3 py-1.5 font-body text-label-sm",
            "ring-offset-surface focus-within:ring-2 focus-within:ring-on-surface focus-within:ring-offset-2",
            filtro.soAtrasadas
              ? "border-transparent bg-error-container text-on-error-container"
              : "border-outline-variant text-on-surface-variant",
          )}
        >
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
                  className={cn(
                    "flex cursor-pointer items-center gap-2 rounded-sm px-3 py-1 font-body text-label-sm",
                    "ring-offset-surface focus-within:ring-2 focus-within:ring-on-surface focus-within:ring-offset-2",
                    marcada ? cor.pilula : "border border-outline-variant text-on-surface-variant",
                  )}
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

        <Button variant="secondary" onClick={() => setAberto(false)}>
          Fechar
        </Button>
      </dialog>

      <BotaoTags tags={tags} />
      <BotaoColunas quadroId={quadroAtual.id} />

      {/* Tela cheia fecha a fileira: e a unica acao que nao muda o quadro nem
          o que se ve dele, so o tamanho da janela em que ele cabe. O rotulo
          troca junto com o icone — icone sozinho nao diz se liga ou desliga. */}
      <Button variant="secondary" aria-pressed={cheia} onClick={aoAlternarCheia}>
        {cheia ? (
          <Minimize2 className="size-[18px]" aria-hidden />
        ) : (
          <Maximize2 className="size-[18px]" aria-hidden />
        )}
        {cheia ? "Sair da tela cheia" : "Tela cheia"}
      </Button>

      {/* A contagem e o que impede o filtro de esconder card em silencio:
          sem ela, "sumiu um lote" e indistinguivel de "esta filtrado". Ela
          fica fora do painel justamente por isso: dentro, so se veria depois
          de abrir, que e quando ja nao e aviso. */}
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
