"use client";

import { useId, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ClipboardCheck, Loader2, Pencil, Plus, Printer, QrCode, X } from "lucide-react";
import { DialogoEntradaRolos } from "@/components/estoque/rolos/dialogo-entrada-rolos";
import { ImpressaoEtiquetas } from "@/components/estoque/rolos/impressao-etiquetas";
import { ImpressaoRomaneio } from "@/components/estoque/rolos/impressao-romaneio";
import { VisorRolo } from "@/components/estoque/rolos/visor-rolo";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/field";
import { SearchInput } from "@/components/ui/search-input";
import { atualizarRomaneioEndereco } from "@/lib/acoes-rolos";
import { filtrarRolos, normalizar, sugestoes } from "@/lib/busca";
import { corDaEtapa } from "@/lib/ordens";
import {
  DISPONIBILIDADES,
  ehRoloAtivo,
  infoDisponibilidade,
  saldoDoRolo,
  valorDoSaldo,
  type ResumoCompraParaEntrada,
  type ResumoOrdemParaBaixa,
  type RoloNaTela,
  type SetorEstoqueNaTela,
} from "@/lib/rolos";
import { formatarData, formatarMetros, formatarReais, textoOuTraco } from "@/lib/format";
import { cn } from "@/lib/utils";

type ImpressaoRomaneioAlvo =
  | { readonly tipo: "romaneio"; readonly valor: string }
  | { readonly tipo: "nf"; readonly valor: string };

