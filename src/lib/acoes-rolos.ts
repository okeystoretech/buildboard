"use server";

import { revalidatePath } from "next/cache";
import {
  aplicarAjusteBalanco as gravarAjusteBalanco,
  atualizarDadosRolo as gravarDadosRolo,
  atualizarRomaneioEndereco as gravarRomaneioEndereco,
  atualizarStatusRolo as gravarStatus,
  criarRolosEmLote as gravarLote,
  criarSetorEstoque as gravarNovoSetor,
  desmembrarRolo as gravarDesmembramento,
  excluirRolo as apagarRolo,
  excluirSetorEstoque as apagarSetor,
  listarRolos as lerRolos,
  listarSetoresEstoque as lerSetores,
  moverPosicaoSetorEstoque as gravarPosicaoSetor,
  moverRoloDeSetor as gravarMovimentoSetor,
  registrarBaixa as gravarBaixa,
  registrarContagemBalanco as gravarContagem,
  renomearSetorEstoque as gravarNomeSetor,
  revisarRolo as gravarRevisao,
} from "@/lib/rolos-db";
import { salvarCroqui } from "@/lib/croqui-arquivo";
import { autorizarExclusao, exigirEdicao, exigirFerramenta } from "@/lib/sessao";

// Fronteira fina, como acoes-compras e acoes-ordens: a validacao e a gravacao
// vivem em rolos-db, e aqui fica so o que depende do Next e da sessao.
const ROTA = "/estoque-tecidos";

export async function listarRolos() {
  await exigirFerramenta(ROTA);
  return lerRolos();
}

export async function listarSetoresEstoque() {
  await exigirFerramenta(ROTA);
  return lerSetores();
}

export async function criarRolosEmLote(entrada: unknown) {
  await exigirEdicao(ROTA);
  const r = await gravarLote(entrada);
  if (r.ok) revalidatePath(ROTA);
  return r;
}

export async function revisarRolo(id: unknown, entrada: unknown) {
  await exigirEdicao(ROTA);
  const r = await gravarRevisao(id, entrada);
  if (r.ok) revalidatePath(ROTA);
  return r;
}

export async function atualizarDadosRolo(id: unknown, entrada: unknown) {
  await exigirEdicao(ROTA);
  const r = await gravarDadosRolo(id, entrada);
  if (r.ok) revalidatePath(ROTA);
  return r;
}

export async function atualizarStatusRolo(id: unknown, entrada: unknown) {
  await exigirEdicao(ROTA);
  const r = await gravarStatus(id, entrada);
  if (r.ok) revalidatePath(ROTA);
  return r;
}

export async function registrarBaixa(roloId: unknown, entrada: unknown) {
  const sessao = await exigirEdicao(ROTA);
  const r = await gravarBaixa(roloId, entrada, sessao.usuario.id);
  if (r.ok) revalidatePath(ROTA);
  return r;
}

export async function desmembrarRolo(roloId: unknown, entrada: unknown) {
  const sessao = await exigirEdicao(ROTA);
  const r = await gravarDesmembramento(roloId, entrada, sessao.usuario.id);
  if (r.ok) revalidatePath(ROTA);
  return r;
}

export async function registrarContagemBalanco(roloId: unknown, entrada: unknown) {
  await exigirEdicao(ROTA);
  const r = await gravarContagem(roloId, entrada);
  if (r.ok) revalidatePath(ROTA);
  return r;
}

export async function aplicarAjusteBalanco(roloId: unknown, referenciaAno: unknown) {
  const sessao = await exigirEdicao(ROTA);
  const r = await gravarAjusteBalanco(roloId, referenciaAno, sessao.usuario.id);
  if (r.ok) revalidatePath(ROTA);
  return r;
}

/** Excluir rolo e exclusao, nao edicao: quem nao exclui nao apaga registro. */
export async function excluirRolo(id: unknown, senha: unknown) {
  const a = await autorizarExclusao(ROTA, senha);
  if (!a.ok) return a;
  const r = await apagarRolo(id);
  if (r.ok) revalidatePath(ROTA);
  return r;
}

export async function atualizarRomaneioEndereco(roloId: unknown, entrada: unknown) {
  await exigirEdicao(ROTA);
  const r = await gravarRomaneioEndereco(roloId, entrada);
  if (r.ok) revalidatePath(ROTA);
  return r;
}

export async function moverRoloDeSetor(roloId: unknown, entrada: unknown) {
  const sessao = await exigirEdicao(ROTA);
  const r = await gravarMovimentoSetor(roloId, entrada, sessao.usuario.id);
  if (r.ok) revalidatePath(ROTA);
  return r;
}

export async function criarSetorEstoque(entrada: unknown) {
  await exigirEdicao(ROTA);
  const r = await gravarNovoSetor(entrada);
  if (r.ok) revalidatePath(ROTA);
  return r;
}

export async function renomearSetorEstoque(id: unknown, entrada: unknown) {
  await exigirEdicao(ROTA);
  const r = await gravarNomeSetor(id, entrada);
  if (r.ok) revalidatePath(ROTA);
  return r;
}

export async function excluirSetorEstoque(id: unknown, senha: unknown) {
  const a = await autorizarExclusao(ROTA, senha);
  if (!a.ok) return a;
  const r = await apagarSetor(id);
  if (r.ok) revalidatePath(ROTA);
  return r;
}

export async function moverPosicaoSetorEstoque(id: unknown, novaPosicao: unknown) {
  await exigirEdicao(ROTA);
  const r = await gravarPosicaoSetor(id, novaPosicao);
  if (r.ok) revalidatePath(ROTA);
  return r;
}

/**
 * Foto de avaria do rolo, no mesmo cofre do croqui e da amostra de compras.
 * A guarda fica FORA do try de proposito (regra de acoes-compras).
 */
export async function enviarEvidenciaRolo(
  dados: FormData,
): Promise<{ ok: true; url: string } | { ok: false; erro: string }> {
  await exigirEdicao(ROTA);
  const arquivo = dados.get("imagem");
  if (!(arquivo instanceof File)) return { ok: false, erro: "Nenhum arquivo recebido." };
  try {
    const { url } = await salvarCroqui(new Uint8Array(await arquivo.arrayBuffer()));
    return { ok: true, url };
  } catch (e) {
    return { ok: false, erro: e instanceof Error ? e.message : "Não foi possível ler a imagem." };
  }
}
