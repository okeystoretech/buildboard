"use client";

import { useEffect, useRef } from "react";
import { Printer, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { type RoloNaTela } from "@/lib/rolos";
import { formatarData, formatarMetros, textoOuTraco } from "@/lib/format";

export function ImpressaoRomaneio({
  notaFiscal,
  rolos,
  aoFechar,
}: {
  notaFiscal: string;
  rolos: readonly RoloNaTela[];
  aoFechar: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const primeiro = rolos[0];

  useEffect(() => {
    const d = dialogRef.current;
    if (d && !d.open) d.showModal();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      onClose={aoFechar}
      aria-labelledby="romaneio-titulo"
      className="m-0 h-full max-h-none w-full max-w-none overflow-y-auto border-0 bg-surface p-4 text-on-surface backdrop:bg-inverse-surface/40 open:flex flex-col print:static print:h-auto print:overflow-visible print:bg-surface-container-lowest print:p-0"
    >
      <div className="nao-imprime mx-auto mb-4 flex w-full max-w-4xl items-center justify-between rounded-md border border-outline-variant bg-surface-container-lowest px-5 py-3">
        <div>
          <h2 id="romaneio-titulo" className="font-headline text-title-md text-on-surface">
            Romaneio de revisão · Nota fiscal <span className="font-mono text-mono-md">{notaFiscal}</span>
          </h2>
          <p className="font-body text-body-sm text-on-surface-variant">
            {rolos.length} {rolos.length === 1 ? "rolo vinculado" : "rolos vinculados"} a esta nota fiscal.
          </p>
        </div>
        <div className="flex items-center gap-gutter-sm">
          <Button variant="primary" size="sm" onClick={() => window.print()}>
            <Printer className="size-4" aria-hidden />
            Imprimir romaneio
          </Button>
          <Button
            variant="icon"
            size="icon"
            onClick={() => dialogRef.current?.close()}
            aria-label="Fechar romaneio"
          >
            <X className="size-[18px]" aria-hidden />
          </Button>
        </div>
      </div>

      <div className="mx-auto w-full max-w-4xl rounded-md border border-outline-variant bg-surface-container-lowest p-6 text-on-surface print:max-w-none print:border-0 print:p-0">
        <header className="border-b-2 border-on-surface pb-3">
          <h1 className="text-center font-headline text-title-md font-bold uppercase tracking-wide">
            Controle de Revisão — Romaneio P12
          </h1>
          <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1 font-body text-body-sm sm:grid-cols-3">
            <div>
              <dt className="text-label-sm uppercase text-on-surface-variant">Nota Fiscal</dt>
              <dd className="font-mono text-mono-sm font-bold">{notaFiscal}</dd>
            </div>
            <div>
              <dt className="text-label-sm uppercase text-on-surface-variant">Fornecedor</dt>
              <dd className="font-semibold">{textoOuTraco(primeiro?.fornecedorNome)}</dd>
            </div>
            <div>
              <dt className="text-label-sm uppercase text-on-surface-variant">Data</dt>
              <dd className="tabular">{formatarData(new Date())}</dd>
            </div>
            <div>
              <dt className="text-label-sm uppercase text-on-surface-variant">Artigo / Descrição</dt>
              <dd className="font-semibold">
                {primeiro ? `${primeiro.artigo} ${primeiro.descricao}`.trim() : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-label-sm uppercase text-on-surface-variant">Composição</dt>
              <dd>{textoOuTraco(primeiro?.composicao)}</dd>
            </div>
            <div>
              <dt className="text-label-sm uppercase text-on-surface-variant">Código no sistema Alpha</dt>
              <dd className="font-mono text-mono-sm">{textoOuTraco(primeiro?.codigoTecidoAlpha)}</dd>
            </div>
          </dl>
        </header>

        <table className="mt-4 w-full border-collapse font-body text-body-sm">
          <caption className="sr-only">Rolos vinculados à nota fiscal {notaFiscal}</caption>
          <thead>
            <tr className="border-b-2 border-on-surface text-left">
              <th scope="col" className="py-2 pr-2">Rolo (CPF)</th>
              <th scope="col" className="py-2 pr-2">Cor</th>
              <th scope="col" className="py-2 pr-2">Lote</th>
              <th scope="col" className="py-2 pr-2 text-right">Largura fornecedor</th>
              <th scope="col" className="py-2 pr-2 text-right">Largura revisão</th>
              <th scope="col" className="py-2 pr-2 text-right">Metragem fornecedor</th>
              <th scope="col" className="py-2 pr-2 text-right">Metragem revisão</th>
              <th scope="col" className="py-2">Avaria e observações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant">
            {rolos.map((r) => (
              <tr key={r.id}>
                <td className="py-2 pr-2 font-mono text-mono-sm font-semibold tabular">{r.cpf}</td>
                <td className="py-2 pr-2">{textoOuTraco(r.corFornecedor)}</td>
                <td className="py-2 pr-2">{textoOuTraco(r.lote)}</td>
                <td className="py-2 pr-2 text-right tabular">{formatarMetros(r.larguraPadraoM)}</td>
                <td className="py-2 pr-2 text-right tabular">
                  {r.larguraRevisaoM !== null ? formatarMetros(r.larguraRevisaoM) : "______"}
                </td>
                <td className="py-2 pr-2 text-right tabular">{formatarMetros(r.metragemFornecedorM)}</td>
                <td className="py-2 pr-2 text-right tabular">
                  {r.metragemRevisaoM !== null ? formatarMetros(r.metragemRevisaoM) : "______"}
                </td>
                <td className="py-2">{r.descricaoAvaria || "__________________"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </dialog>
  );
}
