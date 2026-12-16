"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { CirclePlus, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { criarCompra, editarCompra, enviarAmostra } from "@/lib/acoes-compras";
import {
  FRETES,
  MAXIMO_CORES,
  quantidadeTotal,
  totalDoPedido,
  type CompraNaTela,
} from "@/lib/compras";
import { formatarMetros, formatarReais, paraInputData, deInputData } from "@/lib/format";

// Uma cor como o formulario a edita: tudo texto, porque e o que o <input>
// devolve. O numero so se forma na fronteira, em compras.ts — guardar number
// aqui faria "1," virar "1" no meio da digitacao.
type CorNoFormulario = {
  corFornecedor: string;
  corAlpha: string;
  quantidade: string;
  chegou: boolean;
  amostraUrl: string | null;
  amostraAlt: string;
};

const CalFaz = (): CorNoFormulario => ({
  corFornecedor: "",
  corAlpha: "",
  quantidade: "",
  chegou: false,
  amostraUrl: null,
  amostraAlt: "",
});

const numero = (n: number | null) => (n === null ? "" : String(n).replace(".", ","));

function doPedido(c: CompraNaTela | undefined) {
  return {
    artigo: c?.artigo ?? "",
    colecao: c?.colecao ?? "",
    fornecedor: c?.fornecedor ?? "",
    valor: numero(c?.valor ?? null),
    composicao: c?.composicao ?? "",
    gramatura: c?.gramatura ?? "",
    freteModo: c?.freteModo ?? "",
    freteValor: numero(c?.freteValor ?? null),
    formaPagamento: c?.formaPagamento ?? "",
    condicoesPagamento: c?.condicoesPagamento ?? "",
    prazo: c?.prazo ?? "",
    chegadaEm: paraInputData(c?.chegadaEm ?? null),
    pedidoAlpha: c?.pedidoAlpha ?? "",
    notaFiscal: c?.notaFiscal ?? "",
  };
}

