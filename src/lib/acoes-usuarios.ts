"use server";

import { criarUsuario, excluirUsuario } from "@/lib/usuarios-db";
import { exigirEdicao } from "@/lib/sessao";

// A senha em claro volta uma vez so, para a tela que a entrega a quem
// cadastrou. Nao vai para o banco e nao ha como pedi-la de novo.
export async function cadastrarUsuario(entrada: unknown) {
  await exigirEdicao("/configuracoes");
  return criarUsuario(entrada);
}

export async function removerUsuario(id: string) {
  await exigirEdicao("/configuracoes");
  return excluirUsuario(id);
}
