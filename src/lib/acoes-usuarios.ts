"use server";

import { criarUsuario, excluirUsuario, redefinirSenha } from "@/lib/usuarios-db";
import { exigirEdicao } from "@/lib/sessao";

// A senha em claro volta uma vez so, para a tela que a entrega a quem
// cadastrou. Nao vai para o banco e nao ha como pedi-la de novo.
export async function cadastrarUsuario(entrada: unknown) {
  await exigirEdicao("/configuracoes");
  return criarUsuario(entrada);
}

// A senha nova volta uma vez so, como no cadastro. Quem redefine e quem
// administra: a propria pessoa que esqueceu a senha nao esta dentro para
// pedir, e por isso nao ha caminho de auto-atendimento aqui.
export async function redefinirSenhaDeUsuario(id: unknown) {
  await exigirEdicao("/configuracoes");
  return redefinirSenha(id);
}

export async function removerUsuario(id: string) {
  await exigirEdicao("/configuracoes");
  return excluirUsuario(id);
}
