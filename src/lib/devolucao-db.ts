// O banco da aba Devolução de pedidos. Quem decide o que é um estado e um
// código válidos é devolucao.ts; quem fala com o Next é acoes-devolucao.ts.
// A mesma divisão de compras/compras-db/acoes-compras.
import { prisma } from "@/lib/db";
import {
  DevolucaoSchema,
  faltaParaFinalizar,
  type DevolucaoNaTela,
  type StatusDevolucao,
} from "@/lib/devolucao";
import type { TipoDeCompra } from "@/lib/compras";

export type Resultado = { ok: true; id: string } | { ok: false; erros: string[] };

/** Decimal do Postgres vira number na tela, como em compras-db. */
const numero = (d: { toNumber(): number } | null): number | null => (d === null ? null : d.toNumber());

/**
 * Toda cor reprovada, com a papelada da devolução quando ela já existe.
 *
 * A LISTA SAI DA REPROVAÇÃO, não da tabela de devolução: o rolo reprovado tem
 * de aparecer aqui no instante em que é reprovado, antes de qualquer papel
 * existir. Fosse a tabela de devolução a mandar na lista, uma avaria recém
 * registrada sumiria da tela até alguém pensar em cadastrá-la.
 *
 * Mais nova primeiro: a devolução que acabou de nascer é a que alguém veio
 * procurar.
 */
export async function listarDevolucoes(compraId?: string): Promise<DevolucaoNaTela[]> {
  const cores = await prisma.corDaCompra.findMany({
    where: { reprovadaEm: { not: null }, compraId },
    orderBy: [{ reprovadaEm: "desc" }, { posicao: "asc" }],
    include: {
      devolucao: true,
      compra: { select: { numero: true, tipo: true, artigo: true, valor: true, fornecedor: { select: { nome: true } } } },
    },
  });

  return cores.map((c) => {
    const d = c.devolucao;
    return {
      compraId: c.compraId,
      posicao: c.posicao,

      numeroPedido: c.compra.numero,
      tipo: c.compra.tipo as TipoDeCompra,
      artigo: c.compra.artigo,
      fornecedor: c.compra.fornecedor.nome,
      cor: c.corFornecedor,
      corAlpha: c.corAlpha,
      quantidadePedida: numero(c.quantidade),
      valorDoPedido: numero(c.compra.valor),

      // Não-nulo pelo `where` acima: só cor reprovada entra na lista.
      reprovadaEm: c.reprovadaEm!,
      etapaDaReprovacao: c.reprovadaNaEtapa,
      descricaoDaAvaria: c.reprovadaMotivo,

      temPapelada: d !== null,
      notaFiscal: d?.notaFiscal ?? "",
      devolvidaEm: d?.devolvidaEm ?? null,
      rolosAvariados: d?.rolosAvariados ?? null,
      metros: numero(d?.metros ?? null),
      // Sem papelada ainda, o valor do pedido é o palpite honesto: foi o preço
      // combinado. Fica digitável, porque o fornecedor credita pelo preço dele.
      valorUnitario: d === null ? numero(c.compra.valor) : numero(d.valorUnitario),
      representante: d?.representante ?? "",
      pagoEm: d?.pagoEm ?? null,
      codigoOperacional: d?.codigoOperacional ?? null,
      status: (d?.status ?? "pendente") as StatusDevolucao,
    };
  });
}

/**
 * Grava a papelada de uma devolução. Cria no primeiro salvamento, edita depois.
 *
 * `upsert` e não create/update separados: a linha aparece na tela antes de
 * existir no banco, então a primeira gravação é sempre um nascimento e o
 * usuário não tem como saber disso.
 *
 * A COR REPROVADA É CONFERIDA ANTES: sem ela a chave estrangeira estouraria com
 * um erro do Postgres na cara do usuário, e pior — uma devolução pendurada em
 * cor que deixou de ser reprovada é papel contra pedido que ninguém recusou.
 */
export async function salvarDevolucao(entrada: unknown): Promise<Resultado> {
  const lido = DevolucaoSchema.safeParse(entrada);
  if (!lido.success) return { ok: false, erros: lido.error.issues.map((i) => i.message) };
  const d = lido.data;

  const cor = await prisma.corDaCompra.findUnique({
    where: { compraId_posicao: { compraId: d.compraId, posicao: d.posicao } },
    select: { reprovadaEm: true },
  });
  if (cor === null) return { ok: false, erros: ["Esta cor não existe mais. Recarregue a página."] };
  if (cor.reprovadaEm === null) {
    return { ok: false, erros: ["Esta cor não está reprovada: não há o que devolver."] };
  }

  // Finalizar é dizer que a conversa com o fornecedor acabou. Sem nota, datas e
  // valores, é dizer que acabou uma conversa que não começou — e o número do
  // crédito sairia nulo num processo marcado como resolvido.
  if (d.status === "finalizado") {
    const falta = faltaParaFinalizar(d);
    if (falta.length > 0) {
      return { ok: false, erros: [`Para finalizar, falta preencher ${falta.join(", ")}.`] };
    }
  }

  const campos = {
    notaFiscal: d.notaFiscal,
    devolvidaEm: d.devolvidaEm,
    rolosAvariados: d.rolosAvariados,
    metros: d.metros,
    valorUnitario: d.valorUnitario,
    representante: d.representante,
    pagoEm: d.pagoEm,
    codigoOperacional: d.codigoOperacional,
    status: d.status,
  };

  await prisma.devolucaoCompra.upsert({
    where: { compraId_posicao: { compraId: d.compraId, posicao: d.posicao } },
    create: { compraId: d.compraId, posicao: d.posicao, ...campos },
    update: campos,
  });
  return { ok: true, id: d.compraId };
}
