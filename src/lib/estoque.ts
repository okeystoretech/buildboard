// O estoque e a revisao de tecido: em que pe esta cada pedido de compra depois
// que ele sai da negociacao, e por onde o rolo passa ate ter saldo liberado.
//
// Este arquivo e a regra pura — o estado do pedido, os setores e as colunas do
// fluxo. Quem fala com o banco e estoque-db.ts; quem fala com o Next e
// acoes-estoque.ts. A mesma divisao de compras/compras-db/acoes-compras.
//
// O que NAO mora aqui: o pedido em si, que e de compras.ts. Estoque le o
// pedido, nao o define — um segundo schema de compra seria um segundo lugar
// para discordar sobre o que a casa comprou.
import { z } from "zod";
import { pedidoRecebido, pedidoReprovado, type CompraNaTela } from "@/lib/compras";
import { formatarData } from "@/lib/format";
import { CORES_ETAPA, corDaEtapa, type CorNaTela } from "@/lib/ordens";

/**
 * Quem responde por cada coluna do fluxo.
 *
 * Lista fechada e nao texto livre: em texto, "Criação", "Criacao" e "criação"
 * seriam tres setores, e nenhum deles somaria na hora de perguntar o que esta
 * parado na Criação. Setor novo e mudanca de uma linha aqui — e e mudanca de
 * organograma, que nao se faz no clique de quem cria uma coluna.
 *
 * A cor sai daqui e nao de cada coluna: assim o quadro inteiro se le por setor
 * de relance, que e o destaque que a casa pediu. As chaves vem de CORES_ETAPA,
 * a paleta fechada da casa, porque cada tom de la ja tem par claro/noturno e
 * ja passou no portao de contraste — uma segunda paleta so para o estoque
 * seria um segundo lugar para errar isso.
 */
export const SETORES = [
  { id: "almoxarifado", nome: "Almoxarifado", cor: "azul" },
  { id: "criacao", nome: "Criação", cor: "roxo" },
  { id: "corte", nome: "Corte", cor: "ambar" },
  { id: "lavanderia", nome: "Lavanderia", cor: "turquesa" },
] as const satisfies readonly { id: string; nome: string; cor: (typeof CORES_ETAPA)[number]["id"] }[];

export type Setor = (typeof SETORES)[number]["id"];

export function ehSetor(valor: unknown): valor is Setor {
  return typeof valor === "string" && SETORES.some((s) => s.id === valor);
}

/** O setor de uma chave, ou o primeiro se o banco trouxer um que sumiu. */
export function setorDe(id: string): (typeof SETORES)[number] {
  return SETORES.find((s) => s.id === id) ?? SETORES[0];
}

/**
 * As classes da cor do setor, prontas para a coluna vestir.
 *
 * Sempre da paleta fixa: o setor e lista fechada aqui no codigo, e nao cor
 * que alguem digita. Por isso o `style` de CorNaTela nunca vem preenchido
 * neste caminho — quem desenha o kanban da revisao nao precisa aplica-lo.
 */
export function corDoSetor(setor: string): CorNaTela {
  return corDaEtapa(setorDe(setor).cor);
}

/** Uma coluna do fluxo de revisao, como a tela a recebe. */
export type EtapaRevisaoNaTela = {
  readonly id: string;
  readonly rotulo: string;
  readonly setor: string;
  readonly posicao: number;
};

/** Nome em branco, so espaco ou igual ao de outra coluna nao e nome. */
export const RotuloRevisaoSchema = z.string().trim().min(1).max(60);

export const EtapaRevisaoSchema = z.object({
  rotulo: RotuloRevisaoSchema,
  setor: z.string().refine(ehSetor, "Este setor não está na lista da casa."),
});

/**
 * Quem encerra a revisao e a ultima coluna do fluxo, nao uma chave fixa:
 * "Liberar saldo no estoque" pode ser renomeada. Coluna nova entra sempre
 * antes da ultima, entao o fim do fluxo continua sendo o fim do fluxo.
 *
 * Era a mesma funcao do quadro de producao. Deixou de ser quando a producao
 * passou a reordenar coluna e precisou marcar o fim num campo proprio: aqui
 * as colunas nao se reordenam, "a ultima encerra" continua verdade, e um
 * campo seria um estado a mais que ninguem edita. Dois modelos, duas regras.
 *
 * Chegar na ultima coluna nao muda o pedido: nao marca cor como chegada nem
 * libera nada sozinho. Ela diz que a revisao acabou, e quem confere a chegada
 * continua sendo o Registro de compras, cor por cor.
 */
export function ehEtapaFinalDaRevisao(etapas: readonly { readonly id: string }[], id: string): boolean {
  return etapas.length > 0 && etapas[etapas.length - 1].id === id;
}

