"use client";

import { useId, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { LINHAS_POR_PAGINA, paginar, totalDePaginas } from "@/lib/busca";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/components/ui/empty-state";

export type Coluna<T> = {
  chave: string;
  titulo: string;
  numerica?: boolean;
  mono?: boolean;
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
  const campoDeDestino = useId();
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
  // O que esta digitado no campo de ir direto, que nao e a pagina: enquanto
  // se apaga o numero para escrever outro o campo fica vazio, e saltar para
  // a pagina 1 a cada tecla tiraria a tabela de baixo de quem digita.
  const [destino, setDestino] = useState("");

  const irPara = () => {
    const n = Number(destino);
    // Sem Number.isInteger, "2.5" e "2e3" passariam pelo intervalo e o
    // paginar teria de aparar o estrago depois.
    if (!Number.isInteger(n) || n < 1 || n > paginas) return;
    setPagina(n);
    setDestino("");
  };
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
        <table className="w-full border-collapse font-body text-body-md text-on-surface">
          <caption className="sr-only">{legenda}</caption>
          <thead>
            <tr>
              {colunas.map((c, i) => (
                <th
                  key={c.chave}
                  scope="col"
                  className={cn(
                    "bg-surface-container text-on-surface-variant font-body text-label-sm font-medium px-gutter-md py-gutter-sm",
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
                      c.mono && "font-mono text-mono-sm",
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

          {/* De 211 paginas, chegar a 150 por "proxima" sao 149 cliques. O
              campo so aparece quando ha mais que a vizinhanca de um clique. */}
          {paginas > 2 ? (
            <span className="flex items-center gap-gutter-xs">
              <label htmlFor={campoDeDestino} className="font-body text-body-sm text-on-surface-variant">
                Ir para
              </label>
              <Input
                id={campoDeDestino}
                inputMode="numeric"
                placeholder={String(paginas)}
                value={destino}
                onChange={(e) => setDestino(e.target.value.replace(/\D/g, ""))}
                onKeyDown={(e) => {
                  if (e.key === "Enter") irPara();
                }}
                onBlur={irPara}
                className="w-16 min-h-0 h-9 py-1 text-center font-mono text-mono-sm"
              />
            </span>
          ) : null}
        </nav>
      ) : null}
    </div>
  );
}
