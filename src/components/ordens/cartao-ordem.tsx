"use client";

import { Clock, Layers } from "lucide-react";
import { Card } from "@/components/ui/card";
import { StatusPill } from "@/components/ui/status-pill";
import { marcaPorNome } from "@/lib/marcas";
import { atrasada, dificuldadeDe, diasNaEtapa } from "@/lib/ordens";
import type { ResumoOrdem } from "@/lib/ordens-db";
import { cn } from "@/lib/utils";

// Sem fuso e sem hora: a data da OP e um dia de calendario, e "12/12" lido na
// fabrica nao muda com o relogio de quem abre a tela.
const dia = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "UTC" });

function tempoNaEtapa(dias: number): string {
  if (dias === 0) return "hoje";
  return dias === 1 ? "1 dia" : `${dias} dias`;
}

export function CartaoOrdem({ ordem: o, agora }: { ordem: ResumoOrdem; agora: Date }) {
  const dificuldade = dificuldadeDe(o.dificuldade);
  const cor = marcaPorNome(o.marca);
  const atrasou = atrasada(o.entregaEm, o.etapa, agora);

  return (
    <Card className="flex flex-col gap-gutter-xs p-gutter-sm">
      <div className="flex items-center gap-gutter-xs">
        <span className={cn("rounded-full px-2 py-0.5 font-body text-label-sm", dificuldade.pilula)}>
          {dificuldade.nome}
        </span>
        <span className="ml-auto inline-flex items-center gap-1 font-body text-label-sm text-on-surface-variant">
          <Clock className="size-[14px]" aria-hidden />
          {tempoNaEtapa(diasNaEtapa(o.entrouNaEtapaEm, agora))}
        </span>
      </div>

      <p className="font-body text-label-sm text-on-surface-variant tabular-nums">
        {o.numero} · {o.pecas.toLocaleString("pt-BR")} pç
      </p>

      <h3 className="flex items-start gap-gutter-xs font-headline text-label-lg text-balance text-on-surface">
        {cor === null ? null : (
          <span aria-hidden className="mt-1 h-3 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: cor.faixa }} />
        )}
        {o.peca ?? o.descricao.split("\n")[0] ?? "Sem peça"}
      </h3>

      {o.referencia === null && o.grade.length === 0 ? null : (
        <p className="font-body text-body-sm text-on-surface-variant">
          {[o.referencia, o.grade.length === 0 ? null : `Grade ${o.grade.join("/")}`].filter(Boolean).join(" · ")}
        </p>
      )}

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
            {dia.format(o.entregaEm)}
          </span>
        )}
      </p>
    </Card>
  );
}
