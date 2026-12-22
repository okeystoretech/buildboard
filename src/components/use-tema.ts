"use client";

import { useCallback } from "react";
import { CHAVE_TEMA, type Tema } from "@/lib/tema";

/**
 * Alterna o tema. So isso.
 *
 * Nao devolve qual e o tema atual de proposito: ele mora na classe do <html>,
 * posta pelo script anti-flash antes da pintura, e o servidor nao o conhece.
 * Quem quiser desenhar diferente nos dois temas usa `dark:` no CSS, que acerta
 * ja na primeira pintura — ler o tema em JS so acertava depois da hidratacao.
 */
export function useTema() {
  const alternar = useCallback(() => {
    const proximo: Tema = document.documentElement.classList.contains("dark") ? "claro" : "noturno";
    document.documentElement.classList.toggle("dark", proximo === "noturno");
    try {
      localStorage.setItem(CHAVE_TEMA, proximo);
    } catch {
      // Navegacao privada sem storage: o tema vale so para esta sessao.
    }
  }, []);

  return { alternar };
}
