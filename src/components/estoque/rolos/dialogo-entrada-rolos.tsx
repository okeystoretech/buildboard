"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Plus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { criarRolosEmLote } from "@/lib/acoes-rolos";
import { sugestoes } from "@/lib/busca";
import { sugerirRolosDaConferencia, type ResumoCompraParaEntrada } from "@/lib/rolos";
import { formatarNumeroCompra } from "@/lib/compras";
import { formatarMetros, formatarReais, paraInputData } from "@/lib/format";

type LinhaRolo = {
  metragem: string;
  largura: string;
  corFornecedor: string;
  corAlpha: string;
  lote: string;
  numeroRoloFornecedor: string;
  endereco: string;
};

const linhaVazia = (corFornecedor = "", corAlpha = "", metragem = ""): LinhaRolo => ({
  metragem,
  largura: "",
  corFornecedor,
  corAlpha,
  lote: "",
  numeroRoloFornecedor: "",
  endereco: "",
});

function formatarNumeroInput(n: number | null): string {
  if (n === null || !Number.isFinite(n) || n <= 0) return "";
  return String(n).replace(".", ",");
}

function parseNumero(v: string): number | null {
  const limpo = v.trim().replace(",", ".");
  if (limpo === "") return null;
  const n = Number(limpo);
  return Number.isFinite(n) ? n : null;
}

