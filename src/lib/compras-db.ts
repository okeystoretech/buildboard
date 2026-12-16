// O banco das compras. Valida pelo CompraSchema e grava; quem decide o que e
// um pedido valido e compras.ts, e quem fala com o Next e acoes-compras.ts.
import { CompraSchema, ehFrete, type CompraNaTela, type DadosCompra } from "@/lib/compras";
import { prisma } from "@/lib/db";

export type Resultado = { ok: true; id: string } | { ok: false; erros: string[] };

const COM_CORES = { cores: { orderBy: { posicao: "asc" } } } as const;

type LinhaCompra = Awaited<ReturnType<typeof prisma.compra.findFirstOrThrow<{ include: typeof COM_CORES }>>>;

/**
 * Do banco para o dominio.
 *
 * toNumber porque as colunas sao Decimal: exatas no banco, number na tela —
 * o mesmo caminho que a materia-prima da ficha ja faz.
 */
function daBase(l: LinhaCompra): CompraNaTela {
  return {
    id: l.id,
    numero: l.numero,
    criadaEm: l.criadaEm,
    artigo: l.artigo,
    colecao: l.colecao,
    fornecedor: l.fornecedor,
    valor: l.valor?.toNumber() ?? null,
    composicao: l.composicao,
    gramatura: l.gramatura,
    // A coluna e String livre, o dominio promete CIF ou FOB. Um valor que nao
    // seja nenhum dos dois (linha mais velha que a regra, carga a mao) vira
    // "a negociar" em vez de chegar a tela como frete que nao existe.
    freteModo: ehFrete(l.freteModo) ? l.freteModo : null,
    freteValor: l.freteValor?.toNumber() ?? null,
    formaPagamento: l.formaPagamento,
    condicoesPagamento: l.condicoesPagamento,
    prazo: l.prazo,
    chegadaEm: l.chegadaEm,
    pedidoAlpha: l.pedidoAlpha,
    notaFiscal: l.notaFiscal,
    cores: l.cores.map((c) => ({
      posicao: c.posicao,
      corFornecedor: c.corFornecedor,
      corAlpha: c.corAlpha,
      quantidade: c.quantidade?.toNumber() ?? null,
      chegou: c.chegou,
      amostraUrl: c.amostraUrl,
      amostraAlt: c.amostraAlt ?? "",
    })),
  };
}

/** Os campos do pedido, sem as cores: e o que create e update compartilham. */
function paraBanco(d: DadosCompra) {
  return {
    artigo: d.artigo,
    colecao: d.colecao,
    fornecedor: d.fornecedor,
    valor: d.valor,
    composicao: d.composicao,
    gramatura: d.gramatura,
    freteModo: d.freteModo,
    freteValor: d.freteValor,
    formaPagamento: d.formaPagamento,
    condicoesPagamento: d.condicoesPagamento,
    prazo: d.prazo,
    chegadaEm: d.chegadaEm,
    pedidoAlpha: d.pedidoAlpha,
    notaFiscal: d.notaFiscal,
  };
}

/** A posicao sai do indice da lista: e a ordem em que a tela as desenha. */
const cores = (d: DadosCompra) =>
  d.cores.map((c, i) => ({
    posicao: i,
    corFornecedor: c.corFornecedor,
    corAlpha: c.corAlpha,
    quantidade: c.quantidade,
    chegou: c.chegou,
    amostraUrl: c.amostraUrl,
    amostraAlt: c.amostraAlt,
  }));

/** Os pedidos, do mais novo para o mais velho: compra recente e a que se confere. */
export async function listarCompras(): Promise<CompraNaTela[]> {
  // Pelo numero e nao pela data: dois pedidos registrados no mesmo instante
  // empatam em criadaEm, e empate deixa a lista trocando de ordem sozinha
  // entre uma carga e outra. O numero e sequencia, entao nao empata.
  const linhas = await prisma.compra.findMany({ include: COM_CORES, orderBy: { numero: "desc" } });
  return linhas.map(daBase);
}

export async function acharCompra(id: string): Promise<CompraNaTela | null> {
  const l = await prisma.compra.findUnique({ where: { id }, include: COM_CORES });
  return l === null ? null : daBase(l);
}

export async function criarCompra(entrada: unknown): Promise<Resultado> {
  const r = CompraSchema.safeParse(entrada);
  if (!r.success) return { ok: false, erros: r.error.issues.map((i) => i.message) };

  const criada = await prisma.compra.create({
    data: { ...paraBanco(r.data), cores: { create: cores(r.data) } },
  });
  return { ok: true, id: criada.id };
}

/**
 * Edita o pedido inteiro, cores incluidas.
 *
 * As cores saem e entram de novo na mesma transacao, em vez de um diff linha
 * a linha: a posicao e o indice na lista, entao tirar a cor 2 de cinco
 * renumera tres linhas de qualquer jeito. Diff daria o mesmo resultado por um
 * caminho mais dificil de conferir.
 */
export async function editarCompra(id: unknown, entrada: unknown): Promise<Resultado> {
  if (typeof id !== "string" || id.trim() === "") return { ok: false, erros: ["Este pedido não existe mais."] };
  const r = CompraSchema.safeParse(entrada);
  if (!r.success) return { ok: false, erros: r.error.issues.map((i) => i.message) };

  if ((await prisma.compra.count({ where: { id } })) === 0) {
    return { ok: false, erros: ["Este pedido não existe mais."] };
  }

  try {
    await prisma.$transaction([
      prisma.corDaCompra.deleteMany({ where: { compraId: id } }),
      prisma.compra.update({
        where: { id },
        data: { ...paraBanco(r.data), cores: { create: cores(r.data) } },
      }),
    ]);
  } catch {
    // O erro cru do driver nao ajuda quem esta na tela, e a Server Action o
    // entregaria como falha generica. A chave (compraId, posicao) e quem
    // barra cor repetida na mesma posicao; aqui ela vira frase.
    return { ok: false, erros: ["Não foi possível gravar as cores deste pedido. Recarregue e tente de novo."] };
  }
  return { ok: true, id };
}

/** Apaga o pedido; as cores saem por cascade. */
export async function excluirCompra(id: unknown): Promise<Resultado> {
  if (typeof id !== "string" || id.trim() === "") return { ok: false, erros: ["Este pedido não existe mais."] };
  try {
    const c = await prisma.compra.delete({ where: { id } });
    return { ok: true, id: c.id };
  } catch {
    return { ok: false, erros: ["Não foi possível excluir: o pedido não existe mais."] };
  }
}
