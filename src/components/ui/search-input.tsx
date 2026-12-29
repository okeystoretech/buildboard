import { Search } from "lucide-react";
import type { InputHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type Props = InputHTMLAttributes<HTMLInputElement> & {
  rotulo: string;
  className?: string;
};

export function SearchInput({ rotulo, className, ...props }: Props) {
  // <label> e nao <div>: a caixa tem 44px, mas o <input> dentro so 20. Com
  // <div>, clicar na lupa ou na borda nao punha o cursor no campo.
  return (
    <label
      className={cn(
        // Fundo claro e so a linha de baixo, sem moldura (29/12/2026, da imagem que a
        // casa mandou). Com o cursor em cima o fundo e a linha sobem um degrau; com
        // o foco a linha vira primary. A espessura nao muda, para nada pular.
        // min-h-touch: a mesma altura do <Button>, para a busca e o botao ao
        // lado dela assentarem na mesma linha. Medido antes: a caixa dava 39px
        // contra os 44px do botao, e os dois sentavam desencontrados.
        "flex cursor-text items-center gap-gutter-sm px-gutter-md py-2 min-h-touch rounded-t-sm border-b-2 border-outline-variant bg-surface-container-low transition-colors duration-state-change ease-state-change",
        "hover:border-outline hover:bg-surface-container focus-within:!border-primary focus-within:bg-surface-container",
        className,
      )}
    >
      <Search className="size-5 shrink-0 text-on-surface-variant" aria-hidden />
      <input
        type="search"
        // Sem isto o Chrome enche a busca com o usuario salvo assim que
        // qualquer campo de senha aparece na pagina — foi o que aconteceu ao
        // abrir a confirmacao de excluir pasta.
        autoComplete="off"
        aria-label={rotulo}
        {...props}
        className={cn(
          "w-full min-w-0 bg-transparent border-0 p-0 font-body text-body-md focus:outline-none",
          "text-on-surface placeholder:text-on-surface-variant",
        )}
      />
    </label>
  );
}
