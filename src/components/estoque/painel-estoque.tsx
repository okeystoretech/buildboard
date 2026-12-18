"use client";

import { useState, type KeyboardEvent } from "react";
import { ListaRolos } from "@/components/estoque/lista-rolos";
import { PainelBalanco } from "@/components/estoque/painel-balanco";
import {
  ehRoloAtivo,
  type ResumoCompraParaEntrada,
  type ResumoOrdemParaBaixa,
  type RoloNaTela,
} from "@/lib/estoque";
import { cn } from "@/lib/utils";

const ABAS = [
  { id: "rolos", nome: "Rolos de tecido" },
  { id: "balanco", nome: "Balanço" },
] as const;

type Aba = (typeof ABAS)[number]["id"];

export function PainelEstoque({
  rolos,
  compras,
  ordens,
  proximoCpf,
  anoBalanco,
}: {
  rolos: readonly RoloNaTela[];
  compras: readonly ResumoCompraParaEntrada[];
  ordens: readonly ResumoOrdemParaBaixa[];
  proximoCpf: number;
  anoBalanco: number;
}) {
  const [ativa, setAtiva] = useState<Aba>("rolos");
  const ativosCount = rolos.filter(ehRoloAtivo).length;

  // Setas andam entre as abas e o foco segue a selecao (padrao PainelCompras).
  const teclado = (e: KeyboardEvent<HTMLDivElement>) => {
    const passo = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (passo === 0) return;
    e.preventDefault();
    const atual = ABAS.findIndex((a) => a.id === ativa);
    const proxima = ABAS[(atual + passo + ABAS.length) % ABAS.length];
    setAtiva(proxima.id);
    document.getElementById(`aba-estoque-${proxima.id}`)?.focus();
  };

  return (
    <div className="space-y-5">
      <div
        role="tablist"
        aria-label="Abas do estoque de tecidos"
        onKeyDown={teclado}
        className="nao-imprime flex flex-wrap gap-1 border-b border-outline-variant"
      >
        {ABAS.map((aba) => {
          const selecionada = aba.id === ativa;
          return (
            <button
              key={aba.id}
              id={`aba-estoque-${aba.id}`}
              type="button"
              role="tab"
              aria-selected={selecionada}
              aria-controls={`painel-estoque-${aba.id}`}
              tabIndex={selecionada ? 0 : -1}
              onClick={() => setAtiva(aba.id)}
              className={cn(
                "flex items-center gap-gutter-sm px-gutter-md py-2 -mb-px min-h-touch",
                "font-body text-label-lg border-b-2 rounded-t-md transition-colors duration-state-change ease-state-change",
                selecionada
                  ? "border-primary text-on-surface bg-surface-container-lowest"
                  : "border-transparent text-on-surface-variant hover:bg-surface-container-low",
              )}
            >
              {aba.nome}
              <span className="font-body text-label-sm text-on-surface-variant tabular">
                {aba.id === "rolos" ? rolos.length : ativosCount}
              </span>
            </button>
          );
        })}
      </div>

      <div id={`painel-estoque-${ativa}`} role="tabpanel" aria-labelledby={`aba-estoque-${ativa}`}>
        {ativa === "rolos" ? (
          <ListaRolos
            rolos={rolos}
            compras={compras}
            ordens={ordens}
            proximoCpf={proximoCpf}
          />
        ) : (
          <PainelBalanco rolos={rolos} anoBalanco={anoBalanco} />
        )}
      </div>
    </div>
  );
}
