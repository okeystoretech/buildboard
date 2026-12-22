"use server";

import { revalidatePath } from "next/cache";
import {
  criarCompra as gravarCompra,
  criarFornecedor as gravarFornecedor,
  editarCompra as gravarEdicao,
  editarFornecedor as gravarEdicaoDeFornecedor,
  excluirCompra as apagarCompra,
  excluirFornecedor as apagarFornecedor,
  importarFornecedores as gravarPlanilha,
  listarCompras as lerCompras,
  anexarNota as gravarNota,
} from "@/lib/compras-db";
import { salvarCroqui, salvarNota } from "@/lib/croqui-arquivo";
import { autorizarExclusao, exigirEdicao, exigirFerramenta } from "@/lib/sessao";

// Fronteira fina, como acoes-ordens: a validacao e a gravacao vivem em
// compras-db, e aqui fica so o que depende do Next.
const ROTA = "/compras";

export async function listarCompras() {
  await exigirFerramenta(ROTA);
  return lerCompras();
}

export async function criarCompra(entrada: unknown) {
  await exigirEdicao(ROTA);
  const r = await gravarCompra(entrada);
  if (r.ok) revalidatePath(ROTA);
  return r;
}

export async function editarCompra(id: unknown, entrada: unknown) {
  await exigirEdicao(ROTA);
  const r = await gravarEdicao(id, entrada);
  if (r.ok) revalidatePath(ROTA);
  return r;
}

/** Apagar pedido e exclusao, nao edicao: quem nao exclui nao apaga o registro de outro. */
export async function excluirCompra(id: unknown, senha: unknown) {
  const a = await autorizarExclusao(ROTA, senha);
  if (!a.ok) return a;
  const r = await apagarCompra(id);
  if (r.ok) revalidatePath(ROTA);
  return r;
}

/**
 * A amostra do tecido, no mesmo cofre do croqui e do anexo do lote.
 *
 * A guarda fica FORA do try, e nao dentro dele: foi exatamente assim que o
 * `enviarCroqui` deixou todo upload bem-sucedido gravar no cofre sem permissao
 * nenhuma (o 21a6cbe). Dentro do try, um caminho feliz nunca chega ao catch
 * que cobrava a sessao.
 */
export async function enviarAmostra(dados: FormData): Promise<{ ok: true; url: string } | { ok: false; erro: string }> {
  await exigirEdicao(ROTA);
  const arquivo = dados.get("imagem");
  if (!(arquivo instanceof File)) return { ok: false, erro: "Nenhum arquivo recebido." };
  try {
    const { url } = await salvarCroqui(new Uint8Array(await arquivo.arrayBuffer()));
    return { ok: true, url };
  } catch (e) {
    // A mensagem do sharp para arquivo corrompido nao ajuda quem esta na tela.
    return { ok: false, erro: e instanceof Error ? e.message : "Não foi possível ler a imagem." };
  }
}

/**
 * O arquivo da nota fiscal, no mesmo cofre e com a mesma guarda da amostra.
 *
 * A guarda fica FORA do try pelo mesmo motivo que la: dentro dele, o envio
 * que da certo nunca chega ao catch e grava no cofre sem permissao nenhuma.
 */
export async function enviarNota(dados: FormData): Promise<{ ok: true; url: string } | { ok: false; erro: string }> {
  await exigirEdicao(ROTA);
  const arquivo = dados.get("nota");
  if (!(arquivo instanceof File)) return { ok: false, erro: "Nenhum arquivo recebido." };
  try {
    const { url } = await salvarNota(new Uint8Array(await arquivo.arrayBuffer()));
    return { ok: true, url };
  } catch (e) {
    return { ok: false, erro: e instanceof Error ? e.message : "Não foi possível ler o arquivo." };
  }
}

/** O numero e o arquivo da nota, sem passar pelo resto do pedido. */
export async function anexarNotaFiscal(id: unknown, entrada: unknown) {
  await exigirEdicao(ROTA);
  const r = await gravarNota(id, entrada);
  if (r.ok) revalidatePath(ROTA);
  return r;
}

/**
 * A planilha de fornecedores que alguem escolheu na tela.
 *
 * FormData e nao string porque o arquivo nao passa pelo navegador duas vezes:
 * a leitura do CSV (codificacao, separador) e do servidor, nao do cliente.
 */
export async function importarFornecedores(dados: FormData) {
  await exigirEdicao(ROTA);
  const arquivo = dados.get("planilha");
  if (!(arquivo instanceof File)) return { ok: false as const, erros: ["Nenhum arquivo recebido."] };
  const r = await gravarPlanilha(new Uint8Array(await arquivo.arrayBuffer()));
  if (r.ok) revalidatePath(ROTA);
  return r;
}

// O cadastro de fornecedores e a mesma ferramenta, entao a mesma porta: quem
// alcanca o Registro de Compras cadastra de quem a casa compra.
export async function criarFornecedor(entrada: unknown) {
  await exigirEdicao(ROTA);
  const r = await gravarFornecedor(entrada);
  if (r.ok) revalidatePath(ROTA);
  return r;
}

export async function editarFornecedor(id: unknown, entrada: unknown) {
  await exigirEdicao(ROTA);
  const r = await gravarEdicaoDeFornecedor(id, entrada);
  if (r.ok) revalidatePath(ROTA);
  return r;
}

export async function excluirFornecedor(id: unknown, senha: unknown) {
  const a = await autorizarExclusao(ROTA, senha);
  if (!a.ok) return a;
  const r = await apagarFornecedor(id);
  if (r.ok) revalidatePath(ROTA);
  return r;
}
