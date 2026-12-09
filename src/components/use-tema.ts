"use client";

import { useCallback, useSyncExternalStore } from "react";
import { CHAVE_TEMA, type Tema } from "@/lib/tema";

// O tema mora na classe do <html>, posta pelo script anti-flash antes da
// pintura. O React le esse sistema externo em vez de guardar uma segunda copia.
function assinar(aoMudar: () => void) {
  const obs = new MutationObserver(aoMudar);
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => obs.disconnect();
}

const ler = (): Tema => (document.documentElement.classList.contains("dark") ? "noturno" : "claro");
const lerNoServidor = (): Tema => "claro";

export function useTema() {
  const tema = useSyncExternalStore(assinar, ler, lerNoServidor);

  const alternar = useCallback(() => {
    const proximo: Tema = document.documentElement.classList.contains("dark") ? "claro" : "noturno";
    document.documentElement.classList.toggle("dark", proximo === "noturno");
    try {
      localStorage.setItem(CHAVE_TEMA, proximo);
    } catch {
      // Navegacao privada sem storage: o tema vale so para esta sessao.
    }
  }, []);

  return { tema, alternar };
}
