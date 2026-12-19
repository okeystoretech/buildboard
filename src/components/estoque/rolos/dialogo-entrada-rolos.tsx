"use client";

import { useState } from "react";
import { Plus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { criarRolosEmLote } from "@/lib/acoes-estoque";
import type { ResumoCompraParaEntrada } from "@/lib/estoque";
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
      aoFechar();
    } else {
      setErros(r.erros);
    }
  };

  const cpfBasePreview = Math.max(1, Math.trunc(parseNumero(primeiroCpf) ?? proximoCpf));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Entrada de rolos em lote"
      className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/40 p-4"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col rounded-xl border border-outline-variant bg-surface-container-lowest shadow-xl">
        <div className="flex items-center justify-between border-b border-outline-variant px-6 py-4">
          <div>
            <h2 className="font-display text-headline-md text-on-surface">Entrada de rolos em lote</h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Puxe de um pedido de compras ou lance manualmente. Cada rolo recebe um CPF sequencial único.
            </p>
          </div>
          <Button variant="icon" size="icon" onClick={aoFechar} aria-label="Fechar">
            <X className="size-5" aria-hidden />
          </Button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {erros.length > 0 ? (
            <div
              role="alert"
              className="rounded-lg border border-error bg-error-container px-4 py-3 font-body text-body-sm text-on-error-container"
            >
              {erros.join(" · ")}
            </div>
          ) : null}

          {/* Vinculo opcional com /compras */}
          <div className="rounded-lg border border-outline-variant bg-surface-container-low p-4">
            <label htmlFor="entrada-compra" className="block font-body text-label-sm text-on-surface">
              Vincular a pedido de compras (opcional)
            </label>
            <select
              id="entrada-compra"
              value={compraId}
              onChange={(e) => selecionarCompra(e.target.value)}
              className="mt-1.5 w-full min-h-touch rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-2 font-body text-body-md text-on-surface"
            >
              <option value="">Entrada avulsa (sem pedido vinculado)</option>
              {compras.map((c) => (
                <option key={c.id} value={c.id}>
                  {formatarNumeroCompra(c.numero)} — {c.artigo} ({c.fornecedor})
                  {c.notaFiscal ? ` · NF ${c.notaFiscal}` : ""}
                  {c.valor !== null ? ` · ${formatarReais(c.valor)}/m` : ""}
                </option>
              ))}
            </select>
            {compraSelecionada && compraSelecionada.cores.length > 0 ? (
              <div className="mt-2 flex flex-wrap items-center gap-2">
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
                    className="rounded-full border border-outline-variant bg-surface-container-lowest px-2.5 py-1 font-body text-label-sm text-on-surface hover:bg-surface-container"
                  >
                    + {cor.corFornecedor}
                    {cor.corAlpha ? ` (${cor.corAlpha})` : ""}
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          {/* Cabecalho compartilhado da NF / Lote */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="entrada-cpf" className="block font-body text-label-sm text-on-surface">
                Primeiro CPF *
              </label>
              <input
                id="entrada-cpf"
                type="number"
                min={1}
                value={primeiroCpf}
                onChange={(e) => setPrimeiroCpf(e.target.value)}
                className="mt-1 w-full min-h-touch rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-2 font-mono text-body-md text-on-surface tabular"
              />
            </div>
            <div>
              <label htmlFor="entrada-data" className="block font-body text-label-sm text-on-surface">
                Data de entrada
              </label>
              <input
                id="entrada-data"
                type="date"
                value={dataEntrada}
                onChange={(e) => setDataEntrada(e.target.value)}
                className="mt-1 w-full min-h-touch rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-2 font-body text-body-md text-on-surface"
              />
            </div>
            <div>
              <label htmlFor="entrada-nf" className="block font-body text-label-sm text-on-surface">
                Nota fiscal
              </label>
              <input
                id="entrada-nf"
                type="text"
                value={notaFiscal}
                onChange={(e) => setNotaFiscal(e.target.value)}
                placeholder="Ex.: 218172"
                className="mt-1 w-full min-h-touch rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-2 font-mono text-body-md text-on-surface"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="entrada-fornecedor" className="block font-body text-label-sm text-on-surface">
                Fornecedor
              </label>
              <input
                id="entrada-fornecedor"
                type="text"
                value={fornecedorNome}
                onChange={(e) => setFornecedorNome(e.target.value)}
                placeholder="Ex.: MEGA RAITEX TECIDOS"
                className="mt-1 w-full min-h-touch rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-2 font-body text-body-md text-on-surface"
              />
            </div>
            <div>
              <label htmlFor="entrada-preco" className="block font-body text-label-sm text-on-surface">
                Preço unitário (R$/m)
              </label>
              <input
                id="entrada-preco"
                type="text"
                inputMode="decimal"
                value={precoUnitario}
                onChange={(e) => setPrecoUnitario(e.target.value)}
                placeholder="Ex.: 24,90"
                className="mt-1 w-full min-h-touch rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-2 font-body text-body-md text-on-surface tabular"
              />
            </div>

            <div>
              <label htmlFor="entrada-artigo" className="block font-body text-label-sm text-on-surface">
                Artigo *
              </label>
              <input
                id="entrada-artigo"
                type="text"
                value={artigo}
                onChange={(e) => setArtigo(e.target.value)}
                placeholder="Ex.: ALFAIATARIA"
                className="mt-1 w-full min-h-touch rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-2 font-body text-body-md text-on-surface"
              />
            </div>
            <div>
              <label htmlFor="entrada-descricao" className="block font-body text-label-sm text-on-surface">
                Descrição do tecido
              </label>
              <input
                id="entrada-descricao"
                type="text"
                value={descricao}
                onChange={(e) => setDescricao(e.target.value)}
                placeholder="Ex.: LONDON LOV"
                className="mt-1 w-full min-h-touch rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-2 font-body text-body-md text-on-surface"
              />
            </div>
            <div>
              <label htmlFor="entrada-alpha" className="block font-body text-label-sm text-on-surface">
                Cód. tecido Alpha
              </label>
              <input
                id="entrada-alpha"
                type="text"
                value={codigoTecidoAlpha}
                onChange={(e) => setCodigoTecidoAlpha(e.target.value)}
                placeholder="Ex.: 2040"
                className="mt-1 w-full min-h-touch rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-2 font-mono text-body-md text-on-surface"
              />
            </div>

            <div className="sm:col-span-3">
              <label htmlFor="entrada-composicao" className="block font-body text-label-sm text-on-surface">
                Composição
              </label>
              <input
                id="entrada-composicao"
                type="text"
                value={composicao}
                onChange={(e) => setComposicao(e.target.value)}
                placeholder="Ex.: 97% POLIÉSTER 3% ELASTANO"
                className="mt-1 w-full min-h-touch rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-2 font-body text-body-md text-on-surface"
              />
            </div>
          </div>

          {/* Lista de rolos */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-title-md text-on-surface">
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
                  className="grid grid-cols-2 items-end gap-2 rounded-lg border border-outline-variant bg-surface-container-low p-3 sm:grid-cols-12"
                >
                  <div className="col-span-2 sm:col-span-1">
                    <span className="block font-body text-label-sm text-on-surface-variant">CPF</span>
                    <span className="inline-flex min-h-touch items-center font-mono text-label-lg text-primary tabular">
                      {cpfBasePreview + idx}
                    </span>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-body text-label-sm text-on-surface-variant">
                      Metragem (m) *
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={l.metragem}
                      onChange={(e) => atualizarLinha(idx, "metragem", e.target.value)}
                      placeholder="51,00"
                      className="mt-0.5 w-full min-h-touch rounded-md border border-outline-variant bg-surface-container-lowest px-2.5 py-1.5 font-body text-body-sm text-on-surface tabular"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-body text-label-sm text-on-surface-variant">
                      Largura (m)
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={l.largura}
                      onChange={(e) => atualizarLinha(idx, "largura", e.target.value)}
                      placeholder="1,50"
                      className="mt-0.5 w-full min-h-touch rounded-md border border-outline-variant bg-surface-container-lowest px-2.5 py-1.5 font-body text-body-sm text-on-surface tabular"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block font-body text-label-sm text-on-surface-variant">
                      Cor
                    </label>
                    <input
                      type="text"
                      value={l.corFornecedor}
                      onChange={(e) => atualizarLinha(idx, "corFornecedor", e.target.value)}
                      placeholder="Ex.: PRETO"
                      className="mt-0.5 w-full min-h-touch rounded-md border border-outline-variant bg-surface-container-lowest px-2.5 py-1.5 font-body text-body-sm text-on-surface"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-body text-label-sm text-on-surface-variant">
                      Lote
                    </label>
                    <input
                      type="text"
                      value={l.lote}
                      onChange={(e) => atualizarLinha(idx, "lote", e.target.value)}
                      placeholder="1"
                      className="mt-0.5 w-full min-h-touch rounded-md border border-outline-variant bg-surface-container-lowest px-2.5 py-1.5 font-body text-body-sm text-on-surface"
                    />
                  </div>
                  <div className="sm:col-span-1">
                    <label className="block font-body text-label-sm text-on-surface-variant">
                      End.
                    </label>
                    <input
                      type="text"
                      value={l.endereco}
                      onChange={(e) => atualizarLinha(idx, "endereco", e.target.value)}
                      placeholder="G33"
                      className="mt-0.5 w-full min-h-touch rounded-md border border-outline-variant bg-surface-container-lowest px-2 py-1.5 font-mono text-body-sm text-on-surface"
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

        <div className="flex items-center justify-end gap-3 border-t border-outline-variant px-6 py-4">
          <Button variant="secondary" onClick={aoFechar} disabled={salvando}>
            Cancelar
          </Button>
          <Button variant="primary" onClick={salvar} carregando={salvando}>
            Registrar {linhas.length} {linhas.length === 1 ? "rolo" : "rolos"}
          </Button>
        </div>
      </div>
    </div>
  );
}
