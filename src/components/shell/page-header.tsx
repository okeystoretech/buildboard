import type { ReactNode } from "react";

export function PageHeader({
  titulo,
  descricao,
  acoes,
}: {
  titulo: string;
  descricao: string;
  acoes?: ReactNode;
}) {
  return (
    <section className="flex flex-wrap items-start justify-between gap-gutter-md">
      <div className="flex flex-col gap-gutter-xs min-w-0">
        <h1 className="font-headline text-headline-md text-on-surface text-balance">{titulo}</h1>
        <p className="font-body text-body-md text-on-surface-variant text-pretty max-w-[70ch]">{descricao}</p>
      </div>
      {acoes ? <div className="flex items-center gap-gutter-sm">{acoes}</div> : null}
    </section>
  );
}
