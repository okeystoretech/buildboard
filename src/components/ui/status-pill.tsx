import { cn } from "@/lib/utils";

export type Etapa = "modelagem" | "em-corte" | "em-costura" | "acabamento" | "concluido" | "atrasado";

// O rotulo em texto e obrigatorio: cor nunca e o unico portador do significado.
// Cada entrada pareia o fundo *-container com o texto on-*-container.
export const ETAPAS = {
  modelagem: {
    rotulo: "Modelagem",
    pilula: "bg-modelagem-container text-on-modelagem-container",
    ponto: "bg-modelagem",
  },
  "em-corte": {
    rotulo: "Corte",
    pilula: "bg-em-corte-container text-on-em-corte-container",
    ponto: "bg-em-corte",
  },
  "em-costura": {
    rotulo: "Costura",
    pilula: "bg-em-costura-container text-on-em-costura-container",
    ponto: "bg-em-costura",
  },
  acabamento: {
    rotulo: "Acabamento e revisão",
    pilula: "bg-acabamento-container text-on-acabamento-container",
    ponto: "bg-acabamento",
  },
  concluido: {
    rotulo: "Concluído",
    pilula: "bg-concluido-container text-on-concluido-container",
    ponto: "bg-concluido",
  },
  atrasado: {
    rotulo: "Atrasado",
    pilula: "bg-atrasado-container text-on-atrasado-container",
    ponto: "bg-atrasado",
  },
} satisfies Record<Etapa, { rotulo: string; pilula: string; ponto: string }>;

export function StatusPill({ etapa, className }: { etapa: Etapa; className?: string }) {
  const { rotulo, pilula, ponto } = ETAPAS[etapa];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full font-body text-label-sm whitespace-nowrap",
        pilula,
        className,
      )}
    >
      <span className={cn("w-1.5 h-1.5 rounded-full", ponto)} aria-hidden />
      {rotulo}
    </span>
  );
}
