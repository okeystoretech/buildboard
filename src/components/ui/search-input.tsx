import { Search } from "lucide-react";
import type { InputHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

// "escuro" e para a topbar: as cores do campo claro somem sobre primary-container.
type Props = InputHTMLAttributes<HTMLInputElement> & {
  rotulo: string;
  tom?: "claro" | "escuro";
  className?: string;
};

export function SearchInput({ rotulo, tom = "claro", className, ...props }: Props) {
  const escuro = tom === "escuro";
  return (
    <div
      className={cn(
        "flex items-center gap-gutter-sm px-gutter-md py-2 rounded-full border border-transparent transition-colors duration-state-change ease-state-change",
        escuro
          ? "bg-on-primary-container/10 focus-within:border-on-primary-container"
          : "bg-surface-container-low focus-within:border-primary",
        className,
      )}
    >
      <Search
        className={cn("size-5 shrink-0", escuro ? "text-on-primary-container-variant" : "text-on-surface-variant")}
        aria-hidden
      />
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
          escuro
            ? "text-on-primary-container placeholder:text-on-primary-container-variant"
            : "text-on-surface placeholder:text-on-surface-variant",
        )}
      />
    </div>
  );
}
