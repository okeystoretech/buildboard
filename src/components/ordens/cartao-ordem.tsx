"use client";

import { useEffect, useRef, useState } from "react";
import { Clock, Layers, MoveRight } from "lucide-react";
import { DialogoOrdem } from "@/components/ordens/dialogo-ordem";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StatusPill } from "@/components/ui/status-pill";
import { marcaPorNome } from "@/lib/marcas";
import { atrasada, corDaEtapa, diaDaEntrega, dificuldadeDe, diasNaEtapa, type EtapaOrdem, type TagNaTela } from "@/lib/ordens";
import type { ResumoOrdem } from "@/lib/ordens-db";
import { cn } from "@/lib/utils";

function tempoNaEtapa(dias: number): string {
  if (dias === 0) return "hoje";
  return dias === 1 ? "1 dia" : `${dias} dias`;
}

export function CartaoOrdem({
  ordem: o,
  etapas,
  tags,
  ehFinal,
  agora,
  aoMover,
}: {
  ordem: ResumoOrdem;
  etapas: readonly EtapaOrdem[];
  // Todas as tags do quadro: o card so desenha as suas, mas o dialogo que ele
  // abre precisa da lista inteira para marcar e desmarcar.
  tags: readonly TagNaTela[];
  // Se a OP esta na coluna que encerra o lote. Vem pronto do quadro, que ja
  // tem a lista na ordem: o card sozinho nao sabe qual e a ultima coluna.
  ehFinal: boolean;
  agora: Date;
  aoMover: (destino: string) => void;
}) {
  const [aberto, setAberto] = useState(false);
  const dificuldade = dificuldadeDe(o.dificuldade);
  const cor = marcaPorNome(o.marca);
  const atrasou = atrasada(o.entregaEm, ehFinal, agora);

  return (
    <Card className="relative flex flex-col gap-gutter-xs p-gutter-sm">
      {o.tags.length === 0 ? null : (
        // Topo do card, em linha propria. Em texto e cor, nunca so cor: duas
        // etiquetas de tons parecidos nao se distinguiriam. Linha propria e
        // nao ao lado da dificuldade porque tag e lista de tamanho livre —
        // dividir a linha faria o relogio e o "Mover" dancarem conforme o
        // numero de etiquetas.
        <ul className="flex flex-wrap gap-1">
          {o.tags.map((t) => (
            <li
              key={t.id}
              className={cn("rounded-full px-2 py-0.5 font-body text-label-sm", corDaEtapa(t.cor).pilula)}
            >
              {t.nome}
            </li>
          ))}
        </ul>
      )}

      <div className="flex items-center gap-gutter-xs">
        <span className={cn("rounded-full px-2 py-0.5 font-body text-label-sm", dificuldade.pilula)}>
          {dificuldade.nome}
        </span>
        <span className="ml-auto inline-flex items-center gap-1 font-body text-label-sm text-on-surface-variant">
          <Clock className="size-[14px]" aria-hidden />
          {tempoNaEtapa(diasNaEtapa(o.entrouNaEtapaEm, agora))}
        </span>
        {/* Arrastar e o caminho do mouse; este e o do teclado. Quadro que so
            anda no arraste exclui quem navega por Tab, e isso a casa nao
            corta. */}
        {/* z-10 para ficar acima da sobreposicao que abre o card: sem isso o
            clique em "Mover" cairia no diálogo do lote. */}
        <MoverOrdem ordem={o} etapas={etapas} aoMover={aoMover} />
      </div>

      {/* A referencia e o que a casa procura no card, entao e ela que leva o
          destaque. O numero da OP vai para a ponta, discreto: e a chave do
          lote — o arraste e o historico vao por ele — mas nao e como a peca e
          chamada. OP sem ficha nao tem referencia: ali o numero volta a ser o
          identificador, e nao se repete na ponta. */}
      <p className="flex items-baseline gap-gutter-xs font-body text-label-sm tabular-nums">
        <span className="text-on-surface">
          {o.referencia === null ? o.numero : `Ref. ${o.referencia}`}
        </span>
        {o.referencia === null ? null : (
          <span className="ml-auto text-on-surface-variant">{o.numero}</span>
        )}
      </p>

      {/* A grade logo abaixo da referencia, com a contagem de pecas junto: as
          duas dizem o tamanho do lote, e a contagem e digitada ao criar a OP —
          nada a calcula a partir da grade. */}
      <p className="font-body text-body-sm text-on-surface-variant tabular-nums">
        {[o.grade.length === 0 ? null : `Grade ${o.grade.join("/")}`, `${o.pecas.toLocaleString("pt-BR")} pç`]
          .filter(Boolean)
          .join(" · ")}
      </p>

      <h3 className="flex items-start gap-gutter-xs font-headline text-label-lg text-balance text-on-surface">
        {cor === null ? null : (
          <span aria-hidden className="mt-1 h-3 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: cor.faixa }} />
        )}
        {/* O gatilho e um botao so, com a sobreposicao cobrindo o cartao
            inteiro: clicar em qualquer canto abre, e mesmo assim nao ha botao
            dentro de botao nem um segundo ponto de parada no Tab. */}
        <button
          type="button"
          onClick={() => setAberto(true)}
          aria-label={`${o.peca ?? "Ordem"} — abrir ${o.numero}`}
          className="text-left after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-primary"
        >
          {o.peca ?? (o.primeiraLinha || "Sem peça")}
        </button>
      </h3>

      <p className="flex items-center gap-gutter-xs font-body text-body-sm text-on-surface-variant">
        {o.oficina === "" ? null : (
          <>
            <Layers className="size-[14px] shrink-0" aria-hidden />
            {o.oficina}
          </>
        )}
        {o.entregaEm === null ? null : (
          // Atraso e texto, nao so cor vermelha: a pilula leva o rotulo.
          <span className="ml-auto inline-flex items-center gap-gutter-xs whitespace-nowrap tabular-nums">
            {atrasou ? <StatusPill etapa="atrasado" /> : null}
            {diaDaEntrega(o.entregaEm)}
          </span>
        )}
      </p>

      {/* Montado so quando abre: os campos nascem do que esta gravado, sem
          efeito nenhum para devolve-los ao lugar depois de um Esc. */}
      {aberto ? (
        <DialogoOrdem
          ordem={o}
          etapas={etapas}
          tags={tags}
          agora={agora}
          aoFechar={() => setAberto(false)}
        />
      ) : null}
    </Card>
  );
}

