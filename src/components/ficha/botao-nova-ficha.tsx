"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MARCAS, type Marca } from "@/lib/marcas";

export function BotaoNovaFicha() {
  const [aberto, setAberto] = useState(false);
  const [marca, setMarca] = useState<Marca>(MARCAS[0]);
  const dialogo = useRef<HTMLDialogElement>(null);
  const router = useRouter();

  // Mesmo <dialog> nativo da gaveta do shell: Esc, prisao de foco e inert do
  // fundo vem do navegador.
  useEffect(() => {
    const el = dialogo.current;
    if (!el) return;
    if (aberto && !el.open) el.showModal();
    if (!aberto && el.open) el.close();
  }, [aberto]);

  return (
    <>
      <Button onClick={() => setAberto(true)}>
        <Plus className="size-5" aria-hidden />
        Nova ficha
      </Button>

      <dialog
        ref={dialogo}
        onClose={() => setAberto(false)}
        aria-labelledby="titulo-nova-ficha"
        className="m-auto w-full max-w-md rounded-lg bg-surface-container-lowest text-on-surface p-gutter-lg backdrop:bg-inverse-surface/40 open:flex flex-col gap-gutter-md"
      >
        <h2 id="titulo-nova-ficha" className="font-headline text-headline-md">
          Nova ficha
        </h2>
        <p className="font-body text-body-md text-on-surface-variant">
          Para qual marca? A marca entra no cabeçalho da ficha e vai com ela para a facção.
        </p>

        <fieldset className="flex flex-col gap-gutter-xs">
          <legend className="sr-only">Marca</legend>
          {MARCAS.map((m) => (
            <label
              key={m.slug}
              className="flex items-center gap-gutter-sm px-gutter-sm py-2 min-h-touch rounded-md border border-outline-variant cursor-pointer hover:bg-surface-container-low transition-colors duration-state-change has-[:checked]:border-primary has-[:checked]:bg-secondary-container has-[:checked]:text-on-secondary-container"
            >
              <input
                type="radio"
                name="marca"
                value={m.slug}
                checked={marca.slug === m.slug}
                onChange={() => setMarca(m)}
                className="size-4 accent-primary"
              />
              <span className="font-body text-label-lg">{m.nome}</span>
            </label>
          ))}
        </fieldset>

        <div className="flex justify-end gap-gutter-sm">
          <Button variant="secondary" onClick={() => setAberto(false)}>
            Cancelar
          </Button>
          <Button onClick={() => router.push(`/ficha-tecnica/nova/${marca.slug}`)}>
            Criar ficha
          </Button>
        </div>
      </dialog>
    </>
  );
}
