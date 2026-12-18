"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ClipboardCheck, Plus, Printer } from "lucide-react";
import { DialogoEntradaRolos } from "@/components/estoque/dialogo-entrada-rolos";
import { ImpressaoEtiquetas } from "@/components/estoque/impressao-etiquetas";
import { ImpressaoRomaneio } from "@/components/estoque/impressao-romaneio";
import { VisorRolo } from "@/components/estoque/visor-rolo";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { SearchInput } from "@/components/ui/search-input";
import { filtrarRolos } from "@/lib/busca";
import {
  DISPONIBILIDADES,
  LOCALIZACOES,
  QUALIDADES,
  ehRoloAtivo,
  infoDisponibilidade,
  infoQualidade,
  nomeLocalizacao,
  saldoDoRolo,
  valorDoSaldo,
  type ResumoCompraParaEntrada,
  type ResumoOrdemParaBaixa,
  type RoloNaTela,
} from "@/lib/estoque";
import { formatarMetros, formatarReais, textoOuTraco } from "@/lib/format";
import { cn } from "@/lib/utils";

export function ListaRolos({
  rolos,
  compras,
  ordens,
  proximoCpf,
}: {
  rolos: readonly RoloNaTela[];
  compras: readonly ResumoCompraParaEntrada[];
  ordens: readonly ResumoOrdemParaBaixa[];
  proximoCpf: number;
}) {
  const router = useRouter();
  const [termo, setTermo] = useState("");
  const [filtroDisp, setFiltroDisp] = useState("");
  const [filtroQual, setFiltroQual] = useState("");
  const [filtroLoc, setFiltroLoc] = useState("");
  const [mostrarFinalizados, setMostrarFinalizados] = useState(false);

  const [selecionados, setSelecionados] = useState<string[]>([]);
  const [roloAbertoId, setRoloAbertoId] = useState<string | null>(null);
  const [abrindoEntrada, setAbrindoEntrada] = useState(false);
  const [imprimindoEtiquetas, setImprimindoEtiquetas] = useState<readonly RoloNaTela[] | null>(null);
  const [nfRomaneio, setNfRomaneio] = useState<string | null>(null);

  const visiveis = useMemo(() => {
    const porBusca = filtrarRolos(rolos, termo);
    return porBusca.filter((r) => {
      if (!mostrarFinalizados && !filtroDisp && !ehRoloAtivo(r)) return false;
      if (filtroDisp && r.disponibilidade !== filtroDisp) return false;
      if (filtroQual && r.qualidade !== filtroQual) return false;
      if (filtroLoc && r.localizacao !== filtroLoc) return false;
      return true;
    });
  }, [rolos, termo, mostrarFinalizados, filtroDisp, filtroQual, filtroLoc]);

  const totais = useMemo(() => {
    let metros = 0;
    let valor = 0;
    for (const r of visiveis) {
      metros += Math.max(0, saldoDoRolo(r));
      const v = valorDoSaldo(r);
      if (v !== null) valor += v;
    }
    return { metros, valor };
  }, [visiveis]);

  const nfsDisponiveis = useMemo(() => {
    const set = new Set<string>();
    for (const r of rolos) {
      if (r.notaFiscal.trim() !== "") set.add(r.notaFiscal.trim());
    }
    return Array.from(set).sort();
  }, [rolos]);

  const roloAberto = roloAbertoId ? rolos.find((r) => r.id === roloAbertoId) ?? null : null;

  const alternarSelecao = (id: string) => {
    setSelecionados((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const alternarTodos = () => {
    if (selecionados.length === visiveis.length && visiveis.length > 0) {
      setSelecionados([]);
    } else {
      setSelecionados(visiveis.map((r) => r.id));
    }
  };

  const abrirEtiquetasSelecionadas = () => {
    const escolhidos = rolos.filter((r) => selecionados.includes(r.id));
    if (escolhidos.length > 0) setImprimindoEtiquetas(escolhidos);
  };

  const rolosDoRomaneio = nfRomaneio
    ? rolos.filter((r) => r.notaFiscal.trim() === nfRomaneio)
    : [];

  return (
    <div className="space-y-4">
      {/* Barra de acoes e totalizadores */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4 rounded-lg border border-outline-variant bg-surface-container-low px-4 py-2.5">
          <div>
            <span className="block font-body text-label-sm text-on-surface-variant">Rolos listados</span>
            <span className="font-display text-title-sm text-on-surface tabular">{visiveis.length}</span>
          </div>
          <div className="h-7 w-px bg-outline-variant" aria-hidden />
          <div>
            <span className="block font-body text-label-sm text-on-surface-variant">Saldo total</span>
            <span className="font-display text-title-sm text-on-surface tabular">
              {formatarMetros(totais.metros)}
            </span>
          </div>
          <div className="h-7 w-px bg-outline-variant" aria-hidden />
          <div>
            <span className="block font-body text-label-sm text-on-surface-variant">Valor em saldo</span>
            <span className="font-display text-title-sm text-on-surface tabular">
              {formatarReais(totais.valor)}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selecionados.length > 0 ? (
            <Button variant="secondary" size="sm" onClick={abrirEtiquetasSelecionadas}>
              <Printer className="size-4" aria-hidden />
              Imprimir {selecionados.length} {selecionados.length === 1 ? "etiqueta" : "etiquetas"}
            </Button>
          ) : null}

          {nfsDisponiveis.length > 0 ? (
            <div className="flex items-center gap-1.5">
              <label htmlFor="seletor-romaneio" className="sr-only">
                Imprimir romaneio por NF
              </label>
              <select
                id="seletor-romaneio"
                value=""
                onChange={(e) => {
                  if (e.target.value) setNfRomaneio(e.target.value);
                }}
                className="min-h-touch rounded-full border border-outline-variant bg-surface-container-lowest px-3.5 py-2 font-body text-label-lg text-on-surface"
              >
                <option value="">Romaneio por NF…</option>
                {nfsDisponiveis.map((nf) => (
                  <option key={nf} value={nf}>
                    NF {nf}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          <Button variant="primary" size="md" onClick={() => setAbrindoEntrada(true)}>
            <Plus className="size-4" aria-hidden />
            Dar entrada em rolos
          </Button>
        </div>
      </div>

      {/* Filtros */}
      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-4">
            <SearchInput
              rotulo="Buscar rolos"
              value={termo}
              onChange={(e) => setTermo(e.target.value)}
              placeholder="Buscar CPF, NF, artigo, cor, fornecedor ou endereço…"
            />
          </div>
          <div className="md:col-span-2">
            <label htmlFor="filtro-disp" className="sr-only">
              Filtrar por disponibilidade
            </label>
            <select
              id="filtro-disp"
              value={filtroDisp}
              onChange={(e) => setFiltroDisp(e.target.value)}
              className="w-full min-h-touch rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-2 font-body text-body-sm text-on-surface"
            >
              <option value="">Disponibilidade: todas</option>
              {DISPONIBILIDADES.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.nome}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <label htmlFor="filtro-qual" className="sr-only">
              Filtrar por qualidade
            </label>
            <select
              id="filtro-qual"
              value={filtroQual}
              onChange={(e) => setFiltroQual(e.target.value)}
              className="w-full min-h-touch rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-2 font-body text-body-sm text-on-surface"
            >
              <option value="">Qualidade: todas</option>
              {QUALIDADES.map((q) => (
                <option key={q.id} value={q.id}>
                  {q.nome}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <label htmlFor="filtro-loc" className="sr-only">
              Filtrar por localização
            </label>
            <select
              id="filtro-loc"
              value={filtroLoc}
              onChange={(e) => setFiltroLoc(e.target.value)}
              className="w-full min-h-touch rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-2 font-body text-body-sm text-on-surface"
            >
              <option value="">Local: todos</option>
              {LOCALIZACOES.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.nome}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center md:col-span-2">
            <label className="inline-flex min-h-touch cursor-pointer items-center gap-2 font-body text-body-sm text-on-surface">
              <input
                type="checkbox"
                checked={mostrarFinalizados}
                onChange={(e) => setMostrarFinalizados(e.target.checked)}
                className="size-4 accent-primary"
              />
              Mostrar finalizados
            </label>
          </div>
        </div>
      </Card>

      {/* Tabela de rolos */}
      {visiveis.length === 0 ? (
        <Card>
          <EmptyState
            titulo={rolos.length === 0 ? "Nenhum rolo no estoque ainda" : "Nenhum rolo encontrado"}
            descricao={
              rolos.length === 0
                ? "Dê entrada nos primeiros rolos puxando de um pedido de compras ou lançando manualmente."
                : "Ajuste os filtros ou a busca para localizar outros rolos."
            }
            acao={
              rolos.length === 0 ? (
                <Button variant="primary" onClick={() => setAbrindoEntrada(true)}>
                  <Plus className="size-4" aria-hidden />
                  Dar entrada em rolos
                </Button>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-outline-variant bg-surface-container-low font-body text-label-sm text-on-surface-variant">
                  <th className="w-10 px-3 py-3">
                    <input
                      type="checkbox"
                      aria-label="Selecionar todos os rolos visíveis"
                      checked={selecionados.length === visiveis.length && visiveis.length > 0}
                      onChange={alternarTodos}
                      className="size-4 accent-primary"
                    />
                  </th>
                  <th className="px-3 py-3">CPF</th>
                  <th className="px-3 py-3">Tecido / Cor</th>
                  <th className="px-3 py-3">Fornecedor / NF</th>
                  <th className="px-3 py-3">Endereço / Local</th>
                  <th className="px-3 py-3">Disponibilidade</th>
                  <th className="px-3 py-3">Qualidade</th>
                  <th className="px-3 py-3 text-right">Saldo</th>
                  <th className="px-3 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant font-body text-body-sm">
                {visiveis.map((r) => {
                  const disp = infoDisponibilidade(r.disponibilidade);
                  const qual = infoQualidade(r.qualidade);
                  const saldo = saldoDoRolo(r);
                  return (
                    <tr key={r.id} className="hover:bg-surface-container-low/60">
                      <td className="px-3 py-3">
                        <input
                          type="checkbox"
                          aria-label={`Selecionar rolo CPF ${r.cpf}`}
                          checked={selecionados.includes(r.id)}
                          onChange={() => alternarSelecao(r.id)}
                          className="size-4 accent-primary"
                        />
                      </td>
                      <td className="px-3 py-3 font-mono font-semibold text-primary tabular">
                        <button
                          type="button"
                          onClick={() => setRoloAbertoId(r.id)}
                          className="hover:underline focus-visible:outline-2 focus-visible:outline-primary"
                        >
                          {r.cpf}
                        </button>
                      </td>
                      <td className="px-3 py-3">
                        <button
                          type="button"
                          onClick={() => setRoloAbertoId(r.id)}
                          className="text-left hover:underline"
                        >
                          <span className="block font-medium text-on-surface">
                            {r.artigo}
                            {r.descricao ? ` · ${r.descricao}` : ""}
                          </span>
                          <span className="block text-label-sm text-on-surface-variant">
                            {textoOuTraco(r.corFornecedor)}
                            {r.lote ? ` · Lote ${r.lote}` : ""}
                          </span>
                        </button>
                      </td>
                      <td className="px-3 py-3">
                        <span className="block text-on-surface">{textoOuTraco(r.fornecedorNome)}</span>
                        <span className="block font-mono text-label-sm text-on-surface-variant">
                          NF {textoOuTraco(r.notaFiscal)}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <span className="block font-mono font-medium text-on-surface">
                          {textoOuTraco(r.endereco)}
                        </span>
                        <span className="block text-label-sm text-on-surface-variant">
                          {nomeLocalizacao(r.localizacao)}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-label-sm", disp.tom)}>
                          {disp.nome}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-label-sm", qual.tom)}>
                          {qual.nome}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right font-mono font-semibold text-on-surface tabular">
                        {formatarMetros(saldo)}
                      </td>
                      <td className="px-3 py-3 text-right">
                        <Button variant="ghost" size="sm" onClick={() => setRoloAbertoId(r.id)}>
                          <ClipboardCheck className="size-4" aria-hidden />
                          Abrir
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {abrindoEntrada ? (
        <DialogoEntradaRolos
          compras={compras}
          proximoCpf={proximoCpf}
          aoFechar={() => setAbrindoEntrada(false)}
          aoSalvar={() => router.refresh()}
        />
      ) : null}

      {roloAberto ? (
        <VisorRolo
          rolo={roloAberto}
          ordens={ordens}
          aoFechar={() => setRoloAbertoId(null)}
          aoAtualizar={() => router.refresh()}
          aoImprimirEtiqueta={(r) => setImprimindoEtiquetas([r])}
        />
      ) : null}

      {imprimindoEtiquetas ? (
        <ImpressaoEtiquetas
          rolos={imprimindoEtiquetas}
          aoFechar={() => setImprimindoEtiquetas(null)}
        />
      ) : null}

      {nfRomaneio ? (
        <ImpressaoRomaneio
          notaFiscal={nfRomaneio}
          rolos={rolosDoRomaneio}
          aoFechar={() => setNfRomaneio(null)}
        />
      ) : null}
    </div>
  );
}
