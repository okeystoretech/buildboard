"use server";

import { criarUsuario, excluirUsuario, redefinirSenha } from "@/lib/usuarios-db";
import { autorizarExclusao, exigirExclusao } from "@/lib/sessao";

// Administrar quem entra pede exigirExclusao, e nao exigirEdicao: quem pode
// cadastrar gente cadastra um Admin e vira Admin — o limite do perfil User se
// desfaria sozinho. "Editar dados" e o trabalho do dia, nao a porta.
//
// A senha em claro volta uma vez so, para a tela que a entrega a quem
// cadastrou. Nao vai para o banco e nao ha como pedi-la de novo.
export async function cadastrarUsuario(entrada: unknown) {
  await exigirExclusao("/configuracoes");
  return criarUsuario(entrada);
}

// A senha nova volta uma vez so, como no cadastro. Quem redefine e quem
// administra: a propria pessoa que esqueceu a senha nao esta dentro para
// pedir, e por isso nao ha caminho de auto-atendimento aqui.
export async function redefinirSenhaDeUsuario(id: unknown) {
  await exigirExclusao("/configuracoes");
  return redefinirSenha(id);
}

export async function removerUsuario(id: string, senha: unknown) {
  const a = await autorizarExclusao("/configuracoes", senha);
  if (!a.ok) return a;
  return excluirUsuario(id);
}
