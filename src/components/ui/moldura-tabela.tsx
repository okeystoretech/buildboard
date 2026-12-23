import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * O formato de toda lista de tela: cantos arredondados por fora, tabela
 * quadrada por dentro (pedido da casa, 22/12/2026).
 *
 * Por fora, a folha branca de raio `lg` com margem larga, que leva a tabela e
 * a paginacao juntas. Por dentro, `CaixaTabela`: a tabela de canto reto com o
 * contorno fino. A curva so existe na folha; a tabela nunca e cortada por ela.
 */
export function MolduraTabela({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "flex flex-col gap-gutter-md rounded-lg bg-surface-container-lowest p-gutter-md sm:p-gutter-lg",
        className,
      )}
    >
      {children}
    </div>
  );
}

/**
 * A caixa quadrada da tabela, dentro da moldura (ou direto numa gaveta, que ja
 * e a folha). Ela rola nos dois eixos, e quem a dimensiona passa `className`.
 */
export function CaixaTabela({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("min-h-0 overflow-auto border border-outline-variant", className)}>{children}</div>;
}
