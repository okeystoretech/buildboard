"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Shirt } from "lucide-react";
import { useBusca } from "@/components/shell/contexto-busca";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { filtrarFichas, paginar, totalDePaginas } from "@/lib/busca";
import { textoOuTraco } from "@/lib/format";
import { useCroquisDosRascunhos } from "@/lib/rascunho";

export type ResumoFicha = { readonly referencia: string; readonly descricao: string };

// Cliente por um motivo so: a imagem da peca esta no rascunho do navegador,
// que o servidor nao ve. O resto do card e dado estatico vindo da pagina.
export function CartoesFicha({ fichas }: { fichas: readonly ResumoFicha[] }) {
  const { termo } = useBusca();
  const [pagina, setPagina] = useState(1);

  const encontradas = filtrarFichas(fichas, termo);
  const paginas = totalDePaginas(encontradas.length);
  // A pagina e lida presa ao intervalo: filtrar encurta a lista, e a pagina
  // que sobrou da busca anterior anunciaria "3 de 1" com a tela vazia.
  const atual = Math.min(pagina, paginas);
  const visiveis = paginar(encontradas, atual);
  const croquis = useCroquisDosRascunhos(visiveis.map((f) => `ficha:${f.referencia}`));

  if (encontradas.length === 0) {
    return (
      <Card>
        <EmptyState
          titulo="Nenhuma ficha encontrada"
          descricao={`Nada corresponde a "${termo}". A busca procura pela referência e pelo nome da ficha.`}
        />
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Cinco por linha e o limite: a sexta coluna deixaria o croqui pequeno
          demais para reconhecer a peca, que e para isso que o card existe. */}
      <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-gutter-md">
        {visiveis.map((ficha, i) => {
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
                      <Shirt className="size-7" />
                    </span>
                  )}

                  <span className="flex flex-col gap-gutter-xs p-gutter-sm">
                    <CardTitle className="text-label-lg text-balance">{textoOuTraco(ficha.descricao)}</CardTitle>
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

      {paginas > 1 ? (
        <nav aria-label="Paginação das fichas" className="flex items-center justify-center gap-gutter-md">
          <Button
            variant="icon"
            size="icon"
            aria-label="Página anterior"
            disabled={atual === 1}
            onClick={() => setPagina(atual - 1)}
          >
            <ChevronLeft className="size-5" aria-hidden />
          </Button>
          <span aria-live="polite" className="font-body text-body-sm text-on-surface-variant">
            Página {atual} de {paginas}
          </span>
          <Button
            variant="icon"
            size="icon"
            aria-label="Próxima página"
            disabled={atual === paginas}
            onClick={() => setPagina(atual + 1)}
          >
            <ChevronRight className="size-5" aria-hidden />
          </Button>
        </nav>
      ) : null}
    </div>
  );
}