export function ListaRolos({
  rolos,
  setores,
  compras,
  ordens,
  proximoCpf,
  enderecosExistentes: enderecosProp,
  romaneiosExistentes: romaneiosProp,
  aoAbrirLeitorQr,
  aoMoverSetor,
}: {
  rolos: readonly RoloNaTela[];
  setores: readonly SetorEstoqueNaTela[];
  compras: readonly ResumoCompraParaEntrada[];
  ordens: readonly ResumoOrdemParaBaixa[];
  proximoCpf: number;
  enderecosExistentes?: readonly string[];
  romaneiosExistentes?: readonly string[];
  aoAbrirLeitorQr?: () => void;
  aoMoverSetor?: (rolo: RoloNaTela) => void;
}) {
  const router = useRouter();
  const [termo, setTermo] = useState("");
  const [filtroDisp, setFiltroDisp] = useState("");
  const [filtroSetor, setFiltroSetor] = useState("");
  const [mostrarFinalizados, setMostrarFinalizados] = useState(false);

  const [selecionados, setSelecionados] = useState<string[]>([]);
  const [roloAbertoId, setRoloAbertoId] = useState<string | null>(null);
  const [abrindoEntrada, setAbrindoEntrada] = useState(false);
  const [imprimindoEtiquetas, setImprimindoEtiquetas] = useState<readonly RoloNaTela[] | null>(null);
  const [romaneioImpressao, setRomaneioImpressao] = useState<ImpressaoRomaneioAlvo | null>(null);

  const setoresPorId = useMemo(() => new Map(setores.map((s) => [s.id, s])), [setores]);

  const visiveis = useMemo(() => {
    const alvo = normalizar(termo);
    const porBusca =
      alvo === ""
        ? rolos
        : (() => {
            const encontrados = new Set(filtrarRolos(rolos, termo).map((r) => r.id));
            return rolos.filter(
              (r) =>
                encontrados.has(r.id) ||
                normalizar(r.romaneio).includes(alvo) ||
                normalizar(r.setorRotulo).includes(alvo),
            );
          })();

    return porBusca.filter((r) => {
      if (!mostrarFinalizados && !filtroDisp && !ehRoloAtivo(r)) return false;
      if (filtroDisp && r.disponibilidade !== filtroDisp) return false;
      if (filtroSetor && r.setorId !== filtroSetor) return false;
      return true;
    });
  }, [rolos, termo, mostrarFinalizados, filtroDisp, filtroSetor]);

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

  const romaneiosDisponiveis = useMemo(() => {
    if (romaneiosProp) return romaneiosProp;
    const set = new Set<string>();
    for (const r of rolos) {
      if (r.romaneio.trim() !== "") set.add(r.romaneio.trim());
    }
    return Array.from(set).sort();
  }, [rolos, romaneiosProp]);

  const enderecosExistentes = useMemo(() => {
    if (enderecosProp) return enderecosProp;
    const set = new Set<string>();
    for (const r of rolos) {
      if (r.endereco.trim() !== "") set.add(r.endereco.trim());
    }
    return Array.from(set).sort();
  }, [rolos, enderecosProp]);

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

  const rolosDoRomaneio = useMemo(() => {
    if (!romaneioImpressao) return [];
    if (romaneioImpressao.tipo === "romaneio") {
      return rolos.filter((r) => r.romaneio.trim() === romaneioImpressao.valor);
    }
    return rolos.filter((r) => r.notaFiscal.trim() === romaneioImpressao.valor);
  }, [rolos, romaneioImpressao]);

  const temOpcoesRomaneio = romaneiosDisponiveis.length > 0 || nfsDisponiveis.length > 0;

  return (
    <div className="space-y-4">
      {/* Barra de acoes e totalizadores */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="grid w-full grid-cols-3 gap-3 rounded-md border border-outline-variant bg-surface-container-low px-3 py-2.5 sm:flex sm:w-auto sm:flex-wrap sm:items-center sm:gap-4 sm:px-4">
          <div>
            <span className="block font-body text-label-sm text-on-surface-variant">Rolos listados</span>
            <span className="font-headline text-title-md text-on-surface tabular">{visiveis.length}</span>
          </div>
          <div className="hidden h-7 w-px bg-outline-variant sm:block" aria-hidden />
          <div>
            <span className="block font-body text-label-sm text-on-surface-variant">Saldo total</span>
            <span className="font-headline text-title-md text-on-surface tabular">
              {formatarMetros(totais.metros)}
            </span>
          </div>
          <div className="hidden h-7 w-px bg-outline-variant sm:block" aria-hidden />
          <div>
            <span className="block font-body text-label-sm text-on-surface-variant">Valor em saldo</span>
            <span className="font-headline text-title-md text-on-surface tabular">
              {formatarReais(totais.valor)}
            </span>
          </div>
        </div>

        <div className="flex w-full flex-wrap items-center gap-gutter-sm sm:w-auto">
          {selecionados.length > 0 ? (
            <Button variant="secondary" size="sm" onClick={abrirEtiquetasSelecionadas}>
              <Printer className="size-4" aria-hidden />
              Imprimir {selecionados.length} {selecionados.length === 1 ? "etiqueta" : "etiquetas"}
            </Button>
          ) : null}

          {temOpcoesRomaneio ? (
            <div className="flex w-full items-center sm:w-auto">
              <label htmlFor="seletor-romaneio" className="sr-only">
                Imprimir romaneio por romaneio ou nota fiscal
              </label>
              <Select
                id="seletor-romaneio"
                value=""
                onChange={(e) => {
                  const val = e.target.value;
                  if (!val) return;
                  if (val.startsWith("rom:")) {
                    setRomaneioImpressao({ tipo: "romaneio", valor: val.slice(4) });
                  } else if (val.startsWith("nf:")) {
                    setRomaneioImpressao({ tipo: "nf", valor: val.slice(3) });
                  }
                }}
                className="w-full sm:w-auto"
              >
                <option value="">Imprimir romaneio…</option>
                {romaneiosDisponiveis.length > 0 ? (
                  <optgroup label="Por romaneio">
                    {romaneiosDisponiveis.map((rom) => (
                      <option key={`rom-${rom}`} value={`rom:${rom}`}>
                        Romaneio {rom}
                      </option>
                    ))}
                  </optgroup>
                ) : null}
                {nfsDisponiveis.length > 0 ? (
                  <optgroup label="Por nota fiscal">
                    {nfsDisponiveis.map((nf) => (
                      <option key={`nf-${nf}`} value={`nf:${nf}`}>
                        NF {nf}
                      </option>
                    ))}
                  </optgroup>
                ) : null}
              </Select>
            </div>
          ) : null}

          <Button variant="secondary" size="md" onClick={() => setAbrindoEntrada(true)}>
            <Plus className="size-4" aria-hidden />
            Entrada manual (estoque atual)
          </Button>

          {aoAbrirLeitorQr ? (
            <Button variant="primary" size="md" onClick={aoAbrirLeitorQr}>
              <QrCode className="size-4" aria-hidden />
              Ler QR Code
            </Button>
          ) : null}
        </div>
      </div>

      {/* Filtros diretamente sobre surface */}
      <div className="flex flex-wrap items-center gap-gutter-md">
        <SearchInput
          rotulo="Buscar rolos"
          value={termo}
          onChange={(e) => setTermo(e.target.value)}
          placeholder="Buscar por CPF, romaneio, NF, artigo, cor, fornecedor ou endereço…"
          className="w-full sm:w-[25rem]"
        />

        <div className="w-full sm:w-auto">
          <label htmlFor="filtro-setor" className="sr-only">
            Filtrar por setor
          </label>
          <Select
            id="filtro-setor"
            value={filtroSetor}
            onChange={(e) => setFiltroSetor(e.target.value)}
            className="w-full sm:w-auto"
          >
            <option value="">Setor: todos</option>
            {setores.map((s) => (
              <option key={s.id} value={s.id}>
                {s.rotulo}
              </option>
            ))}
          </Select>
        </div>

        <div className="w-full sm:w-auto">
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
                ? "Os rolos entram automaticamente ao concluir a conferência do pedido, ou podem ser lançados manualmente para o estoque atual."
                : "Ajuste os filtros ou a busca para localizar outros rolos."
            }
            acao={
              rolos.length === 0 ? (
                <div className="flex flex-wrap items-center justify-center gap-gutter-sm">
                  {aoAbrirLeitorQr ? (
                    <Button variant="primary" onClick={aoAbrirLeitorQr}>
                      <QrCode className="size-4" aria-hidden />
                      Ler QR Code
                    </Button>
                  ) : null}
                  <Button variant="secondary" onClick={() => setAbrindoEntrada(true)}>
                    <Plus className="size-4" aria-hidden />
                    Entrada manual (estoque atual)
                  </Button>
                </div>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <Card>
          <div className="overflow-x-auto rounded-md border border-outline-variant">
            <table className="w-full min-w-[56rem] border-collapse font-body text-label-lg tabular text-on-surface">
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
                    className="whitespace-nowrap border-l border-outline-variant bg-surface-container px-gutter-md py-gutter-sm text-left font-semibold text-on-surface-variant"
                  >
                    CPF
                  </th>
                  <th
                    scope="col"
                    className="whitespace-nowrap border-l border-outline-variant bg-surface-container px-gutter-md py-gutter-sm text-left font-semibold text-on-surface-variant"
                  >
                    Artigo / Cor
                  </th>
                  <th
                    scope="col"
                    className="whitespace-nowrap border-l border-outline-variant bg-surface-container px-gutter-md py-gutter-sm text-left font-semibold text-on-surface-variant"
                  >
                    Fornecedor / NF
                  </th>
                  <th
                    scope="col"
                    className="whitespace-nowrap border-l border-outline-variant bg-surface-container px-gutter-md py-gutter-sm text-left font-semibold text-on-surface-variant"
                  >
                    Romaneio
                  </th>
                  <th
                    scope="col"
                    className="whitespace-nowrap border-l border-outline-variant bg-surface-container px-gutter-md py-gutter-sm text-left font-semibold text-on-surface-variant"
                  >
                    Endereço
                  </th>
                  <th
                    scope="col"
                    className="whitespace-nowrap border-l border-outline-variant bg-surface-container px-gutter-md py-gutter-sm text-left font-semibold text-on-surface-variant"
                  >
                    Setor
                  </th>
                  <th
                    scope="col"
                    className="whitespace-nowrap border-l border-outline-variant bg-surface-container px-gutter-md py-gutter-sm text-right font-semibold text-on-surface-variant"
                  >
                    Saldo (m)
                  </th>
                  <th
                    scope="col"
                    className="whitespace-nowrap border-l border-outline-variant bg-surface-container px-gutter-md py-gutter-sm text-right font-semibold text-on-surface-variant"
                  >
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody>
                {visiveis.map((r) => {
                  const saldo = saldoDoRolo(r);
                  const valorSaldo = valorDoSaldo(r);
                  const disp = infoDisponibilidade(r.disponibilidade);
                  const setor = r.setorId ? setoresPorId.get(r.setorId) : undefined;
                  const corSetor = corDaEtapa(setor?.cor ?? "azul");
                  const rotuloSetor = r.setorRotulo || setor?.rotulo || "Sem setor";
                  const corTexto = [r.corAlpha, r.corFornecedor]
                    .map((v) => v.trim())
                    .filter((v, idx, arr) => v !== "" && arr.indexOf(v) === idx)
                    .join(" · ");
                  const ehDesmembrado = r.roloPaiId !== null || r.roloPaiCpf !== null;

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

                      {/* CPF */}
                      <td className="whitespace-nowrap border-l border-t border-outline-variant px-gutter-md py-3 align-middle">
                        <div className="flex flex-col items-start gap-1">
                          <button
                            type="button"
                            onClick={() => setRoloAbertoId(r.id)}
                            className="rounded-sm font-mono text-mono-sm font-semibold text-primary tabular hover:underline focus-visible:outline-2 focus-visible:outline-primary"
                          >
                            {r.cpf}
                          </button>
                          {ehDesmembrado ? (
                            <span
                              title={r.roloPaiCpf ? `Desmembrado do CPF ${r.roloPaiCpf}` : "Rolo desmembrado"}
                              className="inline-flex items-center rounded-sm bg-secondary-container px-1.5 py-0.5 font-body text-label-sm text-on-secondary-container"
                            >
                              Desmembrado
                            </span>
                          ) : null}
                        </div>
                      </td>

                      {/* Artigo / Cor */}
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
                            {textoOuTraco(corTexto)}
                          </span>
                          {r.composicao.trim() !== "" ? (
                            <span className="block max-w-[22ch] truncate font-body text-label-sm text-on-surface-variant/85">
                              {r.composicao}
                            </span>
                          ) : null}
                        </button>
                      </td>

                      {/* Fornecedor / NF */}
                      <td className="border-l border-t border-outline-variant px-gutter-md py-3 align-middle">
                        <span className="block font-body text-body-sm text-on-surface">
                          {textoOuTraco(r.fornecedorNome)}
                        </span>
                        <span className="block font-mono text-mono-sm text-on-surface-variant">
                          NF {textoOuTraco(r.notaFiscal)}
                        </span>
                        <span className="block font-body text-label-sm text-on-surface-variant tabular">
                          {formatarData(r.dataEntrada)}
                        </span>
                      </td>

                      {/* Romaneio (edicao manual inline) */}
                      <td className="border-l border-t border-outline-variant px-gutter-md py-3 align-middle">
                        <CelulaEditavel
                          roloId={r.id}
                          cpf={r.cpf}
                          campo="romaneio"
                          valorInicial={r.romaneio}
                          placeholder="Definir romaneio…"
                          rotuloVazio="Definir romaneio"
                          sempreAbertoQuandoVazio={false}
                          sugestoesBase={romaneiosDisponiveis}
                          aoSalvar={() => router.refresh()}
                        />
                      </td>

                      {/* Endereco (sempre visivel; input direto quando ativo e vazio) */}
                      <td className="border-l border-t border-outline-variant px-gutter-md py-3 align-middle">
                        <CelulaEditavel
                          roloId={r.id}
                          cpf={r.cpf}
                          campo="endereco"
                          valorInicial={r.endereco}
                          placeholder="Informar local..."
                          rotuloVazio="Informar local"
                          sempreAbertoQuandoVazio={ehRoloAtivo(r)}
                          sugestoesBase={enderecosExistentes}
                          aoSalvar={() => router.refresh()}
                        />
                      </td>

                      {/* Setor */}
                      <td className="border-l border-t border-outline-variant px-gutter-md py-3 align-middle">
                        <div className="flex flex-col items-start gap-1">
                          {aoMoverSetor ? (
                            <button
                              type="button"
                              onClick={() => aoMoverSetor(r)}
                              style={corSetor.style}
                              title="Clique para mover o rolo de setor"
                              className={cn(
                                "inline-flex min-h-touch items-center gap-1.5 rounded-sm px-2.5 py-1 font-body text-label-sm transition-opacity duration-state-change hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                                corSetor.pilula,
                              )}
                            >
                              <span className={cn("size-1.5 rounded-full", corSetor.ponto)} aria-hidden />
                              <span>{rotuloSetor}</span>
                            </button>
                          ) : (
                            <span
                              style={corSetor.style}
                              className={cn(
                                "inline-flex items-center gap-1.5 rounded-sm px-2 py-0.5 font-body text-label-sm",
                                corSetor.pilula,
                              )}
                            >
                              <span className={cn("size-1.5 rounded-full", corSetor.ponto)} aria-hidden />
                              <span>{rotuloSetor}</span>
                            </span>
                          )}
                          {r.disponibilidade !== "disponivel" ? (
                            <span
                              className={cn(
                                "inline-flex items-center rounded-sm px-1.5 py-0.5 font-body text-label-sm",
                                disp.tom,
                              )}
                            >
                              {disp.nome}
                            </span>
                          ) : null}
                        </div>
                      </td>

                      {/* Saldo (m) */}
                      <td className="border-l border-t border-outline-variant px-gutter-md py-3 text-right align-middle whitespace-nowrap">
                        <span className="block font-body font-semibold text-on-surface tabular">
                          {formatarMetros(saldo)}
                        </span>
                        {valorSaldo !== null ? (
                          <span className="block font-body text-label-sm text-on-surface-variant tabular">
                            {formatarReais(valorSaldo)}
                          </span>
                        ) : null}
                      </td>

                      {/* Acoes */}
                      <td className="whitespace-nowrap border-l border-t border-outline-variant px-gutter-md py-3 text-right align-middle">
                        <div className="inline-flex items-center justify-end gap-1">
                          <Button
                            variant="icon"
                            size="icon"
                            onClick={() => setImprimindoEtiquetas([r])}
                            aria-label={`Imprimir etiqueta do rolo CPF ${r.cpf}`}
                            title="Imprimir etiqueta"
                          >
                            <Printer className="size-4" aria-hidden />
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => setRoloAbertoId(r.id)}>
                            <ClipboardCheck className="size-4" aria-hidden />
                            Abrir
                          </Button>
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

      {abrindoEntrada ? (
        <DialogoEntradaRolos
          compras={compras}
          proximoCpf={proximoCpf}
          enderecosExistentes={enderecosExistentes}
          aoFechar={() => setAbrindoEntrada(false)}
          aoSalvar={() => router.refresh()}
        />
      ) : null}

      {roloAberto ? (
        <VisorRolo
          rolo={roloAberto}
          setores={setores}
          ordens={ordens}
          romaneiosExistentes={romaneiosDisponiveis}
          enderecosExistentes={enderecosExistentes}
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

      {romaneioImpressao ? (
        <ImpressaoRomaneio
          tituloReferencia={
            romaneioImpressao.tipo === "romaneio"
              ? `Romaneio ${romaneioImpressao.valor}`
              : `NF ${romaneioImpressao.valor}`
          }
          notaFiscal={romaneioImpressao.tipo === "nf" ? romaneioImpressao.valor : undefined}
          rolos={rolosDoRomaneio}
          aoFechar={() => setRomaneioImpressao(null)}
        />
      ) : null}
    </div>
  );
}

function CelulaEditavel({
  roloId,
  cpf,
  campo,
  valorInicial,
  placeholder,
  rotuloVazio,
  sempreAbertoQuandoVazio,
  sugestoesBase,
  aoSalvar,
}: {
  roloId: string;
  cpf: string;
  campo: "romaneio" | "endereco";
  valorInicial: string;
  placeholder: string;
  rotuloVazio: string;
  sempreAbertoQuandoVazio: boolean;
  sugestoesBase: readonly string[];
  aoSalvar: () => void;
}) {
  const listaId = useId();
  const [valor, setValor] = useState(valorInicial);
  const [ultimoProp, setUltimoProp] = useState(valorInicial);
  const [editando, setEditando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  if (valorInicial !== ultimoProp) {
    setUltimoProp(valorInicial);
    setValor(valorInicial);
  }

  const vazio = valorInicial.trim() === "";
  const mostrarInput = editando || (sempreAbertoQuandoVazio && vazio);
  const nomeCampo = campo === "romaneio" ? "romaneio" : "endereço";

  const gravar = async (textoBruto: string) => {
    const limpo = textoBruto.trim();
    if (limpo === valorInicial.trim()) {
      setEditando(false);
      setErro(null);
      return;
    }
    setSalvando(true);
    setErro(null);
    const payload = campo === "romaneio" ? { romaneio: limpo } : { endereco: limpo };
    const r = await atualizarRomaneioEndereco(roloId, payload);
    setSalvando(false);
    if (r.ok) {
      setValor(limpo);
      setEditando(false);
      aoSalvar();
    } else {
      setErro(r.erros[0] ?? "Não foi possível salvar.");
    }
  };

  if (mostrarInput) {
    return (
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-1">
          <input
            type="text"
            list={listaId}
            value={valor}
            disabled={salvando}
            autoFocus={editando}
            placeholder={placeholder}
            aria-label={`Informar ${nomeCampo} do rolo CPF ${cpf}`}
            onChange={(e) => setValor(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void gravar(valor);
              } else if (e.key === "Escape") {
                setValor(valorInicial);
                setEditando(false);
                setErro(null);
              }
            }}
            onBlur={() => {
              if (valor.trim() !== valorInicial.trim()) {
                void gravar(valor);
              } else if (editando) {
                setEditando(false);
              }
            }}
            className="min-h-touch w-36 rounded-sm border border-outline-variant bg-surface-container-lowest px-2.5 py-1.5 font-mono text-mono-sm text-on-surface placeholder:font-body placeholder:text-body-sm placeholder:text-on-surface-variant/70 focus-visible:border-primary focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary disabled:bg-surface-container disabled:text-on-surface-variant"
          />
          <datalist id={listaId}>
            {sugestoes(sugestoesBase, valor, (s) => s).map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
          {valor.trim() !== valorInicial.trim() || editando ? (
            <button
              type="button"
              disabled={salvando}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => void gravar(valor)}
              aria-label={`Salvar ${nomeCampo} do rolo CPF ${cpf}`}
              title="Salvar"
              className="inline-flex size-10 shrink-0 items-center justify-center rounded-sm bg-primary text-on-primary transition-colors duration-state-change hover:bg-primary-container hover:text-on-primary-container focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50"
            >
              {salvando ? (
                <Loader2 className="size-4 animate-spin" aria-hidden />
              ) : (
                <Check className="size-4" aria-hidden />
              )}
            </button>
          ) : null}
          {editando ? (
            <button
              type="button"
              disabled={salvando}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setValor(valorInicial);
                setEditando(false);
                setErro(null);
              }}
              aria-label={`Cancelar edição de ${nomeCampo} do rolo CPF ${cpf}`}
              title="Cancelar"
              className="inline-flex size-10 shrink-0 items-center justify-center rounded-sm border border-outline-variant bg-surface-container-lowest text-on-surface-variant transition-colors duration-state-change hover:bg-surface-container focus-visible:outline-2 focus-visible:outline-primary"
            >
              <X className="size-4" aria-hidden />
            </button>
          ) : null}
        </div>
        {erro ? (
          <span role="alert" className="font-body text-label-sm text-error">
            {erro}
          </span>
        ) : null}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => {
        setValor(valorInicial);
        setErro(null);
        setEditando(true);
      }}
      aria-label={
        vazio
          ? `${rotuloVazio} do rolo CPF ${cpf}`
          : `Editar ${nomeCampo} ${valorInicial} do rolo CPF ${cpf}`
      }
      title={vazio ? rotuloVazio : `Clique para editar ${nomeCampo}`}
      className={cn(
        "group inline-flex min-h-touch items-center gap-1.5 rounded-sm px-2 py-1 text-left transition-colors duration-state-change hover:bg-surface-container focus-visible:outline-2 focus-visible:outline-primary",
        vazio ? "font-body text-body-sm text-on-surface-variant" : "font-mono text-mono-sm font-medium text-on-surface",
      )}
    >
      <span>{vazio ? rotuloVazio : valorInicial}</span>
      <Pencil
        className="size-3.5 shrink-0 text-on-surface-variant opacity-60 transition-opacity group-hover:opacity-100"
        aria-hidden
      />
    </button>
  );
}
