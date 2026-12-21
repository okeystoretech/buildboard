import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function BadgeNumeric({
  valor,
  ativo,
  className,
}: {
  valor: number;
  /** Na aba selecionada o contador e massa cheia; nas outras, so um degrau de tom. */
  ativo?: boolean;
  className?: string;
}) {
  return (
    <span
      role="status"
      className={cn(
        "inline-flex items-center justify-center px-2 py-0.5 rounded-sm font-body text-label-sm tabular",
        ativo
          ? "bg-primary text-surface-container-lowest"
          : "bg-surface-container-high text-primary",
        className,
      )}
    >
      {valor}
    </span>
  );
}

export function BadgeDot({ rotulo, className }: { rotulo: string; className?: string }) {
  return (
    <span
      role="status"
      aria-label={rotulo}
      className={cn(
        "inline-block w-2.5 h-2.5 rounded-full bg-error border-2 border-surface-container-lowest",
        className,
      )}
    />
  );
}

export function Badge({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center px-2 py-0.5 rounded-sm bg-surface-container text-on-surface-variant font-body text-label-sm",
        className,
      )}
    >
      {children}
    </span>
  );
}
