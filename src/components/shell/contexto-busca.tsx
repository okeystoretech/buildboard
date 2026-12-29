"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

// O que a barra superior e a pagina dividem: o termo da busca e a vaga a direita
// dela, onde o Build.it poe Quadro, Tags e Tela cheia. So um contexto liga as
// duas. Pela URL (?q=) nao da: ler searchParams fora de
// <Suspense> quebra o build com cacheComponents
// (node_modules/next/dist/docs/messages/blocking-prerender-runtime.md).
type Dividido = {
  termo: string;
  definirTermo: (t: string) => void;
  // O elemento em si, e nao um id: a barra hidrata na sua propria fronteira de
  // <Suspense>, e a pagina pode chegar antes dela.
  vaga: HTMLElement | null;
  definirVaga: (el: HTMLElement | null) => void;
};
const Contexto = createContext<Dividido | null>(null);
const FORA_DO_SHELL: Dividido = { termo: "", definirTermo: () => {}, vaga: null, definirVaga: () => {} };

export function ProvedorBusca({ children }: { children: ReactNode }) {
  const [termo, definirTermo] = useState("");
  const [vaga, definirVaga] = useState<HTMLElement | null>(null);
  return <Contexto.Provider value={{ termo, definirTermo, vaga, definirVaga }}>{children}</Contexto.Provider>;
}

/** Fora do shell nao existe barra de busca: termo vazio, nada a filtrar. */
export function useBusca() {
  return useContext(Contexto) ?? FORA_DO_SHELL;
}
