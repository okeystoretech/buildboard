"use client";

import { useEffect, useRef } from "react";
import { Printer, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { saldoDoRolo, type RoloNaTela } from "@/lib/rolos";
import { formatarData, formatarMetros, textoOuTraco } from "@/lib/format";

// A folha que vai na mao de quem confere a prateleira: sai em ordem de
// endereco, para andar o corredor uma vez so, com as contagens em branco para
// anotar a caneta e depois lancar no Balanco.
export function ImpressaoBalanco({
  anoBalanco,
  termo,
  rolos,
  aoFechar,
}: {
  anoBalanco: number;
  termo: string;
  rolos: readonly RoloNaTela[];
  aoFechar: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const ordenados = [...rolos].sort(
    (a, b) =>
      a.endereco.localeCompare(b.endereco, "pt-BR", { numeric: true }) ||
      a.cpf.localeCompare(b.cpf, "pt-BR", { numeric: true }),
  );
  const totalSaldo = rolos.reduce((acc, r) => acc + Math.max(0, saldoDoRolo(r)), 0);
  const filtro = termo.trim();

  useEffect(() => {
    const d = dialogRef.current;
    if (d && !d.open) d.showModal();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      onClose={aoFechar}
      aria-labelledby="impressao-balanco-titulo"
      className="m-0 h-full max-h-none w-full max-w-none overflow-y-auto border-0 bg-surface p-gutter-sm text-on-surface backdrop:bg-inverse-surface/40 open:flex flex-col sm:p-4 print:static print:h-auto print:overflow-visible print:bg-surface-container-lowest print:p-0"
    >
      <div className="nao-imprime mx-auto mb-4 flex w-full max-w-5xl flex-col gap-gutter-sm rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-md sm:flex-row sm:items-center sm:justify-between sm:gap-gutter-md sm:px-5 sm:py-3">
        <div className="min-w-0">
          <h2 id="impressao-balanco-titulo" className="font-headline text-title-md text-on-surface">
            Lista de conferência do balanço {anoBalanco}
          </h2>
          <p className="font-body text-body-sm text-on-surface-variant">
            {rolos.length} {rolos.length === 1 ? "rolo" : "rolos"} em ordem de endereço
            {filtro ? <> · filtrados por &ldquo;{filtro}&rdquo;</> : null}. Anote as contagens à mão e
            lance no Balanço depois.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-gutter-sm sm:shrink-0">
          <Button variant="primary" size="sm" onClick={() => window.print()} className="flex-1 sm:flex-initial">
            <Printer className="size-4" aria-hidden />
            Imprimir lista
          </Button>
          <Button
            variant="icon"
            size="icon"
            onClick={() => dialogRef.current?.close()}
            aria-label="Fechar lista de conferência"
          >
            <X className="size-[18px]" aria-hidden />
          </Button>
        </div>
      </div>

      <div className="mx-auto w-full max-w-5xl rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-md text-on-surface sm:p-6 print:max-w-none print:border-0 print:p-0">
        <header className="border-b-2 border-on-surface pb-3">
          <h1 className="text-center font-headline text-title-md font-bold uppercase tracking-wide">
            Balanço {anoBalanco} — Conferência física de rolos
          </h1>
          <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 font-body text-body-sm sm:grid-cols-4 print:grid-cols-4">
            <div className="min-w-0">
              <dt className="text-label-sm uppercase text-on-surface-variant">Emitida em</dt>
              <dd className="tabular">{formatarData(new Date())}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-label-sm uppercase text-on-surface-variant">Filtro</dt>
              <dd className="break-words">{filtro || "Todos os rolos ativos"}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-label-sm uppercase text-on-surface-variant">Rolos</dt>
              <dd className="tabular">{rolos.length}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-label-sm uppercase text-on-surface-variant">Saldo no sistema</dt>
              <dd className="tabular font-semibold">{formatarMetros(totalSaldo)}</dd>
            </div>
          </dl>
        </header>

        <div className="mt-4 overflow-x-auto print:overflow-visible">
          <table className="w-full min-w-[52rem] border-collapse font-body text-body-sm print:min-w-0">
            <caption className="sr-only">Rolos para conferência física do balanço {anoBalanco}</caption>
            <thead>
              <tr className="border-b-2 border-on-surface text-left">
                <th scope="col" className="whitespace-nowrap py-2 pr-2">Endereço</th>
                <th scope="col" className="whitespace-nowrap py-2 pr-2">Rolo (CPF)</th>
                <th scope="col" className="py-2 pr-2">Artigo / Cor</th>
                <th scope="col" className="whitespace-nowrap py-2 pr-2">Setor</th>
                <th scope="col" className="whitespace-nowrap py-2 pr-2 text-right">Sistema (m)</th>
                <th scope="col" className="whitespace-nowrap py-2 pr-2">1ª contagem</th>
                <th scope="col" className="whitespace-nowrap py-2 pr-2">2ª contagem</th>
                <th scope="col" className="py-2">Observação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {ordenados.map((r) => {
                const cor = [r.corAlpha, r.corFornecedor]
                  .map((v) => v.trim())
                  .filter((v, idx, arr) => v !== "" && arr.indexOf(v) === idx)
                  .join(" / ");
                return (
                  <tr key={r.id} className="break-inside-avoid">
                    <td className="whitespace-nowrap py-2 pr-2 font-mono text-mono-sm font-semibold">
                      {textoOuTraco(r.endereco)}
                    </td>
                    <td className="whitespace-nowrap py-2 pr-2 font-mono text-mono-sm font-semibold tabular">{r.cpf}</td>
                    <td className="py-2 pr-2">
                      <span className="block font-medium">{r.artigo}</span>
                      <span className="block text-label-sm text-on-surface-variant">
                        {textoOuTraco(cor)}
                        {r.lote ? ` · Lote ${r.lote}` : ""}
                      </span>
                    </td>
                    <td className="whitespace-nowrap py-2 pr-2">{textoOuTraco(r.setorRotulo)}</td>
                    <td className="whitespace-nowrap py-2 pr-2 text-right tabular">{formatarMetros(saldoDoRolo(r))}</td>
                    {/* Em branco de proposito: e onde se escreve a caneta. */}
                    <td className="py-2 pr-2">
                      <span className="block h-6 w-20 border-b border-on-surface" />
                    </td>
                    <td className="py-2 pr-2">
                      <span className="block h-6 w-20 border-b border-on-surface" />
                    </td>
                    <td className="py-2">
                      <span className="block h-6 min-w-32 border-b border-on-surface" />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <footer className="mt-8 grid grid-cols-2 gap-x-10 font-body text-body-sm">
          <div className="border-t border-on-surface pt-1">Conferente</div>
          <div className="border-t border-on-surface pt-1">Data da conferência</div>
        </footer>
      </div>
    </dialog>
  );
}
