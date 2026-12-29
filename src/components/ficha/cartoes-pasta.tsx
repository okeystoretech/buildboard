"use client";

import Link from "next/link";
import { Shirt } from "lucide-react";
import { useBusca } from "@/components/shell/contexto-busca";
import { SearchInput } from "@/components/ui/search-input";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { filtrarPastas } from "@/lib/busca";
import { MARCAS, corDaMarca, marcaPorNome } from "@/lib/marcas";
import type { ResumoPasta } from "@/lib/pasta-db";
import { coresDaFaixa } from "@/lib/pastas";
import { cn } from "@/lib/utils";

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
  const { termo, definirTermo } = useBusca();
  const encontradas = filtrarPastas(pastas, termo);

  // A busca mora na pagina desde 22/12/2026, quando saiu da barra lateral. Fica
  // fora do vazio de proposito: quem buscou e nao achou precisa do campo para
  // apagar o termo.
  return (
    <div className="flex flex-col gap-gutter-lg">
      <SearchInput
        rotulo="Buscar pasta por nome, marca ou ano"
        placeholder="Buscar pasta, marca ou ano..."
        value={termo}
        onChange={(e) => definirTermo(e.target.value)}
        className="w-full sm:w-80"
      />
      <Pastas encontradas={encontradas} termo={termo} />
    </div>
  );
}

function Pastas({ encontradas, termo }: { encontradas: readonly ResumoPasta[]; termo: string }) {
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
    // Uma secao por marca, uma embaixo da outra.
    <div className="flex flex-col gap-8">
      {porMarca(encontradas).map(([marca, suas]) => {
        const cor = marcaPorNome(marca);
        return (
          // Sem conteiner pintado desde 29/12/2026 (pedido da casa por pastas mais
          // leves): o fio debaixo do nome separa as marcas.
          <section key={marca} className="flex flex-col gap-gutter-md">
            {/* O separador leva a cor da marca, como a faixa da ficha: e o
                mesmo tom no claro, no noturno e no papel. */}
            <h2 className="flex items-center gap-gutter-sm border-b border-outline-variant pb-gutter-sm font-headline text-title-md text-on-surface">
              <span
                aria-hidden
                className="h-4 w-1 rounded-full bg-surface-container-high"
                style={cor ? { backgroundColor: corDaMarca(cor).faixa } : undefined}
              />
              {marca}
              <span className="font-body text-body-sm text-on-surface-variant">
                {suas.length} pasta{suas.length === 1 ? "" : "s"}
              </span>
            </h2>

            <ul className="grid grid-cols-2 gap-gutter-md sm:grid-cols-[repeat(auto-fill,minmax(11rem,1fr))]">
              {suas.map((p) => (
                <li key={p.id} className="flex">
                  <CartaoPasta pasta={p} cor={coresDaFaixa(p.cor, cor)} />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

// Onde cada folha assoma: a do ultimo croqui inteira no meio, as outras duas
// abertas em leque por tras dela.
const FOLHAS = [
  "left-[18%] top-[14%] w-[64%] group-hover:-translate-y-1",
  "left-[5%] top-[20%] w-[52%] -rotate-6 group-hover:-rotate-[8deg]",
  "right-[5%] top-[20%] w-[52%] rotate-6 group-hover:rotate-[8deg]",
];

// A silhueta de uma pasta aberta (29/12/2026): orelha e fundo no tom claro da
// cor dela, os croquis saindo pela boca e uma folha branca na frente com o
// essencial. A cor vem misturada ao branco do tema para uma cor forte escolhida
// na pasta nao virar um bloco pesado; no noturno entra menos dela.
function CartaoPasta({ pasta, cor }: { pasta: ResumoPasta; cor: { faixa: string; tinta: string } | null }) {
  const tom = { backgroundColor: `color-mix(in srgb, ${cor?.faixa ?? "hsl(var(--outline-variant))"} var(--tom), hsl(var(--surface-container-lowest)))` };
  return (
    <Link
      href={`/ficha-tecnica/pasta/${pasta.id}`}
      className="group flex min-w-0 flex-1 flex-col rounded-lg [--tom:60%] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary dark:[--tom:35%]"
    >
      <span aria-hidden className="h-2 w-2/5 rounded-t-md" style={tom} />
      <span className="flex flex-1 flex-col rounded-lg rounded-tl-none" style={tom}>
        <span aria-hidden className="relative block aspect-[2/1] overflow-hidden">
          {pasta.fichas === 0
            ? null
            : FOLHAS.slice(0, Math.max(1, pasta.croquis.length))
                .map((posicao, n) => (
                  <span
                    key={posicao}
                    className={cn(
                      "absolute grid aspect-[209/135] place-items-center overflow-hidden rounded-sm bg-white ring-1 ring-black/10 transition-transform duration-state-change ease-state-change motion-reduce:transform-none motion-reduce:transition-none",
                      posicao,
                    )}
                  >
                    {pasta.croquis[n] === undefined ? (
                      <Shirt className="size-6 text-on-surface-variant opacity-50" />
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={pasta.croquis[n]} alt="" loading="lazy" decoding="async" className="size-full object-contain" />
                    )}
                  </span>
                ))
                // A do meio por ultimo no HTML: e ela que fica por cima.
                .reverse()}
        </span>
        <span className="relative -mt-gutter-md flex flex-1 flex-col rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-gutter-sm transition-colors duration-state-change ease-state-change group-hover:border-outline motion-reduce:transition-none">
          <span className="line-clamp-2 break-words font-headline text-label-lg font-semibold text-on-surface">{pasta.nome}</span>
          <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
            {pasta.ano} · {pasta.fichas === 0 ? "vazia" : `${pasta.fichas} ficha${pasta.fichas === 1 ? "" : "s"}`}
          </span>
        </span>
      </span>
    </Link>
  );
}
