"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { abrirSessao, exigirSessao, fecharSessao, contarUsuarios } from "@/lib/sessao";
import { cifrarSenha, conferirSenha, criarUsuario } from "@/lib/usuarios-db";

export async function entrar(usuario: unknown, senha: unknown) {
  return abrirSessao(usuario, senha);
}

export async function sair() {
  await fecharSessao();
  redirect("/login");
}

/**
 * Cria o primeiro acesso da casa.
 *
 * So funciona com a tabela vazia: sem isso seria uma porta aberta para
 * qualquer um criar um Admin quando quisesse. Com a casa ja instalada, quem
 * cadastra e quem ja esta dentro, pela tela de Configuracoes.
 */
export async function criarPrimeiroAdmin(nome: unknown, sobrenome: unknown) {
  if ((await contarUsuarios()) > 0) {
    return { ok: false as const, erros: ["O sistema já tem gente cadastrada. Peça um acesso a quem administra."] };
  }
  const r = await criarUsuario({ nome, sobrenome, perfil: "admin", ferramentas: [], abasFicha: [] });
  if (r.ok) revalidatePath("/configuracoes");
  return r;
}

/**
 * O primeiro acesso: trocar a senha ou seguir com a sorteada.
 *
 * Nos dois casos a pergunta nao volta — e a resposta dela que `senhaNova`
 * vazia significa "continuar com a mesma".
 */
export async function resolverPrimeiroAcesso(senhaAtual: unknown, senhaNova: unknown) {
  const s = await exigirSessao();
  if (typeof senhaAtual !== "string" || typeof senhaNova !== "string") {
    return { ok: false as const, erros: ["Preencha a senha."] };
  }

  const pessoa = await prisma.usuario.findUnique({ where: { id: s.usuario.id } });
  // A senha atual e exigida nas duas respostas: sem ela, quem pegasse uma
  // sessao aberta num computador trocaria a senha de quem esqueceu de sair.
  if (pessoa === null || !conferirSenha(senhaAtual, pessoa.senhaHash)) {
    return { ok: false as const, erros: ["A senha atual não confere."] };
  }

  const trocar = senhaNova.trim() !== "";
  if (trocar && senhaNova.length < 8) {
    return { ok: false as const, erros: ["A senha nova precisa de pelo menos 8 caracteres."] };
  }

  await prisma.usuario.update({
    where: { id: pessoa.id },
    data: {
      precisaTrocarSenha: false,
      ...(trocar ? { senhaHash: cifrarSenha(senhaNova) } : {}),
    },
  });

  // Trocou a senha: as outras sessoes dessa pessoa caem, menos esta. Quem
  // troca a senha costuma trocar porque alguem a soube, e deixar aberta a
  // sessao que ja estava noutro navegador anula a troca. Mesma regra da
  // redefinicao, que fecha todas.
  if (trocar) {
    await prisma.sessao.deleteMany({ where: { usuarioId: pessoa.id, token: { not: s.token } } });
  }
  return { ok: true as const, trocou: trocar };
}
