"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Menu, Moon, Sun, X } from "lucide-react";
import { Nav } from "@/components/shell/nav";
import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/search-input";
import { useTema } from "@/components/use-tema";

export function AppShell({ children }: { children: ReactNode }) {
  const [aberta, setAberta] = useState(false);
  const gaveta = useRef<HTMLDialogElement>(null);
  const { tema, alternar } = useTema();

  // <dialog> nativo: o Esc, a prisao de foco e o inert do fundo vem do
  // navegador. Uma gaveta a mao precisaria reimplementar os tres.
  useEffect(() => {
    const el = gaveta.current;
    if (!el) return;
    if (aberta && !el.open) el.showModal();
    if (!aberta && el.open) el.close();
  }, [aberta]);

  return (
    <div className="min-h-screen flex bg-surface text-on-surface">
      <aside className="hidden lg:flex w-sidebar shrink-0 flex-col bg-surface-container-low border-r border-outline-variant p-gutter-lg">
        <Nav />
      </aside>

      <dialog
        ref={gaveta}
        onClose={() => setAberta(false)}
        aria-label="Menu de navegação"
        className="lg:hidden m-0 h-full max-h-none w-sidebar max-w-[85vw] bg-surface-container-low text-on-surface p-gutter-lg backdrop:bg-inverse-surface/40 open:flex flex-col"
      >
        <Button
          variant="ghost"
          size="icon"
          aria-label="Fechar menu"
          onClick={() => setAberta(false)}
          className="self-end mb-gutter-sm"
        >
          <X className="size-5" aria-hidden />
        </Button>
        <Nav onNavegar={() => setAberta(false)} />
      </dialog>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="px-gutter-md lg:px-gutter-xl py-gutter-md bg-surface-container-lowest border-b border-outline-variant flex items-center gap-gutter-md">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Abrir menu"
            aria-expanded={aberta}
            onClick={() => setAberta(true)}
            className="lg:hidden"
          >
            <Menu className="size-5" aria-hidden />
          </Button>

          <SearchInput
            rotulo="Buscar OP, modelo ou tecido"
            placeholder="Buscar OP, modelo ou tecido..."
            className="w-full max-w-80"
          />

          <div className="ml-auto flex items-center gap-gutter-md">
            <Button
              variant="icon"
              size="icon"
              onClick={alternar}
              aria-label={tema === "claro" ? "Ativar modo noturno" : "Ativar modo claro"}
            >
              {tema === "claro" ? <Moon className="size-5" aria-hidden /> : <Sun className="size-5" aria-hidden />}
            </Button>

            <span className="hidden sm:flex items-center gap-gutter-sm pl-gutter-sm border-l border-outline-variant">
              <span className="size-10 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0 font-headline text-label-lg">
                CM
              </span>
              <span className="flex flex-col min-w-0">
                <span className="font-body text-label-lg text-on-surface truncate">Camila Mendes</span>
                <span className="font-body text-label-sm text-on-surface-variant truncate">Gerente de produção</span>
              </span>
            </span>
          </div>
        </header>

        <main className="flex-1 p-gutter-md lg:p-gutter-xl flex flex-col gap-gutter-lg">{children}</main>
      </div>
    </div>
  );
}
