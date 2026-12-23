"use client";

import Link from "next/link";
import { useBusca } from "@/components/shell/contexto-busca";
import { SearchInput } from "@/components/ui/search-input";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { filtrarPastas } from "@/lib/busca";
import { formatarData } from "@/lib/format";
import { MARCAS, corDaMarca, marcaPorNome } from "@/lib/marcas";
import type { ResumoPasta } from "@/lib/pasta-db";
import { coresDaFaixa } from "@/lib/pastas";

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
    <div className="flex flex-col gap-gutter-md">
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
    <div className="flex flex-col gap-gutter-lg">
      {porMarca(encontradas).map(([marca, suas]) => {
        const cor = marcaPorNome(marca);
        return (
          // A regra do quadro (22/12/2026): o fundo da marca e um conteiner
          // arredondado, como a coluna, e as pastas por cima sao quadradas,
          // como os cards.
          <section key={marca} className="flex flex-col gap-gutter-md rounded-xl bg-surface-container-high p-gutter-md">
            {/* O separador leva a cor da marca, como a faixa da ficha: e o
                mesmo tom no claro, no noturno e no papel. */}
            <h2 className="flex items-center gap-gutter-sm font-headline text-headline-md text-on-surface">
              <span
                aria-hidden
                className="h-6 w-1.5 rounded-full bg-surface-container-high"
                style={cor ? { backgroundColor: corDaMarca(cor).faixa } : undefined}
              />
              {marca}
              <span className="font-body text-body-sm text-on-surface-variant">
                {suas.length} pasta{suas.length === 1 ? "" : "s"}
              </span>
            </h2>

            <ul className="grid grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] gap-gutter-sm">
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

// A pasta com cara de pasta (23/12/2026): a orelha em cima a esquerda, o
// fundo da pasta aparecendo atras, as folhas das fichas saindo pela boca e a
// capa na frente, na cor da pasta (ou da marca) com a tinta dela — o mesmo par
// da faixa da ficha, que ja passa no contraste. No hover a capa desce um pouco e mostra
// as folhas, como a pasta que se abre.
function CartaoPasta({ pasta, cor }: { pasta: ResumoPasta; cor: { faixa: string; tinta: string } | null }) {
  const tinta = cor ? { backgroundColor: cor.faixa, color: cor.tinta } : undefined;
  return (
    <Link
      href={`/ficha-tecnica/pasta/${pasta.id}`}
      className="group relative isolate flex min-h-36 flex-1 flex-col pt-4 rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
    >
      {/* A orelha e o fundo: a mesma cor da capa, um tom abaixo. */}
      <span
        aria-hidden
        className="absolute left-0 top-0 h-5 w-[45%] rounded-t-md bg-surface-container-highest brightness-90 [clip-path:polygon(0_0,85%_0,100%_100%,0_100%)]"
        style={tinta}
      />
      <span
        aria-hidden
        className="absolute inset-x-0 bottom-0 top-4 rounded-md rounded-tl-none bg-surface-container-highest brightness-90"
        style={tinta}
      />
      {/* As folhas das fichas, saindo pela boca da pasta. */}
      <span aria-hidden className="absolute inset-x-3 top-5 h-8 rounded-sm border border-black/10 bg-white" />
      <span aria-hidden className="absolute inset-x-5 top-6 h-8 rounded-sm border border-black/10 bg-white" />

      <span
        className="relative mt-4 flex flex-1 flex-col gap-gutter-sm rounded-md border border-black/10 bg-surface-container-highest p-gutter-md text-on-surface shadow-sm transition-transform duration-state-change ease-state-change group-hover:translate-y-1 motion-reduce:transition-none"
        style={tinta}
      >
        <span className="flex flex-col">
          <span className="line-clamp-2 break-words font-headline text-title-md font-semibold">{pasta.nome}</span>
          <span className="font-body text-body-sm tabular-nums">
            {pasta.ano} · {pasta.fichas} ficha{pasta.fichas === 1 ? "" : "s"}
          </span>
        </span>
        <span className="mt-auto border-t border-black/15 pt-gutter-sm font-body text-label-sm tabular-nums">
          Alterada em {formatarData(pasta.alteradaEm)}
        </span>
      </span>
    </Link>
  );
}