export function DialogoEntradaRolos({
  compras,
  proximoCpf,
  enderecosExistentes = [],
  aoFechar,
  aoSalvar,
}: {
  compras: readonly ResumoCompraParaEntrada[];
  proximoCpf: number;
  enderecosExistentes?: readonly string[];
  aoFechar: () => void;
  aoSalvar: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const listaEnderecosBaseId = useId();
  const [compraId, setCompraId] = useState<string>("");
  const [primeiroCpf, setPrimeiroCpf] = useState<string>(String(proximoCpf));
  const [dataEntrada, setDataEntrada] = useState<string>(paraInputData(new Date()));
  const [fornecedorNome, setFornecedorNome] = useState("");
  const [notaFiscal, setNotaFiscal] = useState("");
  const [notaFiscalUrl, setNotaFiscalUrl] = useState("");
  const [artigo, setArtigo] = useState("");
  const [descricao, setDescricao] = useState("");
  const [composicao, setComposicao] = useState("");
  const [codigoTecidoAlpha, setCodigoTecidoAlpha] = useState("");
  const [precoUnitario, setPrecoUnitario] = useState("");
  const [linhas, setLinhas] = useState<LinhaRolo[]>([linhaVazia()]);
  const [salvando, setSalvando] = useState(false);
  const [erros, setErros] = useState<string[]>([]);

  useEffect(() => {
    const d = dialogRef.current;
    if (d && !d.open) d.showModal();
  }, []);

  const compraSelecionada = compras.find((c) => c.id === compraId) ?? null;

  const selecionarCompra = (id: string) => {
    setCompraId(id);
    const c = compras.find((item) => item.id === id);
    if (!c) {
      setNotaFiscalUrl("");
      return;
    }
    setFornecedorNome(c.fornecedor);
    setArtigo(c.artigo);
    setComposicao(c.composicoes.join(" / "));
    setNotaFiscal(c.notaFiscal);
    setNotaFiscalUrl(c.notaFiscalUrl);
    setCodigoTecidoAlpha(c.codigoSistema);
    setPrecoUnitario(c.valor !== null ? String(c.valor).replace(".", ",") : "");
    const sugeridos = sugerirRolosDaConferencia(c);
    setLinhas(
      sugeridos.map((r) =>
        linhaVazia(r.corFornecedor, r.corAlpha, formatarNumeroInput(r.metragemFornecedorM)),
      ),
    );
  };

  const atualizarLinha = (idx: number, campo: keyof LinhaRolo, valor: string) => {
    setLinhas((prev) => prev.map((l, i) => (i === idx ? { ...l, [campo]: valor } : l)));
  };

  const adicionarLinha = () => {
    const ultima = linhas[linhas.length - 1];
    setLinhas((prev) => [
      ...prev,
      linhaVazia(ultima?.corFornecedor ?? "", ultima?.corAlpha ?? ""),
    ]);
  };

  const removerLinha = (idx: number) => {
    if (linhas.length <= 1) return;
    setLinhas((prev) => prev.filter((_, i) => i !== idx));
  };

  const salvar = async () => {
    setErros([]);
    const cpfNum = parseNumero(primeiroCpf);
    const rolos = linhas.map((l) => ({
      metragemFornecedorM: parseNumero(l.metragem) ?? 0,
      larguraPadraoM: parseNumero(l.largura),
      corFornecedor: l.corFornecedor,
      corAlpha: l.corAlpha,
      lote: l.lote,
      numeroRoloFornecedor: l.numeroRoloFornecedor,
      endereco: l.endereco,
    }));

    setSalvando(true);
    const r = await criarRolosEmLote({
      primeiroCpf: cpfNum !== null ? Math.trunc(cpfNum) : undefined,
      compraId: compraId || null,
      fornecedorNome,
      dataEntrada: dataEntrada ? new Date(`${dataEntrada}T12:00:00Z`) : undefined,
      notaFiscal,
      notaFiscalUrl,
      artigo,
      descricao,
      composicao,
      codigoTecidoAlpha,
      precoUnitario: parseNumero(precoUnitario),
      rolos,
    });
    setSalvando(false);

    if (r.ok) {
      aoSalvar();
      dialogRef.current?.close();
    } else {
      setErros(r.erros);
    }
  };

  const cpfBasePreview = Math.max(1, Math.trunc(parseNumero(primeiroCpf) ?? proximoCpf));
  const somaMetrosLinhas =
    Math.round(linhas.reduce((acc, l) => acc + (parseNumero(l.metragem) ?? 0), 0) * 100) / 100;
  const temDadosConferencia =
    compraSelecionada !== null &&
    (compraSelecionada.metrosRecebidos !== null ||
      compraSelecionada.rolosRecebidos !== null ||
      compraSelecionada.volumesRecebidos !== null);
  const diferencaConferenciaM =
    compraSelecionada?.metrosRecebidos !== null && compraSelecionada?.metrosRecebidos !== undefined
      ? Math.round((somaMetrosLinhas - compraSelecionada.metrosRecebidos) * 100) / 100
      : null;

  return (
    <dialog
      ref={dialogRef}
      onClose={aoFechar}
      aria-labelledby="entrada-titulo"
      className="m-auto w-[min(56rem,92vw)] max-h-[90vh] rounded-md border border-outline-variant bg-surface-container-lowest text-on-surface p-0 backdrop:bg-inverse-surface/40 open:flex flex-col"
    >
      <div className="flex items-center justify-between gap-gutter-md border-b border-outline-variant px-gutter-md py-gutter-md sm:px-gutter-lg">
        <div className="min-w-0">
          <h2 id="entrada-titulo" className="font-headline text-headline-md text-on-surface">
            Entrada manual de rolos (estoque existente)
          </h2>
          <p className="font-body text-body-sm text-on-surface-variant">
            Novos pedidos entram automaticamente ao concluir a conferência. Use esta tela apenas como alternativa manual para rolos que já existem no estoque atualmente.
          </p>
        </div>
        <Button variant="icon" size="icon" onClick={() => dialogRef.current?.close()} aria-label="Fechar">
          <X className="size-[18px]" aria-hidden />
        </Button>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto px-gutter-md py-gutter-md sm:px-gutter-lg">
        {erros.length > 0 ? (
          <div
            role="alert"
            className="rounded-md border border-error bg-error-container px-4 py-3 font-body text-body-sm text-on-error-container"
          >
            {erros.join(" · ")}
          </div>
        ) : null}

        {/* Vinculo opcional com /compras para pedidos antigos */}
        <div className="flex flex-col gap-gutter-xs rounded-md border border-outline-variant bg-surface-container-low p-4">
          <label htmlFor="entrada-compra" className="font-body text-label-sm text-on-surface-variant">
            Vincular a um pedido antigo de compras (opcional)
          </label>
          <Select
            id="entrada-compra"
            value={compraId}
            onChange={(e) => selecionarCompra(e.target.value)}
            className="w-full"
          >
            <option value="">Entrada manual avulsa (sem pedido vinculado)</option>
            {compras.map((c) => (
              <option key={c.id} value={c.id}>
                {formatarNumeroCompra(c.numero)} — {c.artigo} ({c.fornecedor})
                {c.notaFiscal ? ` · Nota fiscal ${c.notaFiscal}` : ""}
                {c.rolosRecebidos !== null
                  ? ` · ${c.rolosRecebidos} ${c.rolosRecebidos === 1 ? "rolo" : "rolos"}`
                  : ""}
                {c.metrosRecebidos !== null ? ` · ${formatarMetros(c.metrosRecebidos)} recebidos` : ""}
                {c.valor !== null ? ` · ${formatarReais(c.valor)}/m` : ""}
              </option>
            ))}
          </Select>
          {temDadosConferencia && compraSelecionada ? (
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-sm border border-outline-variant bg-surface-container-lowest px-3 py-2.5">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-body text-body-sm text-on-surface">
                <span className="font-semibold text-on-surface">Conferência do pedido:</span>
                {compraSelecionada.rolosRecebidos !== null ? (
                  <span className="tabular">
                    {compraSelecionada.rolosRecebidos}{" "}
                    {compraSelecionada.rolosRecebidos === 1 ? "rolo conferido" : "rolos conferidos"}
                  </span>
                ) : null}
                {compraSelecionada.metrosRecebidos !== null ? (
                  <span className="tabular">
                    {formatarMetros(compraSelecionada.metrosRecebidos)} recebidos
                  </span>
                ) : null}
                {compraSelecionada.volumesRecebidos !== null ? (
                  <span className="tabular">
                    {compraSelecionada.volumesRecebidos}{" "}
                    {compraSelecionada.volumesRecebidos === 1 ? "volume" : "volumes"}
                  </span>
                ) : null}
              </div>
              {diferencaConferenciaM !== null ? (
                Math.abs(diferencaConferenciaM) <= 0.01 ? (
                  <span className="rounded-sm bg-concluido-container px-2 py-0.5 font-body text-label-sm text-on-concluido-container">
                    Bate com a conferência
                  </span>
                ) : (
                  <span className="rounded-sm bg-laranja-container px-2 py-0.5 font-body text-label-sm text-on-laranja-container tabular">
                    Diferença de {diferencaConferenciaM > 0 ? "+" : ""}
                    {formatarMetros(diferencaConferenciaM)} na soma dos rolos
                  </span>
                )
              ) : null}
            </div>
          ) : null}
          {compraSelecionada && compraSelecionada.cores.length > 0 ? (
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <span className="font-body text-label-sm text-on-surface-variant">Cores do pedido:</span>
              {compraSelecionada.cores.map((cor, i) => (
                <button
                  key={`${cor.corFornecedor}-${i}`}
                  type="button"
                  onClick={() =>
                    setLinhas((prev) => [
                      ...prev,
                      linhaVazia(
                        cor.corFornecedor,
                        cor.corAlpha,
                        formatarNumeroInput(cor.quantidade),
                      ),
                    ])
                  }
                  className="rounded-sm border border-outline-variant bg-surface-container-lowest px-2.5 py-1 font-body text-label-sm text-on-surface hover:bg-surface-container"
                >
                  + {cor.corFornecedor}
                  {cor.corAlpha ? ` (${cor.corAlpha})` : ""}
                  {cor.quantidade !== null ? ` · ${formatarMetros(cor.quantidade)}` : ""}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {/* Cabecalho compartilhado da NF / Lote */}
        <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-3">
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="entrada-cpf" className="font-body text-label-sm text-on-surface-variant">
              Número do primeiro rolo (CPF) *
            </label>
            <Input
              id="entrada-cpf"
              type="number"
              min={1}
              value={primeiroCpf}
              onChange={(e) => setPrimeiroCpf(e.target.value)}
              className="w-full font-mono text-mono-sm tabular"
            />
          </div>
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="entrada-data" className="font-body text-label-sm text-on-surface-variant">
              Data de entrada
            </label>
            <Input
              id="entrada-data"
              type="date"
              value={dataEntrada}
              onChange={(e) => setDataEntrada(e.target.value)}
              className="w-full"
            />
          </div>
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="entrada-nf" className="font-body text-label-sm text-on-surface-variant">
              Nota fiscal
            </label>
            <Input
              id="entrada-nf"
              type="text"
              value={notaFiscal}
              onChange={(e) => setNotaFiscal(e.target.value)}
              placeholder="Ex.: 218172"
              className="w-full font-mono text-mono-sm"
            />
          </div>

          <div className="flex flex-col gap-gutter-xs sm:col-span-2">
            <label htmlFor="entrada-fornecedor" className="font-body text-label-sm text-on-surface-variant">
              Fornecedor
            </label>
            <Input
              id="entrada-fornecedor"
              type="text"
              value={fornecedorNome}
              onChange={(e) => setFornecedorNome(e.target.value)}
              placeholder="Ex.: MEGA RAITEX TECIDOS"
              className="w-full"
            />
          </div>
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="entrada-preco" className="font-body text-label-sm text-on-surface-variant">
              Preço unitário (R$/m)
            </label>
            <Input
              id="entrada-preco"
              type="text"
              inputMode="decimal"
              value={precoUnitario}
              onChange={(e) => setPrecoUnitario(e.target.value)}
              placeholder="Ex.: 24,90"
              className="w-full tabular"
            />
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="entrada-artigo" className="font-body text-label-sm text-on-surface-variant">
              Artigo *
            </label>
            <Input
              id="entrada-artigo"
              type="text"
              value={artigo}
              onChange={(e) => setArtigo(e.target.value)}
              placeholder="Ex.: ALFAIATARIA"
              className="w-full"
            />
          </div>
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="entrada-descricao" className="font-body text-label-sm text-on-surface-variant">
              Descrição do tecido
            </label>
            <Input
              id="entrada-descricao"
              type="text"
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder="Ex.: LONDON LOV"
              className="w-full"
            />
          </div>
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="entrada-alpha" className="font-body text-label-sm text-on-surface-variant">
              Código do tecido no sistema Alpha
            </label>
            <Input
              id="entrada-alpha"
              type="text"
              value={codigoTecidoAlpha}
              onChange={(e) => setCodigoTecidoAlpha(e.target.value)}
              placeholder="Ex.: 2040"
              className="w-full font-mono text-mono-sm"
            />
          </div>

          <div className="flex flex-col gap-gutter-xs sm:col-span-3">
            <label htmlFor="entrada-composicao" className="font-body text-label-sm text-on-surface-variant">
              Composição
            </label>
            <Input
              id="entrada-composicao"
              type="text"
              value={composicao}
              onChange={(e) => setComposicao(e.target.value)}
              placeholder="Ex.: 97% POLIÉSTER 3% ELASTANO"
              className="w-full"
            />
          </div>
        </div>

        {/* Lista de rolos */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-headline text-title-md text-on-surface tabular">
              Rolos recebidos ({linhas.length}) · Total {formatarMetros(somaMetrosLinhas)}
            </h3>
            <Button variant="secondary" size="sm" onClick={adicionarLinha}>
              <Plus className="size-4" aria-hidden />
              Adicionar rolo
            </Button>
          </div>

          <div className="space-y-2">
            {linhas.map((l, idx) => {
              const listaEnderecoId = `${listaEnderecosBaseId}-${idx}`;
              return (
              <div
                key={idx}
                className="grid grid-cols-2 items-end gap-2 rounded-md border border-outline-variant bg-surface-container-low p-3 md:grid-cols-12"
              >
                <div className="col-span-2 md:col-span-1">
                  <span className="block font-body text-label-sm text-on-surface-variant">CPF</span>
                  <span className="inline-flex min-h-touch items-center font-mono text-mono-sm font-semibold text-primary tabular">
                    {cpfBasePreview + idx}
                  </span>
                </div>
                <div className="flex flex-col gap-gutter-xs md:col-span-2">
                  <label htmlFor={`rolo-metragem-${idx}`} className="font-body text-label-sm text-on-surface-variant">
                    Metragem (metros) *
                  </label>
                  <Input
                    id={`rolo-metragem-${idx}`}
                    type="text"
                    inputMode="decimal"
                    value={l.metragem}
                    onChange={(e) => atualizarLinha(idx, "metragem", e.target.value)}
                    placeholder="51,00"
                    className="w-full tabular"
                  />
                </div>
                <div className="flex flex-col gap-gutter-xs md:col-span-2">
                  <label htmlFor={`rolo-largura-${idx}`} className="font-body text-label-sm text-on-surface-variant">
                    Largura (metros)
                  </label>
                  <Input
                    id={`rolo-largura-${idx}`}
                    type="text"
                    inputMode="decimal"
                    value={l.largura}
                    onChange={(e) => atualizarLinha(idx, "largura", e.target.value)}
                    placeholder="1,50"
                    className="w-full tabular"
                  />
                </div>
                <div className="flex flex-col gap-gutter-xs md:col-span-3">
                  <label htmlFor={`rolo-cor-${idx}`} className="font-body text-label-sm text-on-surface-variant">
                    Cor
                  </label>
                  <Input
                    id={`rolo-cor-${idx}`}
                    type="text"
                    value={l.corFornecedor}
                    onChange={(e) => atualizarLinha(idx, "corFornecedor", e.target.value)}
                    placeholder="Ex.: PRETO"
                    className="w-full"
                  />
                </div>
                <div className="flex flex-col gap-gutter-xs md:col-span-2">
                  <label htmlFor={`rolo-lote-${idx}`} className="font-body text-label-sm text-on-surface-variant">
                    Lote
                  </label>
                  <Input
                    id={`rolo-lote-${idx}`}
                    type="text"
                    value={l.lote}
                    onChange={(e) => atualizarLinha(idx, "lote", e.target.value)}
                    placeholder="1"
                    className="w-full"
                  />
                </div>
                <div className="flex flex-col gap-gutter-xs md:col-span-1">
                  <label htmlFor={`rolo-endereco-${idx}`} className="font-body text-label-sm text-on-surface-variant">
                    Endereço
                  </label>
                  <Input
                    id={`rolo-endereco-${idx}`}
                    type="text"
                    list={listaEnderecoId}
                    value={l.endereco}
                    onChange={(e) => atualizarLinha(idx, "endereco", e.target.value)}
                    placeholder="G33"
                    className="w-full px-2 font-mono text-mono-sm"
                  />
                  <datalist id={listaEnderecoId}>
                    {sugestoes(enderecosExistentes, l.endereco, (s) => s).map((s) => (
                      <option key={s} value={s} />
                    ))}
                  </datalist>
                </div>
                <div className="flex justify-end md:col-span-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    disabled={linhas.length <= 1}
                    onClick={() => removerLinha(idx)}
                    aria-label={`Remover rolo ${idx + 1}`}
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </Button>
                </div>
              </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-gutter-sm border-t border-outline-variant px-gutter-md py-gutter-md sm:px-gutter-lg">
        <Button variant="ghost" onClick={() => dialogRef.current?.close()} disabled={salvando}>
          Cancelar
        </Button>
        <Button variant="primary" onClick={salvar} carregando={salvando}>
          Registrar {linhas.length} {linhas.length === 1 ? "rolo" : "rolos"}
        </Button>
      </div>
    </dialog>
  );
}
