"use client";

import { useEffect, useRef } from "react";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

// Hoje a ficha tem uma aba, e ela aparece sozinha na lista. O dialogo existe
// com a lista desde o inicio para a segunda aba ser dado novo, nao tela nova.
export function BotaoImprimir({
  abas,
  selecionadas,
  aoMudar,
}: {
  abas: readonly { readonly id: string; readonly nome: string }[];
  selecionadas: readonly string[];
  aoMudar: (ids: string[]) => void;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const aberto = useRef(false);

  // <dialog> nativo: Esc, prisao de foco e inert do fundo vem do navegador.
  useEffect(() => {
    const el = dialogo.current;
    if (el !== null && !el.open && aberto.current) el.showModal();
  });

  const alternar = (id: string) =>
    aoMudar(selecionadas.includes(id) ? selecionadas.filter((s) => s !== id) : [...selecionadas, id]);

  function imprimir() {
    dialogo.current?.close();
    // O dialogo precisa sair do DOM antes do print, senao ele entra na folha.
    requestAnimationFrame(() => window.print());
  }

  return (
    <>
      <Button
        variant="secondary"
        size="compacto"
        onClick={() => {
          aberto.current = true;
          dialogo.current?.showModal();
        }}
      >
        <Printer className="size-4" aria-hidden />
        Imprimir
      </Button>

      <dialog
        ref={dialogo}
        aria-labelledby="imprimir-titulo"
        onClose={() => (aberto.current = false)}
        className="nao-imprime m-auto w-[min(26rem,92vw)] rounded-lg bg-surface-container-lowest text-on-surface p-gutter-lg backdrop:bg-inverse-surface/40 open:flex flex-col gap-gutter-md"
      >
        <h2 id="imprimir-titulo" className="font-headline text-headline-md">
          Imprimir ficha
        </h2>
        <p className="font-body text-body-md text-on-surface-variant">
          Escolha as abas que entram na folha. Sai em A4 paisagem, preto no branco, com os valores em vermelho.
        </p>
        <p className="font-body text-body-md text-on-surface-variant">
          Aba sem nada preenchido não sai no papel. Para tirar folha em branco, marque só abas vazias.
        </p>

        <fieldset className="flex flex-col gap-gutter-sm">
          <legend className="sr-only">Abas da ficha</legend>
          {abas.map((aba) => (
            <label key={aba.id} className="flex items-center gap-gutter-sm font-body text-body-md min-h-touch">
              <input
                type="checkbox"
                checked={selecionadas.includes(aba.id)}
                onChange={() => alternar(aba.id)}
                className="size-5 accent-primary"
              />
              {aba.nome}
            </label>
          ))}
        </fieldset>

        <div className="flex justify-end gap-gutter-sm">
          <Button variant="ghost" size="sm" onClick={() => dialogo.current?.close()}>
            Cancelar
          </Button>
          <Button size="sm" onClick={imprimir} disabled={selecionadas.length === 0}>
            Imprimir
          </Button>
        </div>
      </dialog>
    </>
  );
}
