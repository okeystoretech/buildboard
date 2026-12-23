"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { criarEtapa } from "@/lib/acoes-ordens";
import { Paleta } from "@/components/ordens/paleta";
import { CORES_ETAPA } from "@/lib/ordens";
import { cn } from "@/lib/utils";

// Mesma forma de pilula dos outros dialogos do quadro, como ja estava
// repetida em botao-tags.
const PILULA = "flex items-center gap-2 rounded-sm px-3 py-1.5 font-body text-label-sm";

/**
 * Criar coluna, e so isso.
 *
 * Editar saiu daqui para o lapis no cabecalho de cada coluna
 * (botao-editar-coluna.tsx): a coluna que se quer mudar esta na tela, e
 * escolhe-la de novo numa lista dentro deste dialogo era um passo a mais para
 * dizer o que o dedo ja apontou. Aqui ficou a unica acao que nao tem coluna
 * nenhuma para apontar, porque ela ainda nao existe.
 */
export function BotaoColunas({ quadroId }: { quadroId: string }) {
  const router = useRouter();
  const dialogo = useRef<HTMLDialogElement>(null);
  const [aberto, setAberto] = useState(false);
  const [erros, setErros] = useState<string[]>([]);
  const [ocupado, setOcupado] = useState(false);

  const [nova, setNova] = useState("");
  const [cor, setCor] = useState<string>(CORES_ETAPA[0].id);
  const [novaEncerra, setNovaEncerra] = useState(false);

  // Mesmo <dialog> nativo do resto do sistema: Esc, prisao de foco e inert do
  // fundo vem do navegador.
  useEffect(() => {
    const el = dialogo.current;
    if (!el) return;
    if (aberto && !el.open) el.showModal();
    if (!aberto && el.open) el.close();
  }, [aberto]);

  const abrir = () => {
    setNova("");
    setCor(CORES_ETAPA[0].id);
    setNovaEncerra(false);
    setErros([]);
    setAberto(true);
  };

  const criar = async () => {
    setOcupado(true);
    const r = await criarEtapa(quadroId, { rotulo: nova, cor, encerra: novaEncerra });
    setOcupado(false);
    if (!r.ok) {
      setErros(r.erros ?? ["Não foi possível criar a coluna."]);
      return;
    }
    setAberto(false);
    router.refresh();
  };

  return (
    <>
      {/* So o "+", no vao depois da ultima coluna (22/12/2026): a coluna nova
          nasce no fim da fila, e o botao fica onde ela vai aparecer. Sem
          rotulo a vista, o nome vai no aria-label e no title. Secundario, e
          nao cheio: criar coluna e coisa de uma vez por mes. */}
      <Button variant="secondary" size="icon" onClick={abrir} aria-label="Nova coluna" title="Nova coluna">
        <Plus className="size-[18px]" aria-hidden />
      </Button>

      <dialog
        ref={dialogo}
        onClose={() => setAberto(false)}
        aria-label="Nova coluna"
        className="m-auto w-full max-w-md flex-col gap-gutter-md rounded-lg bg-surface-container-lowest p-gutter-lg text-on-surface backdrop:bg-inverse-surface/40 open:flex"
      >
        <div className="flex flex-col gap-gutter-xs">
          <h2 className="font-headline text-title-md">Nova coluna</h2>
          <p className="font-body text-body-sm text-on-surface-variant">
            Ela entra no fim da fila. Para mudar o nome, a cor ou o lugar de uma coluna que já existe, use o lápis no
            cabeçalho dela, no quadro.
          </p>
        </div>

        {erros.length === 0 ? null : (
          <ul
            role="alert"
            className="flex flex-col gap-1 rounded-md bg-error-container px-gutter-md py-gutter-sm font-body text-body-sm text-on-error-container"
          >
            {erros.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        )}

        <Field label="Nome">
          {(props) => (
            <Input
              {...props}
              value={nova}
              maxLength={40}
              autoFocus
              placeholder="Ex.: Piloto"
              onChange={(e) => setNova(e.target.value)}
            />
          )}
        </Field>

        <Paleta nome="cor-da-coluna-nova" valor={cor} aoEscolher={setCor} />

        {/* A coluna nova nasce no fim da fila, mas nao no fim do FLUXO: quem
            encerra continua sendo a marcada. Daqui ela ja pode nascer
            encerrando, que e o caso de quem esta montando o quadro. */}
        <label
          className={cn(
            PILULA,
            "mr-auto cursor-pointer border",
            "ring-offset-surface-container-lowest focus-within:ring-2 focus-within:ring-on-surface focus-within:ring-offset-2",
            novaEncerra
              ? "border-transparent bg-primary-container text-on-primary-container"
              : "border-outline-variant text-on-surface-variant",
          )}
        >
          <input
            type="checkbox"
            checked={novaEncerra}
            onChange={(e) => setNovaEncerra(e.target.checked)}
            className="sr-only"
          />
          Encerra o lote aqui
        </label>

        <div className="flex items-center gap-gutter-xs">
          <Button disabled={ocupado || nova.trim() === ""} onClick={() => void criar()}>
            Criar coluna
          </Button>
          <Button variant="secondary" onClick={() => setAberto(false)}>
            Cancelar
          </Button>
        </div>
      </dialog>
    </>
  );
}