export function DialogoCompra({
  compra,
  abrirDeImediato = false,
  aoGravar,
  aoFechar,
}: {
  compra?: CompraNaTela;
  abrirDeImediato?: boolean;
  aoGravar: () => void;
  aoFechar?: () => void;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [aberto, setAberto] = useState(abrirDeImediato);
  const [campos, setCampos] = useState(() => doPedido(compra));
  const [cores, setCores] = useState<CorNoFormulario[]>(() =>
    compra === undefined
      ? [CalFaz()]
      : compra.cores.map((c) => ({
          corFornecedor: c.corFornecedor,
          corAlpha: c.corAlpha,
          quantidade: numero(c.quantidade),
          chegou: c.chegou,
          amostraUrl: c.amostraUrl,
          amostraAlt: c.amostraAlt,
        })),
  );
  const [erros, setErros] = useState<string[]>([]);
  const [gravando, setGravando] = useState(false);
  const [enviando, setEnviando] = useState<number | null>(null);

  // <dialog> nativo, como o resto do sistema: Esc, prisao de foco e inert do
  // fundo vem do navegador.
  useEffect(() => {
    const el = dialogo.current;
    if (!el) return;
    if (aberto && !el.open) el.showModal();
    if (!aberto && el.open) el.close();
  }, [aberto]);

  const fechar = () => {
    setAberto(false);
    setErros([]);
    aoFechar?.();
  };

  const mudar = (campo: keyof typeof campos, valor: string) => setCampos((c) => ({ ...c, [campo]: valor }));

  const mudarCor = (i: number, mudanca: Partial<CorNoFormulario>) =>
    setCores((cs) => cs.map((c, j) => (j === i ? { ...c, ...mudanca } : c)));

  const enviarImagem = async (i: number, arquivo: File) => {
    setEnviando(i);
    const dados = new FormData();
    dados.set("imagem", arquivo);
    const r = await enviarAmostra(dados);
    setEnviando(null);
    if (r.ok) mudarCor(i, { amostraUrl: r.url });
    else setErros([r.erro]);
  };

  const gravar = async () => {
    setGravando(true);
    setErros([]);
    const entrada = {
      ...campos,
      chegadaEm: deInputData(campos.chegadaEm),
      cores: cores.map((c) => ({
        corFornecedor: c.corFornecedor,
        corAlpha: c.corAlpha,
        quantidade: c.quantidade,
        chegou: c.chegou,
        amostraUrl: c.amostraUrl,
        amostraAlt: c.amostraAlt,
      })),
    };
    const r = compra === undefined ? await criarCompra(entrada) : await editarCompra(compra.id, entrada);
    setGravando(false);
    if (!r.ok) {
      setErros(r.erros);
      return;
    }
    if (compra === undefined) {
      setCampos(doPedido(undefined));
      setCores([CalFaz()]);
    }
    setAberto(false);
    aoGravar();
  };

  // O total que a folha mostra embaixo, como na planilha. Derivado do que esta
  // digitado agora, nao do que foi gravado: quem confere o pedido precisa ver
  // a conta fechar antes de salvar.
  const comoNumero = (t: string) => {
    const n = Number(t.replace(/\./g, "").replace(",", "."));
    return t.trim() === "" || Number.isNaN(n) ? null : n;
  };
  const coresEmNumero = cores.map((c) => ({ quantidade: comoNumero(c.quantidade) }));
  const total = totalDoPedido({
    valor: comoNumero(campos.valor),
    freteModo: campos.freteModo === "" ? null : campos.freteModo,
    freteValor: comoNumero(campos.freteValor),
    cores: coresEmNumero,
  });

  const titulo = compra === undefined ? "Novo pedido" : `Pedido · ${compra.artigo}`;

  return (
    <>
      {abrirDeImediato ? null : (
        <Button onClick={() => setAberto(true)}>
          <Plus className="size-[18px]" aria-hidden />
          Novo pedido
        </Button>
      )}

      <dialog
        ref={dialogo}
        onClose={fechar}
        aria-labelledby="dialogo-compra-titulo"
        className="m-auto w-[min(60rem,92vw)] max-h-[90vh] bg-surface-container-lowest text-on-surface rounded-md p-0 backdrop:bg-inverse-surface/40 open:flex flex-col"
      >
        <div className="flex items-center justify-between gap-gutter-md border-b border-outline-variant px-gutter-lg py-gutter-md">
          <h2 id="dialogo-compra-titulo" className="font-headline text-headline-md">
            {titulo}
          </h2>
          <Button variant="icon" size="icon" onClick={fechar} aria-label="Fechar">
            <X className="size-[18px]" aria-hidden />
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto px-gutter-lg py-gutter-md flex flex-col gap-gutter-lg">
          {erros.length === 0 ? null : (
            <ul role="alert" className="flex flex-col gap-gutter-xs rounded-sm bg-error-container text-on-error-container px-gutter-md py-gutter-sm font-body text-body-md">
              {erros.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          )}

          {/* O artigo, como no alto da planilha. */}
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
            <Field label="Artigo" obrigatorio>
              {(props) => (
                <Input {...props} value={campos.artigo} onChange={(e) => mudar("artigo", e.target.value)} />
              )}
            </Field>
            <Field label="Coleção">
              {(props) => (
                <Input {...props} value={campos.colecao} onChange={(e) => mudar("colecao", e.target.value)} />
              )}
            </Field>
            <Field label="Fornecedor" obrigatorio>
              {(props) => (
                <Input {...props} value={campos.fornecedor} onChange={(e) => mudar("fornecedor", e.target.value)} />
              )}
            </Field>
            <Field label="Valor" ajuda="Por unidade do artigo, em reais.">
              {(props) => (
                <Input {...props} inputMode="decimal" value={campos.valor} onChange={(e) => mudar("valor", e.target.value)} />
              )}
            </Field>
            <Field label="Composição">
              {(props) => (
                <Input {...props} value={campos.composicao} onChange={(e) => mudar("composicao", e.target.value)} />
              )}
            </Field>
            <Field label="Gramatura">
              {(props) => (
                <Input {...props} value={campos.gramatura} onChange={(e) => mudar("gramatura", e.target.value)} />
              )}
            </Field>
          </section>

          {/* As cores. Na planilha sao seis vagas fixas; aqui a lista cresce. */}
          <section className="flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between gap-gutter-md">
              <h3 className="font-headline text-title-md">Cores</h3>
              <Button
                variant="secondary"
                size="sm"
                disabled={cores.length >= MAXIMO_CORES}
                onClick={() => setCores((cs) => [...cs, CalFaz()])}
              >
                <CirclePlus className="size-[18px]" aria-hidden />
                Adicionar cor
              </Button>
            </div>

            <ul className="flex flex-col gap-gutter-sm">
              {cores.map((cor, i) => (
                <li
                  key={i}
                  className="grid grid-cols-1 lg:grid-cols-[6rem_1fr_1fr_8rem_auto_auto] gap-gutter-sm items-end border border-outline-variant rounded-sm p-gutter-sm"
                >
                  {/* Fora do Field de proposito: nao e input rotulado, e um
                      seletor de arquivo que vira previa. O <label> em volta do
                      input ja da o nome acessivel, e o Field so acrescentaria
                      um segundo rotulo para o mesmo controle. */}
                  {cor.amostraUrl === null ? (
                    <label className="flex items-center justify-center h-20 rounded-sm border border-dashed border-outline-variant cursor-pointer font-body text-label-sm text-on-surface-variant">
                      {enviando === i ? "Enviando…" : `Amostra ${i + 1}`}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="sr-only"
                        onChange={(e) => {
                          const a = e.target.files?.[0];
                          if (a) void enviarImagem(i, a);
                          // Sem isto, escolher o mesmo arquivo de novo depois
                          // de tirar a amostra nao dispara change nenhum.
                          e.target.value = "";
                        }}
                      />
                    </label>
                  ) : (
                    <span className="relative block h-20">
                      <Image
                        src={cor.amostraUrl}
                        alt={cor.amostraAlt === "" ? `Amostra da cor ${i + 1}` : cor.amostraAlt}
                        fill
                        sizes="6rem"
                        className="object-cover rounded-sm"
                      />
                      <Button
                        variant="icon"
                        size="icon"
                        onClick={() => mudarCor(i, { amostraUrl: null })}
                        aria-label={`Tirar a amostra da cor ${i + 1}`}
                        className="absolute right-0 top-0 w-7 h-7"
                      >
                        <X className="size-[14px]" aria-hidden />
                      </Button>
                    </span>
                  )}

                  <Field label="Cor do fornecedor" obrigatorio>
                    {(props) => (
                      <Input {...props}
                        value={cor.corFornecedor}
                        onChange={(e) => mudarCor(i, { corFornecedor: e.target.value })}
                      />
                    )}
                  </Field>
                  <Field label="Cor no Alpha">
                    {(props) => (
                      <Input {...props} value={cor.corAlpha} onChange={(e) => mudarCor(i, { corAlpha: e.target.value })} />
                    )}
                  </Field>
                  <Field label="Quantidade (m)">
                    {(props) => (
                      <Input {...props}
                        inputMode="decimal"
                        value={cor.quantidade}
                        onChange={(e) => mudarCor(i, { quantidade: e.target.value })}
                      />
                    )}
                  </Field>

                  <label className="flex items-center gap-gutter-xs min-h-touch font-body text-label-lg">
                    <input
                      type="checkbox"
                      checked={cor.chegou}
                      onChange={(e) => mudarCor(i, { chegou: e.target.checked })}
                      className="size-5"
                    />
                    Chegou
                  </label>

                  <Button
                    variant="icon"
                    size="icon"
                    // A ultima nao se tira: pedido sem cor nenhuma o servidor
                    // recusa, e e melhor o botao nao existir do que a recusa
                    // chegar depois de preencher tudo.
                    disabled={cores.length === 1}
                    onClick={() => setCores((cs) => cs.filter((_, j) => j !== i))}
                    aria-label={`Tirar a cor ${i + 1}`}
                  >
                    <X className="size-[16px]" aria-hidden />
                  </Button>
                </li>
              ))}
            </ul>

            <p className="font-body text-body-md text-on-surface-variant">
              Quantidade total: <strong>{formatarMetros(quantidadeTotal(coresEmNumero))}</strong> · Valor total do pedido:{" "}
              <strong>{formatarReais(total)}</strong>
            </p>
          </section>

          {/* A negociacao, como na faixa de baixo da planilha. */}
          <section className="flex flex-col gap-gutter-sm">
            <h3 className="font-headline text-title-md">Negociações</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
              <Field label="Frete" ajuda={FRETES.find((f) => f.id === campos.freteModo)?.ajuda}>
                {(props) => (
                  <Select {...props} value={campos.freteModo} onChange={(e) => mudar("freteModo", e.target.value)}>
                    <option value="">A negociar</option>
                    {FRETES.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.nome}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <Field label="Valor do frete">
                {(props) => (
                  <Input {...props}
                    inputMode="decimal"
                    value={campos.freteValor}
                    onChange={(e) => mudar("freteValor", e.target.value)}
                  />
                )}
              </Field>
              <Field label="Prazo">
                {(props) => (
                  <Input {...props} value={campos.prazo} onChange={(e) => mudar("prazo", e.target.value)} />
                )}
              </Field>
              <Field label="Forma de pagamento">
                {(props) => (
                  <Input {...props} value={campos.formaPagamento} onChange={(e) => mudar("formaPagamento", e.target.value)} />
                )}
              </Field>
              <Field label="Condições de pagamento" className="sm:col-span-2">
                {(props) => (
                  <Textarea {...props}
                    value={campos.condicoesPagamento}
                    onChange={(e) => mudar("condicoesPagamento", e.target.value)}
                  />
                )}
              </Field>
              <Field label="Data de chegada">
                {(props) => (
                  <Input {...props} type="date" value={campos.chegadaEm} onChange={(e) => mudar("chegadaEm", e.target.value)} />
                )}
              </Field>
              <Field label="Nº do pedido no Alpha">
                {(props) => (
                  <Input {...props} value={campos.pedidoAlpha} onChange={(e) => mudar("pedidoAlpha", e.target.value)} />
                )}
              </Field>
              <Field label="Nota fiscal">
                {(props) => (
                  <Input {...props} value={campos.notaFiscal} onChange={(e) => mudar("notaFiscal", e.target.value)} />
                )}
              </Field>
            </div>
          </section>
        </div>

        <div className="flex items-center justify-end gap-gutter-sm border-t border-outline-variant px-gutter-lg py-gutter-md">
          <Button variant="secondary" onClick={fechar}>
            Cancelar
          </Button>
          <Button onClick={gravar} carregando={gravando}>
            Salvar
          </Button>
        </div>
      </dialog>
    </>
  );
}