function MoverOrdem({
  ordem: o,
  etapas,
  aoMover,
}: {
  ordem: ResumoOrdem;
  etapas: readonly EtapaOrdem[];
  aoMover: (destino: string) => void;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [aberto, setAberto] = useState(false);

  // Mesmo <dialog> nativo do resto do sistema: Esc, prisao de foco e inert do
  // fundo vem do navegador.
  useEffect(() => {
    const el = dialogo.current;
    if (!el) return;
    if (aberto && !el.open) el.showModal();
    if (!aberto && el.open) el.close();
  }, [aberto]);

  return (
    <>
      <Button
        variant="icon"
        size="icon"
        className="relative z-10 size-7"
        onClick={() => setAberto(true)}
        aria-label={`Mover ${o.numero}`}
      >
        <MoveRight className="size-[16px]" aria-hidden />
      </Button>

      <dialog
        ref={dialogo}
        onClose={() => setAberto(false)}
        aria-label={`Mover ${o.numero}`}
        className="m-auto w-full max-w-xs flex-col gap-gutter-md rounded-lg bg-surface-container-lowest p-gutter-lg text-on-surface backdrop:bg-inverse-surface/40 open:flex"
      >
        <h2 className="font-headline text-title-md">Mover {o.numero}</h2>
        <ul className="flex flex-col gap-gutter-xs">
          {etapas.map((etapa) => (
            <li key={etapa.id}>
              <Button
                variant="secondary"
                className="w-full justify-start"
                disabled={etapa.id === o.etapa}
                onClick={() => {
                  setAberto(false);
                  aoMover(etapa.id);
                }}
              >
                {etapa.rotulo}
                {etapa.id === o.etapa ? " (onde está)" : ""}
              </Button>
            </li>
          ))}
        </ul>
        <Button variant="secondary" onClick={() => setAberto(false)}>
          Cancelar
        </Button>
      </dialog>
    </>
  );
}
