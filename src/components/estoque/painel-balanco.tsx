"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, RefreshCw } from "lucide-react";
import { useSessao } from "@/components/shell/contexto-sessao";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { SearchInput } from "@/components/ui/search-input";
import { aplicarAjusteBalanco, registrarContagemBalanco } from "@/lib/acoes-estoque";
import { filtrarRolos } from "@/lib/busca";
import {
  ehRoloAtivo,
  estadoDoBalanco,
  saldoDoRolo,
  type EstadoBalanco,
  type RoloNaTela,
} from "@/lib/estoque";
import { formatarMetros, textoOuTraco } from "@/lib/format";
import { cn } from "@/lib/utils";

const BADGE_BALANCO: Record<EstadoBalanco, { texto: string; classe: string }> = {
  pendente: { texto: "Pendente", classe: "bg-surface-container-high text-on-surface-variant" },
  aguardando_2a: { texto: "Aguardando 2ª", classe: "bg-ambar-container text-on-ambar-container" },
  verificar: { texto: "Verificar (1ª ≠ 2ª)", classe: "bg-error-container text-on-error-container" },
  ok: { texto: "OK", classe: "bg-concluido-container text-on-concluido-container" },
  ajustar: { texto: "Ajustar saldo", classe: "bg-atrasado-container text-on-atrasado-container" },
};

