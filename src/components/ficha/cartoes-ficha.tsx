"use client";

import Link from "next/link";
import { Shirt } from "lucide-react";
import { Card, CardTitle } from "@/components/ui/card";
import { textoOuTraco } from "@/lib/format";
import { useCroquisDosRascunhos } from "@/lib/rascunho";

export type ResumoFicha = { readonly referencia: string; readonly descricao: string };

// Cliente por um motivo so: a imagem da peca esta no rascunho do navegador,
// que o servidor nao ve. O resto do card e dado estatico vindo da pagina.
export function CartoesFicha({ fichas }: { fichas: readonly ResumoFicha[] }) {
  const croquis = useCroquisDosRascunhos(fichas.map((f) => `ficha:${f.referencia}`));

  return (
    <ul className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-gutter-md">
      {fichas.map((ficha, i) => {
        const croqui = croquis[i];
        return (
          <li key={ficha.referencia} className="flex">
            <Link
              href={`/ficha-tecnica/${ficha.referencia}`}
              className="flex-1 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <Card className="h-full p-0 overflow-hidden flex flex-col hover:bg-surface-container-low transition-colors duration-state-change ease-state-change">
                {/* object-contain, nao cover: croqui e desenho, cortar a peca
                    pela metade tira justamente o que se quer reconhecer. */}
                {croqui ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={croqui.url}
                    alt={croqui.alt}
                    className="aspect-[3/4] w-full object-contain bg-surface-container-low"
                  />
                ) : (
                  <span
                    aria-hidden
                    className="aspect-[3/4] w-full grid place-items-center bg-surface-container-low text-on-surface-variant"
                  >
                    <Shirt className="size-8" />
                  </span>
                )}

                <span className="flex flex-col gap-gutter-xs p-gutter-md">
                  <CardTitle className="text-title-md text-balance">{textoOuTraco(ficha.descricao)}</CardTitle>
                  <span className="font-mono text-mono-sm text-on-surface-variant">
                    {textoOuTraco(ficha.referencia)}
                  </span>
                </span>
              </Card>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
