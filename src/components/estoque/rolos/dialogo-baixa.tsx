"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { registrarBaixa } from "@/lib/acoes-rolos";
import {
  saldoDoRolo,
  type ResumoOrdemParaBaixa,
  type RoloNaTela,
  type TipoMovimentacao,
} from "@/lib/rolos";
import { formatarMetros } from "@/lib/format";

const TIPOS_BAIXA: readonly { id: Exclude<TipoMovimentacao, "desmembramento">; nome: string }[] = [
  { id: "producao", nome: "Produção (ordem de corte / produção)" },
  { id: "piloto", nome: "Piloto" },
  { id: "devolucao", nome: "Devolução ao fornecedor" },
  { id: "ajuste", nome: "Ajuste manual (aceita valor negativo para estorno)" },
];

export function DialogoBaixa({
  rolo,
  ordens,
  aoFechar,
  aoSalvar,
}: {
  rolo: RoloNaTela;
  ordens: readonly ResumoOrdemParaBaixa[];
  aoFechar: () => void;
  aoSalvar: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const saldo = saldoDoRolo(rolo);
  const [tipo, setTipo] = useState<Exclude<TipoMovimentacao, "desmembramento">>("producao");
  const [quantidade, setQuantidade] = useState("");
  const [ordemNumero, setOrdemNumero] = useState("");
  const [referenciaOc, setReferenciaOc] = useState("");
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
    if (!Number.isFinite(qtd) || qtd === 0) {
      setErros(["Informe uma quantidade válida em metros."]);
      return;
    }

    setSalvando(true);
    const r = await registrarBaixa(rolo.id, {
      tipo,
      quantidadeM: qtd,
      ordemNumero: ordemNumero || null,
      referenciaOc,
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
      aria-labelledby="baixa-titulo"
      className="m-auto w-[min(32rem,95vw)] max-h-[92dvh] rounded-md border border-outline-variant bg-surface-container-lowest p-0 text-on-surface backdrop:bg-inverse-surface/40 open:flex flex-col"
    >
      <div className="flex items-start justify-between gap-gutter-sm border-b border-outline-variant px-gutter-md py-gutter-sm sm:items-center sm:gap-gutter-md sm:px-gutter-lg sm:py-gutter-md">
        <div className="min-w-0">
          <h2 id="baixa-titulo" className="font-headline text-headline-md text-on-surface">
            Registrar baixa · <span className="font-mono text-mono-md">{rolo.cpf}</span>
          </h2>
          <p className="font-body text-body-sm text-on-surface-variant">
            Saldo disponível: <strong className="font-body tabular text-on-surface">{formatarMetros(saldo)}</strong>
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

        <div className="flex flex-col gap-gutter-xs">
          <label htmlFor="baixa-tipo" className="font-body text-label-sm text-on-surface-variant">
            Tipo de movimentação
          </label>
          <Select
            id="baixa-tipo"
            value={tipo}
            onChange={(e) => setTipo(e.target.value as Exclude<TipoMovimentacao, "desmembramento">)}
            className="w-full"
          >
            {TIPOS_BAIXA.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nome}
              </option>
            ))}
          </Select>
        </div>

        <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="baixa-qtd" className="font-body text-label-sm text-on-surface-variant">
              Quantidade retirada (metros) *
            </label>
            <Input
              id="baixa-qtd"
              type="text"
              inputMode="decimal"
              value={quantidade}
              onChange={(e) => setQuantidade(e.target.value)}
              placeholder="Ex.: 12,50"
              className="w-full tabular"
            />
          </div>
          <div className="flex items-end">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setQuantidade(String(saldo).replace(".", ","))}
              disabled={saldo <= 0}
              className="w-full"
            >
              Baixar saldo total ({formatarMetros(saldo)})
            </Button>
          </div>
        </div>

        {tipo === "producao" || tipo === "piloto" ? (
          <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="baixa-op" className="font-body text-label-sm text-on-surface-variant">
                Ordem de produção (opcional)
              </label>
              <Select
                id="baixa-op"
                value={ordemNumero}
                onChange={(e) => setOrdemNumero(e.target.value)}
                className="w-full"
              >
                <option value="">Sem ordem de produção vinculada</option>
                {ordens.map((o) => (
                  <option key={o.numero} value={o.numero}>
                    {o.numero}
                    {o.referencia ? ` · Ref ${o.referencia}` : ""}
                    {o.descricao ? ` (${o.descricao})` : ""}
                  </option>
                ))}
              </Select>
            </div>
            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="baixa-oc" className="font-body text-label-sm text-on-surface-variant">
                Número da ordem de corte ou referência
              </label>
              <Input
                id="baixa-oc"
                type="text"
                value={referenciaOc}
                onChange={(e) => setReferenciaOc(e.target.value)}
                placeholder="Ex.: 1592026/1602026"
                className="w-full font-mono text-mono-sm"
              />
            </div>
          </div>
        ) : null}

        <div className="flex flex-col gap-gutter-xs">
          <label htmlFor="baixa-obs" className="font-body text-label-sm text-on-surface-variant">
            Observação
          </label>
          <Input
            id="baixa-obs"
            type="text"
            value={observacao}
            onChange={(e) => setObservacao(e.target.value)}
            placeholder="Opcional"
            className="w-full"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-gutter-sm border-t border-outline-variant px-gutter-md py-gutter-sm sm:px-gutter-lg sm:py-gutter-md">
        <Button variant="ghost" onClick={() => dialogRef.current?.close()} disabled={salvando}>
          Cancelar
        </Button>
        <Button variant="primary" onClick={salvar} carregando={salvando}>
          Confirmar baixa
        </Button>
      </div>
    </dialog>
  );
}