function parseNum(v: string): number | null {
  const limpo = v.trim().replace(",", ".");
  if (limpo === "") return null;
  const n = Number(limpo);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export function PainelBalanco({
  rolos,
  anoBalanco,
}: {
  rolos: readonly RoloNaTela[];
  anoBalanco: number;
}) {
  const router = useRouter();
  const { nome } = useSessao();
  const [termo, setTermo] = useState("");
  const [rascunhos, setRascunhos] = useState<Record<string, { c1: string; c2: string }>>({});
  const [salvandoId, setSalvandoId] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const ativos = useMemo(
    () => filtrarRolos(rolos.filter(ehRoloAtivo), termo),
    [rolos, termo],
  );

  const lerCampos = (r: RoloNaTela) => {
    const rasc = rascunhos[r.id];
    if (rasc) return rasc;
    return {
      c1: r.contagemAtual?.contagem1M !== null && r.contagemAtual?.contagem1M !== undefined
        ? String(r.contagemAtual.contagem1M).replace(".", ",")
        : "",
      c2: r.contagemAtual?.contagem2M !== null && r.contagemAtual?.contagem2M !== undefined
        ? String(r.contagemAtual.contagem2M).replace(".", ",")
        : "",
    };
  };

  const editar = (r: RoloNaTela, campo: "c1" | "c2", valor: string) => {
    const atual = lerCampos(r);
    setRascunhos((prev) => ({ ...prev, [r.id]: { ...atual, [campo]: valor } }));
  };

  const salvarContagem = async (r: RoloNaTela) => {
    setErro(null);
    const { c1, c2 } = lerCampos(r);
    setSalvandoId(r.id);
    const res = await registrarContagemBalanco(r.id, {
      referenciaAno: anoBalanco,
      contagem1M: parseNum(c1),
      responsavel1: r.contagemAtual?.responsavel1 || nome,
      contagem2M: parseNum(c2),
      responsavel2: parseNum(c2) !== null ? nome : "",
    });
    setSalvandoId(null);
    if (res.ok) router.refresh();
    else setErro(res.erros.join(" · "));
  };

  const ajustar = async (r: RoloNaTela) => {
    setErro(null);
    setSalvandoId(r.id);
    const res = await aplicarAjusteBalanco(r.id, anoBalanco);
    setSalvandoId(null);
    if (res.ok) router.refresh();
    else setErro(res.erros.join(" · "));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-title-md text-on-surface">Balanço {anoBalanco}</h2>
          <p className="font-body text-body-sm text-on-surface-variant">
            Contagem dupla por rolo ativo. Quando a 1ª e a 2ª contagem coincidem e divergem do sistema, aplique o
            ajuste auditado.
          </p>
        </div>
        <div className="w-full sm:w-80">
          <SearchInput
            rotulo="Filtrar rolos no balanço"
            value={termo}
            onChange={(e) => setTermo(e.target.value)}
            placeholder="Filtrar por endereço, CPF, artigo ou cor…"
          />
        </div>
      </div>

      {erro ? (
        <div
          role="alert"
          className="rounded-lg border border-error bg-error-container px-4 py-3 font-body text-body-sm text-on-error-container"
        >
          {erro}
        </div>
      ) : null}

      {ativos.length === 0 ? (
        <Card>
          <EmptyState
            titulo="Nenhum rolo ativo para balanço"
            descricao="Cadastre rolos na aba Rolos de tecido ou limpe o filtro."
          />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-outline-variant bg-surface-container-low font-body text-label-sm text-on-surface-variant">
                  <th className="px-3 py-3">CPF</th>
                  <th className="px-3 py-3">Endereço</th>
                  <th className="px-3 py-3">Tecido / Cor</th>
                  <th className="px-3 py-3 text-right">Saldo sistema</th>
                  <th className="px-3 py-3">1ª Contagem (m)</th>
                  <th className="px-3 py-3">2ª Contagem (m)</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant font-body text-body-sm">
                {ativos.map((r) => {
                  const saldo = saldoDoRolo(r);
                  const campos = lerCampos(r);
                  const estado = estadoDoBalanco(saldo, parseNum(campos.c1), parseNum(campos.c2));
                  const badge = BADGE_BALANCO[estado];
                  const ocupado = salvandoId === r.id;

                  return (
                    <tr key={r.id}>
                      <td className="px-3 py-3 font-mono font-semibold text-primary tabular">{r.cpf}</td>
                      <td className="px-3 py-3 font-mono text-on-surface">{textoOuTraco(r.endereco)}</td>
                      <td className="px-3 py-3">
                        <span className="block text-on-surface">{r.artigo}</span>
                        <span className="block text-label-sm text-on-surface-variant">
                          {textoOuTraco(r.corFornecedor)}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right font-mono font-semibold text-on-surface tabular">
                        {formatarMetros(saldo)}
                      </td>
                      <td className="px-3 py-3">
                        <input
                          type="text"
                          inputMode="decimal"
                          aria-label={`1ª contagem do rolo ${r.cpf}`}
                          value={campos.c1}
                          onChange={(e) => editar(r, "c1", e.target.value)}
                          placeholder="0,00"
                          className="w-24 min-h-touch rounded-md border border-outline-variant bg-surface-container-lowest px-2.5 py-1 font-body text-body-sm text-on-surface tabular"
                        />
                      </td>
                      <td className="px-3 py-3">
                        <input
                          type="text"
                          inputMode="decimal"
                          aria-label={`2ª contagem do rolo ${r.cpf}`}
                          value={campos.c2}
                          onChange={(e) => editar(r, "c2", e.target.value)}
                          placeholder="0,00"
                          className="w-24 min-h-touch rounded-md border border-outline-variant bg-surface-container-lowest px-2.5 py-1 font-body text-body-sm text-on-surface tabular"
                        />
                      </td>
                      <td className="px-3 py-3">
                        <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-label-sm", badge.classe)}>
                          {badge.texto}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            variant="secondary"
                            size="sm"
                            carregando={ocupado}
                            onClick={() => salvarContagem(r)}
                          >
                            <Check className="size-4" aria-hidden />
                            Salvar
                          </Button>
                          {estado === "ajustar" ? (
                            <Button
                              variant="primary"
                              size="sm"
                              carregando={ocupado}
                              onClick={() => ajustar(r)}
                            >
                              <RefreshCw className="size-4" aria-hidden />
                              Ajustar
                            </Button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
