"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { registrarBaixa } from "@/lib/acoes-estoque";
import {
  saldoDoRolo,
  type ResumoOrdemParaBaixa,
  type RoloNaTela,
  type TipoMovimentacao,
} from "@/lib/estoque";
import { formatarMetros } from "@/lib/format";

const TIPOS_BAIXA: readonly { id: Exclude<TipoMovimentacao, "desmembramento">; nome: string }[] = [
  { id: "producao", nome: "Produção (OC/OP)" },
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
  const saldo = saldoDoRolo(rolo);
  const [tipo, setTipo] = useState<Exclude<TipoMovimentacao, "desmembramento">>("producao");
  const [quantidade, setQuantidade] = useState("");
  const [ordemNumero, setOrdemNumero] = useState("");
  const [referenciaOc, setReferenciaOc] = useState("");
  const [observacao, setObservacao] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erros, setErros] = useState<string[]>([]);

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
      aoFechar();
    } else {
      setErros(r.erros);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Registrar baixa no rolo ${rolo.cpf}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/40 p-4"
    >
      <div className="w-full max-w-lg rounded-xl border border-outline-variant bg-surface-container-lowest shadow-xl">
        <div className="flex items-center justify-between border-b border-outline-variant px-6 py-4">
          <div>
            <h2 className="font-display text-title-md text-on-surface">
              Registrar baixa · CPF {rolo.cpf}
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Saldo disponível: <strong className="tabular text-on-surface">{formatarMetros(saldo)}</strong>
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

          <div>
            <label htmlFor="baixa-tipo" className="block font-body text-label-sm text-on-surface">
              Tipo de movimentação
            </label>
            <select
              id="baixa-tipo"
              value={tipo}
              onChange={(e) => setTipo(e.target.value as Exclude<TipoMovimentacao, "desmembramento">)}
              className="mt-1 w-full min-h-touch rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-2 font-body text-body-md text-on-surface"
            >
              {TIPOS_BAIXA.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nome}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="baixa-qtd" className="block font-body text-label-sm text-on-surface">
                Quantidade (m) *
              </label>
              <input
                id="baixa-qtd"
                type="text"
                inputMode="decimal"
                value={quantidade}
                onChange={(e) => setQuantidade(e.target.value)}
                placeholder="Ex.: 12,50"
                className="mt-1 w-full min-h-touch rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-2 font-body text-body-md text-on-surface tabular"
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
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="baixa-op" className="block font-body text-label-sm text-on-surface">
                  Ordem de produção (opcional)
                </label>
                <select
                  id="baixa-op"
                  value={ordemNumero}
                  onChange={(e) => setOrdemNumero(e.target.value)}
                  className="mt-1 w-full min-h-touch rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-2 font-body text-body-md text-on-surface"
                >
                  <option value="">Sem OP vinculada</option>
                  {ordens.map((o) => (
                    <option key={o.numero} value={o.numero}>
                      {o.numero}
                      {o.referencia ? ` · Ref ${o.referencia}` : ""}
                      {o.descricao ? ` (${o.descricao})` : ""}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="baixa-oc" className="block font-body text-label-sm text-on-surface">
                  OC / Referência livre
                </label>
                <input
                  id="baixa-oc"
                  type="text"
                  value={referenciaOc}
                  onChange={(e) => setReferenciaOc(e.target.value)}
                  placeholder="Ex.: 1592026/1602026"
                  className="mt-1 w-full min-h-touch rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-2 font-mono text-body-md text-on-surface"
                />
              </div>
            </div>
          ) : null}

          <div>
            <label htmlFor="baixa-obs" className="block font-body text-label-sm text-on-surface">
              Observação
            </label>
            <input
              id="baixa-obs"
              type="text"
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
              placeholder="Opcional"
              className="mt-1 w-full min-h-touch rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-2 font-body text-body-md text-on-surface"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-outline-variant px-6 py-4">
          <Button variant="secondary" onClick={aoFechar} disabled={salvando}>
            Cancelar
          </Button>
          <Button variant="primary" onClick={salvar} carregando={salvando}>
            Confirmar baixa
          </Button>
        </div>
      </div>
    </div>
  );
}
