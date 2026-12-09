import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

const button = cva(
  "inline-flex items-center justify-center gap-gutter-sm font-body text-label-lg transition-colors duration-state-change ease-state-change disabled:pointer-events-none disabled:bg-surface-container-high disabled:text-on-surface-variant/60",
  {
    variants: {
      variant: {
        primary: "bg-primary text-on-primary hover:bg-primary-container",
        secondary:
          "bg-surface-container-lowest text-on-surface border border-outline-variant hover:bg-surface-container-low",
        ghost: "text-on-surface hover:bg-surface-container",
        icon: "bg-surface-container-lowest text-on-surface border border-outline-variant hover:bg-surface-container-low",
      },
      size: {
        sm: "px-gutter-sm py-1.5 rounded-md min-h-touch",
        md: "px-gutter-md py-2.5 rounded-full min-h-touch",
        icon: "w-10 h-10 rounded-full",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

type Props = ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof button> & { carregando?: boolean; children?: ReactNode };

export function Button({ className, variant, size, carregando, children, disabled, ...props }: Props) {
  return (
    <button
      type="button"
      {...props}
      disabled={disabled ?? carregando}
      aria-busy={carregando ? true : undefined}
      className={cn(button({ variant, size }), className)}
    >
      {carregando ? <Loader2 className="size-[18px] animate-spin" aria-hidden /> : null}
      {children}
    </button>
  );
}
