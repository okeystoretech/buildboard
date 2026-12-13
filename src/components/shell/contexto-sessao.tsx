"use client";

import { createContext, use, useContext, type ReactNode } from "react";
import type { Perfil } from "@/lib/usuarios";

// O que a tela precisa saber de quem entrou. Quem decide o que a pessoa pode
// e sessao.ts, no servidor, a cada Server Action: aqui so se desenha.
export type SessaoNaTela = {
  readonly nome: string;
  readonly sobrenome: string;
  readonly usuario: string;
  readonly perfil: Perfil | null;
  readonly ferramentas: readonly string[];
  readonly podeExcluir: boolean;
};

// Promessa e nao valor: ler o cookie da sessao e dado de pedido, e com
// cacheComponents um await disso no layout prenderia a pagina inteira atras
// da leitura. A promessa atravessa, e so quem chama useSessao espera — dentro
// de um <Suspense>. E o padrao do guia de autenticacao do proprio Next.
const Contexto = createContext<Promise<SessaoNaTela> | null>(null);

export function ProvedorSessao({
  sessao,
  children,
}: {
  sessao: Promise<SessaoNaTela>;
  children: ReactNode;
}) {
  return <Contexto.Provider value={sessao}>{children}</Contexto.Provider>;
}

export function useSessao(): SessaoNaTela {
  const p = useContext(Contexto);
  if (p === null) throw new Error("useSessao fora do ProvedorSessao: a tela do app so existe com alguem logado.");
  return use(p);
}
