// O registro de compra de tecido, como a planilha "Controle de Compras" o
// escreve: uma folha por pedido, com o artigo em cima, as cores no meio e a
// negociacao embaixo.
//
// Este arquivo e a regra pura: o que e um pedido valido e o que se deriva
// dele. Quem fala com o banco e compras-db.ts; quem fala com o Next e
// acoes-compras.ts. A divisao e a mesma de ordens/ordens-db/acoes-ordens.
import { z } from "zod";
import { CAMINHO_CROQUI } from "@/lib/croqui-caminho";
import { numeroDoTexto } from "@/lib/catalogo";
import { formatarMetros, formatarQuantidade } from "@/lib/format";

/**
 * Como o frete foi fechado. Lista fechada e nao texto livre porque na planilha
 * sao duas caixas ao lado de "Frete" — marcar as duas nao quer dizer nada, e
 * em texto livre "cif", "CIF" e "C.I.F." seriam tres fretes diferentes.
 */
export const FRETES = [
  { id: "CIF", nome: "CIF", ajuda: "O fornecedor entrega: o frete esta no preco." },
  { id: "FOB", nome: "FOB", ajuda: "A casa retira: o frete e pago a parte." },
] as const;

export type Frete = (typeof FRETES)[number]["id"];

export function ehFrete(v: unknown): v is Frete {
  return typeof v === "string" && FRETES.some((f) => f.id === v);
}

/**
 * O que se esta comprando.
 *
 * Nao e enfeite de relatorio: muda o que a folha pergunta e em que unidade a
 * quantidade e lida. Tecido se compra por metro e tem fio e gramatura para
 * descrever; aviamento se compra por peca, e perguntar a composicao de um
 * ziper e pedir que alguem invente resposta.
 */
export const TIPOS = [
  { id: "tecido", nome: "Tecido", unidade: "m" },
  { id: "aviamento", nome: "Aviamento", unidade: "pç" },
] as const;

export type TipoDeCompra = (typeof TIPOS)[number]["id"];

export function ehTipoDeCompra(v: unknown): v is TipoDeCompra {
  return typeof v === "string" && TIPOS.some((t) => t.id === v);
}

/** A quantidade na unidade do tipo: metro no tecido, peca no aviamento. */
export function formatarQuantidadeDoPedido(tipo: TipoDeCompra, n: number | null): string {
  return tipo === "aviamento" ? formatarQuantidade(n) : formatarMetros(n);
}

/**
 * Teto de cores por pedido.
 *
 * A planilha tem seis vagas porque e papel; na tela nao ha vaga, so teto. 40 e
 * alto de proposito: quem decide o tamanho do pedido e a casa. O teto existe
 * para o formulario nao virar porta de carga.
 */
export const MAXIMO_CORES = 40;

/**
 * Teto de linhas de composicao e de gramatura por pedido.
 *
 * Uma peca mistura dois ou tres fios; dez ja e lista de laboratorio. O teto
 * existe pelo mesmo motivo do de cores: o formulario nao e porta de carga.
 */
export const MAXIMO_LINHAS = 20;

/**
 * Teto do numero do pedido.
 *
 * Nao e capacidade e sim sanidade: o numero se digita, e dedo escorregado em
 * "180" vira "1800000" sem isto. Seis digitos cobrem a casa por decadas.
 */
export const MAXIMO_NUMERO = 999_999;

/** Quanto texto cabe num campo de uma linha. Igual ao rotulo de coluna. */
const LINHA = z.string().trim().max(120);

/**
 * O numero que esta escrito, em pt-BR, ou null.
 *
 * Reusa o parser do catalogo em vez de um proprio: e o mesmo problema — texto
 * digitado por gente virando dinheiro — e ele ja aprendeu que virgula em
 * pt-BR nunca separa milhar. Um segundo parser aqui discordaria dele no dia
 * em que um dos dois fosse corrigido.
 */
const numeroOuNulo = z
  .string()
  .trim()
  .transform((t) => (t === "" ? null : numeroDoTexto(t)));

const dinheiro = numeroOuNulo.refine((n) => n === null || (n >= 0 && n <= 99_999_999), "Valor fora da faixa.");

export const CorSchema = z.object({
  // A cor do fornecedor e o unico campo que nao pode faltar: sem ela a linha
  // nao identifica nada, e um pedido de cores em branco nao se confere na
  // chegada.
  corFornecedor: z.string().trim().min(1, "A cor do fornecedor não pode ficar em branco.").max(120),
  corAlpha: LINHA,
  quantidade: dinheiro,
  chegou: z.boolean().default(false),
  // So o formato do cofre do sistema. E o mesmo cuidado do anexo do lote: o
  // valor vem do cliente e vai direto para o src de uma <img>.
  amostraUrl: z
    .string()
    .trim()
    .regex(CAMINHO_CROQUI, "Esta imagem não veio do cofre do sistema.")
    .nullable()
    .default(null),
  amostraAlt: LINHA.default(""),
});

/**
 * O numero do pedido como ele chega do formulario: texto, porque e o que o
 * <input> devolve. Vazio nao vira 1 em silencio — pedido sem numero nao se
 * acha, e um numero que ninguem escolheu e pior que uma recusa.
 */
const numeroPedido = z
  .union([z.string(), z.number()])
  .transform((v) => (typeof v === "number" ? v : Number(v.trim())))
  .refine(
    (n) => Number.isInteger(n) && n >= 1 && n <= MAXIMO_NUMERO,
    `O número do pedido é um inteiro de 1 a ${MAXIMO_NUMERO}.`,
  );

