"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { desmembrarRolo } from "@/lib/acoes-rolos";
import {
  QUALIDADES,
  saldoDoRolo,
  type QualidadeRolo,
  type RoloNaTela,
} from "@/lib/rolos";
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
  const dialogRef = useRef<HTMLDialogElement>(null);
  const saldo = saldoDoRolo(rolo);
  const [quantidade, setQuantidade] = useState("");
  const [qualidade, setQualidade] = useState<QualidadeRolo>("aprovado_restricao");
  const [endereco, setEndereco] = useState(rolo.endereco);
  const [observacao, setObservacao] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erros, setErros] = useState<string[]>([]);

  useEffect(() => {
    const d = dialogRef.current;
    if (d && !d.open) d.showModal();
  }, []);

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
      dialogRef.current?.close();
    } else {
      setErros(r.erros);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={aoFechar}
      aria-labelledby="desm-titulo"
      className="m-auto w-[min(32rem,95vw)] max-h-[92dvh] rounded-md border border-outline-variant bg-surface-container-lowest p-0 text-on-surface backdrop:bg-inverse-surface/40 open:flex flex-col"
    >
      <div className="flex items-start justify-between gap-gutter-sm border-b border-outline-variant px-gutter-md py-gutter-sm sm:items-center sm:gap-gutter-md sm:px-gutter-lg sm:py-gutter-md">
        <div className="min-w-0">
          <h2 id="desm-titulo" className="font-headline text-headline-md text-on-surface">
            Desmembrar rolo · <span className="font-mono text-mono-md">{rolo.cpf}</span>
          </h2>
          <p className="font-body text-body-sm text-on-surface-variant">
            Cria um rolo filho (<span className="font-mono text-mono-sm">{rolo.numeroBase}-R</span>) herdando nota fiscal,
            fornecedor e artigo, e desconta do saldo atual ({formatarMetros(saldo)}).
          </p>
        </div>
        <Button
          variant="icon"
          size="icon"
          onClick={() => dialogRef.current?.close()}
          aria-label="Fechar"
          className="shrink-0"
        >
          <X className="size-[18px]" aria-hidden />
        </Button>
      </div>

      <div className="space-y-4 overflow-y-auto px-gutter-md py-gutter-md sm:px-gutter-lg">
        {erros.length > 0 ? (
          <div
            role="alert"
            className="rounded-md border border-error bg-error-container px-4 py-3 font-body text-body-sm text-on-error-container"
          >
            {erros.join(" · ")}
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="desm-qtd" className="font-body text-label-sm text-on-surface-variant">
              Metragem do novo rolo (metros) *
            </label>
            <Input
              id="desm-qtd"
              type="text"
              inputMode="decimal"
              value={quantidade}
              onChange={(e) => setQuantidade(e.target.value)}
              placeholder="Ex.: 8,50"
              className="w-full tabular"
            />
          </div>
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="desm-end" className="font-body text-label-sm text-on-surface-variant">
              Endereço do novo rolo
            </label>
            <Input
              id="desm-end"
              type="text"
              value={endereco}
              onChange={(e) => setEndereco(e.target.value)}
              placeholder="Ex.: G33"
              className="w-full font-mono text-mono-sm"
            />
          </div>
        </div>

        <div className="flex flex-col gap-gutter-xs">
          <label htmlFor="desm-qual" className="font-body text-label-sm text-on-surface-variant">
            Qualidade do rolo filho
          </label>
          <Select
            id="desm-qual"
            value={qualidade}
            onChange={(e) => setQualidade(e.target.value as QualidadeRolo)}
            className="w-full"
          >
            {QUALIDADES.map((q) => (
              <option key={q.id} value={q.id}>
                {q.nome}
              </option>
            ))}
          </Select>
        </div>

        <div className="flex flex-col gap-gutter-xs">
          <label htmlFor="desm-obs" className="font-body text-label-sm text-on-surface-variant">
            Motivo / observação
          </label>
          <Input
            id="desm-obs"
            type="text"
            value={observacao}
            onChange={(e) => setObservacao(e.target.value)}
            placeholder="Ex.: Trecho separado com fio puxado"
            className="w-full"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-gutter-sm border-t border-outline-variant px-gutter-md py-gutter-sm sm:px-gutter-lg sm:py-gutter-md">
        <Button variant="ghost" onClick={() => dialogRef.current?.close()} disabled={salvando}>
          Cancelar
        </Button>
        <Button variant="primary" onClick={salvar} carregando={salvando}>
          Criar rolo filho
        </Button>
      </div>
    </dialog>
  );
}
