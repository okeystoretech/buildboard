"use server";

import { revalidatePath } from "next/cache";
import { criarOrdem as gravarOrdem } from "@/lib/ordens-db";
import { exigirEdicao } from "@/lib/sessao";

// Fronteira fina, como acoes-pasta: a validacao e a gravacao vivem em
// ordens-db, e aqui fica so o que depende do Next.
export async function criarOrdem(entrada: unknown) {
  await exigirEdicao("/ordens");
  const r = await gravarOrdem(entrada);
  if (r.ok) revalidatePath("/ordens");
  return r;
}
