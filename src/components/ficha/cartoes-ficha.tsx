"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Shirt } from "lucide-react";
import { useBusca } from "@/components/shell/contexto-busca";
import { SearchInput } from "@/components/ui/search-input";
import { MenuFicha } from "@/components/ficha/menu-ficha";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { filtrarFichas, paginar, totalDePaginas } from "@/lib/busca";
import { textoOuTraco } from "@/lib/format";
import type { ResumoPasta } from "@/lib/pasta-db";

export type ResumoFicha = {
  readonly referencia: string;
  readonly descricao: string;
  readonly croquiUrl: string | null;
  readonly croquiAlt: string | null;
};

// Cliente por causa da busca e da paginacao. O croqui deixou de ser lido do
// localStorage: agora e caminho em disco e vem da pagina junto com o resto.
export function CartoesFicha({
  fichas,
  pastaAtual,
  pastas,
}: {
  fichas: readonly ResumoFicha[];
  pastaAtual: string;
  // As pastas de destino do menu do card. Vem da pagina e nao de um fetch
  // daqui: a lista ja foi lida no servidor junto com as fichas.
  pastas: readonly ResumoPasta[];
}) {
  const { termo, definirTermo } = useBusca();
  const [pagina, setPagina] = useState(1);

  const encontradas = filtrarFichas(fichas, termo);
  const paginas = totalDePaginas(encontradas.length);
  // A pagina e lida presa ao intervalo: filtrar encurta a lista, e a pagina
  // que sobrou da busca anterior anunciaria "3 de 1" com a tela vazia.
  const atual = Math.min(pagina, paginas);
  const visiveis = paginar(encontradas, atual);

  // A busca mora na pagina desde 22/12/2026, quando saiu da barra lateral. Fica
  // fora do vazio de proposito: quem buscou e nao achou precisa do campo para
  // apagar o termo.
  const busca = (
    <SearchInput
      rotulo="Buscar ficha por referência ou nome"
      placeholder="Buscar referência ou ficha..."
      value={termo}
      onChange={(e) => definirTermo(e.target.value)}
      className="w-full sm:w-80"
    />
  );

  if (encontradas.length === 0) {
    return (
      <div className="flex flex-col gap-gutter-md">
        {busca}
        <Card>
          <EmptyState
            titulo="Nenhuma ficha encontrada"
            descricao={`Nada corresponde a "${termo}". A busca procura pela referência e pelo nome da ficha.`}
          />
        </Card>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-gutter-lg">
      {busca}
      {/* Cinco por linha e o limite: a sexta coluna deixaria o croqui pequeno
          demais para reconhecer a peca, que e para isso que o card existe. */}
      <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-gutter-md">
        {visiveis.map((ficha) => {
          return (
            <li key={ficha.referencia} className="relative flex">
              <MenuFicha
                referencia={ficha.referencia}
                descricao={ficha.descricao}
                pastaAtual={pastaAtual}
                pastas={pastas}
              />
              <Link
                href={`/ficha-tecnica/${ficha.referencia}`}
                className="flex-1 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                {/* !p-0: o tailwind-merge nao conhece os tokens e deixava a folga do
                    Card em volta do croqui, que saia pela metade do tamanho. */}
                <Card className="h-full !p-0 overflow-hidden flex flex-col hover:bg-surface-container-low transition-colors duration-state-change ease-state-change">
                  {/* A caixa tem a proporcao em que o croqui e desenhado — a
                      mesma de .croqui-caixa, 209/135. Numa caixa em pe (3/4)
                      o desenho, que e deitado, ficava no meio de duas faixas
                      vazias que respondiam por metade da altura do card.
                      object-contain, nao cover: croqui e desenho, cortar a
                      peca pela metade tira justamente o que se quer
                      reconhecer. O fundo e papel branco nos dois temas: o
                      croqui e desenhado em folha branca, e qualquer tom da mesa
                      aparecia como faixa vazada dos lados do desenho. */}
                  {ficha.croquiUrl !== null ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={ficha.croquiUrl}
                      alt={ficha.croquiAlt ?? "Croqui anexado"}
                      className="aspect-[209/135] w-full object-contain bg-white"
                    />
                  ) : (
                    <span
                      aria-hidden
                      className="aspect-[209/135] w-full grid place-items-center bg-surface-container-low text-on-surface-variant"
                    >
                      <Shirt className="size-7" />
                    </span>
                  )}

                  {/* A referencia em cima e com o corpo maior: e por ela que a
                      casa procura peca — e o que esta escrito na ficha, na OP e
                      no que se fala —, enquanto o nome serve para reconhecer a
                      peca depois de achada. Em mono, porque e numero de serie e
                      se le digito a digito; o corpo sai de text-title-md, que
                      e o degrau da escala da casa com 16px e peso 600 — nao ha
                      mono acima de 12px nela, e familia e corpo sao classes
                      separadas. */}
                  <span className="flex flex-1 flex-col gap-gutter-xs border-t border-outline-variant/50 py-gutter-sm pl-3 pr-11">
                    <CardTitle className="text-title-md tabular-nums text-on-surface">
                      {textoOuTraco(ficha.referencia)}
                    </CardTitle>
                    <span className="font-body text-body-md text-balance text-on-surface-variant">
                      {textoOuTraco(ficha.descricao)}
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
            size="pagina"
            aria-label="Página anterior"
            disabled={atual === 1}
            onClick={() => setPagina(atual - 1)}
          >
            <ChevronLeft className="size-4" aria-hidden />
          </Button>
          <span aria-live="polite" className="font-body text-body-sm text-on-surface-variant">
            Página {atual} de {paginas}
          </span>
          <Button
            variant="icon"
            size="pagina"
            aria-label="Próxima página"
            disabled={atual === paginas}
            onClick={() => setPagina(atual + 1)}
          >
            <ChevronRight className="size-4" aria-hidden />
          </Button>
        </nav>
      ) : null}
    </div>
  );
}
