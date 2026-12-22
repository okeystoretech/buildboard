"use client";

import { useEffect, useRef } from "react";
import { Printer, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { codigoQrDoRolo, gerarMatrizQr, gerarPathQr } from "@/lib/qrcode";
import { saldoDoRolo, type RoloNaTela } from "@/lib/rolos";
import { formatarData, formatarMetros, textoOuTraco } from "@/lib/format";

// O QR mede em MILIMETRO e nao em pixel: o adesivo tem 105x70mm e o lado do
// codigo e o que decide se o leitor pega de longe. 20mm e o menor que a
// Zebra imprime com modulo cheio nesta densidade.
function QrCodeEtiqueta({ codigo }: { codigo: string }) {
  const matriz = gerarMatrizQr(codigo);
  const tamanho = matriz.length;
  const path = gerarPathQr(matriz);

  return (
    <div className="flex shrink-0 flex-col items-center justify-start text-center">
      <svg
        viewBox={`-2 -2 ${tamanho + 4} ${tamanho + 4}`}
        className="h-[20mm] w-[20mm] shrink-0"
        role="img"
        aria-label={`QR Code ${codigo}`}
      >
        <rect x={-2} y={-2} width={tamanho + 4} height={tamanho + 4} fill="#ffffff" />
        <path d={path} fill="#000000" shapeRendering="crispEdges" />
      </svg>
      <span className="mt-[0.5mm] break-all font-mono text-[5pt] font-bold leading-none tracking-tight">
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
            Papel adesivo de 105 × 70 mm na Zebra, uma etiqueta por adesivo. A pré-visualização está no
            tamanho real. Na janela de impressão, escolha a Zebra e deixe a escala em 100%.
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

      {/* `etiqueta-zebra` troca a folha A4 deitada do sistema pela pagina
          nomeada de 105x70mm e poe uma etiqueta por adesivo. Na tela, as
          etiquetas se espalham lado a lado no tamanho real. */}
      <div className="etiqueta-zebra mx-auto flex flex-wrap justify-center gap-gutter-md print:block print:gap-0">
        {rolos.map((r) => {
          const largura = r.larguraRevisaoM ?? r.larguraPadraoM;
          const cor = r.corAlpha || r.corFornecedor;
          const codigoQr = codigoQrDoRolo(r.cpf);
          const temEndereco = r.endereco.trim() !== "";
          const temRomaneio = r.romaneio.trim() !== "";

          return (
            <article
              key={r.id}
              className="flex h-[70mm] w-[105mm] shrink-0 flex-col justify-between gap-[1mm] overflow-hidden border-2 border-on-surface bg-surface-container-lowest p-[2mm] text-on-surface print:h-[66mm] print:w-[101mm] print:border-0 print:p-0"
            >
              {/* Identidade: o que a pessoa le de perto para saber QUAL rolo e. */}
              <header className="flex min-h-0 items-start gap-[2mm]">
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="font-body text-[6pt] uppercase leading-none tracking-wide">
                    CPF do rolo
                  </span>
                  <p className="font-mono text-[19pt] font-bold leading-none tabular">{r.cpf}</p>
                  <p className="mt-[0.8mm] truncate font-headline text-[10pt] font-bold leading-tight">
                    {r.artigo}
                  </p>
                  <p className="truncate font-body text-[7.5pt] leading-tight">
                    {textoOuTraco(cor)}
                    {largura !== null && largura > 0 ? ` · ${formatarMetros(largura)} de largura` : ""}
                  </p>
                </div>
                <QrCodeEtiqueta codigo={codigoQr} />
              </header>

              {/* A metragem e o endereco: os dois numeros que o chao de fabrica
                  age sobre. Maiores que todo o resto de proposito. */}
              <div className="flex items-stretch gap-[1.5mm] border-y-2 border-on-surface py-[1mm]">
                {/* A metragem nao cede e nao quebra: ela e limitada por
                    natureza (um rolo nao passa de centenas de metros) e e o
                    numero que a oficina le de longe. */}
                <div className="min-w-0 flex-1">
                  <span className="block font-body text-[6pt] uppercase leading-none tracking-wide">
                    Metragem
                  </span>
                  <span className="block whitespace-nowrap font-headline text-[17pt] font-bold leading-none tabular">
                    {formatarMetros(saldoDoRolo(r))}
                  </span>
                </div>
                {temEndereco ? (
                  // Quem cede e o endereco: o campo aceita ate 40 caracteres, e
                  // com `shrink-0` um endereco longo subia POR CIMA da
                  // metragem — os dois numeros que mais importam, ilegiveis um
                  // sobre o outro. Teto de 45% da etiqueta e corte com
                  // reticencia: endereco cortado ainda se confere pelo QR,
                  // metragem encoberta nao se confere de jeito nenhum.
                  <div className="flex min-w-0 max-w-[45%] shrink flex-col items-end border-l-2 border-on-surface pl-[1.5mm] text-right">
                    <span className="block font-body text-[6pt] uppercase leading-none tracking-wide">
                      Endereço
                    </span>
                    <span
                      title={r.endereco.trim()}
                      className="block w-full truncate font-mono text-[13pt] font-bold leading-none"
                    >
                      {r.endereco.trim()}
                    </span>
                  </div>
                ) : null}
              </div>

              {/* Linha para escrever: no adesivo a caneta e o jeito de a
                  oficina corrigir o saldo sem voltar ao sistema. */}
              <div className="flex items-end gap-[1.5mm]">
                <span className="shrink-0 font-body text-[6pt] uppercase leading-none tracking-wide">
                  Saldo após corte
                </span>
                <span
                  className="min-h-[5mm] flex-1 border-b border-on-surface"
                  aria-label="Espaço em branco para anotar o saldo restante após o corte"
                />
              </div>

              {/* Papelada, no menor corpo: existe para rastrear, nao para ler
                  de longe. */}
              <footer className="truncate font-mono text-[6.5pt] leading-none">
                Lote {textoOuTraco(r.lote)}
                {temRomaneio ? ` · Rom. ${r.romaneio.trim()}` : ""}
                {` · NF ${textoOuTraco(r.notaFiscal)}`}
                {` · ${formatarData(r.dataEntrada)}`}
              </footer>
            </article>
          );
        })}
      </div>
    </dialog>
  );
}
