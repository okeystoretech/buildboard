"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

// A barra mora na topbar e a lista mora na pagina: so um contexto liga as
// duas. Pela URL (?q=) nao da: ler searchParams fora de <Suspense> quebra o
// build com cacheComponents (node_modules/next/dist/docs/messages/blocking-prerender-runtime.md).
const Contexto = createContext<{ termo: string; definirTermo: (t: string) => void } | null>(null);

export function ProvedorBusca({ children }: { children: ReactNode }) {
  const [termo, definirTermo] = useState("");
  return <Contexto.Provider value={{ termo, definirTermo }}>{children}</Contexto.Provider>;
}

/** Fora do shell nao existe barra de busca: termo vazio, nada a filtrar. */
export function useBusca() {
  return useContext(Contexto) ?? { termo: "", definirTermo: () => {} };
}
