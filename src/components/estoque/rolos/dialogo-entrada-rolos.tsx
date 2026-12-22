"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Plus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { criarRolosEmLote } from "@/lib/acoes-rolos";
import { sugestoes } from "@/lib/busca";
import { formatarMetros, paraInputData } from "@/lib/format";

type LinhaRolo = {
  corFornecedor: string;
  corAlpha: string;
  metragem: string;
  peso: string;
  endereco: string;
};

const linhaVazia = (corFornecedor = "", corAlpha = "", metragem = ""): LinhaRolo => ({
  corFornecedor,
  corAlpha,
  metragem,
  peso: "",
  endereco: "",
});

function parseNumero(v: string): number | null {
  const limpo = v.trim().replace(",", ".");
  if (limpo === "") return null;
  const n = Number(limpo);
  return Number.isFinite(n) ? n : null;
}

export function DialogoEntradaRolos({
  fornecedores = [],
  proximoCpf,
  enderecosExistentes = [],
  aoFechar,
  aoSalvar,
}: {
  fornecedores?: readonly string[];
  proximoCpf: number;
  enderecosExistentes?: readonly string[];
  aoFechar: () => void;
  aoSalvar: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const listaFornecedoresId = useId();
  const listaEnderecosBaseId = useId();
  const [primeiroCpf, setPrimeiroCpf] = useState<string>(String(proximoCpf));
  const [dataEntrada, setDataEntrada] = useState<string>(paraInputData(new Date()));
  const [notaFiscal, setNotaFiscal] = useState("");
  const [artigo, setArtigo] = useState("");
  const [codigoTecidoAlpha, setCodigoTecidoAlpha] = useState("");
  const [colecao, setColecao] = useState("");
  const [fornecedorNome, setFornecedorNome] = useState("");
  const [composicao, setComposicao] = useState("");
  const [linhas, setLinhas] = useState<LinhaRolo[]>([linhaVazia()]);
  const [salvando, setSalvando] = useState(false);
  const [erros, setErros] = useState<string[]>([]);

  useEffect(() => {
    const d = dialogRef.current;
    if (d && !d.open) d.showModal();
  }, []);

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
      corFornecedor: l.corFornecedor,
      corAlpha: l.corAlpha,
      metragemFornecedorM: parseNumero(l.metragem) ?? 0,
      pesoKg: parseNumero(l.peso),
      endereco: l.endereco,
    }));

    setSalvando(true);
    const r = await criarRolosEmLote({
      primeiroCpf: cpfNum !== null ? Math.trunc(cpfNum) : undefined,
      dataEntrada: dataEntrada ? new Date(`${dataEntrada}T12:00:00Z`) : undefined,
      notaFiscal,
      artigo,
      codigoTecidoAlpha,
      colecao,
      fornecedorNome,
      composicao,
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
            Entrada Manual
          </h2>
          <p className="font-body text-body-sm text-on-surface-variant">
            Novos pedidos entram automaticamente ao concluir a conferência. Use esta tela para lançar rolos manualmente no estoque.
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

        {/* Cabecalho compartilhado — 8 campos na ordem exata */}
        <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-3">
          {/* 1. Numero do CPF */}
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="entrada-cpf" className="font-body text-label-sm text-on-surface-variant">
              Número do CPF *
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

          {/* 2. Data de Entrada */}
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="entrada-data" className="font-body text-label-sm text-on-surface-variant">
              Data de Entrada
            </label>
            <Input
              id="entrada-data"
              type="date"
              value={dataEntrada}
              onChange={(e) => setDataEntrada(e.target.value)}
              className="w-full"
            />
          </div>

          {/* 3. Nota Fiscal */}
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="entrada-nf" className="font-body text-label-sm text-on-surface-variant">
              Nota Fiscal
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

          {/* 4. Artigo */}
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

          {/* 5. Codigo do Tecido no Alpha */}
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="entrada-alpha" className="font-body text-label-sm text-on-surface-variant">
              Código do Tecido no Alpha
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

          {/* 6. Colecao */}
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="entrada-colecao" className="font-body text-label-sm text-on-surface-variant">
              Coleção
            </label>
            <Input
              id="entrada-colecao"
              type="text"
              value={colecao}
              onChange={(e) => setColecao(e.target.value)}
              placeholder="Ex.: Verão 2026"
              className="w-full"
            />
          </div>

          {/* 7. Fornecedor */}
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="entrada-fornecedor" className="font-body text-label-sm text-on-surface-variant">
              Fornecedor
            </label>
            <Input
              id="entrada-fornecedor"
              type="text"
              list={listaFornecedoresId}
              value={fornecedorNome}
              onChange={(e) => setFornecedorNome(e.target.value)}
              placeholder="Ex.: MEGA RAITEX TECIDOS"
              className="w-full"
            />
            <datalist id={listaFornecedoresId}>
              {sugestoes(fornecedores, fornecedorNome, (s) => s).map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </div>

          {/* 8. Composicoes */}
          <div className="flex flex-col gap-gutter-xs sm:col-span-2">
            <label htmlFor="entrada-composicao" className="font-body text-label-sm text-on-surface-variant">
              Composições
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

                  {/* 1. Cor no fornecedor */}
                  <div className="flex flex-col gap-gutter-xs md:col-span-2">
                    <label
                      htmlFor={`rolo-cor-fornecedor-${idx}`}
                      className="font-body text-label-sm text-on-surface-variant"
                    >
                      Cor no fornecedor
                    </label>
                    <Input
                      id={`rolo-cor-fornecedor-${idx}`}
                      type="text"
                      value={l.corFornecedor}
                      onChange={(e) => atualizarLinha(idx, "corFornecedor", e.target.value)}
                      placeholder="Ex.: PRETO"
                      className="w-full"
                    />
                  </div>

                  {/* 2. Cor no sistema */}
                  <div className="flex flex-col gap-gutter-xs md:col-span-2">
                    <label
                      htmlFor={`rolo-cor-alpha-${idx}`}
                      className="font-body text-label-sm text-on-surface-variant"
                    >
                      Cor no sistema
                    </label>
                    <Input
                      id={`rolo-cor-alpha-${idx}`}
                      type="text"
                      value={l.corAlpha}
                      onChange={(e) => atualizarLinha(idx, "corAlpha", e.target.value)}
                      placeholder="Ex.: PRETO 01"
                      className="w-full"
                    />
                  </div>

                  {/* 3. Quantidade */}
                  <div className="flex flex-col gap-gutter-xs md:col-span-2">
                    <label
                      htmlFor={`rolo-metragem-${idx}`}
                      className="font-body text-label-sm text-on-surface-variant"
                    >
                      Quantidade (m) *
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

                  {/* 4. Peso: em branco quando o rolo nao passou pela balanca */}
                  <div className="flex flex-col gap-gutter-xs md:col-span-2">
                    <label
                      htmlFor={`rolo-peso-${idx}`}
                      className="font-body text-label-sm text-on-surface-variant"
                    >
                      Peso (kg)
                    </label>
                    <Input
                      id={`rolo-peso-${idx}`}
                      type="text"
                      inputMode="decimal"
                      value={l.peso}
                      onChange={(e) => atualizarLinha(idx, "peso", e.target.value)}
                      placeholder="18,5"
                      className="w-full tabular"
                    />
                  </div>

                  {/* 5. Endereco */}
                  <div className="flex flex-col gap-gutter-xs md:col-span-2">
                    <label
                      htmlFor={`rolo-endereco-${idx}`}
                      className="font-body text-label-sm text-on-surface-variant"
                    >
                      Endereço
                    </label>
                    <Input
                      id={`rolo-endereco-${idx}`}
                      type="text"
                      list={listaEnderecoId}
                      value={l.endereco}
                      onChange={(e) => atualizarLinha(idx, "endereco", e.target.value)}
                      placeholder="G33"
                      className="w-full font-mono text-mono-sm"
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
