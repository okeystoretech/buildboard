"use server";

import { revalidatePath } from "next/cache";
import { criarPasta as gravarPasta, editarPasta as gravarEdicao } from "@/lib/pasta-db";
import { exigirEdicao } from "@/lib/sessao";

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
