"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ClipboardCheck, Plus, Printer } from "lucide-react";
import { DialogoEntradaRolos } from "@/components/estoque/rolos/dialogo-entrada-rolos";
import { ImpressaoEtiquetas } from "@/components/estoque/rolos/impressao-etiquetas";
import { ImpressaoRomaneio } from "@/components/estoque/rolos/impressao-romaneio";
import { VisorRolo } from "@/components/estoque/rolos/visor-rolo";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/field";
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
} from "@/lib/rolos";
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
      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-wrap items-center gap-4 rounded-md border border-outline-variant bg-surface-container-low px-4 py-2.5">
          <div>
            <span className="block font-body text-label-sm text-on-surface-variant">Rolos listados</span>
            <span className="font-headline text-title-md text-on-surface tabular">{visiveis.length}</span>
          </div>
          <div className="h-7 w-px bg-outline-variant" aria-hidden />
          <div>
            <span className="block font-body text-label-sm text-on-surface-variant">Saldo total</span>
            <span className="font-headline text-title-md text-on-surface tabular">
              {formatarMetros(totais.metros)}
            </span>
          </div>
          <div className="h-7 w-px bg-outline-variant" aria-hidden />
          <div>
            <span className="block font-body text-label-sm text-on-surface-variant">Valor em saldo</span>
            <span className="font-headline text-title-md text-on-surface tabular">
              {formatarReais(totais.valor)}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          {selecionados.length > 0 ? (
            <Button variant="secondary" size="sm" onClick={abrirEtiquetasSelecionadas}>
              <Printer className="size-4" aria-hidden />
              Imprimir {selecionados.length} {selecionados.length === 1 ? "etiqueta" : "etiquetas"}
            </Button>
          ) : null}

          {nfsDisponiveis.length > 0 ? (
            <div className="flex items-center">
              <label htmlFor="seletor-romaneio" className="sr-only">
                Imprimir romaneio por nota fiscal
              </label>
              <Select
                id="seletor-romaneio"
                value=""
                onChange={(e) => {
                  if (e.target.value) setNfRomaneio(e.target.value);
                }}
                className="w-auto"
              >
                <option value="">Romaneio por nota fiscal…</option>
                {nfsDisponiveis.map((nf) => (
                  <option key={nf} value={nf}>
                    Nota fiscal {nf}
                  </option>
                ))}
              </Select>
            </div>
          ) : null}

          <Button variant="primary" size="md" onClick={() => setAbrindoEntrada(true)}>
            <Plus className="size-4" aria-hidden />
            Dar entrada em rolos
          </Button>
        </div>
      </div>

      {/* Filtros diretamente sobre surface */}
      <div className="flex flex-wrap items-center gap-gutter-md">
        <SearchInput
          rotulo="Buscar rolos"
          value={termo}
          onChange={(e) => setTermo(e.target.value)}
          placeholder="Buscar por número do rolo (CPF), nota fiscal, artigo, cor, fornecedor ou endereço…"
          className="w-full sm:w-[24rem]"
        />

        <div>
          <label htmlFor="filtro-disp" className="sr-only">
            Filtrar por disponibilidade
          </label>
          <Select
            id="filtro-disp"
            value={filtroDisp}
            onChange={(e) => setFiltroDisp(e.target.value)}
            className="w-full sm:w-auto"
          >
            <option value="">Disponibilidade: todas</option>
            {DISPONIBILIDADES.map((d) => (
              <option key={d.id} value={d.id}>
                {d.nome}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <label htmlFor="filtro-qual" className="sr-only">
            Filtrar por qualidade
          </label>
          <Select
            id="filtro-qual"
            value={filtroQual}
            onChange={(e) => setFiltroQual(e.target.value)}
            className="w-full sm:w-auto"
          >
            <option value="">Qualidade: todas</option>
            {QUALIDADES.map((q) => (
              <option key={q.id} value={q.id}>
                {q.nome}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <label htmlFor="filtro-loc" className="sr-only">
            Filtrar por localização
          </label>
          <Select
            id="filtro-loc"
            value={filtroLoc}
            onChange={(e) => setFiltroLoc(e.target.value)}
            className="w-full sm:w-auto"
          >
            <option value="">Localização: todas</option>
            {LOCALIZACOES.map((l) => (
              <option key={l.id} value={l.id}>
                {l.nome}
              </option>
            ))}
          </Select>
        </div>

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
        <Card>
          <div className="overflow-x-auto rounded-md border border-outline-variant">
            <table className="w-full border-collapse font-body text-label-lg tabular text-on-surface">
              <caption className="sr-only">Rolos de tecido em estoque</caption>
              <thead>
                <tr>
                  <th
                    scope="col"
                    className="w-10 bg-surface-container px-gutter-md py-gutter-sm text-left font-semibold text-on-surface-variant"
                  >
                    <input
                      type="checkbox"
                      aria-label="Selecionar todos os rolos visíveis"
                      checked={selecionados.length === visiveis.length && visiveis.length > 0}
                      onChange={alternarTodos}
                      className="size-4 accent-primary"
                    />
                  </th>
                  <th
                    scope="col"
                    className="border-l border-outline-variant bg-surface-container px-gutter-md py-gutter-sm text-left font-semibold text-on-surface-variant"
                  >
                    Rolo (CPF)
                  </th>
                  <th
                    scope="col"
                    className="border-l border-outline-variant bg-surface-container px-gutter-md py-gutter-sm text-left font-semibold text-on-surface-variant"
                  >
                    Tecido e cor
                  </th>
                  <th
                    scope="col"
                    className="border-l border-outline-variant bg-surface-container px-gutter-md py-gutter-sm text-left font-semibold text-on-surface-variant"
                  >
                    Fornecedor e nota fiscal
                  </th>
                  <th
                    scope="col"
                    className="border-l border-outline-variant bg-surface-container px-gutter-md py-gutter-sm text-left font-semibold text-on-surface-variant"
                  >
                    Endereço e localização
                  </th>
                  <th
                    scope="col"
                    className="border-l border-outline-variant bg-surface-container px-gutter-md py-gutter-sm text-left font-semibold text-on-surface-variant"
                  >
                    Disponibilidade
                  </th>
                  <th
                    scope="col"
                    className="border-l border-outline-variant bg-surface-container px-gutter-md py-gutter-sm text-left font-semibold text-on-surface-variant"
                  >
                    Qualidade
                  </th>
                  <th
                    scope="col"
                    className="border-l border-outline-variant bg-surface-container px-gutter-md py-gutter-sm text-right font-semibold text-on-surface-variant"
                  >
                    Saldo
                  </th>
                  <th
                    scope="col"
                    className="border-l border-outline-variant bg-surface-container px-gutter-md py-gutter-sm text-right font-semibold text-on-surface-variant"
                  >
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody>
                {visiveis.map((r) => {
                  const disp = infoDisponibilidade(r.disponibilidade);
                  const qual = infoQualidade(r.qualidade);
                  const saldo = saldoDoRolo(r);
                  return (
                    <tr
                      key={r.id}
                      className="transition-colors duration-state-change hover:bg-surface-container-low"
                    >
                      <td className="border-t border-outline-variant px-gutter-md py-3 align-middle">
                        <input
                          type="checkbox"
                          aria-label={`Selecionar rolo CPF ${r.cpf}`}
                          checked={selecionados.includes(r.id)}
                          onChange={() => alternarSelecao(r.id)}
                          className="size-4 accent-primary"
                        />
                      </td>
                      <td className="border-l border-t border-outline-variant px-gutter-md py-3 align-middle font-mono text-mono-sm font-semibold text-primary tabular">
                        <button
                          type="button"
                          onClick={() => setRoloAbertoId(r.id)}
                          className="rounded-sm hover:underline focus-visible:outline-2 focus-visible:outline-primary"
                        >
                          {r.cpf}
                        </button>
                      </td>
                      <td className="border-l border-t border-outline-variant px-gutter-md py-3 align-middle">
                        <button
                          type="button"
                          onClick={() => setRoloAbertoId(r.id)}
                          className="rounded-sm text-left hover:underline focus-visible:outline-2 focus-visible:outline-primary"
                        >
                          <span className="block font-body text-body-sm font-medium text-on-surface">
                            {r.artigo}
                            {r.descricao ? ` · ${r.descricao}` : ""}
                          </span>
                          <span className="block font-body text-label-sm text-on-surface-variant">
                            {textoOuTraco(r.corFornecedor)}
                            {r.lote ? ` · Lote ${r.lote}` : ""}
                          </span>
                        </button>
                      </td>
                      <td className="border-l border-t border-outline-variant px-gutter-md py-3 align-middle">
                        <span className="block font-body text-body-sm text-on-surface">
                          {textoOuTraco(r.fornecedorNome)}
                        </span>
                        <span className="block font-mono text-mono-sm text-on-surface-variant">
                          Nota fiscal {textoOuTraco(r.notaFiscal)}
                        </span>
                      </td>
                      <td className="border-l border-t border-outline-variant px-gutter-md py-3 align-middle">
                        <span className="block font-mono text-mono-sm font-medium text-on-surface">
                          {textoOuTraco(r.endereco)}
                        </span>
                        <span className="block font-body text-label-sm text-on-surface-variant">
                          {nomeLocalizacao(r.localizacao)}
                        </span>
                      </td>
                      <td className="border-l border-t border-outline-variant px-gutter-md py-3 align-middle">
                        <span
                          className={cn(
                            "inline-flex items-center rounded-sm px-2 py-0.5 font-body text-label-sm",
                            disp.tom,
                          )}
                        >
                          {disp.nome}
                        </span>
                      </td>
                      <td className="border-l border-t border-outline-variant px-gutter-md py-3 align-middle">
                        <span
                          className={cn(
                            "inline-flex items-center rounded-sm px-2 py-0.5 font-body text-label-sm",
                            qual.tom,
                          )}
                        >
                          {qual.nome}
                        </span>
                      </td>
                      <td className="border-l border-t border-outline-variant px-gutter-md py-3 text-right align-middle font-body font-semibold text-on-surface tabular whitespace-nowrap">
                        {formatarMetros(saldo)}
                      </td>
                      <td className="border-l border-t border-outline-variant px-gutter-md py-3 text-right align-middle">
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