/**
 * Uma lista de linhas curtas (composicoes, gramaturas).
 *
 * Linha em branco sai aqui: o formulario cria a linha vazia no clique do
 * botao, e gravar "" seria guardar o clique, nao a informacao.
 */
const linhas = z
  .array(z.string().trim().max(120))
  .default([])
  .transform((a) => a.filter((t) => t !== ""))
  .refine((a) => a.length <= MAXIMO_LINHAS, `São no máximo ${MAXIMO_LINHAS} linhas.`);

/** O fornecedor do cadastro. Nasce sozinho quando um pedido cita nome novo. */
export const FornecedorSchema = z.object({
  nome: z.string().trim().min(1, "O nome do fornecedor não pode ficar em branco.").max(120),
  contato: LINHA,
});

export type DadosFornecedor = z.infer<typeof FornecedorSchema>;

/** Um fornecedor como a aba o lista, com quantos pedidos ja respondeu. */
export type FornecedorNaTela = DadosFornecedor & {
  id: string;
  pedidos: number;
};

export const CompraSchema = z.object({
  numero: numeroPedido,
  // Tecido por omissao: e o que a planilha da casa registra, e pedido antigo
  // nao tinha a pergunta para responder.
  tipo: z
    .string()
    .trim()
    .default("tecido")
    .refine(ehTipoDeCompra, "O artigo é tecido ou aviamento.")
    .transform((t) => t as TipoDeCompra),
  artigo: z.string().trim().min(1, "O artigo não pode ficar em branco.").max(120),
  colecao: LINHA,
  fornecedor: z.string().trim().min(1, "O fornecedor não pode ficar em branco.").max(120),
  valor: dinheiro,
  composicoes: linhas,
  gramaturas: linhas,

  // A negociacao. Nulo e "ainda nao negociado", que e o estado de todo pedido
  // no minuto em que nasce — exigir frete na criacao faria quem registra
  // inventar um.
  freteModo: z
    .string()
    .trim()
    .transform((t) => (t === "" ? null : t))
    .refine((t) => t === null || ehFrete(t), "Frete é CIF ou FOB.")
    .nullable()
    .default(null),
  freteValor: dinheiro,
  formaPagamento: LINHA,
  condicoesPagamento: z.string().trim().max(240),
  prazo: LINHA,
  chegadaEm: z.date().nullable().default(null),
  pedidoAlpha: LINHA,
  notaFiscal: LINHA,

  cores: z
    .array(CorSchema)
    .min(1, "Um pedido sem cor nenhuma não é um pedido.")
    .max(MAXIMO_CORES, `O pedido comporta ${MAXIMO_CORES} cores.`),
  })
  // Aviamento nao guarda fio nem gramatura. A tela ja esconde os dois campos
  // ao trocar o tipo, mas o que estava digitado antes continua no formulario
  // — e gravado ele reapareceria na proxima abertura, descrevendo um zipper
  // como se fosse malha.
  .transform((c) => (c.tipo === "aviamento" ? { ...c, composicoes: [], gramaturas: [] } : c));

export type DadosCompra = z.infer<typeof CompraSchema>;
export type DadosCor = z.infer<typeof CorSchema>;

/** Uma cor como a tela a le, ja com a posicao que o banco guardou. */
export type CorNaTela = DadosCor & { posicao: number };

/** Um pedido como a lista e o formulario o leem. */
export type CompraNaTela = Omit<DadosCompra, "cores"> & {
  id: string;
  criadaEm: Date;
  cores: CorNaTela[];
};

/**
 * "PC-0053": o numero do pedido com quatro digitos, no molde do "OP-0053" da
 * ordem. Prefixo porque a casa ja convive com dois numeros curtos, e "53"
 * sozinho nao diz qual dos dois e.
 */
export function formatarNumeroCompra(numero: number): string {
  return `PC-${String(numero).padStart(4, "0")}`;
}

/**
 * Quanto foi pedido ao todo, somando as cores.
 *
 * Derivado e nao guardado, como o total do pre-custo: guardado nas duas
 * pontas, editar uma cor e esquecer o total deixaria a folha somando errado
 * sem nada na tela dizendo por que.
 */
export function quantidadeTotal(cores: readonly { quantidade: number | null }[]): number {
  return cores.reduce((s, c) => s + (c.quantidade ?? 0), 0);
}

/**
 * Quanto o pedido custa: a quantidade total pelo valor do artigo, mais o
 * frete quando ele e pago a parte.
 *
 * No CIF o frete ja esta no preco do fornecedor — soma-lo de novo cobraria
 * duas vezes pela mesma entrega. Por isso o modo entra na conta, e nao so o
 * valor. Sem valor de artigo nao ha total: devolve null em vez de zero,
 * porque zero e um preco e "ninguem digitou" nao e.
 */
export function totalDoPedido(compra: {
  valor: number | null;
  freteModo: string | null;
  freteValor: number | null;
  cores: readonly { quantidade: number | null }[];
}): number | null {
  if (compra.valor === null) return null;
  const frete = compra.freteModo === "FOB" ? (compra.freteValor ?? 0) : 0;
  return quantidadeTotal(compra.cores) * compra.valor + frete;
}

/**
 * Quantas cores ja chegaram, para a lista dizer em que pe esta o pedido sem
 * abrir o card.
 */
export function chegadaDoPedido(cores: readonly { chegou: boolean }[]): {
  chegaram: number;
  total: number;
  completo: boolean;
} {
  const chegaram = cores.filter((c) => c.chegou).length;
  // Pedido sem cor nenhuma nao esta "completo": o schema ja o recusa, mas a
  // lista le dado do banco, que pode ser mais velho que o schema.
  return { chegaram, total: cores.length, completo: cores.length > 0 && chegaram === cores.length };
}
