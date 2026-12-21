"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { DialogoLeitorQr } from "@/components/estoque/rolos/dialogo-leitor-qr";
import { DialogoMoverSetor } from "@/components/estoque/rolos/dialogo-mover-setor";
import { KanbanSetores } from "@/components/estoque/rolos/kanban-setores";
import { ListaRolos } from "@/components/estoque/rolos/lista-rolos";
import { PainelBalanco } from "@/components/estoque/rolos/painel-balanco";
import {
  ehRoloAtivo,
  extrairCpfDoQr,
  type ResumoOrdemParaBaixa,
  type RoloNaTela,
  type SetorEstoqueNaTela,
} from "@/lib/rolos";
import { cn } from "@/lib/utils";

const ABAS = [
  { id: "estoque", nome: "Estoque" },
  { id: "acompanhamento", nome: "Acompanhamento de Tecidos" },
  { id: "balanco", nome: "Balanço" },
] as const;

type Aba = (typeof ABAS)[number]["id"];

export function PainelGestaoEstoque({
  rolos,
  setores,
  fornecedores,
  ordensParaBaixa,
  proximoCpf,
  anoBalanco,
}: {
  rolos: readonly RoloNaTela[];
  setores: readonly SetorEstoqueNaTela[];
  fornecedores?: readonly string[];
  ordensParaBaixa: readonly ResumoOrdemParaBaixa[];
  proximoCpf: number;
  anoBalanco: number;
}) {
  const router = useRouter();
  const [aba, setAba] = useState<Aba>("estoque");
  const [lendoQr, setLendoQr] = useState(false);
  const [movimentacao, setMovimentacao] = useState<{
    rolo: RoloNaTela;
    setorDestinoInicial?: string;
  } | null>(null);
  const qrInicialProcessadoRef = useRef(false);

  const ativosCount = useMemo(() => rolos.filter(ehRoloAtivo).length, [rolos]);

  const enderecosExistentes = useMemo(() => {
    const set = new Set<string>();
    for (const r of rolos) {
      const v = r.endereco.trim();
      if (v !== "") set.add(v);
    }
    return Array.from(set).sort();
  }, [rolos]);

  const contagemAba: Record<Aba, number> = {
    estoque: rolos.length,
    acompanhamento: ativosCount,
    balanco: ativosCount,
  };

  useEffect(() => {
    if (qrInicialProcessadoRef.current) return;
    qrInicialProcessadoRef.current = true;
    const paramQr = new URLSearchParams(window.location.search).get("qr");
    if (!paramQr) return;
    const cpf = extrairCpfDoQr(paramQr);
    if (!cpf) return;
    const encontrado = rolos.find((r) => r.cpf.trim().toUpperCase() === cpf);
    if (!encontrado) return;
    let ativo = true;
    queueMicrotask(() => {
      if (ativo) setMovimentacao({ rolo: encontrado });
    });
    return () => {
      ativo = false;
    };
  }, [rolos]);

  const teclado = (e: KeyboardEvent<HTMLDivElement>) => {
    const passo = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (passo === 0) return;
    e.preventDefault();
    const atual = ABAS.findIndex((a) => a.id === aba);
    const proxima = ABAS[(atual + passo + ABAS.length) % ABAS.length];
    setAba(proxima.id);
    document.getElementById(`aba-gestao-estoque-${proxima.id}`)?.focus();
  };

  return (
    <>
      <div
        role="tablist"
        aria-label="Abas da gestão de estoque de tecidos"
        onKeyDown={teclado}
        className="nao-imprime flex flex-wrap gap-1 border-b border-outline-variant"
      >
        {ABAS.map((a) => {
          const selecionada = a.id === aba;
          return (
            <button
              key={a.id}
              id={`aba-gestao-estoque-${a.id}`}
              type="button"
              role="tab"
              aria-selected={selecionada}
              aria-controls={`painel-gestao-estoque-${a.id}`}
              tabIndex={selecionada ? 0 : -1}
              onClick={() => setAba(a.id)}
              className={cn(
                "flex items-center gap-gutter-sm px-gutter-md py-2 -mb-px min-h-touch",
                "font-body text-label-lg border-b-2 rounded-t-md transition-colors duration-state-change ease-state-change",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                selecionada
                  ? "border-primary text-on-surface bg-surface-container-lowest"
                  : "border-transparent text-on-surface-variant hover:bg-surface-container-low",
              )}
            >
              {a.nome}
              <span className="font-body text-label-sm tabular-nums text-on-surface-variant">
                {contagemAba[a.id]}
              </span>
            </button>
          );
        })}
      </div>

      <div
        id="painel-gestao-estoque-estoque"
        role="tabpanel"
        aria-labelledby="aba-gestao-estoque-estoque"
        hidden={aba !== "estoque"}
        className={cn("flex-col gap-gutter-md", aba === "estoque" ? "flex" : "hidden")}
      >
        <ListaRolos
          rolos={rolos}
          setores={setores}
          fornecedores={fornecedores}
          ordens={ordensParaBaixa}
          proximoCpf={proximoCpf}
          enderecosExistentes={enderecosExistentes}
          aoAbrirLeitorQr={() => setLendoQr(true)}
          aoMoverSetor={(r) => setMovimentacao({ rolo: r })}
        />
      </div>

      <div
        id="painel-gestao-estoque-acompanhamento"
        role="tabpanel"
        aria-labelledby="aba-gestao-estoque-acompanhamento"
        hidden={aba !== "acompanhamento"}
        className={cn("flex-col gap-gutter-md", aba === "acompanhamento" ? "flex" : "hidden")}
      >
        <KanbanSetores
          rolos={rolos}
          setores={setores}
          ordens={ordensParaBaixa}
          enderecosExistentes={enderecosExistentes}
          aoAbrirLeitorQr={() => setLendoQr(true)}
          aoMoverSetor={(r, dest) => setMovimentacao({ rolo: r, setorDestinoInicial: dest })}
        />
      </div>

      <div
        id="painel-gestao-estoque-balanco"
        role="tabpanel"
        aria-labelledby="aba-gestao-estoque-balanco"
        hidden={aba !== "balanco"}
        className={cn("flex-col gap-gutter-md", aba === "balanco" ? "flex" : "hidden")}
      >
        <PainelBalanco rolos={rolos} anoBalanco={anoBalanco} />
      </div>

      {lendoQr ? (
        <DialogoLeitorQr
          rolos={rolos}
          aoFechar={() => setLendoQr(false)}
          aoSelecionarRolo={(r) => {
            setLendoQr(false);
            setMovimentacao({ rolo: r });
          }}
        />
      ) : null}

      {movimentacao ? (
        <DialogoMoverSetor
          rolo={movimentacao.rolo}
          setores={setores}
          setorDestinoInicial={movimentacao.setorDestinoInicial}
          enderecosExistentes={enderecosExistentes}
          aoFechar={() => setMovimentacao(null)}
          aoMover={() => {
            setMovimentacao(null);
            router.refresh();
          }}
        />
      ) : null}
    </>
  );
}
