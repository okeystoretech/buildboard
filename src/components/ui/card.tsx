import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

// Sem sombra e sem borda: a profundidade e so camada tonal — o cartao sobe
// um degrau sobre a tela (surface -> surface-container-lowest).
export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      {...props}
      className={cn(
        "bg-surface-container-lowest text-on-surface rounded-lg p-gutter-lg",
        className,
      )}
    />
  );
}

export function CardHeader({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div {...props} className={cn("flex items-start justify-between gap-gutter-sm mb-gutter-sm", className)} />;
}

export function CardTitle({ className, ...props }: HTMLAttributes<HTMLHeadingElement>) {
  return <h2 {...props} className={cn("font-headline text-headline-md text-on-surface", className)} />;
}

export function CardLabel({ className, ...props }: HTMLAttributes<HTMLParagraphElement>) {
  return <p {...props} className={cn("font-body text-label-sm text-on-surface-variant", className)} />;
}

export function CardValue({ className, ...props }: HTMLAttributes<HTMLParagraphElement>) {
  return <p {...props} className={cn("font-display text-display-lg text-on-surface tabular", className)} />;
}

export function CardContent({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div {...props} className={cn("font-body text-body-md text-on-surface", className)} />;
}
