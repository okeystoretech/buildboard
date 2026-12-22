"use client";

import { useId, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  Loader2,
  Pencil,
  Plus,
  Printer,
  QrCode,
  X,
} from "lucide-react";
import { DialogoEntradaRolos } from "@/components/estoque/rolos/dialogo-entrada-rolos";
import { ImpressaoEtiquetas } from "@/components/estoque/rolos/impressao-etiquetas";
import { VisorRolo } from "@/components/estoque/rolos/visor-rolo";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/field";
import { SearchInput } from "@/components/ui/search-input";
import { atualizarRomaneioEndereco } from "@/lib/acoes-rolos";
import {
  LINHAS_POR_PAGINA,
  filtrarRolos,
  normalizar,
  paginasVisiveis,
  paginar,
  sugestoes,
  totalDePaginas,
} from "@/lib/busca";
import { corDaEtapa } from "@/lib/ordens";
import {
  DISPONIBILIDADES,
  ehRoloAtivo,
  infoDisponibilidade,
  saldoDoRolo,
  valorDoSaldo,
  type ResumoOrdemParaBaixa,
  type RoloNaTela,
  type SetorEstoqueNaTela,
} from "@/lib/rolos";
import { formatarMetros, formatarReais, textoOuTraco } from "@/lib/format";
import { cn } from "@/lib/utils";

