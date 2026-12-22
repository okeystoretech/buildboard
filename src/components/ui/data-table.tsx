"use client";

import { useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LINHAS_POR_PAGINA, paginar, paginasVisiveis, totalDePaginas } from "@/lib/busca";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/components/ui/empty-state";

export type Coluna<T> = {
  chave: string;
  titulo: string;
  numerica?: boolean;
  celula: (linha: T) => ReactNode;
};

type Props<T> = {
  legenda: string;
  colunas: Coluna<T>[];
  linhas: T[];
  chaveDe: (linha: T) => string;
  vazio?: { titulo: string; descricao: string; acao?: ReactNode };
  className?: string;
};

// Sem zebra: o contorno e os divisores ja separam o que e de cada linha, e a
// faixa alternada competiria com a cor de etapa das celulas.
export function DataTable<T>({ legenda, colunas, linhas, chaveDe, vazio, className }: Props<T>) {
  const [pagina, setPagina] = useState(1);
  // Lista trocada volta para a primeira pagina. Sem isto, quem estava na
  // pagina 2 e buscava um nome via "pagina 2 de 2" com um achado de oito na
  // tela — a busca parecia nao ter encontrado o resto. O comprimento mais a
  // primeira chave bastam: editar uma linha nao mexe em nenhum dos dois, e
  // filtrar mexe em pelo menos um.
  const assinatura = `${linhas.length}|${linhas.length === 0 ? "" : chaveDe(linhas[0])}`;
  const [anterior, setAnterior] = useState(assinatura);
  if (anterior !== assinatura) {
    setAnterior(assinatura);
    setPagina(1);
  }
  const paginas = totalDePaginas(linhas.length, LINHAS_POR_PAGINA);
  // Presa ao intervalo na leitura tambem: a pagina so se ajusta no render
  // seguinte, e no meio-tempo "3 de 1" apareceria com a tabela vazia.
  const atual = Math.min(Math.max(1, pagina), paginas);
  const visiveis = paginar(linhas, atual, LINHAS_POR_PAGINA);

  if (linhas.length === 0) {
    return (
      <EmptyState
        titulo={vazio?.titulo ?? "Nada aqui ainda"}
        descricao={vazio?.descricao ?? "Quando houver registro, ele aparece nesta lista."}
        acao={vazio?.acao}
      />
    );
  }

  return (
    <div className={cn("flex flex-col gap-gutter-md", className)}>
      {/* O contorno fecha a tabela: sem ele a ultima linha se dissolvia no
          fundo do cartao, e a primeira coluna encostava na borda do cartao. */}
      <div className="overflow-x-auto rounded-md border border-outline-variant">
        {/* Uma fonte so para a tabela inteira, cabecalho junto: o numero do
            pedido e o total vinham em mono de 12px ao lado do artigo de 14px,
            e a lista parecia tres tabelas empilhadas. `tabular` e o que segura
            os algarismos em coluna sem chamar uma segunda familia para isso. */}
        <table className="w-full border-collapse font-body text-label-lg tabular text-on-surface">
          <caption className="sr-only">{legenda}</caption>
          <thead>
            <tr>
              {colunas.map((c, i) => (
                <th
                  key={c.chave}
                  scope="col"
                  className={cn(
                    // font-semibold a dedo: o <th> do navegador vem 700 e o
                    // resto da tabela e 600 — sem isto o cabecalho fica um
                    // degrau acima por acidente, nao por escolha.
                    "bg-surface-container text-on-surface-variant font-semibold px-gutter-md py-gutter-sm",
                    c.numerica ? "text-right" : "text-left",
                    i > 0 && "border-l border-outline-variant",
                  )}
                >
                  {c.titulo}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visiveis.map((linha) => (
              <tr
                key={chaveDe(linha)}
                className="hover:bg-surface-container-low transition-colors duration-state-change"
              >
                {colunas.map((c, i) => (
                  <td
                    key={c.chave}
                    className={cn(
                      "px-gutter-md py-3 border-t border-outline-variant align-middle",
                      c.numerica && "text-right",
                      i > 0 && "border-l",
                    )}
                  >
                    {c.celula(linha)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {paginas > 1 ? (
        <nav aria-label={`Paginação: ${legenda}`} className="flex items-center justify-center gap-gutter-md">
          <Button
            variant="icon"
            size="icon"
            aria-label="Página anterior"
            disabled={atual === 1}
            onClick={() => setPagina(atual - 1)}
          >
            <ChevronLeft className="size-5" aria-hidden />
          </Button>
          {/* Os numeros, e nao so as setas: o cadastro de fornecedores tem
              246 paginas, e chegar a pagina 200 de seta em seta eram 199
              cliques. O "Pagina X de Y" fica como texto so para leitor de
              tela — na tela ele e o botao aceso, que diz a mesma coisa sem
              repetir. */}
          <span aria-live="polite" className="sr-only">
            Página {atual} de {paginas}
          </span>
          <ol className="flex items-center gap-1">
            {paginasVisiveis(atual, paginas).map((n, i) =>
              n === null ? (
                <li
                  key={`corte-${i}`}
                  aria-hidden
                  className="px-1 font-body text-body-sm text-on-surface-variant"
                >
                  …
                </li>
              ) : (
                <li key={n}>
                  <Button
                    variant={n === atual ? "secondary" : "ghost"}
                    size="icon"
                    aria-label={`Página ${n}`}
                    aria-current={n === atual ? "page" : undefined}
                    onClick={() => setPagina(n)}
                    className={cn("tabular w-auto min-w-10 px-gutter-sm justify-center", n === atual && "font-medium")}
                  >
                    {n}
                  </Button>
                </li>
              ),
            )}
          </ol>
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
