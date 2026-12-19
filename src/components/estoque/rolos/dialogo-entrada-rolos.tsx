"use client";

import { useEffect, useRef, useState } from "react";
import { Plus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { criarRolosEmLote } from "@/lib/acoes-rolos";
import type { ResumoCompraParaEntrada } from "@/lib/rolos";
import { formatarNumeroCompra } from "@/lib/compras";
import { formatarReais, paraInputData } from "@/lib/format";

type LinhaRolo = {
  metragem: string;
  largura: string;
  corFornecedor: string;
  corAlpha: string;
  lote: string;
  numeroRoloFornecedor: string;
  endereco: string;
};

const linhaVazia = (corFornecedor = "", corAlpha = ""): LinhaRolo => ({
  metragem: "",
  largura: "",
  corFornecedor,
  corAlpha,
  lote: "",
  numeroRoloFornecedor: "",
  endereco: "",
});

function parseNumero(v: string): number | null {
  const limpo = v.trim().replace(",", ".");
  if (limpo === "") return null;
  const n = Number(limpo);
  return Number.isFinite(n) ? n : null;
}

export function DialogoEntradaRolos({
  compras,
  proximoCpf,
  aoFechar,
  aoSalvar,
}: {
  compras: readonly ResumoCompraParaEntrada[];
  proximoCpf: number;
  aoFechar: () => void;
  aoSalvar: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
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
    if (!c) return;
    setFornecedorNome(c.fornecedor);
    setArtigo(c.artigo);
    setComposicao(c.composicoes.join(" / "));
    setNotaFiscal(c.notaFiscal);
    setNotaFiscalUrl(c.notaFiscalUrl);
    setCodigoTecidoAlpha(c.codigoSistema);
    setPrecoUnitario(c.valor !== null ? String(c.valor).replace(".", ",") : "");
    if (c.cores.length > 0) {
      const primeira = c.cores[0];
      setLinhas([linhaVazia(primeira.corFornecedor, primeira.corAlpha)]);
    }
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

  return (
    <dialog
      ref={dialogRef}
      onClose={aoFechar}
      aria-labelledby="entrada-titulo"
      className="m-auto w-[min(56rem,92vw)] max-h-[90vh] rounded-md border border-outline-variant bg-surface-container-lowest text-on-surface p-0 backdrop:bg-inverse-surface/40 open:flex flex-col"
    >
      <div className="flex items-center justify-between gap-gutter-md border-b border-outline-variant px-gutter-lg py-gutter-md">
        <div>
          <h2 id="entrada-titulo" className="font-headline text-headline-md text-on-surface">
            Entrada de rolos em lote
          </h2>
          <p className="font-body text-body-sm text-on-surface-variant">
            Puxe de um pedido de compras ou lance manualmente. Cada rolo recebe um CPF sequencial único.
          </p>
        </div>
        <Button variant="icon" size="icon" onClick={() => dialogRef.current?.close()} aria-label="Fechar">
          <X className="size-[18px]" aria-hidden />
        </Button>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto px-gutter-lg py-gutter-md">
        {erros.length > 0 ? (
          <div
            role="alert"
            className="rounded-md border border-error bg-error-container px-4 py-3 font-body text-body-sm text-on-error-container"
          >
            {erros.join(" · ")}
          </div>
        ) : null}

        {/* Vinculo opcional com /compras */}
        <div className="flex flex-col gap-gutter-xs rounded-md border border-outline-variant bg-surface-container-low p-4">
          <label htmlFor="entrada-compra" className="font-body text-label-sm text-on-surface-variant">
            Vincular a pedido de compras (opcional)
          </label>
          <Select
            id="entrada-compra"
            value={compraId}
            onChange={(e) => selecionarCompra(e.target.value)}
            className="w-full"
          >
            <option value="">Entrada avulsa (sem pedido vinculado)</option>
            {compras.map((c) => (
              <option key={c.id} value={c.id}>
                {formatarNumeroCompra(c.numero)} — {c.artigo} ({c.fornecedor})
                {c.notaFiscal ? ` · Nota fiscal ${c.notaFiscal}` : ""}
                {c.valor !== null ? ` · ${formatarReais(c.valor)}/m` : ""}
              </option>
            ))}
          </Select>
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
                      linhaVazia(cor.corFornecedor, cor.corAlpha),
                    ])
                  }
                  className="rounded-sm border border-outline-variant bg-surface-container-lowest px-2.5 py-1 font-body text-label-sm text-on-surface hover:bg-surface-container"
                >
                  + {cor.corFornecedor}
                  {cor.corAlpha ? ` (${cor.corAlpha})` : ""}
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
          <div className="flex items-center justify-between">
            <h3 className="font-headline text-title-md text-on-surface">
              Rolos recebidos ({linhas.length})
            </h3>
            <Button variant="secondary" size="sm" onClick={adicionarLinha}>
              <Plus className="size-4" aria-hidden />
              Adicionar rolo
            </Button>
          </div>

          <div className="space-y-2">
            {linhas.map((l, idx) => (
              <div
                key={idx}
                className="grid grid-cols-2 items-end gap-2 rounded-md border border-outline-variant bg-surface-container-low p-3 sm:grid-cols-12"
              >
                <div className="col-span-2 sm:col-span-1">
                  <span className="block font-body text-label-sm text-on-surface-variant">CPF</span>
                  <span className="inline-flex min-h-touch items-center font-mono text-mono-sm font-semibold text-primary tabular">
                    {cpfBasePreview + idx}
                  </span>
                </div>
                <div className="flex flex-col gap-gutter-xs sm:col-span-2">
                  <label className="font-body text-label-sm text-on-surface-variant">
                    Metragem (metros) *
                  </label>
                  <Input
                    type="text"
                    inputMode="decimal"
                    value={l.metragem}
                    onChange={(e) => atualizarLinha(idx, "metragem", e.target.value)}
                    placeholder="51,00"
                    className="w-full tabular"
                  />
                </div>
                <div className="flex flex-col gap-gutter-xs sm:col-span-2">
                  <label className="font-body text-label-sm text-on-surface-variant">
                    Largura (metros)
                  </label>
                  <Input
                    type="text"
                    inputMode="decimal"
                    value={l.largura}
                    onChange={(e) => atualizarLinha(idx, "largura", e.target.value)}
                    placeholder="1,50"
                    className="w-full tabular"
                  />
                </div>
                <div className="flex flex-col gap-gutter-xs sm:col-span-3">
                  <label className="font-body text-label-sm text-on-surface-variant">
                    Cor
                  </label>
                  <Input
                    type="text"
                    value={l.corFornecedor}
                    onChange={(e) => atualizarLinha(idx, "corFornecedor", e.target.value)}
                    placeholder="Ex.: PRETO"
                    className="w-full"
                  />
                </div>
                <div className="flex flex-col gap-gutter-xs sm:col-span-2">
                  <label className="font-body text-label-sm text-on-surface-variant">
                    Lote
                  </label>
                  <Input
                    type="text"
                    value={l.lote}
                    onChange={(e) => atualizarLinha(idx, "lote", e.target.value)}
                    placeholder="1"
                    className="w-full"
                  />
                </div>
                <div className="flex flex-col gap-gutter-xs sm:col-span-1">
                  <label className="font-body text-label-sm text-on-surface-variant">
                    Endereço
                  </label>
                  <Input
                    type="text"
                    value={l.endereco}
                    onChange={(e) => atualizarLinha(idx, "endereco", e.target.value)}
                    placeholder="G33"
                    className="w-full px-2 font-mono text-mono-sm"
                  />
                </div>
                <div className="flex justify-end sm:col-span-1">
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
            ))}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-end gap-gutter-sm border-t border-outline-variant px-gutter-lg py-gutter-md">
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
