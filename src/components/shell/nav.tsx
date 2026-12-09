"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Shirt } from "lucide-react";
import { NAVEGACAO } from "@/lib/nav";
import { BadgeNumeric } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export function Nav({ onNavegar }: { onNavegar?: () => void }) {
  const pathname = usePathname();

  return (
    <div className="flex flex-col gap-gutter-lg">
      <div className="flex items-center gap-gutter-sm px-gutter-xs">
        <span className="size-9 rounded-md bg-primary text-on-primary flex items-center justify-center shrink-0">
          <Shirt className="size-5" aria-hidden />
        </span>
        <span className="flex flex-col min-w-0">
          <span className="font-headline text-title-md text-on-surface leading-tight">AtelierFlow</span>
          <span className="font-body text-label-sm text-on-surface-variant truncate">Gestão de confecção</span>
        </span>
      </div>

      <nav aria-label="Navegação principal" className="flex flex-col gap-gutter-lg">
        {NAVEGACAO.map((grupo) => (
          <div key={grupo.grupo} className="flex flex-col gap-gutter-xs">
            <span className="font-body text-label-sm text-on-surface-variant px-gutter-sm uppercase tracking-wider">
              {grupo.grupo}
            </span>
            {grupo.itens.map((item) => {
              const ativo = pathname === item.href || pathname.startsWith(`${item.href}/`);
              const Icone = item.icone;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavegar}
                  aria-current={ativo ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-gutter-sm px-gutter-sm py-2.5 rounded-md min-h-touch transition-colors duration-state-change ease-state-change",
                    ativo
                      ? "bg-primary text-on-primary font-body text-label-lg"
                      : "text-on-surface font-body text-body-md hover:bg-surface-container",
                  )}
                >
                  <Icone className={cn("size-5 shrink-0", ativo ? "text-on-primary" : "text-on-surface-variant")} aria-hidden />
                  <span className="truncate">{item.rotulo}</span>
                  {item.contador === undefined ? null : (
                    <BadgeNumeric valor={item.contador} className="ml-auto" />
                  )}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
    </div>
  );
}
