"use client";

import { useEffect, useRef } from "react";
import { Printer, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { codigoQrDoRolo, gerarMatrizQr, gerarPathQr } from "@/lib/qrcode";
import { saldoDoRolo, type RoloNaTela } from "@/lib/rolos";
import { formatarData, formatarMetros, textoOuTraco } from "@/lib/format";

function QrCodeEtiqueta({ codigo }: { codigo: string }) {
  const matriz = gerarMatrizQr(codigo);
  const tamanho = matriz.length;
  const path = gerarPathQr(matriz);

  return (
    <div className="flex flex-col items-center justify-center rounded-sm border border-on-surface bg-surface-container-lowest p-1.5 text-center sm:p-2 print:p-2">
      <svg
        viewBox={`-2 -2 ${tamanho + 4} ${tamanho + 4}`}
        className="h-20 w-20 shrink-0 sm:h-24 sm:w-24 print:h-[92px] print:w-[92px]"
        role="img"
        aria-label={`QR Code ${codigo}`}
      >
        <rect x={-2} y={-2} width={tamanho + 4} height={tamanho + 4} fill="#ffffff" />
        <path d={path} fill="#000000" shapeRendering="crispEdges" />
      </svg>
      <span className="mt-1 break-all font-mono text-[10px] font-bold leading-tight tracking-tight text-on-surface">
        {codigo}
      </span>
    </div>
  );
}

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
      className="m-0 h-full max-h-none w-full max-w-none overflow-y-auto border-0 bg-surface p-gutter-sm text-on-surface backdrop:bg-inverse-surface/40 open:block sm:p-gutter-md print:static print:m-0 print:h-auto print:overflow-visible print:bg-surface-container-lowest print:p-0"
    >
      <div className="nao-imprime mx-auto mb-gutter-md flex max-w-5xl flex-col gap-gutter-sm rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-md sm:flex-row sm:items-center sm:justify-between sm:gap-gutter-md sm:px-gutter-lg sm:py-gutter-md">
        <div className="min-w-0">
          <h2 className="font-headline text-title-md text-on-surface">
            Etiquetas para impressão ({rolos.length})
          </h2>
          <p className="font-body text-body-sm text-on-surface-variant">
            Formato preparado para folha A4 (2 colunas), com área demarcada para amostra do tecido e QR Code de
            identificação rápida na base.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-gutter-sm sm:shrink-0">
          <Button variant="primary" size="sm" onClick={() => window.print()} className="flex-1 sm:flex-initial">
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

      <div className="mx-auto grid max-w-5xl grid-cols-1 gap-gutter-md sm:grid-cols-2 print:max-w-none print:grid-cols-2 print:gap-gutter-sm">
        {rolos.map((r) => {
          const largura = r.larguraRevisaoM ?? r.larguraPadraoM;
          const cor = r.corAlpha || r.corFornecedor;
          const codigoQr = codigoQrDoRolo(r.cpf);
          const temRomaneio = r.romaneio.trim() !== "";
          const temEndereco = r.endereco.trim() !== "";
          const temCodigoTecido = r.codigoTecidoAlpha.trim() !== "";

          return (
            <article
              key={r.id}
              className="flex break-inside-avoid flex-col justify-between gap-2.5 rounded-md border-2 border-on-surface bg-surface-container-lowest p-3 text-on-surface print:rounded-none"
            >
              {/* Cabecalho: CPF em destaque, Artigo, Codigo do tecido e Romaneio/Endereco */}
              <header className="flex items-start justify-between gap-2 border-b-2 border-on-surface pb-2">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <span className="font-body text-label-sm uppercase tracking-wide text-on-surface-variant">
                      CPF do rolo
                    </span>
                    {temCodigoTecido ? (
                      <span className="font-mono text-mono-sm font-semibold text-on-surface-variant">
                        Cód. {r.codigoTecidoAlpha.trim()}
                      </span>
                    ) : null}
                  </div>
                  <p className="font-mono text-headline-lg font-bold leading-none tabular">{r.cpf}</p>
                  <p className="mt-1 truncate font-headline text-title-md font-semibold text-on-surface">
                    {r.artigo}
                  </p>
                </div>

                {temRomaneio || temEndereco ? (
                  <div className="shrink-0 space-y-1 text-right">
                    {temEndereco ? (
                      <div className="rounded-sm border border-on-surface px-2 py-0.5">
                        <span className="block font-body text-[10px] uppercase leading-tight text-on-surface-variant">
                          Endereço
                        </span>
                        <span className="font-mono text-mono-sm font-bold">{r.endereco.trim()}</span>
                      </div>
                    ) : null}
                    {temRomaneio ? (
                      <div>
                        <span className="block font-body text-[10px] uppercase leading-tight text-on-surface-variant">
                          Romaneio
                        </span>
                        <span className="font-mono text-mono-sm font-semibold">{r.romaneio.trim()}</span>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </header>

              {/* Corpo: grade organizada com dados do tecido e metragem com espaco para riscar */}
              <dl className="grid grid-cols-12 border border-on-surface font-body text-body-sm">
                <div className="col-span-8 border-b border-r border-on-surface px-2 py-1">
                  <dt className="text-[10px] uppercase leading-tight text-on-surface-variant">Fornecedor</dt>
                  <dd className="truncate font-semibold">{textoOuTraco(r.fornecedorNome)}</dd>
                </div>
                <div className="col-span-4 border-b border-on-surface px-2 py-1">
                  <dt className="text-[10px] uppercase leading-tight text-on-surface-variant">Entrada</dt>
                  <dd className="tabular font-semibold">{formatarData(r.dataEntrada)}</dd>
                </div>

                <div className="col-span-7 border-b border-r border-on-surface px-2 py-1">
                  <dt className="text-[10px] uppercase leading-tight text-on-surface-variant">Descrição</dt>
                  <dd className="truncate font-semibold">{textoOuTraco(r.descricao)}</dd>
                </div>
                <div className="col-span-5 border-b border-on-surface px-2 py-1">
                  <dt className="text-[10px] uppercase leading-tight text-on-surface-variant">Cor</dt>
                  <dd className="truncate font-semibold">{textoOuTraco(cor)}</dd>
                </div>

                <div className="col-span-6 border-b border-r border-on-surface px-2 py-1">
                  <dt className="text-[10px] uppercase leading-tight text-on-surface-variant">Nota fiscal</dt>
                  <dd className="font-mono text-mono-sm font-semibold">{textoOuTraco(r.notaFiscal)}</dd>
                </div>
                <div className="col-span-6 border-b border-on-surface px-2 py-1">
                  <dt className="text-[10px] uppercase leading-tight text-on-surface-variant">Lote</dt>
                  <dd className="truncate font-semibold">{textoOuTraco(r.lote)}</dd>
                </div>

                <div className="col-span-8 border-b border-r border-on-surface px-2 py-1">
                  <dt className="text-[10px] uppercase leading-tight text-on-surface-variant">Composição</dt>
                  <dd className="truncate">{textoOuTraco(r.composicao)}</dd>
                </div>
                <div className="col-span-4 border-b border-on-surface px-2 py-1">
                  <dt className="text-[10px] uppercase leading-tight text-on-surface-variant">Largura</dt>
                  <dd className="tabular font-semibold">{formatarMetros(largura)}</dd>
                </div>

                {/* Metragem atual + espaco limpo ao lado para riscar e anotar saldo apos corte */}
                <div className="col-span-5 border-r border-on-surface px-2 py-1.5">
                  <dt className="text-[10px] uppercase leading-tight text-on-surface-variant">Metragem</dt>
                  <dd className="mt-0.5 font-headline text-title-md font-bold tabular">
                    {formatarMetros(saldoDoRolo(r))}
                  </dd>
                </div>
                <div className="col-span-7 px-2 py-1.5">
                  <dt className="text-[10px] uppercase leading-tight text-on-surface-variant">
                    Saldo após corte (anotar)
                  </dt>
                  <dd
                    className="mt-0.5 min-h-[26px]"
                    aria-label="Espaço em branco para riscar e anotar saldo restante após corte"
                  />
                </div>
              </dl>

              {/* Base em destaque: Amostra do tecido (~65%) + QR Code SVG (~35%) lado a lado */}
              <div className="grid grid-cols-12 items-stretch gap-2.5">
                <div
                  className="col-span-8 flex min-h-[124px] flex-col justify-between rounded-sm border-2 border-dashed border-on-surface p-2.5"
                  aria-label="Área demarcada para amostra do tecido"
                >
                  <span className="font-body text-label-sm font-semibold uppercase tracking-wide text-on-surface">
                    Amostra do tecido
                  </span>
                  <span className="text-center font-body text-body-sm text-on-surface-variant">
                    Colar ou grampear amostra aqui
                  </span>
                </div>

                <div className="col-span-4 flex flex-col justify-center">
                  <QrCodeEtiqueta codigo={codigoQr} />
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </dialog>
  );
}
