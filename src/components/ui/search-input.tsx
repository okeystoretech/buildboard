import { Search } from "lucide-react";
import type { InputHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type Props = InputHTMLAttributes<HTMLInputElement> & { rotulo: string; className?: string };

export function SearchInput({ rotulo, className, ...props }: Props) {
  return (
    <div
      className={cn(
        "flex items-center gap-gutter-sm px-gutter-md py-2 rounded-full bg-surface-container-low border border-outline-variant focus-within:border-primary transition-colors duration-state-change ease-state-change",
        className,
      )}
    >
      <Search className="size-5 text-on-surface-variant shrink-0" aria-hidden />
      <input
        type="search"
        aria-label={rotulo}
        {...props}
        className="w-full min-w-0 bg-transparent border-0 p-0 font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:outline-none"
      />
    </div>
  );
}
