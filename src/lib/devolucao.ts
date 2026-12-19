import { z } from "zod";
import { numeroDoTexto } from "@/lib/catalogo";
import type { TipoDeCompra } from "@/lib/compras";

/**
 * Devolução de pedidos: o que volta para o fornecedor depois de uma cor ser
 * reprovada na Conferência.
 *
 * A aba não cria nada. Toda cor reprovada já aparece aqui no instante em que
 * é reprovada, com a avaria escrita — o que falta é a papelada, que o
 * escritório preenche depois. Por isso não há botão "nova devolução": a
 * devolução nasce da reprovação, e uma devolução sem rolo reprovado seria uma
 * nota contra um pedido que ninguém recusou.
 */

/**
 * Os quatro estados do processo, na ordem em que a vida acontece.
 *
 * Lista fechada, como SETORES e STATUS: estado digitado à mão vira "Finalizado",
 * "finalizado" e "FINALIZADO" na mesma coluna, e aí nada se filtra.
 */
export const STATUS_DEVOLUCAO = [
  {
    id: "pendente",
    nome: "Pendente",
    descricao: "A avaria foi registrada e nada foi enviado ao fornecedor ainda.",
    pilula: "bg-surface-container-high text-on-surface-variant",
  },
  {
    id: "andamento",
    nome: "Em andamento",
    descricao: "A devolução saiu e o crédito ainda não foi pago.",
    pilula: "bg-azul-container text-on-azul-container",
  },
  {
    id: "finalizado",
    nome: "Finalizado",
    descricao: "O fornecedor pagou ou creditou o valor devolvido.",
    pilula: "bg-verde-container text-on-verde-container",
  },
  {
    id: "cancelado",
    nome: "Cancelado",
    descricao: "A devolução foi desfeita: o material ficou na casa.",
    pilula: "bg-error-container text-on-error-container",
  },
] as const;

export type StatusDevolucao = (typeof STATUS_DEVOLUCAO)[number]["id"];

export function detalheDoStatusDevolucao(id: string) {
  return STATUS_DEVOLUCAO.find((s) => s.id === id) ?? STATUS_DEVOLUCAO[0];
}

/**
 * Os códigos operacionais da devolução, 50 a 53.
 *
 * NÚMERO, E NÃO LISTA COM NOME: os quatro não têm nome definido na casa.
 * Quatro rótulos inventados por mim ficariam gravados em devolução de verdade
 * e, no dia em que os nomes certos aparecessem, cada linha já lançada estaria
 * rotulada errado — ou exigiria migration para consertar. O número é o que o
 * usuário conhece hoje, e o nome entra aqui quando existir, sem tocar no banco.
 */
export const CODIGO_MINIMO = 50;
export const CODIGO_MAXIMO = 53;
export const CODIGOS_OPERACIONAIS = [50, 51, 52, 53] as const;

export const MAXIMO_LINHA_DEVOLUCAO = 120;

const LINHA = z.string().trim().max(MAXIMO_LINHA_DEVOLUCAO);

// Mesmo parser de dinheiro do Registro de compras, pela mesma razão que ele dá:
// texto digitado por gente virando número, e vírgula em pt-BR nunca separa
// milhar. Um segundo parser aqui discordaria dele quando um dos dois mudasse.
const numeroOuNulo = z
  .string()
  .trim()
  .transform((t) => (t === "" ? null : numeroDoTexto(t)));

const dinheiro = numeroOuNulo.refine(
  (n) => n === null || (n >= 0 && n <= 99_999_999),
  "Valor fora da faixa.",
);

const inteiroOuNulo = numeroOuNulo.refine(
  (n) => n === null || (Number.isInteger(n) && n >= 0 && n <= 999_999),
  "Quantidade de rolos inválida.",
);

export const DevolucaoSchema = z.object({
  // A chave é a da cor reprovada: a devolução não existe sem ela.
  compraId: z.string().min(1, "Pedido não informado."),
  posicao: z.number().int().min(0, "Cor não informada."),

  notaFiscal: LINHA,
  devolvidaEm: z.date().nullable().default(null),
  rolosAvariados: inteiroOuNulo,
  metros: dinheiro,
  valorUnitario: dinheiro,
  representante: LINHA,
  pagoEm: z.date().nullable().default(null),
  codigoOperacional: numeroOuNulo.refine(
    (n) => n === null || (Number.isInteger(n) && n >= CODIGO_MINIMO && n <= CODIGO_MAXIMO),
    `O código operacional vai de ${CODIGO_MINIMO} a ${CODIGO_MAXIMO}.`,
  ),
  status: z.enum(STATUS_DEVOLUCAO.map((s) => s.id) as [StatusDevolucao, ...StatusDevolucao[]]),
});

