"use client";

import Link from "next/link";
import { Folder } from "lucide-react";
import { useBusca } from "@/components/shell/contexto-busca";
import { Card, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { filtrarPastas } from "@/lib/busca";
import { MARCAS, marcaPorNome } from "@/lib/marcas";
import type { ResumoPasta } from "@/lib/pasta-db";

// Na ordem de MARCAS, nao alfabetica: e a ordem em que a casa lista as marcas.
// Marca fora da lista (renomeada no cadastro, pasta antiga) vai para o fim em
// vez de desaparecer da tela com as pastas dentro.
function porMarca(pastas: readonly ResumoPasta[]): [string, ResumoPasta[]][] {
  const grupos = new Map<string, ResumoPasta[]>();
  for (const p of pastas) {
    const atual = grupos.get(p.marca);
    if (atual) atual.push(p);
    else grupos.set(p.marca, [p]);
  }
  const conhecidas: string[] = MARCAS.map((m) => m.nome).filter((n) => grupos.has(n));
  const resto = [...grupos.keys()].filter((n) => !conhecidas.includes(n)).sort();
  return [...conhecidas, ...resto].map((n) => [n, grupos.get(n)!]);
}

export function CartoesPasta({ pastas }: { pastas: readonly ResumoPasta[] }) {
  const { termo } = useBusca();
  const encontradas = filtrarPastas(pastas, termo);

  if (encontradas.length === 0) {
    return (
      <Card>
        <EmptyState
          titulo="Nenhuma pasta encontrada"
          descricao={`Nada corresponde a "${termo}". A busca procura pelo nome da pasta, pela marca e pelo ano.`}
        />
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-gutter-lg">
      {porMarca(encontradas).map(([marca, suas]) => {
        const cor = marcaPorNome(marca);
        return (
          <section key={marca} className="flex flex-col gap-gutter-md">
            {/* O separador leva a cor da marca, como a faixa da ficha: e o
                mesmo tom no claro, no noturno e no papel. */}
            <h2 className="flex items-center gap-gutter-sm font-headline text-headline-md text-on-surface">
              <span
                aria-hidden
                className="h-6 w-1.5 rounded-full bg-surface-container-high"
                style={cor ? { backgroundColor: cor.faixa } : undefined}
              />
              {marca}
              <span className="font-body text-body-sm text-on-surface-variant">
                {suas.length} pasta{suas.length === 1 ? "" : "s"}
              </span>
            </h2>

            <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-gutter-md">
              {suas.map((p) => (
                <li key={p.id} className="flex">
                  <Link
                    href={`/ficha-tecnica/pasta/${p.id}`}
                    className="flex-1 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    <Card className="h-full p-gutter-md flex items-start gap-gutter-sm hover:bg-surface-container-low transition-colors duration-state-change ease-state-change">
                      <Folder className="size-6 shrink-0 text-on-surface-variant" aria-hidden />
                      <span className="flex flex-col gap-gutter-xs min-w-0">
                        <CardTitle className="text-label-lg text-balance">{p.nome}</CardTitle>
                        <span className="font-body text-body-sm text-on-surface-variant">
                          {p.ano} · {p.fichas} ficha{p.fichas === 1 ? "" : "s"}
                        </span>
                      </span>
                    </Card>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
