"use server";

import { revalidatePath } from "next/cache";
import { salvarDevolucao as gravar } from "@/lib/devolucao-db";
import { exigirEdicao } from "@/lib/sessao";

// Fronteira fina, como acoes-estoque: a validação e a gravação vivem em
// devolucao-db, e aqui fica só o que depende do Next.
const ROTA = "/estoque";

/**
 * Preencher a papelada da devolução é EDIÇÃO e não exclusão: nada sai da
 * tabela, a cor reprovada continua onde está. A guarda fica fora do try de
 * quem chama e antes de qualquer toque no banco — foi assim que o
 * `enviarCroqui` deixou todo upload bem-sucedido gravar sem permissão nenhuma.
 */
export async function salvarDevolucao(entrada: unknown) {
  await exigirEdicao(ROTA);
  const r = await gravar(entrada);
  if (r.ok) revalidatePath(ROTA);
  return r;
}
