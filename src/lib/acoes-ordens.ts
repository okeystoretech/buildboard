"use server";

import { revalidatePath } from "next/cache";
import {
  apagarEtapa as apagarColuna,
  criarEtapa as gravarEtapa,
  criarOrdem as gravarOrdem,
  moverOrdem as gravarMovimento,
  renomearEtapa as gravarRotulo,
} from "@/lib/ordens-db";
import { exigirEdicao, exigirExclusao } from "@/lib/sessao";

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

// As colunas do quadro. Criar e renomear sao edicao; apagar e exclusao, e
// nao por simetria: apagar uma coluna move todo lote que estava nela, e quem
// nao pode excluir nao pode mexer no lote dos outros por tabela.
export async function criarEtapa(entrada: unknown) {
  await exigirEdicao("/ordens");
  const r = await gravarEtapa(entrada);
  if (r.ok) revalidatePath("/ordens");
  return r;
}

export async function renomearEtapa(id: unknown, rotulo: unknown) {
  await exigirEdicao("/ordens");
  const r = await gravarRotulo(id, rotulo);
  if (r.ok) revalidatePath("/ordens");
  return r;
}

export async function apagarEtapa(id: unknown, destino: unknown) {
  const s = await exigirExclusao("/ordens");
  const r = await apagarColuna(id, destino, s.usuario.id);
  if (r.ok) revalidatePath("/ordens");
  return r;
}
