"use server";

import { revalidatePath } from "next/cache";
import {
  criarPasta as gravarPasta,
  editarPasta as gravarEdicao,
  excluirPasta as apagarPasta,
} from "@/lib/pasta-db";
import { autorizarExclusao, exigirEdicao } from "@/lib/sessao";

// Mesma fronteira fina de acoes-ficha: a validacao e a gravacao vivem em
// pasta-db, que o portao consegue chamar direto, e aqui fica so o que depende
// do Next.
export async function criarPasta(entrada: unknown) {
  await exigirEdicao("/ficha-tecnica");
  const r = await gravarPasta(entrada);
  if (r.ok) revalidatePath("/ficha-tecnica");
  return r;
}

export async function editarPasta(id: string, entrada: unknown) {
  await exigirEdicao("/ficha-tecnica");
  const r = await gravarEdicao(id, entrada);
  if (r.ok) {
    // A marca da pasta sai no cabecalho de toda ficha dentro dela: a lista, a
    // pasta e as fichas abertas ficam velhas de uma vez.
    revalidatePath("/ficha-tecnica", "layout");
  }
  return r;
}

/**
 * Apaga a pasta e as fichas dentro dela, com a senha de um administrador
 * (`autorizarExclusao`, como toda exclusao do sistema).
 */
export async function excluirPasta(id: unknown, senha: unknown) {
  const a = await autorizarExclusao("/ficha-tecnica", senha);
  if (!a.ok) return a;
  if (typeof id !== "string" || id === "") return { ok: false as const, erros: ["Pasta não informada."] };

  const r = await apagarPasta(id);
  // layout: a pasta sai da lista e some do caminho de toda ficha que estava
  // dentro dela.
  if (r.ok) revalidatePath("/ficha-tecnica", "layout");
  return r;
}
