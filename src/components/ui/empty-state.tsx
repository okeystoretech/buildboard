import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

// Estado vazio ensina o proximo passo. Moldura em branco nao e estado vazio.
export function EmptyState({
  titulo,
  descricao,
  acao,
  className,
}: {
  titulo: string;
  descricao: string;
  acao?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center gap-gutter-sm text-center px-gutter-lg py-gutter-xl", className)}>
      <p className="font-headline text-headline-md text-on-surface">{titulo}</p>
      <p className="font-body text-body-md text-on-surface-variant max-w-[48ch] text-pretty">{descricao}</p>
      {acao ? <div className="mt-gutter-sm">{acao}</div> : null}
    </div>
  );
}
