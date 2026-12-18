"use client";

import { Printer, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { saldoDoRolo, type RoloNaTela } from "@/lib/estoque";
import { formatarData, formatarMetros, textoOuTraco } from "@/lib/format";

export function ImpressaoEtiquetas({
  rolos,
  aoFechar,
}: {
  rolos: readonly RoloNaTela[];
  aoFechar: () => void;
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Impressão de etiquetas de rolos"
      className="fixed inset-0 z-50 overflow-y-auto bg-surface p-4 print:static print:bg-white print:p-0"
    >
      <div className="nao-imprime mx-auto mb-4 flex max-w-5xl items-center justify-between rounded-xl border border-outline-variant bg-surface-container-lowest px-5 py-3">
        <div>
          <h2 className="font-display text-title-md text-on-surface">
            Etiquetas para impressão ({rolos.length})
          </h2>
          <p className="font-body text-body-sm text-on-surface-variant">
            Layout otimizado para folha A4.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="primary" size="sm" onClick={() => window.print()}>
            <Printer className="size-4" aria-hidden />
            Imprimir
          </Button>
          <Button variant="icon" size="icon" onClick={aoFechar} aria-label="Fechar visualização">
            <X className="size-5" aria-hidden />
          </Button>
        </div>
      </div>

      <div className="mx-auto grid max-w-5xl grid-cols-1 gap-3 sm:grid-cols-2 print:max-w-none print:grid-cols-2 print:gap-2">
        {rolos.map((r) => (
          <article
            key={r.id}
            className="break-inside-avoid rounded-lg border-2 border-on-surface bg-white p-4 text-black print:rounded-none"
          >
            <div className="flex items-baseline justify-between border-b border-black pb-2">
              <div>
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-neutral-600">
                  CPF do Rolo
                </span>
                <span className="font-mono text-2xl font-bold tabular">{r.cpf}</span>
              </div>
              <div className="text-right">
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-neutral-600">
                  Metragem
                </span>
                <span className="font-mono text-xl font-bold tabular">
                  {formatarMetros(saldoDoRolo(r))}
                </span>
              </div>
            </div>

            <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
              <div className="col-span-2">
                <dt className="text-[10px] uppercase text-neutral-600">Fornecedor</dt>
                <dd className="font-semibold">{textoOuTraco(r.fornecedorNome)}</dd>
              </div>
              <div>
                <dt className="text-[10px] uppercase text-neutral-600">Artigo</dt>
                <dd className="font-semibold">{r.artigo}</dd>
              </div>
              <div>
                <dt className="text-[10px] uppercase text-neutral-600">Descrição</dt>
                <dd className="font-semibold">{textoOuTraco(r.descricao)}</dd>
              </div>
              <div>
                <dt className="text-[10px] uppercase text-neutral-600">Cor</dt>
                <dd className="font-semibold">{textoOuTraco(r.corFornecedor)}</dd>
              </div>
              <div>
                <dt className="text-[10px] uppercase text-neutral-600">NF / Lote</dt>
                <dd className="font-mono">
                  {textoOuTraco(r.notaFiscal)} / {textoOuTraco(r.lote)}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-[10px] uppercase text-neutral-600">Composição</dt>
                <dd>{textoOuTraco(r.composicao)}</dd>
              </div>
              <div>
                <dt className="text-[10px] uppercase text-neutral-600">Endereço</dt>
                <dd className="font-mono font-semibold">{textoOuTraco(r.endereco)}</dd>
              </div>
              <div className="text-right">
                <dt className="text-[10px] uppercase text-neutral-600">Data</dt>
                <dd className="tabular">{formatarData(r.dataEntrada)}</dd>
              </div>
            </dl>
          </article>
        ))}
      </div>
    </div>
  );
}