/**
 * Em que pe esta o pedido.
 *
 * Tres dos quatro sao derivados e nao guardados: "recebido" sai das cores
 * conferidas, "atrasado" da previsao vencida, e "a caminho" e o resto.
 * Guardados, editar uma cor e esquecer o estado deixaria a lista dizendo
 * "a caminho" sobre pedido que chegou inteiro. So o cancelamento e fato
 * gravado — nada no pedido permite deduzi-lo.
 */
export const STATUS = [
  {
    id: "a-caminho",
    nome: "A caminho",
    descricao: "Pedido em aberto, dentro da previsão de chegada.",
    pilula: "bg-azul-container text-on-azul-container",
    ponto: "bg-azul",
  },
  {
    id: "recebido",
    nome: "Recebido",
    descricao: "Todas as cores do pedido foram conferidas na chegada.",
    pilula: "bg-verde-container text-on-verde-container",
    ponto: "bg-verde",
  },
  {
    id: "atrasado",
    nome: "Atrasado",
    descricao: "A previsão de chegada venceu e ainda falta cor para chegar.",
    pilula: "bg-error-container text-on-error-container",
    ponto: "bg-error",
  },
  {
    id: "reprovado",
    nome: "Reprovado",
    descricao: "Todas as cores do pedido foram reprovadas na conferência.",
    // Coral e nao `error`: o vermelho de `error` ja e a pilula de atraso, e
    // dois estados na mesma cor fariam a lista dizer duas coisas com uma
    // tinta so. Reprovado e um desfecho, atrasado e uma cobranca.
    pilula: "bg-coral-container text-on-coral-container",
    ponto: "bg-coral",
  },
  {
    id: "cancelado",
    nome: "Cancelado",
    descricao: "O pedido foi cancelado e não se espera mais a chegada.",
    pilula: "bg-surface-container-high text-on-surface-variant",
    ponto: "bg-outline",
  },
] as const;

export type StatusDoPedido = (typeof STATUS)[number]["id"];

export function ehStatus(valor: unknown): valor is StatusDoPedido {
  return typeof valor === "string" && STATUS.some((s) => s.id === valor);
}

/** O estado de uma chave, ou "a caminho" se vier uma que sumiu. */
export function statusDe(id: string): (typeof STATUS)[number] {
  return STATUS.find((s) => s.id === id) ?? STATUS[0];
}

/** O que o estado precisa saber do pedido. So isto, para o portao exercitar. */
export type PedidoComEstado = {
  readonly canceladaEm: Date | null;
  readonly chegadaEm: Date | null;
  readonly cores: readonly { readonly chegou: boolean; readonly reprovadaEm: Date | null }[];
};

/**
 * O estado do pedido, nesta ordem de precedencia.
 *
 * Cancelado ganha de tudo: pedido cancelado com previsao vencida nao e
 * "atrasado" — ninguem o espera, e cobra-lo do fornecedor seria o erro que a
 * cor vermelha convida a cometer. Recebido ganha do atraso pelo mesmo motivo
 * ao contrario: chegou inteiro, ainda que tarde, e o que a casa precisa
 * conferir agora e outro pedido.
 *
 * O atraso e contado por DIA, e nao pelo instante como o `atrasada()` do
 * quadro de producao: "Previsão de chegada" e um dia combinado com o
 * fornecedor, e um pedido previsto para hoje ainda pode chegar hoje. Pela
 * comparacao de instante ele nasceria atrasado a 00:00:01, e o almoxarifado
 * veria vermelho em pedido que o caminhao traz a tarde.
 */
export function statusDoPedido(pedido: PedidoComEstado, agora: Date): StatusDoPedido {
  if (pedido.canceladaEm !== null) return "cancelado";
  // Antes de "recebido": sem nenhuma cor de pe o pedido nao chegou, ele caiu.
  // `chegadaDoPedido` ja tira as reprovadas da conta, entao um pedido todo
  // reprovado tem zero cores ativas e nunca seria "recebido" — mas sem este
  // ramo ele voltaria a "a-caminho" e a casa ficaria esperando o que nao vem.
  if (pedidoReprovado(pedido)) return "reprovado";
  // A mesma conta que separa a aba Historico do Registro de compras, e nao uma
  // copia dela: as duas telas discordando tirariam o pedido de uma lista sem
  // o pôr na outra.
  if (pedidoRecebido(pedido)) return "recebido";
  if (pedido.chegadaEm !== null && diaDe(pedido.chegadaEm) < diaDe(agora)) return "atrasado";
  return "a-caminho";
}

/**
 * O dia, sem a hora, no fuso de quem le.
 *
 * Em numero e nao em texto porque e so para comparar: dois dias viram dois
 * inteiros e o `<` responde. getFullYear e nao getUTC*: a casa fecha o dia no
 * horario dela, e em UTC um pedido previsto para hoje viraria atrasado as 21h
 * para quem esta em Brasília.
 */
function diaDe(data: Date): number {
  return data.getFullYear() * 10_000 + data.getMonth() * 100 + data.getDate();
}

