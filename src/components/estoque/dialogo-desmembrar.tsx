"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { desmembrarRolo } from "@/lib/acoes-estoque";
import {
  QUALIDADES,
  saldoDoRolo,
  type QualidadeRolo,
  type RoloNaTela,
} from "@/lib/estoque";
import { formatarMetros } from "@/lib/format";

export function DialogoDesmembrar({
  rolo,
  aoFechar,
  aoSalvar,
}: {
  rolo: RoloNaTela;
  aoFechar: () => void;
  aoSalvar: () => void;
}) {
  const saldo = saldoDoRolo(rolo);
  const [quantidade, setQuantidade] = useState("");
  const [qualidade, setQualidade] = useState<QualidadeRolo>("aprovado_restricao");
  const [endereco, setEndereco] = useState(rolo.endereco);
  const [observacao, setObservacao] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erros, setErros] = useState<string[]>([]);

  const salvar = async () => {
    setErros([]);
    const qtd = Number(quantidade.trim().replace(",", "."));
    if (!Number.isFinite(qtd) || qtd <= 0) {
      setErros(["Informe uma metragem maior que zero para o rolo desmembrado."]);
      return;
    }

    setSalvando(true);
    const r = await desmembrarRolo(rolo.id, {
      quantidadeM: qtd,
      qualidade,
      endereco,
      observacao,
    });
    setSalvando(false);

    if (r.ok) {
      aoSalvar();
      aoFechar();
    } else {
      setErros(r.erros);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Desmembrar rolo ${rolo.cpf}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/40 p-4"
    >
      <div className="w-full max-w-lg rounded-xl border border-outline-variant bg-surface-container-lowest shadow-xl">
        <div className="flex items-center justify-between border-b border-outline-variant px-6 py-4">
          <div>
            <h2 className="font-display text-title-md text-on-surface">
              Desmembrar rolo · CPF {rolo.cpf}
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Cria um rolo filho (<span className="font-mono">{rolo.numeroBase}-R</span>) herdando NF, fornecedor e
              artigo, e debita do saldo atual ({formatarMetros(saldo)}).
            </p>
          </div>
          <Button variant="icon" size="icon" onClick={aoFechar} aria-label="Fechar">
            <X className="size-5" aria-hidden />
          </Button>
        </div>

        <div className="space-y-4 px-6 py-5">
          {erros.length > 0 ? (
            <div
              role="alert"
              className="rounded-lg border border-error bg-error-container px-4 py-3 font-body text-body-sm text-on-error-container"
            >
              {erros.join(" · ")}
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="desm-qtd" className="block font-body text-label-md text-on-surface">
                Metragem do novo rolo (m) *
              </label>
              <input
                id="desm-qtd"
                type="text"
                inputMode="decimal"
                value={quantidade}
                onChange={(e) => setQuantidade(e.target.value)}
                placeholder="Ex.: 8,50"
                className="mt-1 w-full min-h-touch rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-2 font-body text-body-md text-on-surface tabular"
              />
            </div>
            <div>
              <label htmlFor="desm-end" className="block font-body text-label-md text-on-surface">
                Endereço do novo rolo
              </label>
              <input
                id="desm-end"
                type="text"
                value={endereco}
                onChange={(e) => setEndereco(e.target.value)}
                placeholder="Ex.: G33"
                className="mt-1 w-full min-h-touch rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-2 font-mono text-body-md text-on-surface"
              />
            </div>
          </div>

          <div>
            <label htmlFor="desm-qual" className="block font-body text-label-md text-on-surface">
              Qualidade do rolo filho
            </label>
            <select
              id="desm-qual"
              value={qualidade}
              onChange={(e) => setQualidade(e.target.value as QualidadeRolo)}
              className="mt-1 w-full min-h-touch rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-2 font-body text-body-md text-on-surface"
            >
              {QUALIDADES.map((q) => (
                <option key={q.id} value={q.id}>
                  {q.nome}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="desm-obs" className="block font-body text-label-md text-on-surface">
              Motivo / observação
            </label>
            <input
              id="desm-obs"
              type="text"
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
              placeholder="Ex.: Trecho separado com fio puxado"
              className="mt-1 w-full min-h-touch rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-2 font-body text-body-md text-on-surface"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-outline-variant px-6 py-4">
          <Button variant="secondary" onClick={aoFechar} disabled={salvando}>
            Cancelar
          </Button>
          <Button variant="primary" onClick={salvar} carregando={salvando}>
            Criar rolo filho
          </Button>
        </div>
      </div>
    </div>
  );
}
