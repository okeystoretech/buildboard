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
        // O par `primary`: marinho com rotulo branco no claro, azul po com
        // rotulo marinho no noturno — o botao principal das referencias do
        // redesign (22/12/2026). O hover vai para `primary-container`, o
        // degrau ao lado, com o rotulo do proprio par.
        primary:
          "bg-primary text-on-primary border border-primary hover:bg-primary-container hover:text-on-primary-container hover:border-primary-container",
        secondary:
          "bg-surface-container-lowest text-on-surface border border-outline hover:bg-surface-container-low",
        ghost: "text-on-surface hover:bg-surface-container",
        // Todo "+ alguma coisa" do sistema (28/12/2026): fio fino, sem fundo,
        // letra miuda, 32px no mouse e os 44px de alvo no toque. Traz o
        // proprio tamanho, entao vale com qualquer `size`; os ! porque o
        // tailwind-merge nao conhece os tokens da casa e o base ja tem
        // gap-gutter-sm e text-label-lg.
        adicionar:
          "!min-h-8 !gap-1 !px-2 !py-1 !text-label-sm rounded-md border border-outline-variant text-on-surface-variant hover:border-primary hover:bg-surface-container hover:text-primary disabled:!bg-transparent [@media(pointer:coarse)]:!min-h-touch",
        icon: "bg-surface-container-low text-on-surface border border-outline hover:bg-primary-container hover:text-on-primary-container hover:border-primary-container",
        // As tres acoes de linha de tabela vestem a cor do que FAZEM, e nao a
        // neutra de `icon`: numa lista de 50 linhas o lixo e o disquete ficam
        // lado a lado e so o desenho do icone os separava. O tom de repouso e
        // o `-container`, suave; o hover vai para a cor cheia. Todos os pares
        // usados aqui ja passam no portao de contraste nos dois temas.
        danger:
          "bg-error-container text-on-error-container border border-error hover:bg-error hover:text-on-error",
        // Verde da paleta de coluna, e nao `secondary`: na paleta Marinho & Po
        // o secundario e azul, e salvar ficaria da cor de editar, ao lado.
        confirm: "bg-verde-container text-on-verde-container border border-verde hover:bg-verde hover:text-on-verde",
        // `azul` e nao `tertiary`: o terciario e o dourado da marca, que nao diz
        // "editar" a ninguem. O azul vem da paleta de coluna, que tambem passa no
        // portao de contraste — e nao colide com o Kanban, porque esta cor so
        // aparece em botao de linha de tabela.
        edit: "bg-azul-container text-on-azul-container border border-azul hover:bg-azul hover:text-on-azul",
      },
      size: {
        sm: "px-gutter-sm py-1.5 rounded-md min-h-touch",
        md: "px-gutter-md py-2.5 rounded-md min-h-touch",
        // O botao de texto ao lado dos de `pagina`: 32px no mouse, 44 no toque.
        compacto: "px-gutter-sm py-1 rounded-md min-h-8 [@media(pointer:coarse)]:min-h-touch",
        // 40px no mouse, 44px no toque: a linha de tabela no tablet da oficina.
        icon: "w-10 h-10 shrink-0 rounded-md [@media(pointer:coarse)]:size-11",
        // A paginacao, um degrau abaixo do icone de linha (23/12/2026): 32px no
        // mouse, e os mesmos 44px no toque.
        pagina: "w-8 h-8 shrink-0 rounded-md [@media(pointer:coarse)]:size-11",
      },
    },
    // A lixeira de linha de tabela fica quieta: folha com o icone em `error`, e
    // so o hover a enche. Cheia em repouso, uma lista de 50 linhas vira 50
    // manchas vermelhas e o atraso deixa de ser o unico vermelho da tela. O
    // botao com texto ("Confirmar exclusão") segue cheio: e o passo que pede
    // atencao, e aparece um de cada vez.
    compoundVariants: [
      // O lapis da linha segue a lixeira: folha com o icone no azul de editar,
      // e so o hover enche. Cheio em repouso ele era a unica caixa pintada de
      // cada linha e puxava o olho para fora do pedido.
      {
        variant: "edit",
        size: "icon",
        class: "bg-surface-container-lowest text-azul border-outline-variant hover:bg-azul hover:text-on-azul hover:border-azul",
      },
      {
        variant: "danger",
        size: "icon",
        class:
          "bg-surface-container-lowest text-error border-outline-variant hover:bg-error hover:text-on-error hover:border-error",
      },
    ],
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
  // 28px no mouse; no toque, 44px — o lapis e o "+" da coluna sao o
  // caminho para abrir lote no tablet.
  "flex size-7 shrink-0 items-center justify-center rounded-full text-on-surface-variant [@media(pointer:coarse)]:size-11",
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
