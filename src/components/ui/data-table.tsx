import type { ReactNode } from "react";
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

// Sem zebra: divisor de 1px e o suficiente e nao compete com a cor de etapa.
export function DataTable<T>({ legenda, colunas, linhas, chaveDe, vazio, className }: Props<T>) {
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
    <div className={cn("overflow-x-auto", className)}>
      <table className="w-full border-collapse font-body text-body-md text-on-surface">
        <caption className="sr-only">{legenda}</caption>
        <thead>
          <tr>
            {colunas.map((c) => (
              <th
                key={c.chave}
                scope="col"
                className={cn(
                  "bg-surface-container text-on-surface-variant font-body text-label-sm font-medium px-gutter-md py-gutter-sm",
                  c.numerica ? "text-right" : "text-left",
                )}
              >
                {c.titulo}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {linhas.map((linha) => (
            <tr key={chaveDe(linha)} className="hover:bg-surface-container-low transition-colors duration-state-change">
              {colunas.map((c) => (
                <td
                  key={c.chave}
                  className={cn(
                    "px-gutter-md py-3 border-t border-outline-variant align-middle",
                    c.numerica && "text-right",
                    c.mono && "font-mono text-mono-sm",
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
  );
}
