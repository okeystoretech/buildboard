"use server";

import { revalidatePath } from "next/cache";
import { criarOrdem as gravarOrdem, moverOrdem as gravarMovimento } from "@/lib/ordens-db";
import { exigirEdicao } from "@/lib/sessao";

// Fronteira fina, como acoes-pasta: a validacao e a gravacao vivem em
// ordens-db, e aqui fica so o que depende do Next.
export async function criarOrdem(entrada: unknown) {
  const s = await exigirEdicao("/ordens");
  const r = await gravarOrdem(entrada, s.usuario.id);
  if (r.ok) revalidatePath("/ordens");
  return r;
}

export async function moverOrdem(numero: unknown, destino: unknown) {
  const s = await exigirEdicao("/ordens");
  const r = await gravarMovimento(numero, destino, s.usuario.id);
  if (r.ok) revalidatePath("/ordens");
  return r;
}
