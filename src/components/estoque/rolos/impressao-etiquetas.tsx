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
      aria-label="Impressão de etiquetas de rolos"
      className="m-0 h-full max-h-none w-full max-w-none overflow-y-auto border-0 bg-surface p-gutter-md text-on-surface backdrop:bg-inverse-surface/40 open:block print:static print:m-0 print:h-auto print:overflow-visible print:bg-surface-container-lowest print:p-0"
    >
      <div className="nao-imprime mx-auto mb-gutter-md flex max-w-5xl items-center justify-between rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-lg py-gutter-md">
        <div>
          <h2 className="font-headline text-title-md text-on-surface">
            Etiquetas para impressão ({rolos.length})
          </h2>
          <p className="font-body text-body-sm text-on-surface-variant">
            Formato preparado para folha A4, com área demarcada para colagem de amostra do tecido e espaço pautado para
            anotações manuais com caneta.
          </p>
        </div>
        <div className="flex items-center gap-gutter-sm">
          <Button variant="primary" size="sm" onClick={() => window.print()}>
            <Printer className="size-4" aria-hidden />
            Imprimir
          </Button>
          <Button variant="icon" size="icon" onClick={aoFechar} aria-label="Fechar visualização">
            <X className="size-[18px]" aria-hidden />
          </Button>
        </div>
      </div>

      <div className="mx-auto grid max-w-5xl grid-cols-1 gap-gutter-md sm:grid-cols-2 print:max-w-none print:grid-cols-2 print:gap-gutter-sm">
        {rolos.map((r) => {
          const largura = r.larguraRevisaoM ?? r.larguraPadraoM;
          const cor = r.corAlpha || r.corFornecedor;

          return (
            <article
              key={r.id}
              className="break-inside-avoid rounded-md border-2 border-on-surface bg-surface-container-lowest p-gutter-md text-on-surface print:rounded-none"
            >
              {/* Grade principal de identificacao — fiel a ordem da planilha P12 */}
              <dl className="grid grid-cols-12 border border-on-surface font-body text-body-sm">
                <div className="col-span-8 border-b border-r border-on-surface px-2.5 py-1.5">
                  <dt className="text-label-sm uppercase text-on-surface-variant">Fornecedor</dt>
                  <dd className="font-semibold">{textoOuTraco(r.fornecedorNome)}</dd>
                </div>
                <div className="col-span-4 border-b border-on-surface px-2.5 py-1.5">
                  <dt className="text-label-sm uppercase text-on-surface-variant">Data</dt>
                  <dd className="tabular font-semibold">{formatarData(r.dataEntrada)}</dd>
                </div>

                <div className="col-span-6 border-b border-r border-on-surface px-2.5 py-1.5">
                  <dt className="text-label-sm uppercase text-on-surface-variant">Artigo</dt>
                  <dd className="font-semibold">{r.artigo}</dd>
                </div>
                <div className="col-span-6 border-b border-on-surface px-2.5 py-1.5">
                  <dt className="text-label-sm uppercase text-on-surface-variant">Descrição</dt>
                  <dd className="font-semibold">{textoOuTraco(r.descricao)}</dd>
                </div>

                <div className="col-span-7 border-b border-r border-on-surface px-2.5 py-1.5">
                  <dt className="text-label-sm uppercase text-on-surface-variant">Nota fiscal</dt>
                  <dd className="font-mono text-mono-sm font-semibold">{textoOuTraco(r.notaFiscal)}</dd>
                </div>
                <div className="col-span-5 border-b border-on-surface px-2.5 py-1.5">
                  <dt className="text-label-sm uppercase text-on-surface-variant">Lote</dt>
                  <dd className="font-semibold">{textoOuTraco(r.lote)}</dd>
                </div>

                <div className="col-span-12 border-b border-on-surface px-2.5 py-1.5">
                  <dt className="text-label-sm uppercase text-on-surface-variant">Composição</dt>
                  <dd>{textoOuTraco(r.composicao)}</dd>
                </div>

                <div className="col-span-5 border-b border-r border-on-surface px-2.5 py-1.5">
                  <dt className="text-label-sm uppercase text-on-surface-variant">Metragem</dt>
                  <dd className="font-headline text-title-md tabular">{formatarMetros(saldoDoRolo(r))}</dd>
                </div>
                <div className="col-span-3 border-b border-r border-on-surface px-2.5 py-1.5">
                  <dt className="text-label-sm uppercase text-on-surface-variant">Peso (kg)</dt>
                  <dd className="min-h-[22px]" aria-label="Espaço em branco para anotar peso em quilogramas" />
                </div>
                <div className="col-span-4 border-b border-on-surface px-2.5 py-1.5">
                  <dt className="text-label-sm uppercase text-on-surface-variant">Metros conferidos</dt>
                  <dd className="min-h-[22px]" aria-label="Espaço em branco para anotar metragem conferida" />
                </div>

                <div className="col-span-4 border-r border-on-surface px-2.5 py-1.5">
                  <dt className="text-label-sm uppercase text-on-surface-variant">Largura</dt>
                  <dd className="tabular font-semibold">{formatarMetros(largura)}</dd>
                </div>
                <div className="col-span-8 px-2.5 py-1.5">
                  <dt className="text-label-sm uppercase text-on-surface-variant">Cor</dt>
                  <dd className="font-semibold">{textoOuTraco(cor)}</dd>
                </div>
              </dl>

              {/* Area inferior: identificacao + escrita manual (esquerda) e colagem de tecido (direita) */}
              <div className="mt-gutter-sm grid grid-cols-12 gap-gutter-sm">
                <div className="col-span-7 flex flex-col justify-between gap-gutter-sm">
                  <div className="grid grid-cols-2 border border-on-surface">
                    <div className="border-r border-on-surface px-2.5 py-1.5">
                      <span className="block font-body text-label-sm uppercase text-on-surface-variant">
                        Endereço
                      </span>
                      <span className="font-mono text-mono-md font-semibold">{textoOuTraco(r.endereco)}</span>
                    </div>
                    <div className="px-2.5 py-1.5">
                      <span className="block font-body text-label-sm uppercase text-on-surface-variant">
                        Número do rolo (CPF)
                      </span>
                      <span className="font-mono text-headline-md font-bold tabular">{r.cpf}</span>
                    </div>
                  </div>

                  {/* Espaco pautado para escrita manual com caneta */}
                  <div className="border border-on-surface px-2.5 py-1.5">
                    <span className="block font-body text-label-sm uppercase text-on-surface-variant">
                      Anotações manuais (caneta)
                    </span>
                    <div className="mt-1.5 space-y-4 pb-1" aria-label="Linhas em branco para escrita manual com caneta">
                      <div className="border-b border-outline" />
                      <div className="border-b border-outline" />
                      <div className="border-b border-outline" />
                    </div>
                  </div>
                </div>

                {/* Espaco demarcado e vazio para colagem da amostra do tecido */}
                <div
                  className="col-span-5 flex min-h-[156px] flex-col justify-end rounded-sm border-2 border-dashed border-outline p-2 text-center"
                  aria-label="Espaço vazio demarcado para colar amostra do tecido"
                >
                  <span className="font-body text-label-sm text-on-surface-variant">
                    Colar amostra do tecido aqui
                  </span>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </dialog>
  );
}
