import { cn } from "@/lib/utils";

/**
 * O simbolo da marca, conceito A "Quadro" (escolhido pela casa em 28/12/2026):
 * o "Board" do nome, um quadro de quatro casas; a dourada e a etapa em
 * andamento. Decorativo: quem o usa poe o nome "Build.Board" em texto ao lado.
 * O mesmo desenho, com as cores do claro, esta em `src/app/icon.svg`.
 */
export function SimboloMarca({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden focusable="false" className={cn("shrink-0", className)}>
      <rect width="64" height="64" rx="14" className="fill-marca" />
      <rect x="14" y="14" width="16" height="16" rx="4" className="fill-on-marca" />
      <rect x="34" y="14" width="16" height="16" rx="4" className="fill-marca-casa" />
      <rect x="14" y="34" width="16" height="16" rx="4" className="fill-marca-casa" />
      <rect x="34" y="34" width="16" height="16" rx="4" className="fill-tertiary" />
    </svg>
  );
}
