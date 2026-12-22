"use client";

import { useEffect, useRef } from "react";
import { Printer, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { codigoQrDoRolo, gerarMatrizQr, gerarPathQr } from "@/lib/qrcode";
import { saldoDoRolo, type RoloNaTela } from "@/lib/rolos";
import { formatarData, formatarMetros, textoOuTraco } from "@/lib/format";

// O QR mede em MILIMETRO e nao em pixel: o adesivo tem 105x70mm e o lado do
// codigo e o que decide se o leitor pega de longe. 18mm e o menor que a
// Zebra imprime com modulo cheio nesta densidade.
function QrCodeEtiqueta({ codigo }: { codigo: string }) {
  const matriz = gerarMatrizQr(codigo);
  const tamanho = matriz.length;
  const path = gerarPathQr(matriz);

  return (
    <div className="flex shrink-0 flex-col items-center text-center">
      <svg
        viewBox={`-2 -2 ${tamanho + 4} ${tamanho + 4}`}
        className="h-[18mm] w-[18mm] shrink-0"
        role="img"
        aria-label={`QR Code ${codigo}`}
      >
        <rect x={-2} y={-2} width={tamanho + 4} height={tamanho + 4} fill="#ffffff" />
        <path d={path} fill="#000000" shapeRendering="crispEdges" />
      </svg>
      <span className="mt-[0.4mm] break-all font-mono text-[5pt] font-bold leading-none tracking-tight">
        {codigo}
      </span>
    </div>
  );
}

// Rotulo em cima, valor embaixo: a etiqueta de papel que a casa ja usava le
// assim, e sao 12 campos — repetir a marcacao doze vezes e que seria o erro.
// `truncate` com `min-w-0` em todos: nenhum campo do rolo tem tamanho maximo,
// e um valor comprido empurrando o vizinho ja quebrou esta etiqueta uma vez.
function Campo({
  rotulo,
  valor,
  className = "",
  corpo = "text-[8pt]",
}: {
  rotulo: string;
  valor: string;
  className?: string;
  corpo?: string;
}) {
  return (
    <div className={`min-w-0 px-[0.8mm] py-[0.4mm] ${className}`}>
      <span className="block font-body text-[5.5pt] uppercase leading-none tracking-wide">
        {rotulo}
      </span>
      <span title={valor} className={`block truncate font-mono font-bold leading-tight ${corpo}`}>
        {valor}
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
            tamanho real. Na janela de impressão, escolha a Zebra e deixe a escala em 100%. O círculo e o
            campo <strong className="font-semibold">KG</strong> ficam em branco para a oficina preencher à
            mão.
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
          const codigoQr = codigoQrDoRolo(r.cpf);

          return (
            <article
              key={r.id}
              className="flex h-[70mm] w-[105mm] shrink-0 gap-[1.5mm] overflow-hidden border-2 border-on-surface bg-surface-container-lowest p-[2mm] text-on-surface print:h-[66mm] print:w-[101mm] print:border-0 print:p-0"
            >
              {/* Coluna de dados: a mesma ordem de leitura da etiqueta de papel
                  que a casa ja usava, de cima para baixo. */}
              <div className="flex min-w-0 flex-1 flex-col divide-y divide-on-surface">
                <header className="min-w-0 px-[0.8mm] pb-[0.8mm]">
                  <span className="block font-body text-[5.5pt] uppercase leading-none tracking-wide">
                    Nº do rolo (CPF)
                  </span>
                  <p className="font-mono text-[17pt] font-bold leading-none tabular">{r.cpf}</p>
                  <p className="mt-[0.5mm] truncate font-headline text-[9pt] font-bold uppercase leading-tight">
                    {textoOuTraco(r.artigo)}
                  </p>
                </header>

                <div className="grid grid-cols-2 divide-x divide-on-surface">
                  <Campo rotulo="Fornecedor" valor={textoOuTraco(r.fornecedorNome)} />
                  <Campo rotulo="Data" valor={formatarData(r.dataEntrada)} />
                </div>

                <div className="grid grid-cols-3 divide-x divide-on-surface">
                  <Campo rotulo="Nota fiscal" valor={textoOuTraco(r.notaFiscal)} />
                  <Campo rotulo="Lote" valor={textoOuTraco(r.lote)} />
                  <Campo rotulo="Romaneio" valor={textoOuTraco(r.romaneio)} />
                </div>

                <Campo rotulo="Descrição" valor={textoOuTraco(r.descricao)} corpo="text-[7.5pt]" />
                <Campo rotulo="Composição" valor={textoOuTraco(r.composicao)} corpo="text-[7pt]" />
                <div className="grid grid-cols-2 divide-x divide-on-surface">
                  <Campo rotulo="Cor (Okey)" valor={textoOuTraco(r.corAlpha)} corpo="text-[7.5pt]" />
                  <Campo
                    rotulo="Cor do fornecedor"
                    valor={textoOuTraco(r.corFornecedor)}
                    corpo="text-[7.5pt]"
                  />
                </div>

                {/* Os numeros que o chao de fabrica AGE sobre, maiores que todo
                    o resto de proposito e na ultima linha, onde a mao chega.
                    MTS leva o valor do sistema porque o schema guarda metro
                    (`metragemFornecedorM`, `larguraPadraoM`); KG sai em branco
                    porque nao existe campo de unidade no rolo, e inventar o
                    numero seria pior que a oficina escrever o dela.
                    shortcut: sem campo de peso no rolo, KG e preenchido a mao;
                    quando o cadastro ganhar peso, trocar a caixa pelo valor. */}
                <div className="mt-auto border-t border-on-surface">
                  <div className="grid grid-cols-[1fr_auto_auto] items-end divide-x divide-on-surface">
                    <div className="min-w-0 px-[0.8mm] py-[0.4mm]">
                      <span className="block font-body text-[5.5pt] uppercase leading-none tracking-wide">
                        Metragem (mts)
                      </span>
                      <span className="block whitespace-nowrap font-headline text-[15pt] font-bold leading-none tabular">
                        {formatarMetros(saldoDoRolo(r))}
                      </span>
                    </div>
                    <div className="min-w-0 px-[0.8mm] py-[0.4mm]">
                      <span className="block font-body text-[5.5pt] uppercase leading-none tracking-wide">
                        KG
                      </span>
                      <span
                        className="block h-[4.5mm] w-[13mm] border-b border-on-surface"
                        aria-label="Espaço em branco para anotar o peso em quilos"
                      />
                    </div>
                    <Campo
                      rotulo="Largura"
                      valor={largura !== null && largura > 0 ? formatarMetros(largura) : textoOuTraco("")}
                      corpo="text-[9pt]"
                      className="text-right"
                    />
                  </div>
                  {/* O endereco fica na linha INTEIRA e nao ao lado da
                      metragem: dividindo a faixa com ela sobravam 8
                      caracteres, e endereco de corredor/prateleira/nivel
                      passa de trinta. Os dois numeros que o chao de fabrica
                      age sobre sao estes, e nenhum pode encolher o outro. */}
                  <div className="flex min-w-0 items-baseline gap-[1.5mm] border-t border-on-surface px-[0.8mm] py-[0.4mm]">
                    <span className="shrink-0 font-body text-[5.5pt] uppercase leading-none tracking-wide">
                      Endereço
                    </span>
                    <span
                      title={textoOuTraco(r.endereco)}
                      className="min-w-0 flex-1 truncate font-mono text-[11pt] font-bold leading-none"
                    >
                      {textoOuTraco(r.endereco)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Trilho direito: as duas coisas que nao sao texto. O circulo
                  fica VAZIO e sem nada impresso dentro — e onde a pessoa cola
                  o retalho do tecido com a propria mao. */}
              <div className="flex w-[21mm] shrink-0 flex-col items-center justify-between border-l-2 border-on-surface pl-[1.5mm]">
                <QrCodeEtiqueta codigo={codigoQr} />
                <div className="flex flex-col items-center">
                  <span
                    className="size-[17mm] shrink-0 rounded-full border-2 border-dashed border-on-surface"
                    role="img"
                    aria-label="Círculo em branco para colar a amostra do tecido"
                  />
                  <span className="mt-[0.5mm] font-body text-[5.5pt] uppercase leading-none tracking-wide">
                    Amostra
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
