"use client";

import { useRef, useState } from "react";
import { History, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { lerHistoricoFicha } from "@/lib/acoes-ficha";
import type { EventoFichaNaTela } from "@/lib/ficha-db";
import { ROTULOS } from "@/lib/ficha";
import { formatarMomento } from "@/lib/format";

/**
 * O historico da data de liberacao e das contagens de prova e repilotagem.
 * Buscado so quando o dialogo abre, como o historico do lote: a ficha desce
 * sem ele. Nao tem apagar nem editar: log que se mexe nao e log.
 */
export function HistoricoLiberacao({ referencia }: { referencia: string }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  // null enquanto nao chegou: lista vazia e "nunca mudou", que e outra coisa.
  const [eventos, setEventos] = useState<EventoFichaNaTela[] | null>(null);
  const [erro, setErro] = useState(false);

  function abrir() {
    setEventos(null);
    setErro(false);
    dialogo.current?.showModal();
    lerHistoricoFicha(referencia).then(setEventos, () => setErro(true));
  }

  return (
    <>
      <Button variant="secondary" size="compacto" onClick={abrir} disabled={referencia === ""}>
        <History className="size-4" aria-hidden />
        Histórico
      </Button>

      <dialog
        ref={dialogo}
        aria-labelledby="historico-liberacao-titulo"
        onClick={(e) => e.target === e.currentTarget && dialogo.current?.close()}
        className="nao-imprime m-auto max-h-[80dvh] w-[min(34rem,92vw)] rounded-lg bg-surface-container-lowest p-gutter-lg text-on-surface backdrop:bg-inverse-surface/40 open:flex flex-col gap-gutter-md"
      >
        <div className="flex items-center justify-between gap-gutter-sm">
          <h2 id="historico-liberacao-titulo" className="font-headline text-headline-md">
            Histórico da liberação
          </h2>
          <Button variant="ghost" size="icon" aria-label="Fechar" onClick={() => dialogo.current?.close()}>
            <X className="size-[18px]" aria-hidden />
          </Button>
        </div>
        <p className="font-body text-body-md text-on-surface-variant">
          Data de liberação, quantidade de provas e de repilotagens: cada mudança gravada, com quem gravou.
        </p>

        <div role="status" className="min-h-0 overflow-y-auto">
          {erro ? (
            <p className="font-body text-body-md text-error">Não foi possível ler o histórico.</p>
          ) : eventos === null ? (
            <p className="font-body text-body-md text-on-surface-variant">Carregando…</p>
          ) : eventos.length === 0 ? (
            <p className="font-body text-body-md text-on-surface-variant">Nenhuma alteração registrada ainda.</p>
          ) : (
            <ol className="flex flex-col divide-y divide-outline-variant">
              {eventos.map((e) => (
                <li key={e.id} className="flex flex-col gap-0.5 py-gutter-sm font-body text-body-md">
                  <span>
                    <strong className="font-semibold">{ROTULOS[e.campo] ?? e.campo}</strong>: {e.de === "" ? "—" : e.de} →{" "}
                    {e.para === "" ? "—" : e.para}
                  </span>
                  <span className="text-label-sm text-on-surface-variant">
                    {formatarMomento(e.quando)} · {e.quem ?? "pelo sistema"}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </dialog>
    </>
  );
}
