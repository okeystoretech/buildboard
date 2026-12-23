"use client";

import Link from "next/link";
import { useBusca } from "@/components/shell/contexto-busca";
import { SearchInput } from "@/components/ui/search-input";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { filtrarPastas } from "@/lib/busca";
import { MARCAS, marcaPorNome } from "@/lib/marcas";
import { PAPEL_KRAFT } from "@/lib/pastas";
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
    // Kanban: uma coluna por marca, lado a lado. auto-fit em vez de um numero
    // de colunas porque MARCAS ainda vai crescer — com tres marcas a terceira
    // entra sozinha, sem mexer aqui. items-start para que a coluna curta nao
    // estique ate a altura da maior.
    <div className="grid grid-cols-1 gap-gutter-lg items-start">
      {porMarca(encontradas).map(([marca, suas]) => {
        const cor = marcaPorNome(marca);
        return (
          // Folha branca (`-lowest`) como todo cartao do sistema: o `-low`
          // (#F3F4F1) ao lado das tabelas brancas parecia outro papel.
          <section
            key={marca}
            className="flex flex-col gap-gutter-md rounded-lg bg-surface-container-lowest p-gutter-md"
          >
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

            <ul className="grid grid-cols-[repeat(auto-fill,7.5rem)] gap-gutter-md">
              {suas.map((p) => (
                <li key={p.id} className="flex">
                  <PastaKraft
                    href={`/ficha-tecnica/pasta/${p.id}`}
                    nome={p.nome}
                    detalhe={`${p.ano} · ${p.fichas} ficha${p.fichas === 1 ? "" : "s"}`}
                    corAba={cor?.faixa ?? null}
                  />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

// A pasta de papel kraft, minimalista: corpo, etiqueta com o nome e a aba
// lateral na cor da marca, como a faixa da ficha.
function PastaKraft({
  href,
  nome,
  detalhe,
  corAba,
}: {
  href: string;
  nome: string;
  detalhe: string;
  corAba: string | null;
}) {
  return (
    <Link
      href={href}
      title={nome}
      className="group relative flex-1 rounded-md pr-[10%] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
    >
      {/* A aba sai de tras do corpo: so a ponta colorida aparece. */}
      <span
        aria-hidden
        className="absolute right-0 top-[14%] h-[26%] w-[13%] rounded-r-sm"
        style={{ backgroundColor: corAba ?? PAPEL_KRAFT.dobra }}
      />
      <span
        className="relative z-10 flex aspect-[4/5] flex-col gap-1.5 rounded-sm p-2 transition-transform duration-state-change ease-state-change group-hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-y-0"
        style={{
          backgroundColor: PAPEL_KRAFT.corpo,
          boxShadow: `inset -2px 0 0 ${PAPEL_KRAFT.dobra}`,
          color: PAPEL_KRAFT.tinta,
        }}
      >
        <span
          className="line-clamp-2 break-words rounded-[2px] px-1.5 py-1 font-body text-label-sm font-semibold"
          style={{ backgroundColor: PAPEL_KRAFT.etiqueta }}
        >
          {nome}
        </span>
        <span className="mt-auto font-body text-label-sm">{detalhe}</span>
      </span>
    </Link>
  );
}
