"use client";

import { useBusca } from "@/components/shell/contexto-busca";
import { CartaoOrdem } from "@/components/ordens/cartao-ordem";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ETAPAS } from "@/components/ui/status-pill";
import { cn } from "@/lib/utils";
import { ETAPAS_ORDEM, type EtapaOrdem } from "@/lib/ordens";
import type { ResumoOrdem } from "@/lib/ordens-db";

// A busca da topbar vale aqui como vale nas pastas: numero da OP, peca,
// oficina e referencia. Quem procura "OP-0012" ou "Aurora" nao quer abrir
// cinco colunas no olho.
function combina(o: ResumoOrdem, termo: string): boolean {
  const t = termo.trim().toLowerCase();
  if (t === "") return true;
  return [o.numero, o.peca ?? "", o.oficina, o.referencia ?? "", o.marca ?? ""].some((campo) =>
    campo.toLowerCase().includes(t),
  );
}

export function QuadroOrdens({ ordens, agora }: { ordens: readonly ResumoOrdem[]; agora: string }) {
  const { termo } = useBusca();
  const encontradas = ordens.filter((o) => combina(o, termo));
  // Vem do servidor como texto para que a data seja a mesma nos dois lados e
  // o React nao reclame de hidratacao: "ha 3 dias" calculado no servidor e no
  // navegador em milissegundos diferentes dariam numeros diferentes.
  const momento = new Date(agora);

  if (encontradas.length === 0 && termo.trim() !== "") {
    return (
      <Card>
        <EmptyState
          titulo="Nenhuma ordem encontrada"
          descricao={`Nada corresponde a "${termo}". A busca procura pelo número da OP, pela peça, pela oficina e pela referência.`}
        />
      </Card>
    );
  }

  return (
    // Rolagem horizontal: cinco colunas nao cabem num telefone, e espremer
    // card ate caber e o que faz quadro virar lista ilegivel.
    <div className="flex gap-gutter-md overflow-x-auto pb-gutter-sm">
      {ETAPAS_ORDEM.map((etapa) => (
        <Coluna key={etapa} etapa={etapa} ordens={encontradas.filter((o) => o.etapa === etapa)} agora={momento} />
      ))}
    </div>
  );
}

function Coluna({
  etapa,
  ordens,
  agora,
}: {
  etapa: EtapaOrdem;
  ordens: readonly ResumoOrdem[];
  agora: Date;
}) {
  return (
    <section
      aria-label={`${ETAPAS[etapa].rotulo}, ${ordens.length} ordem(ns)`}
      className="flex w-[18rem] shrink-0 flex-col gap-gutter-sm rounded-lg bg-surface-container-low p-gutter-sm"
    >
      <h2 className="flex items-center gap-gutter-sm px-gutter-xs font-headline text-title-md text-on-surface">
        {/* A cor da etapa no cabecalho, como a faixa da marca nas pastas. O
            rotulo em texto vem junto: cor nunca carrega o significado sozinha. */}
        {/* ETAPAS[etapa].ponto e nao `bg-${etapa}`: classe montada em tempo
            de execucao o Tailwind nao ve, e a cor sairia sem existir. */}
        <span aria-hidden className={cn("h-5 w-1.5 shrink-0 rounded-full", ETAPAS[etapa].ponto)} />
        {ETAPAS[etapa].rotulo}
        <span className="ml-auto font-body text-label-lg text-on-surface-variant tabular-nums">{ordens.length}</span>
      </h2>

      {ordens.length === 0 ? (
        <p className="px-gutter-xs py-gutter-md font-body text-body-sm text-on-surface-variant">
          Nenhuma ordem nesta etapa.
        </p>
      ) : (
        <ul className="flex flex-col gap-gutter-sm">
          {ordens.map((o) => (
            <li key={o.numero}>
              <CartaoOrdem ordem={o} agora={agora} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
