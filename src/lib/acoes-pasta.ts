"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import {
  criarPasta as gravarPasta,
  editarPasta as gravarEdicao,
  excluirPasta as apagarPasta,
} from "@/lib/pasta-db";
import { conferirSenha } from "@/lib/usuarios-db";
import { exigirEdicao, exigirExclusao } from "@/lib/sessao";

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
 * Apaga a pasta e as fichas dentro dela, com a senha de quem esta pedindo.
 *
 * A senha nao e teatro: esta e a unica acao do sistema que apaga trabalho que
 * ninguem mais pode recuperar, e sessao aberta num computador que ficou
 * sozinho basta para um clique. Pela mesma razao do primeiro acesso, e a senha
 * de quem esta na sessao, nao a de um administrador qualquer.
 */
export async function excluirPasta(id: unknown, senha: unknown) {
  const s = await exigirExclusao("/ficha-tecnica");
  if (typeof id !== "string" || id === "") return { ok: false as const, erros: ["Pasta não informada."] };
  if (typeof senha !== "string" || senha === "") {
    return { ok: false as const, erros: ["Digite sua senha para confirmar."] };
  }

  const pessoa = await prisma.usuario.findUnique({ where: { id: s.usuario.id } });
  if (pessoa === null || !conferirSenha(senha, pessoa.senhaHash)) {
    return { ok: false as const, erros: ["A senha não confere."] };
  }

  const r = await apagarPasta(id);
  // layout: a pasta sai da lista e some do caminho de toda ficha que estava
  // dentro dela.
  if (r.ok) revalidatePath("/ficha-tecnica", "layout");
  return r;
}
