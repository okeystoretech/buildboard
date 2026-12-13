"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { criarOrdem } from "@/lib/acoes-ordens";
import { DIFICULDADES, type Dificuldade, type EtapaOrdem } from "@/lib/ordens";

type Referencia = { referencia: string; descricao: string; marca: string };

const SELECT =
  "bg-surface-container-lowest text-on-surface border border-outline-variant rounded-sm px-3 py-2 min-h-touch font-body text-body-md";

export function BotaoNovaOrdem({
  referencias,
  etapas,
  proximo,
}: {
  referencias: readonly Referencia[];
  etapas: readonly EtapaOrdem[];
  proximo: string;
}) {
  const router = useRouter();
  const dialogo = useRef<HTMLDialogElement>(null);
  const [aberto, setAberto] = useState(false);
  const [referencia, setReferencia] = useState("");
  const [etapa, setEtapa] = useState(etapas[0]?.id ?? "");
  const [dificuldade, setDificuldade] = useState<Dificuldade>("indefinida");
  const [pecas, setPecas] = useState("");
  const [oficina, setOficina] = useState("");
  const [entrega, setEntrega] = useState("");
  const [erros, setErros] = useState<string[]>([]);
  const [ocupado, setOcupado] = useState(false);

  // Mesmo <dialog> nativo do resto do sistema: Esc, prisao de foco e inert do
  // fundo vem do navegador.
  useEffect(() => {
    const el = dialogo.current;
    if (!el) return;
    if (aberto && !el.open) el.showModal();
    if (!aberto && el.open) el.close();
  }, [aberto]);

  const abrir = () => {
    setReferencia("");
    setEtapa(etapas[0]?.id ?? "");
    setDificuldade("indefinida");
    setPecas("");
    setOficina("");
    setEntrega("");
    setErros([]);
    setAberto(true);
  };

  const confirmar = async () => {
    setOcupado(true);
    const r = await criarOrdem({
      referencia: referencia === "" ? null : referencia,
      etapa,
      dificuldade,
      pecas: Number(pecas),
      oficina,
      descricao: "",
      // Data sem hora, lida como UTC: a OP marca um dia de calendario, e
      // new Date("2026-12-18") no fuso local viraria 17/12 em meio mundo.
      entregaEm: entrega === "" ? null : new Date(`${entrega}T00:00:00Z`),
    });
    setOcupado(false);
    if (!r.ok) {
      setErros(r.erros);
      return;
    }
    setAberto(false);
    router.refresh();
  };

  return (
    <>
      <Button onClick={abrir}>
        <Plus className="size-5" aria-hidden />
        Nova ordem
      </Button>

      <dialog
        ref={dialogo}
        onClose={() => setAberto(false)}
        aria-labelledby="dialogo-nova-ordem"
        className="m-auto w-full max-w-md flex-col gap-gutter-md rounded-lg bg-surface-container-lowest p-gutter-lg text-on-surface backdrop:bg-inverse-surface/40 open:flex"
      >
        <h2 id="dialogo-nova-ordem" className="font-headline text-headline-md">
          Nova ordem de produção
        </h2>
        <p className="font-body text-body-md text-on-surface-variant">
          A ordem nasce como {proximo}. O número sai do sistema, como a referência da ficha: a menor livre.
        </p>

        <Field label="Referência" ajuda="A peça da ficha técnica. De lá vêm a marca, a descrição e a grade do card.">
          {(props) => (
            <select
              {...props}
              value={referencia}
              onChange={(e) => setReferencia(e.target.value)}
              className={SELECT}
            >
              <option value="">Sem referência</option>
              {referencias.map((r) => (
                <option key={r.referencia} value={r.referencia}>
                  {r.referencia} · {r.descricao}
                </option>
              ))}
            </select>
          )}
        </Field>

        <div className="grid grid-cols-2 gap-gutter-sm">
          <Field label="Etapa">
            {(props) => (
              <select
                {...props}
                value={etapa}
                onChange={(e) => setEtapa(e.target.value)}
                className={SELECT}
              >
                {etapas.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.rotulo}
                  </option>
                ))}
              </select>
            )}
          </Field>

          <Field label="Dificuldade">
            {(props) => (
              <select
                {...props}
                value={dificuldade}
                onChange={(e) => setDificuldade(e.target.value as Dificuldade)}
                className={SELECT}
              >
                {DIFICULDADES.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.nome}
                  </option>
                ))}
              </select>
            )}
          </Field>
        </div>

        <div className="grid grid-cols-2 gap-gutter-sm">
          <Field label="Peças" obrigatorio>
            {(props) => (
              <Input
                {...props}
                inputMode="numeric"
                value={pecas}
                onChange={(e) => setPecas(e.target.value.replace(/\D/g, ""))}
                placeholder="Ex.: 180"
              />
            )}
          </Field>

          <Field label="Entrega">
            {(props) => <Input {...props} type="date" value={entrega} onChange={(e) => setEntrega(e.target.value)} />}
          </Field>
        </div>

        <Field label="Oficina" ajuda="Onde o lote está: a facção, a mesa, o setor.">
          {(props) => (
            <Input {...props} value={oficina} onChange={(e) => setOficina(e.target.value)} placeholder="Ex.: Mesa 01" />
          )}
        </Field>

        {erros.length === 0 ? null : (
          <p
            role="alert"
            className="rounded-md bg-error-container px-gutter-md py-gutter-sm font-body text-body-md text-on-error-container"
          >
            {erros.join(" ")}
          </p>
        )}

        <div className="flex justify-end gap-gutter-sm">
          <Button variant="secondary" onClick={() => setAberto(false)} disabled={ocupado}>
            Cancelar
          </Button>
          <Button onClick={confirmar} disabled={pecas === "" || ocupado} carregando={ocupado}>
            Criar ordem
          </Button>
        </div>
      </dialog>
    </>
  );
}
