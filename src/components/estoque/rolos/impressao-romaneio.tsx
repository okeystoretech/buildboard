"use client";

import { useEffect, useRef } from "react";
import { Printer, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { saldoDoRolo, type RoloNaTela } from "@/lib/rolos";
import { formatarData, formatarMetros, textoOuTraco } from "@/lib/format";

export function ImpressaoRomaneio({
  tituloReferencia,
  notaFiscal,
  rolos,
  aoFechar,
}: {
  tituloReferencia?: string;
  notaFiscal?: string;
  rolos: readonly RoloNaTela[];
  aoFechar: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const primeiro = rolos[0];

  const referencia =
    tituloReferencia?.trim() ||
    (notaFiscal?.trim() ? `NF ${notaFiscal.trim()}` : "Romaneio");
  const nfExibida = notaFiscal?.trim() || primeiro?.notaFiscal || "";
  const romaneioUnico = Array.from(
    new Set(rolos.map((r) => r.romaneio.trim()).filter((v) => v !== "")),
  );
  const totalMetrosSaldo = rolos.reduce((acc, r) => acc + Math.max(0, saldoDoRolo(r)), 0);

  useEffect(() => {
    const d = dialogRef.current;
    if (d && !d.open) d.showModal();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      onClose={aoFechar}
      aria-labelledby="romaneio-titulo"
      className="m-0 h-full max-h-none w-full max-w-none overflow-y-auto border-0 bg-surface p-gutter-sm text-on-surface backdrop:bg-inverse-surface/40 open:flex flex-col sm:p-4 print:static print:h-auto print:overflow-visible print:bg-surface-container-lowest print:p-0"
    >
      <div className="nao-imprime mx-auto mb-4 flex w-full max-w-4xl flex-col gap-gutter-sm rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-md sm:flex-row sm:items-center sm:justify-between sm:gap-gutter-md sm:px-5 sm:py-3">
        <div className="min-w-0">
          <h2 id="romaneio-titulo" className="font-headline text-title-md text-on-surface">
            Romaneio de estoque · <span className="font-mono text-mono-sm">{referencia}</span>
          </h2>
          <p className="font-body text-body-sm text-on-surface-variant">
            {rolos.length} {rolos.length === 1 ? "rolo vinculado" : "rolos vinculados"} · Saldo total{" "}
            <span className="tabular font-medium text-on-surface">{formatarMetros(totalMetrosSaldo)}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-gutter-sm sm:shrink-0">
          <Button variant="primary" size="sm" onClick={() => window.print()} className="flex-1 sm:flex-initial">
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

      <div className="mx-auto w-full max-w-4xl rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-md text-on-surface sm:p-6 print:max-w-none print:border-0 print:p-0">
        <header className="border-b-2 border-on-surface pb-3">
          <h1 className="text-center font-headline text-title-md font-bold uppercase tracking-wide">
            Romaneio de Estoque — P12
          </h1>
          <dl className="mt-3 grid grid-cols-2 gap-x-gutter-md gap-y-2 font-body text-body-sm sm:grid-cols-3 sm:gap-x-6 print:grid-cols-3">
            <div className="min-w-0">
              <dt className="text-label-sm uppercase text-on-surface-variant">Referência</dt>
              <dd className="break-words font-mono text-mono-sm font-bold">{referencia}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-label-sm uppercase text-on-surface-variant">Nota Fiscal</dt>
              <dd className="break-words font-mono text-mono-sm font-semibold">{textoOuTraco(nfExibida)}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-label-sm uppercase text-on-surface-variant">Data de emissão</dt>
              <dd className="tabular">{formatarData(new Date())}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-label-sm uppercase text-on-surface-variant">Fornecedor</dt>
              <dd className="break-words font-semibold">{textoOuTraco(primeiro?.fornecedorNome)}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-label-sm uppercase text-on-surface-variant">Romaneio(s)</dt>
              <dd className="break-words font-mono text-mono-sm">
                {romaneioUnico.length > 0 ? romaneioUnico.join(", ") : "—"}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-label-sm uppercase text-on-surface-variant">Código no sistema Alpha</dt>
              <dd className="break-words font-mono text-mono-sm">{textoOuTraco(primeiro?.codigoTecidoAlpha)}</dd>
            </div>
          </dl>
        </header>

        <div className="mt-4 overflow-x-auto print:overflow-visible">
          <table className="w-full min-w-[38rem] border-collapse font-body text-body-sm print:min-w-0">
            <caption className="sr-only">Rolos vinculados a {referencia}</caption>
            <thead>
              <tr className="border-b-2 border-on-surface text-left">
                <th scope="col" className="whitespace-nowrap py-2 pr-2">Rolo (CPF)</th>
                <th scope="col" className="py-2 pr-2">Artigo / Cor</th>
                <th scope="col" className="whitespace-nowrap py-2 pr-2">Romaneio</th>
                <th scope="col" className="whitespace-nowrap py-2 pr-2">Endereço</th>
                <th scope="col" className="whitespace-nowrap py-2 pr-2">Setor</th>
                <th scope="col" className="whitespace-nowrap py-2 pr-2 text-right">Entrada (m)</th>
                <th scope="col" className="whitespace-nowrap py-2 text-right">Saldo (m)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {rolos.map((r) => {
                const cor = [r.corAlpha, r.corFornecedor]
                  .map((v) => v.trim())
                  .filter((v, idx, arr) => v !== "" && arr.indexOf(v) === idx)
                  .join(" / ");
                return (
                  <tr key={r.id}>
                    <td className="whitespace-nowrap py-2 pr-2 font-mono text-mono-sm font-semibold tabular">{r.cpf}</td>
                    <td className="py-2 pr-2">
                      <span className="block font-medium text-on-surface">{r.artigo}</span>
                      <span className="block text-label-sm text-on-surface-variant">
                        {textoOuTraco(cor)}
                        {r.lote ? ` · Lote ${r.lote}` : ""}
                      </span>
                    </td>
                    <td className="whitespace-nowrap py-2 pr-2 font-mono text-mono-sm">{textoOuTraco(r.romaneio)}</td>
                    <td className="whitespace-nowrap py-2 pr-2 font-mono text-mono-sm font-medium">{textoOuTraco(r.endereco)}</td>
                    <td className="whitespace-nowrap py-2 pr-2">{textoOuTraco(r.setorRotulo)}</td>
                    <td className="whitespace-nowrap py-2 pr-2 text-right tabular">{formatarMetros(r.metragemFornecedorM)}</td>
                    <td className="whitespace-nowrap py-2 text-right font-semibold tabular">{formatarMetros(saldoDoRolo(r))}</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-on-surface font-semibold">
                <td colSpan={6} className="py-2 pr-2 text-right">
                  Total em saldo ({rolos.length} {rolos.length === 1 ? "rolo" : "rolos"})
                </td>
                <td className="whitespace-nowrap py-2 text-right tabular">{formatarMetros(totalMetrosSaldo)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </dialog>
  );
}
