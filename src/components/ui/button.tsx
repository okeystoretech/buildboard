import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

// Exportado para <Link> parecer botao: <button> dentro de <a> e HTML invalido.
// has-[input:disabled]: o <label> de "escolher arquivo" nunca fica disabled,
// o input dentro dele sim (fieldset disabled da ficha so leitura).
export const estiloBotao = cva(
  "inline-flex items-center justify-center gap-gutter-sm font-body text-label-lg transition-colors duration-state-change ease-state-change disabled:pointer-events-none disabled:bg-surface-container-high disabled:text-on-surface-variant/60 has-[input:disabled]:pointer-events-none has-[input:disabled]:bg-surface-container-high has-[input:disabled]:text-on-surface-variant/60",
  {
    variants: {
      variant: {
        // O par `secondary` e o mesmo verde (#3B5E42) com rotulo branco nos DOIS
        // temas, que e o que o botao principal precisa. `primary` nao serve:
        // ele tambem e cor de texto e de fio em ~40 lugares e, escuro, some
        // sobre a folha do noturno. O hover continua em `primary-container`,
        // que escurece nos dois temas.
        primary: "bg-secondary text-on-secondary border border-primary hover:bg-primary-container",
        secondary:
          "bg-surface-container-lowest text-on-surface border border-outline hover:bg-surface-container-low",
        ghost: "text-on-surface hover:bg-surface-container",
        icon: "bg-surface-container-low text-on-surface border border-outline hover:bg-primary-container hover:text-on-primary-container hover:border-primary-container",
        // As tres acoes de linha de tabela vestem a cor do que FAZEM, e nao a
        // neutra de `icon`: numa lista de 50 linhas o lixo e o disquete ficam
        // lado a lado e so o desenho do icone os separava. O tom de repouso e
        // o `-container`, suave; o hover vai para a cor cheia. Todos os pares
        // usados aqui ja passam no portao de contraste nos dois temas.
        danger:
          "bg-error-container text-on-error-container border border-error hover:bg-error hover:text-on-error",
        confirm:
          "bg-secondary-container text-on-secondary-container border border-secondary hover:bg-secondary hover:text-on-secondary",
        // `azul` e nao `tertiary`: nesta paleta terciario e terracota (#8B4513
        // claro, #E0B999 noturno), que nao diz "editar" a ninguem e no noturno
        // pesa quase tanto quanto o vermelho ao lado. O azul vem da paleta de
        // coluna, que tambem passa no portao de contraste — e nao colide com o
        // Kanban, porque esta cor so aparece em botao de linha de tabela.
        edit: "bg-azul-container text-on-azul-container border border-azul hover:bg-azul hover:text-on-azul",
      },
      size: {
        sm: "px-gutter-sm py-1.5 rounded-md min-h-touch",
        md: "px-gutter-md py-2.5 rounded-md min-h-touch",
        icon: "w-10 h-10 rounded-md",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

/**
 * A acao miuda no cabecalho de uma coluna de Kanban: so o icone, sem caixa.
 *
 * Nao e um `size` do `estiloBotao` porque nao e um botao da casa encolhido —
 * nao tem fundo, nem fio, nem altura de alvo de toque. E a forma que o lapis
 * da coluna ja tinha; o "+" ao lado dele passou a usar a mesma, para as duas
 * acoes do cabecalho pesarem igual.
 */
export const estiloAcaoColuna = cn(
  "flex size-7 shrink-0 items-center justify-center rounded-full text-on-surface-variant",
  "hover:bg-surface-container-lowest/60 hover:text-on-surface",
  "ring-offset-surface-container-lowest focus-visible:ring-2 focus-visible:ring-on-surface focus-visible:ring-offset-2",
);

type Props = ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof estiloBotao> & { carregando?: boolean; children?: ReactNode };

export function Button({ className, variant, size, carregando, children, disabled, ...props }: Props) {
  return (
    <button
      type="button"
      {...props}
      disabled={disabled ?? carregando}
      aria-busy={carregando ? true : undefined}
      className={cn(estiloBotao({ variant, size }), className)}
    >
      {carregando ? <Loader2 className="size-[18px] animate-spin" aria-hidden /> : null}
      {children}
    </button>
  );
}