export function ListaRolos({
  rolos,
  setores,
  ordens,
  fornecedores = [],
  proximoCpf,
  enderecosExistentes: enderecosProp,
  aoAbrirLeitorQr,
  aoMoverSetor,
}: {
  rolos: readonly RoloNaTela[];
  setores: readonly SetorEstoqueNaTela[];
  ordens: readonly ResumoOrdemParaBaixa[];
  fornecedores?: readonly string[];
  proximoCpf: number;
  enderecosExistentes?: readonly string[];
  aoAbrirLeitorQr?: () => void;
  aoMoverSetor?: (rolo: RoloNaTela) => void;
}) {
  const router = useRouter();
  const [termo, setTermo] = useState("");
  const [filtroDisp, setFiltroDisp] = useState("");
  const [filtroSetor, setFiltroSetor] = useState("");
  const [mostrarFinalizados, setMostrarFinalizados] = useState(false);

  const [roloAbertoId, setRoloAbertoId] = useState<string | null>(null);
  const [abrindoEntrada, setAbrindoEntrada] = useState(false);
  const [imprimindoEtiquetas, setImprimindoEtiquetas] = useState<readonly RoloNaTela[] | null>(null);

  const setoresPorId = useMemo(() => new Map(setores.map((s) => [s.id, s])), [setores]);

  const visiveis = useMemo(() => {
    const alvo = normalizar(termo);
    const porBusca =
      alvo === ""
        ? rolos
        : (() => {
            const encontrados = new Set(filtrarRolos(rolos, termo).map((r) => r.id));
            return rolos.filter(
              (r) => encontrados.has(r.id) || normalizar(r.setorRotulo).includes(alvo),
            );
          })();

    return porBusca.filter((r) => {
      if (!mostrarFinalizados && !filtroDisp && !ehRoloAtivo(r)) return false;
      if (filtroDisp && r.disponibilidade !== filtroDisp) return false;
      if (filtroSetor && r.setorId !== filtroSetor) return false;
      return true;
    });
  }, [rolos, termo, mostrarFinalizados, filtroDisp, filtroSetor]);

  const [pagina, setPagina] = useState(1);
  const assinatura = `${visiveis.length}|${visiveis.length === 0 ? "" : visiveis[0].id}`;
  const [anterior, setAnterior] = useState(assinatura);
  if (anterior !== assinatura) {
    setAnterior(assinatura);
    setPagina(1);
  }
  const paginas = totalDePaginas(visiveis.length, LINHAS_POR_PAGINA);
  const atual = Math.min(Math.max(1, pagina), paginas);
  const paginaAtual = paginar(visiveis, atual, LINHAS_POR_PAGINA);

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

  const enderecosExistentes = useMemo(() => {
    if (enderecosProp) return enderecosProp;
    const set = new Set<string>();
    for (const r of rolos) {
      if (r.endereco.trim() !== "") set.add(r.endereco.trim());
    }
    return Array.from(set).sort();
  }, [rolos, enderecosProp]);

  const roloAberto = roloAbertoId ? rolos.find((r) => r.id === roloAbertoId) ?? null : null;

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
          <Button variant="secondary" size="md" onClick={() => setAbrindoEntrada(true)}>
            <Plus className="size-4" aria-hidden />
            Entrada Manual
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
          placeholder="Buscar por CPF, artigo, cor, fornecedor, NF ou endereço"
          className="w-full sm:w-[28rem]"
        />

        <div className="w-full sm:w-auto">
          <label htmlFor="filtro-setor" className="sr-only">
            Filtrar por setor
          </label>
          <Select
            id="filtro-setor"
            value={filtroSetor}
            onChange={(e) => setFiltroSetor(e.target.value)}
            // A largura segue a opcao escolhida e nao a mais comprida: e o que
            // deixa a seta encostada no texto. Navegador sem field-sizing so
            // fica como era.
            className="w-full sm:w-auto sm:[field-sizing:content]"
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
            className="w-full sm:w-auto sm:[field-sizing:content]"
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
                    Entrada Manual
                  </Button>
                </div>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <Card>
          <div className="flex flex-col gap-gutter-md">
            <div className="overflow-x-auto rounded-md border border-outline-variant">
              <table className="w-full min-w-[52rem] border-collapse font-body text-label-lg tabular text-on-surface">
                <caption className="sr-only">Estoque de tecidos</caption>
                <thead>
                  <tr>
                    <th
                      scope="col"
                      className="whitespace-nowrap bg-surface-container px-gutter-md py-gutter-sm text-left font-semibold text-on-surface-variant"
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
                      Saldo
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
                  {paginaAtual.map((r) => {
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
                        {/* CPF */}
                        <td className="whitespace-nowrap border-t border-outline-variant px-gutter-md py-3 align-middle">
                          <div className="flex flex-col items-start gap-1">
                            <button
                              type="button"
                              onClick={() => setRoloAbertoId(r.id)}
                              className="rounded-sm font-body text-label-lg font-semibold text-primary tabular hover:underline focus-visible:outline-2 focus-visible:outline-primary"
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
                            <span className="block font-body text-label-lg font-medium text-on-surface">
                              {r.artigo}
                              {r.descricao ? ` · ${r.descricao}` : ""}
                            </span>
                            <span className="block font-body text-label-sm font-normal text-on-surface-variant">
                              {textoOuTraco(corTexto)}
                            </span>
                            {r.composicao.trim() !== "" ? (
                              <span className="block max-w-[22ch] truncate font-body text-label-sm font-normal text-on-surface-variant">
                                {r.composicao}
                              </span>
                            ) : null}
                          </button>
                        </td>

                        {/* Fornecedor / NF */}
                        <td className="border-l border-t border-outline-variant px-gutter-md py-3 align-middle">
                          <span className="block font-body text-label-lg font-normal text-on-surface">
                            {textoOuTraco(r.fornecedorNome)}
                          </span>
                          <span className="block font-body text-label-sm font-normal text-on-surface-variant tabular">
                            NF {textoOuTraco(r.notaFiscal)}
                          </span>
                        </td>

                        {/* Endereco */}
                        <td className="border-l border-t border-outline-variant px-gutter-md py-3 align-middle">
                          <CelulaEndereco
                            roloId={r.id}
                            cpf={r.cpf}
                            valorInicial={r.endereco}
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

                        {/* Saldo */}
                        <td className="whitespace-nowrap border-l border-t border-outline-variant px-gutter-md py-3 text-right align-middle">
                          <span className="block font-body text-label-lg font-semibold text-on-surface tabular">
                            {formatarMetros(saldo)}
                          </span>
                          {valorSaldo !== null ? (
                            <span className="block font-body text-label-sm font-normal text-on-surface-variant tabular">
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
                            <Button
                              variant="edit"
                              size="icon"
                              onClick={() => setRoloAbertoId(r.id)}
                              aria-label={`Abrir o rolo CPF ${r.cpf}`}
                              title="Abrir rolo"
                            >
                              <Eye className="size-4" aria-hidden />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {paginas > 1 ? (
              <nav
                aria-label="Paginação: Estoque de tecidos"
                className="flex items-center justify-center gap-gutter-md"
              >
                <Button
                  variant="icon"
                  size="icon"
                  aria-label="Página anterior"
                  disabled={atual === 1}
                  onClick={() => setPagina(atual - 1)}
                >
                  <ChevronLeft className="size-5" aria-hidden />
                </Button>
                <span aria-live="polite" className="sr-only">
                  Página {atual} de {paginas}
                </span>
                <ol className="flex items-center gap-1">
                  {paginasVisiveis(atual, paginas).map((n, i) =>
                    n === null ? (
                      <li
                        key={`corte-${i}`}
                        aria-hidden
                        className="px-1 font-body text-body-sm text-on-surface-variant"
                      >
                        …
                      </li>
                    ) : (
                      <li key={n}>
                        <Button
                          variant={n === atual ? "secondary" : "ghost"}
                          size="icon"
                          aria-label={`Página ${n}`}
                          aria-current={n === atual ? "page" : undefined}
                          onClick={() => setPagina(n)}
                          className={cn("tabular w-auto min-w-10 px-gutter-sm justify-center", n === atual && "font-medium")}
                        >
                          {n}
                        </Button>
                      </li>
                    ),
                  )}
                </ol>
                <Button
                  variant="icon"
                  size="icon"
                  aria-label="Próxima página"
                  disabled={atual === paginas}
                  onClick={() => setPagina(atual + 1)}
                >
                  <ChevronRight className="size-5" aria-hidden />
                </Button>
              </nav>
            ) : null}
          </div>
        </Card>
      )}

      {abrindoEntrada ? (
        <DialogoEntradaRolos
          fornecedores={fornecedores}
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
    </div>
  );
}

function CelulaEndereco({
  roloId,
  cpf,
  valorInicial,
  sempreAbertoQuandoVazio,
  sugestoesBase,
  aoSalvar,
}: {
  roloId: string;
  cpf: string;
  valorInicial: string;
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

  const gravar = async (textoBruto: string) => {
    const limpo = textoBruto.trim();
    if (limpo === valorInicial.trim()) {
      setEditando(false);
      setErro(null);
      return;
    }
    setSalvando(true);
    setErro(null);
    const r = await atualizarRomaneioEndereco(roloId, { endereco: limpo });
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
            placeholder="Informar local..."
            aria-label={`Informar endereço do rolo CPF ${cpf}`}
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
            className="min-h-touch w-36 rounded-sm border border-outline-variant bg-surface-container-lowest px-2.5 py-1.5 font-body text-label-lg font-semibold text-on-surface placeholder:font-body placeholder:text-body-sm placeholder:font-normal placeholder:text-on-surface-variant/70 focus-visible:border-primary focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary disabled:bg-surface-container disabled:text-on-surface-variant"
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
              aria-label={`Salvar endereço do rolo CPF ${cpf}`}
              title="Salvar"
              className="inline-flex size-10 shrink-0 items-center justify-center rounded-sm bg-secondary-container text-on-secondary-container transition-colors duration-state-change hover:bg-secondary hover:text-on-secondary focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50"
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
              aria-label={`Cancelar edição de endereço do rolo CPF ${cpf}`}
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
          ? `Informar local do rolo CPF ${cpf}`
          : `Editar endereço ${valorInicial} do rolo CPF ${cpf}`
      }
      title={vazio ? "Informar local" : "Clique para editar endereço"}
      className={cn(
        "group inline-flex min-h-touch items-center gap-1.5 rounded-sm px-2 py-1 text-left transition-colors duration-state-change hover:bg-surface-container focus-visible:outline-2 focus-visible:outline-primary",
        vazio
          ? "font-body text-body-sm text-on-surface-variant"
          : "font-body text-label-lg font-semibold text-on-surface tabular",
      )}
    >
      <span>{vazio ? "Informar local" : valorInicial}</span>
      <Pencil
        className="size-3.5 shrink-0 text-on-surface-variant opacity-60 transition-opacity group-hover:opacity-100"
        aria-hidden
      />
    </button>
  );
}