export type DevolucaoValidada = z.infer<typeof DevolucaoSchema>;

/**
 * Uma linha da aba, já com o que vem do pedido e da cor.
 *
 * Os campos da reprovação (`reprovadaEm`, `etapaDaReprovacao`,
 * `descricaoDaAvaria`) NÃO são cópias: são lidos da própria cor, onde a
 * Conferência os gravou. Copiá-los para a tabela de devolução criaria dois
 * motivos de avaria para o mesmo rolo.
 */
export type DevolucaoNaTela = {
  compraId: string;
  posicao: number;

  numeroPedido: number;
  tipo: TipoDeCompra;
  artigo: string;
  fornecedor: string;
  cor: string;
  corAlpha: string;
  quantidadePedida: number | null;
  valorDoPedido: number | null;

  reprovadaEm: Date;
  etapaDaReprovacao: string;
  descricaoDaAvaria: string;

  // A papelada. `temPapelada` é falso enquanto ninguém abriu a ficha: a linha
  // existe na tela, mas não há registro no banco ainda.
  temPapelada: boolean;
  notaFiscal: string;
  devolvidaEm: Date | null;
  rolosAvariados: number | null;
  metros: number | null;
  valorUnitario: number | null;
  representante: string;
  pagoEm: Date | null;
  codigoOperacional: number | null;
  status: StatusDevolucao;
};

/**
 * Quanto está voltando, em dinheiro: metros × valor unitário.
 *
 * Derivado e não guardado, como o total do pedido e o tempo na etapa. Uma
 * coluna com este número discordaria da metragem no dia em que alguém
 * corrigisse a metragem e esquecesse o total — e o fornecedor receberia uma
 * cobrança que não bate com a nota.
 *
 * Sem metragem ou sem preço não há total: devolve null, e não zero. Zero é um
 * valor; "ninguém preencheu ainda" não é.
 */
export function valorTotalDevolvido(d: {
  metros: number | null;
  valorUnitario: number | null;
}): number | null {
  if (d.metros === null || d.valorUnitario === null) return null;
  return d.metros * d.valorUnitario;
}

/**
 * Quanto o fornecedor ainda deve: o total, enquanto não houver pagamento.
 *
 * A casa registra a DATA do pagamento, não o valor pago — então o crédito é
 * tudo ou nada, e é isso que a tela diz. Pagamento parcial não existe aqui
 * hoje; quando existir, entra um campo de valor pago e esta conta passa a ser
 * uma subtração, no mesmo lugar.
 */
export function saldoDeCredito(d: {
  metros: number | null;
  valorUnitario: number | null;
  pagoEm: Date | null;
}): number | null {
  const total = valorTotalDevolvido(d);
  if (total === null) return null;
  return d.pagoEm === null ? total : 0;
}

/**
 * O que ainda falta para a devolução poder ser finalizada.
 *
 * Não trava a gravação: o escritório preenche aos poucos, e exigir tudo de uma
 * vez obrigaria a inventar uma nota fiscal para salvar a metragem. Só o
 * "Finalizado" cobra, porque finalizar sem nota nem pagamento é dizer que
 * acabou uma conversa que não começou.
 */
export function faltaParaFinalizar(d: {
  notaFiscal: string;
  devolvidaEm: Date | null;
  metros: number | null;
  valorUnitario: number | null;
  pagoEm: Date | null;
}): string[] {
  const falta: string[] = [];
  if (d.notaFiscal.trim() === "") falta.push("a nota fiscal de devolução");
  if (d.devolvidaEm === null) falta.push("a data da devolução");
  if (d.metros === null) falta.push("a quantidade em metros");
  if (d.valorUnitario === null) falta.push("o valor unitário");
  if (d.pagoEm === null) falta.push("a data do pagamento");
  return falta;
}
