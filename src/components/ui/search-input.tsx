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
        // Caixa com fio, nao caixa tingida. O tingimento precisava de um tom
        // por fundo — um para a barra, outro para a pagina — e a barra deixou
        // de ser banda escura, entao os dois viraram o mesmo quase-branco
        // sobre branco. O fio se le em qualquer um dos dois papeis.
        // min-h-touch: a mesma altura do <Button>, para a busca e o botao ao
        // lado dela assentarem na mesma linha. Medido antes: a caixa dava 39px
        // contra os 44px do botao, e os dois sentavam desencontrados.
        "flex cursor-text items-center gap-gutter-sm px-gutter-md py-2 min-h-touch rounded-md border border-outline bg-surface-container-lowest transition-colors duration-state-change ease-state-change",
        "focus-within:border-primary focus-within:ring-1 focus-within:ring-primary",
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
