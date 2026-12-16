"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { criarOrdem } from "@/lib/acoes-ordens";
import { CONTEUDO_VAZIO } from "@/lib/conteudo";
import { DIFICULDADES, type Dificuldade } from "@/lib/ordens";

type Referencia = { referencia: string; descricao: string; marca: string };

/**
 * O "+" da coluna: cria um lote ali mesmo.
 *
 * O formulario e o "Nova ordem" que saiu da barra em deed843, quando a ordem
 * passou a nascer da ficha. Volta por coluna, e nao no topo da tela: a casa
 * pediu o botao na coluna, e com a coluna sabida nao ha o que escolher — por
 * isso o campo "Etapa" nao voltou junto.
 *
 * A referencia continua opcional. Com ela o card nasce completo (peca, marca,
 * grade e a miniatura do croqui vem da ficha); sem ela nasce o lote solto,
 * que o card ja sabia desenhar ("Sem referência").
 */
export function BotaoNovaOrdem({
  referencias,
  etapa,
  rotulo,
}: {
  referencias: readonly Referencia[];
  etapa: string;
  rotulo: string;
}) {
  const router = useRouter();
  const dialogo = useRef<HTMLDialogElement>(null);
  const [aberto, setAberto] = useState(false);
  const [referencia, setReferencia] = useState("");
  const [dificuldade, setDificuldade] = useState<Dificuldade>("indefinida");
  const [pecas, setPecas] = useState("");
  const [oficina, setOficina] = useState("");
  const [entrega, setEntrega] = useState("");
  const [erros, setErros] = useState<string[]>([]);
  const [ocupado, setOcupado] = useState(false);

  // Mesmo <dialog> nativo do resto do sistema: Esc, prisao de foco e inert do
  // fundo vem do navegador. Montado so depois de abrir: ha um destes por
  // coluna, e o quadro da casa tem 18 — sempre montados, seriam 18
  // formularios escondidos com a lista inteira de fichas dentro de cada um.
  useEffect(() => {
    const el = dialogo.current;
    if (el && aberto && !el.open) el.showModal();
  }, [aberto]);

  const abrir = () => {
    setReferencia("");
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
      conteudo: CONTEUDO_VAZIO,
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
      {/* Redondo e so o sinal, sem rotulo: ele se repete em toda coluna, e o
          nome da coluna ao lado ja diz onde o lote vai cair. O que ele faz
          fica no aria-label, para quem ouve a tela. */}
      <Button variant="icon" size="icon" onClick={abrir} aria-label={`Nova ordem em ${rotulo}`}>
        <Plus className="size-[18px]" aria-hidden />
      </Button>

      {aberto ? (
        <dialog
          ref={dialogo}
          onClose={() => setAberto(false)}
          aria-labelledby="dialogo-nova-ordem"
          className="m-auto w-full max-w-md flex-col gap-gutter-md rounded-lg bg-surface-container-lowest p-gutter-lg text-on-surface backdrop:bg-inverse-surface/40 open:flex"
        >
          <h2 id="dialogo-nova-ordem" className="font-headline text-headline-md">
            Nova ordem em {rotulo}
          </h2>
          <p className="font-body text-body-md text-on-surface-variant">
            O lote nasce nesta coluna. O número da OP sai do sistema, como a referência da ficha: o menor livre.
          </p>

          <Field
            label="Referência"
            ajuda="A peça da ficha técnica. De lá vêm a marca, a descrição, a grade e o croqui do card."
          >
            {(props) => (
              <Select {...props} value={referencia} onChange={(e) => setReferencia(e.target.value)}>
                <option value="">Sem referência</option>
                {referencias.map((r) => (
                  <option key={r.referencia} value={r.referencia}>
                    {r.referencia} · {r.descricao}
                  </option>
                ))}
              </Select>
            )}
          </Field>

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

            <Field label="Dificuldade">
              {(props) => (
                <Select {...props} value={dificuldade} onChange={(e) => setDificuldade(e.target.value as Dificuldade)}>
                  {DIFICULDADES.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.nome}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-gutter-sm">
            <Field label="Entrega">
              {(props) => <Input {...props} type="date" value={entrega} onChange={(e) => setEntrega(e.target.value)} />}
            </Field>

            <Field label="Oficina" ajuda="Onde o lote está: a facção, a mesa, o setor.">
              {(props) => (
                <Input {...props} value={oficina} onChange={(e) => setOficina(e.target.value)} placeholder="Ex.: Mesa 01" />
              )}
            </Field>
          </div>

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
      ) : null}
    </>
  );
}
