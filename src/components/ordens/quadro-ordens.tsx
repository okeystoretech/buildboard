"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useBusca } from "@/components/shell/contexto-busca";
import { CartaoOrdem } from "@/components/ordens/cartao-ordem";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils";
import { moverOrdem } from "@/lib/acoes-ordens";
import { corDaEtapa, ehEtapaFinal, type EtapaOrdem } from "@/lib/ordens";
import type { ResumoOrdem } from "@/lib/ordens-db";

// A busca da topbar vale aqui como vale nas pastas: numero da OP, peca,
// oficina e referencia. Quem procura "OP-2055" ou "Aurora" nao quer abrir
// cinco colunas no olho.
function combina(o: ResumoOrdem, termo: string): boolean {
  const t = termo.trim().toLowerCase();
  if (t === "") return true;
  return [o.numero, o.peca ?? "", o.oficina, o.referencia ?? "", o.marca ?? ""].some((campo) =>
    campo.toLowerCase().includes(t),
  );
}

export function QuadroOrdens({
  ordens,
  etapas,
  agora,
}: {
  ordens: readonly ResumoOrdem[];
  // As colunas vem do servidor na ordem do fluxo. Uma lista so para o quadro
  // inteiro: o cabecalho, o filtro dos cards e o menu de mover leem dela.
  etapas: readonly EtapaOrdem[];
  agora: string;
}) {
  const { termo } = useBusca();
  const router = useRouter();
  const [arrastando, setArrastando] = useState<string | null>(null);
  const [sobre, setSobre] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const encontradas = ordens.filter((o) => combina(o, termo));
  // Vem do servidor como texto para que a data seja a mesma nos dois lados e
  // o React nao reclame de hidratacao: "ha 3 dias" calculado no servidor e no
  // navegador em milissegundos diferentes dariam numeros diferentes.
  const momento = new Date(agora);

  // Sem estado otimista de proposito: o card so anda depois que o servidor
  // gravou. Mover na tela antes e ter que desfazer quando a acao recusa e
  // pior do que esperar os milissegundos.
  const mover = async (numero: string, destino: string) => {
    setArrastando(null);
    setSobre(null);
    const r = await moverOrdem(numero, destino);
    if (!r.ok) {
      setErro(r.erros.join(" "));
      return;
    }
    setErro(null);
    router.refresh();
  };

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
    <div className="flex flex-col gap-gutter-sm">
      {erro === null ? null : (
        <p
          role="alert"
          className="rounded-md bg-error-container px-gutter-md py-gutter-sm font-body text-body-md text-on-error-container"
        >
          {erro}
        </p>
      )}

      {/* Rolagem horizontal: as colunas nao cabem num telefone, e espremer
          card ate caber e o que faz quadro virar lista ilegivel. */}
      <div className="flex gap-gutter-md overflow-x-auto pb-gutter-sm">
        {etapas.map((etapa) => (
          <Coluna
            key={etapa.id}
            etapa={etapa}
            etapas={etapas}
            ordens={encontradas.filter((o) => o.etapa === etapa.id)}
            agora={momento}
            alvo={sobre === etapa.id && arrastando !== null}
            aoEntrar={() => setSobre(etapa.id)}
            aoSair={() => setSobre((s) => (s === etapa.id ? null : s))}
            aoSoltar={() => {
              if (arrastando !== null) void mover(arrastando, etapa.id);
            }}
            aoArrastar={setArrastando}
            aoMover={mover}
          />
        ))}
      </div>
    </div>
  );
}

function Coluna({
  etapa,
  etapas,
  ordens,
  agora,
  alvo,
  aoEntrar,
  aoSair,
  aoSoltar,
  aoArrastar,
  aoMover,
}: {
  etapa: EtapaOrdem;
  etapas: readonly EtapaOrdem[];
  ordens: readonly ResumoOrdem[];
  agora: Date;
  alvo: boolean;
  aoEntrar: () => void;
  aoSair: () => void;
  aoSoltar: () => void;
  aoArrastar: (numero: string | null) => void;
  aoMover: (numero: string, destino: string) => void;
}) {
  return (
    <section
      aria-label={`${etapa.rotulo}, ${ordens.length} ordem(ns)`}
      // preventDefault no dragOver e o que torna a coluna um alvo valido: sem
      // ele o navegador recusa o drop e o card volta sozinho.
      onDragOver={(e) => {
        e.preventDefault();
        aoEntrar();
      }}
      onDragLeave={aoSair}
      onDrop={(e) => {
        e.preventDefault();
        aoSoltar();
      }}
      className={cn(
        "flex w-[18rem] shrink-0 flex-col gap-gutter-sm rounded-lg p-gutter-sm",
        // A coluna inteira veste a cor da etapa em tom claro, e o cartao
        // segue branco por cima: a cor diz a etapa sem disputar com o lote.
        corDaEtapa(etapa.cor).pilula,
        "transition-colors duration-state-change",
        alvo && "outline-2 -outline-offset-2 outline-dashed outline-primary",
      )}
    >
      <h2 className="flex items-center gap-gutter-sm px-gutter-xs font-headline text-title-md">
        {/* O pingo saturado e o unico lugar onde a cor aparece em cheio: o
            fundo da coluna e so o tom claro dela. O rotulo em texto vem junto,
            porque cor nunca carrega o significado sozinha. A classe sai de
            corDaEtapa, por extenso: classe montada na hora sai sem cor. */}
        <span aria-hidden className={cn("size-2.5 shrink-0 rounded-full", corDaEtapa(etapa.cor).ponto)} />
        {etapa.rotulo}
        <span className="ml-auto font-body text-label-lg tabular-nums">{ordens.length}</span>
      </h2>

      {ordens.length === 0 ? (
        <p className="px-gutter-xs py-gutter-md font-body text-body-sm">
          Nenhuma ordem nesta etapa.
        </p>
      ) : (
        <ul className="flex flex-col gap-gutter-sm">
          {ordens.map((o) => (
            <li
              key={o.numero}
              draggable
              onDragStart={(e) => {
                e.dataTransfer.effectAllowed = "move";
                // O numero vai no dataTransfer alem do estado: sem isso o
                // Firefox nao inicia o arraste.
                e.dataTransfer.setData("text/plain", o.numero);
                aoArrastar(o.numero);
              }}
              onDragEnd={() => aoArrastar(null)}
              className="cursor-grab active:cursor-grabbing"
            >
              <CartaoOrdem
                ordem={o}
                etapas={etapas}
                ehFinal={ehEtapaFinal(etapas, o.etapa)}
                agora={agora}
                aoMover={(destino) => aoMover(o.numero, destino)}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
