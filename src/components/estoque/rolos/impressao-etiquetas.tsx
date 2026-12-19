"use client";

import { useEffect, useRef } from "react";
import { Printer, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { saldoDoRolo, type RoloNaTela } from "@/lib/rolos";
import { formatarData, formatarMetros, textoOuTraco } from "@/lib/format";

export function ImpressaoEtiquetas({
  rolos,
  aoFechar,
}: {
  rolos: readonly RoloNaTela[];
  aoFechar: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = dialogRef.current;
    if (d && !d.open) d.showModal();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      onClose={aoFechar}
      aria-labelledby="etiquetas-titulo"
      className="m-0 h-full max-h-none w-full max-w-none overflow-y-auto border-0 bg-surface p-4 text-on-surface backdrop:bg-inverse-surface/40 open:flex flex-col print:static print:h-auto print:overflow-visible print:bg-surface-container-lowest print:p-0"
    >
      <div className="nao-imprime mx-auto mb-4 flex w-full max-w-5xl items-center justify-between rounded-md border border-outline-variant bg-surface-container-lowest px-5 py-3">
        <div>
          <h2 id="etiquetas-titulo" className="font-headline text-title-md text-on-surface">
            Etiquetas para impressão ({rolos.length})
          </h2>
          <p className="font-body text-body-sm text-on-surface-variant">
            Layout otimizado para folha A4.
          </p>
        </div>
        <div className="flex items-center gap-gutter-sm">
          <Button variant="primary" size="sm" onClick={() => window.print()}>
            <Printer className="size-4" aria-hidden />
            Imprimir
          </Button>
          <Button
            variant="icon"
            size="icon"
            onClick={() => dialogRef.current?.close()}
            aria-label="Fechar visualização"
          >
            <X className="size-[18px]" aria-hidden />
          </Button>
        </div>
      </div>

      <div className="mx-auto grid w-full max-w-5xl grid-cols-1 gap-3 sm:grid-cols-2 print:max-w-none print:grid-cols-2 print:gap-2">
        {rolos.map((r) => (
          <article
            key={r.id}
            className="break-inside-avoid rounded-md border-2 border-on-surface bg-surface-container-lowest p-4 text-on-surface print:rounded-none"
          >
            <div className="flex items-baseline justify-between border-b border-on-surface pb-2">
              <div>
                <span className="block font-body text-label-sm font-semibold uppercase tracking-wider text-on-surface-variant">
                  CPF do Rolo
                </span>
                <span className="font-mono text-headline-lg font-bold tabular">{r.cpf}</span>
              </div>
              <div className="text-right">
                <span className="block font-body text-label-sm font-semibold uppercase tracking-wider text-on-surface-variant">
                  Metragem
                </span>
                <span className="font-headline text-headline-md font-bold tabular">
                  {formatarMetros(saldoDoRolo(r))}
                </span>
              </div>
            </div>

            <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 font-body text-body-sm">
              <div className="col-span-2">
                <dt className="text-label-sm uppercase text-on-surface-variant">Fornecedor</dt>
                <dd className="font-semibold">{textoOuTraco(r.fornecedorNome)}</dd>
              </div>
              <div>
                <dt className="text-label-sm uppercase text-on-surface-variant">Artigo</dt>
                <dd className="font-semibold">{r.artigo}</dd>
              </div>
              <div>
                <dt className="text-label-sm uppercase text-on-surface-variant">Descrição</dt>
                <dd className="font-semibold">{textoOuTraco(r.descricao)}</dd>
              </div>
              <div>
                <dt className="text-label-sm uppercase text-on-surface-variant">Cor</dt>
                <dd className="font-semibold">{textoOuTraco(r.corFornecedor)}</dd>
              </div>
              <div>
                <dt className="text-label-sm uppercase text-on-surface-variant">NF / Lote</dt>
                <dd className="font-mono text-mono-sm">
                  {textoOuTraco(r.notaFiscal)} / {textoOuTraco(r.lote)}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-label-sm uppercase text-on-surface-variant">Composição</dt>
                <dd>{textoOuTraco(r.composicao)}</dd>
              </div>
              <div>
                <dt className="text-label-sm uppercase text-on-surface-variant">Endereço</dt>
                <dd className="font-mono text-mono-sm font-semibold">{textoOuTraco(r.endereco)}</dd>
              </div>
              <div className="text-right">
                <dt className="text-label-sm uppercase text-on-surface-variant">Data</dt>
                <dd className="tabular">{formatarData(r.dataEntrada)}</dd>
              </div>
            </dl>
          </article>
        ))}
      </div>
    </dialog>
  );
}
