"use server";

import { revalidatePath } from "next/cache";
import {
  cancelarPedido as gravarCancelamento,
  criarEtapaRevisao as gravarEtapa,
  definirEtapaFinal as gravarEtapaFinal,
  moverPedido as gravarMovimento,
  registrarEntrada as gravarEntrada,
  reprovarCores as gravarReprovacao,
} from "@/lib/estoque-db";
import { registrarRolosDaConferenciaConcluida } from "@/lib/rolos-db";
import { exigirEdicao } from "@/lib/sessao";

// Fronteira fina, como acoes-compras e acoes-ordens: a validacao e a gravacao
// vivem em estoque-db, e aqui fica so o que depende do Next.
const ROTA = "/estoque";

// O Registro de Compras le os mesmos pedidos: movido ou cancelado aqui, a
// lista de la tambem muda. Revalidar so esta rota deixaria a outra aba
// mostrando o pedido como se nada tivesse acontecido ate o proximo F5.
const ROTA_COMPRAS = "/compras";
const ROTA_ESTOQUE_TECIDOS = "/estoque-tecidos";

/**
 * As guardas ficam FORA do try de quem chama, e cada acao a cobra antes de
 * tocar no banco: foi exatamente assim que o `enviarCroqui` deixou todo upload
 * bem-sucedido gravar no cofre sem permissao nenhuma (o 21a6cbe).
 *
 * Mover e cancelar sao EDICAO e nao exclusao: cancelar nao apaga o pedido, ele
 * fica na lista com o estado trocado, e quem o apaga de vez continua sendo o
 * `excluirCompra` do Registro de Compras, atras da permissao de excluir.
 */
export async function moverPedido(compraId: unknown, destino: unknown) {
  const s = await exigirEdicao(ROTA);
  const r = await gravarMovimento(compraId, destino, s.usuario.id);
  if (r.ok) {
    if (typeof compraId === "string" && typeof destino === "string") {
      try {
        await registrarRolosDaConferenciaConcluida(compraId, destino);
        revalidatePath(ROTA_ESTOQUE_TECIDOS);
      } catch (e) {
        console.error("Erro ao gerar rolos da conferência concluída:", e);
      }
    }
    revalidatePath(ROTA);
    revalidatePath(ROTA_COMPRAS);
  }
  return r;
}

/**
 * Registrar a entrada e mover COM a contagem do almoxarifado: a coluna de
 * entrada e a unica que pergunta antes de receber o card, e por isso tem acao
 * propria em vez de um parametro a mais no mover.
 */
export async function registrarEntrada(compraId: unknown, destino: unknown, contagem: unknown) {
  const s = await exigirEdicao(ROTA);
  const r = await gravarEntrada(compraId, destino, contagem, s.usuario.id);
  if (r.ok) {
    if (typeof compraId === "string" && typeof destino === "string") {
      try {
        await registrarRolosDaConferenciaConcluida(compraId, destino);
        revalidatePath(ROTA_ESTOQUE_TECIDOS);
      } catch (e) {
        console.error("Erro ao gerar rolos da conferência concluída:", e);
      }
    }
    revalidatePath(ROTA);
    revalidatePath(ROTA_COMPRAS);
  }
  return r;
}

/**
 * Reprovar e EDICAO e nao exclusao, como mover e cancelar: a cor nao sai da
 * tabela, so deixa de contar. Quem apaga um pedido de vez continua sendo o
 * `excluirCompra` do Registro de Compras, atras da permissao de excluir.
 */
export async function reprovarCores(
  compraId: unknown,
  posicoes: unknown,
  reprovar: unknown,
  motivo: unknown = "",
) {
  await exigirEdicao(ROTA);
  const r = await gravarReprovacao(compraId, posicoes, reprovar, motivo);
  if (r.ok) {
    revalidatePath(ROTA);
    revalidatePath(ROTA_COMPRAS);
  }
  return r;
}

export async function cancelarPedido(compraId: unknown, cancelar: unknown) {
  await exigirEdicao(ROTA);
  const r = await gravarCancelamento(compraId, cancelar);
  if (r.ok) {
    revalidatePath(ROTA);
    revalidatePath(ROTA_COMPRAS);
  }
  return r;
}

/**
 * As colunas sao do FLUXO, nao do pedido: criar uma aqui muda o kanban de
 * todos os pedidos. O painel diz isso na tela, porque o controle mora dentro
 * do modal de um pedido so e dali parece que o efeito e local.
 */
export async function criarEtapaRevisao(entrada: unknown) {
  await exigirEdicao(ROTA);
  const r = await gravarEtapa(entrada);
  if (r.ok) revalidatePath(ROTA);
  return r;
}

export async function definirEtapaFinal(etapaId: unknown) {
  await exigirEdicao(ROTA);
  const r = await gravarEtapaFinal(etapaId);
  if (r.ok) revalidatePath(ROTA);
  return r;
}
