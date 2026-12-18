"use client";

import { Printer, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { type RoloNaTela } from "@/lib/estoque";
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
  const primeiro = rolos[0];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Romaneio de revisão NF ${notaFiscal}`}
      className="fixed inset-0 z-50 overflow-y-auto bg-surface p-4 print:static print:bg-white print:p-0"
    >
      <div className="nao-imprime mx-auto mb-4 flex max-w-4xl items-center justify-between rounded-xl border border-outline-variant bg-surface-container-lowest px-5 py-3">
        <div>
          <h2 className="font-display text-title-md text-on-surface">
            Romaneio de revisão · NF {notaFiscal}
          </h2>
          <p className="font-body text-body-sm text-on-surface-variant">
            {rolos.length} {rolos.length === 1 ? "rolo vinculado" : "rolos vinculados"} a esta nota fiscal.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="primary" size="sm" onClick={() => window.print()}>
            <Printer className="size-4" aria-hidden />
            Imprimir romaneio
          </Button>
          <Button variant="icon" size="icon" onClick={aoFechar} aria-label="Fechar romaneio">
            <X className="size-5" aria-hidden />
          </Button>
        </div>
      </div>

      <div className="mx-auto max-w-4xl rounded-lg border border-outline-variant bg-white p-6 text-on-surface print:max-w-none print:border-0 print:p-0">
        <header className="border-b-2 border-black pb-3">
          <h1 className="text-center text-title-md font-bold uppercase tracking-wide">
            Controle de Revisão — Romaneio P12
          </h1>
          <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1 text-body-sm sm:grid-cols-3">
            <div>
              <dt className="text-label-sm uppercase text-on-surface-variant">Nota Fiscal</dt>
              <dd className="font-mono font-bold">{notaFiscal}</dd>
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
              <dt className="text-label-sm uppercase text-on-surface-variant">Cód. Alpha</dt>
              <dd className="font-mono">{textoOuTraco(primeiro?.codigoTecidoAlpha)}</dd>
            </div>
          </dl>
        </header>

        <table className="mt-4 w-full border-collapse text-body-sm">
          <thead>
            <tr className="border-b-2 border-black text-left">
              <th className="py-2 pr-2">CPF</th>
              <th className="py-2 pr-2">Cor</th>
              <th className="py-2 pr-2">Lote</th>
              <th className="py-2 pr-2 text-right">Larg. Forn.</th>
              <th className="py-2 pr-2 text-right">Larg. Rev.</th>
              <th className="py-2 pr-2 text-right">Comp. Forn.</th>
              <th className="py-2 pr-2 text-right">Comp. Rev.</th>
              <th className="py-2">Avaria / Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-300">
            {rolos.map((r) => (
              <tr key={r.id}>
                <td className="py-2 pr-2 font-mono font-semibold tabular">{r.cpf}</td>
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
    </div>
  );
}