/**
 * Por quantos dias inteiros a previsao de chegada venceu.
 *
 * Derivado, nunca gravado: o numero muda sozinho a cada dia que passa, e
 * guardado ele envelheceria em silencio no banco — o mesmo motivo do
 * `diasNaEtapa` do quadro de producao. Zero quando ainda nao venceu.
 */
export function diasDeAtraso(chegadaEm: Date | null, agora: Date): number {
  if (chegadaEm === null) return 0;
  const dias = Math.floor((diaComoData(agora).getTime() - diaComoData(chegadaEm).getTime()) / 86_400_000);
  return dias < 0 ? 0 : dias;
}

// O mesmo dia, a meia-noite local. Contar em dias a partir dos instantes crus
// erra na virada do horario de verao, quando um dia tem 23 ou 25 horas.
function diaComoData(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/**
 * O que a coluna de status escreve embaixo da pilula.
 *
 * Nao repete o nome do estado, que a pilula ja diz: acrescenta o porque.
 * "Atrasado" sozinho nao diz se venceu ontem ou ha tres semanas, e e essa
 * diferenca que decide quem o comprador liga para cobrar primeiro.
 */
export function detalheDoStatus(pedido: PedidoComEstado, agora: Date): string {
  const status = statusDoPedido(pedido, agora);
  if (status === "cancelado") return formatarData(pedido.canceladaEm);
  if (status === "recebido") return "Todas as cores conferidas";
  if (status === "atrasado") {
    const dias = diasDeAtraso(pedido.chegadaEm, agora);
    return dias === 1 ? "Venceu há 1 dia" : `Venceu há ${dias} dias`;
  }
  // Sem previsao nao e "a chegar a qualquer momento": e pedido que ninguem
  // combinou quando chega, e isso tem de aparecer em vez de um traco mudo.
  return pedido.chegadaEm === null ? "Sem previsão de chegada" : `Previsão: ${formatarData(pedido.chegadaEm)}`;
}

/** Os pedidos num estado. Estado nulo nao filtra. */
export function filtrarPorStatus<T extends PedidoComEstado>(
  pedidos: readonly T[],
  status: StatusDoPedido | null,
  agora: Date,
): readonly T[] {
  if (status === null) return pedidos;
  return pedidos.filter((p) => statusDoPedido(p, agora) === status);
}

/** Quantos pedidos em cada estado, para os indicadores. Todo estado aparece. */
export function contarPorStatus(
  pedidos: readonly PedidoComEstado[],
  agora: Date,
): Record<StatusDoPedido, number> {
  // Nasce zerado e nao do que foi encontrado: indicador que some quando o
  // numero e zero faz a tela trocar de forma justamente no dia tranquilo, e
  // "Atrasados" ausente se le como "ninguem sabe", nao como "nenhum".
  const contas = Object.fromEntries(STATUS.map((s) => [s.id, 0])) as Record<StatusDoPedido, number>;
  for (const p of pedidos) contas[statusDoPedido(p, agora)] += 1;
  return contas;
}

/**
 * Os pedidos que o almoxarifado ainda espera: nem recebidos, nem cancelados.
 *
 * E a base dos indicadores de valor e de metragem — somar o pedido cancelado
 * no "a receber" faria a casa planejar compra que nao vem.
 */
export function pedidosEmAberto<T extends PedidoComEstado>(pedidos: readonly T[], agora: Date): readonly T[] {
  return pedidos.filter((p) => {
    const s = statusDoPedido(p, agora);
    return s === "a-caminho" || s === "atrasado";
  });
}

/**
 * Pedido que chegou (ou esta para chegar) sem a nota fiscal anexada.
 *
 * Indicador do comprador e nao do revisor: nota que nao entrou e pagamento que
 * nao se confere, e o pedido ja cancelado nao deve nota nenhuma.
 */
export function semNotaFiscal(
  pedidos: readonly (PedidoComEstado & { readonly notaFiscalUrl: string })[],
  agora: Date,
): number {
  return pedidos.filter((p) => statusDoPedido(p, agora) !== "cancelado" && p.notaFiscalUrl === "").length;
}

/**
 * Em que coluna o pedido esta, ou null enquanto o almoxarifado nao registrou a
 * entrada dele.
 *
 * Null e nao a primeira coluna: "ainda nao entrou no fluxo" e justamente o que
 * a primeira coluna ("Registrar entrada no sistema") existe para resolver, e
 * pousar o pedido la sozinho faria o sistema afirmar um trabalho que ninguem
 * fez.
 */
export function etapaDoPedido(
  etapas: readonly EtapaRevisaoNaTela[],
  compra: Pick<CompraNaTela, "etapaRevisao">,
): EtapaRevisaoNaTela | null {
  return etapas.find((e) => e.id === compra.etapaRevisao) ?? null;
}
