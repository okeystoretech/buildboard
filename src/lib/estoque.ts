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
// As cores pedidas em 23/12/2026: azul, verde, marrom, roxo e laranja.
export const SETORES = [
  { id: "almoxarifado", nome: "Almoxarifado", cor: "azul" },
  { id: "criacao", nome: "Criação", cor: "verde" },
  { id: "corte", nome: "Corte", cor: "marrom" },
  { id: "lavanderia", nome: "Lavanderia", cor: "roxo" },
  { id: "financeiro", nome: "Financeiro", cor: "laranja" },
] as const satisfies readonly { id: string; nome: string; cor: (typeof CORES_ETAPA)[number]["id"] }[];

/**
 * O fluxo da revisao de tecido como a casa o roda, para um banco vazio ja
 * abrir com ele.
 *
 * Esta lista existe porque a `EtapaRevisao` nao nascia de lugar nenhum: nem o
 * seed nem a carga criavam coluna, e quem abria a Conferencia do pedido num
 * banco novo via um kanban sem coluna alguma — sem onde pousar o pedido, e sem
 * pista de que faltava montar o fluxo a mao. Mesma forma de
 * SETORES_PADRAO_ESTOQUE no Kanban de Estoque.
 *
 * A ordem e a posicao: o rolo entra em 0 e sai pelo Concluir de "Revisar
 * tecido", que encerra a revisao e da entrada no estoque. A Devolucao vem
 * depois, fora do fluxo: so a reprovacao leva o pedido ate ela. O `setor` e
 * chave de SETORES, nao nome escrito.
 */
export const ETAPAS_PADRAO_REVISAO = [
  { rotulo: "Registrar entrada no sistema", setor: "almoxarifado" },
  { rotulo: "Separar amostras para teste de cor", setor: "almoxarifado" },
  { rotulo: "Validar cor das amostras", setor: "criacao" },
  { rotulo: "Separar tecido para o Corte", setor: "almoxarifado" },
  { rotulo: "Cortar amostras para teste de encolhimento", setor: "corte" },
  { rotulo: "Lavar amostras", setor: "lavanderia" },
  { rotulo: "Avaliar amostras após lavagem", setor: "criacao" },
  { rotulo: "Revisar tecido", setor: "almoxarifado" },
] as const satisfies readonly { rotulo: string; setor: (typeof SETORES)[number]["id"] }[];

/** A coluna da Devolucao, que todo fluxo tem e que fica depois dele. */
export const ETAPA_DEVOLUCAO = { rotulo: "Devolução", setor: "financeiro" } as const;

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
  /** A coluna da Devolucao: fora do fluxo, so recebe pela reprovacao. */
  readonly devolucao: boolean;
};

/** As colunas por onde a seta anda, sem a da Devolucao. */
export function fluxoDaRevisao<T extends { readonly devolucao?: boolean }>(etapas: readonly T[]): T[] {
  return etapas.filter((e) => e.devolucao !== true);
}

/** A coluna da Devolucao, ou null num banco que ainda nao a tem. */
export function etapaDeDevolucao<T extends { readonly devolucao?: boolean }>(etapas: readonly T[]): T | null {
  return etapas.find((e) => e.devolucao === true) ?? null;
}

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
 * continua sendo o Registro de Compras, cor por cor.
 */
export function ehEtapaFinalDaRevisao(
  etapas: readonly { readonly id: string; readonly devolucao?: boolean }[],
  id: string,
): boolean {
  const fluxo = fluxoDaRevisao(etapas);
  return fluxo.length > 0 && fluxo[fluxo.length - 1].id === id;
}

/**
 * A conferencia acabou: o Concluir da etapa final deu entrada no estoque, ou o
 * pedido caiu inteiro e toda a devolucao dele esta finalizada. E o que tira o
 * pedido da aba Pedidos e o poe no Historico do Controle de Entrada.
 */
export function conferenciaEncerrada(
  compra: Pick<CompraNaTela, "revisaoConcluidaEm" | "cores">,
  devolucoes: readonly { readonly posicao: number; readonly status: string }[],
): boolean {
  if (compra.revisaoConcluidaEm !== null) return true;
  if (!pedidoReprovado(compra)) return false;
  return compra.cores.every((c) => devolucoes.some((d) => d.posicao === c.posicao && d.status === "finalizado"));
}

/**
 * Em que aba do Controle de Entrada o pedido aparece, ou null se em nenhuma.
 *
 * So o Aprovado entra: e a aprovacao que poe o pedido a caminho, e dali que a
 * espera pela chegada comeca (23/12/2026). Em espera e em negociacao ainda
 * nao sao assunto da doca. O Cancelado vai direto ao Historico.
 */
export function abaDoControleDeEntrada(
  compra: Pick<CompraNaTela, "situacao" | "revisaoConcluidaEm" | "cores">,
  devolucoes: readonly { readonly posicao: number; readonly status: string }[],
): "pedidos" | "historico" | null {
  if (compra.situacao === "cancelado") return "historico";
  if (compra.situacao !== "aprovado") return null;
  return conferenciaEncerrada(compra, devolucoes) ? "historico" : "pedidos";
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
  // A receber e Recebido separados em 23/12/2026: chegar a doca nao e entrar
  // no estoque, e e a entrada que tira o pedido da lista e o leva ao Historico.
  {
    id: "a-receber",
    nome: "A receber",
    descricao: "Pedidos que já chegaram e aguardam a entrada no estoque.",
    pilula: "bg-turquesa-container text-on-turquesa-container",
    ponto: "bg-turquesa",
  },
  {
    id: "recebido",
    nome: "Recebido",
    descricao: "Pedidos que deram entrada no estoque. Ficam no Histórico.",
    pilula: "bg-verde-container text-on-verde-container",
    ponto: "bg-verde",
  },
  {
    id: "atrasado",
    nome: "Atrasado",
    descricao: "A previsão de chegada venceu e ainda falta cor para chegar.",
    // O token do atraso, e nao `error`: o vermelho cheio e so do atraso, em
    // todas as telas. Varrendo a lista, vermelho = cobrar o fornecedor.
    pilula: "bg-atrasado-container text-on-atrasado-container",
    ponto: "bg-atrasado",
  },
  {
    id: "reprovado",
    nome: "Reprovado",
    descricao: "Todas as cores do pedido foram reprovadas na conferência.",
    // Roxo e nao vermelho: o vermelho e do atraso, e o coral se lia como o
    // mesmo vermelho ao lado dele. Nem ambar, que em Compras ja diz "nada
    // chegou". Reprovado e um desfecho, atrasado e uma cobranca — dois
    // estados, duas tintas de matiz distante. A etiqueta "N reprovada(s)" de
    // Compras usa o mesmo roxo.
    pilula: "bg-roxo-container text-on-roxo-container",
    ponto: "bg-roxo",
  },
  {
    id: "cancelado",
    nome: "Cancelado",
    descricao: "O pedido foi cancelado e não se espera mais a chegada.",
    // Vermelho como no Registro de Compras. So aparece no Historico, longe do atraso.
    pilula: "bg-error-container text-on-error-container",
    ponto: "bg-error",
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
  /** O Concluir da etapa final: a entrada no estoque. */
  readonly revisaoConcluidaEm: Date | null;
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
  if (pedido.revisaoConcluidaEm !== null) return "recebido";
  // A mesma conta que separa a aba Historico do Registro de Compras, e nao uma
  // copia dela: as duas telas discordando tirariam o pedido de uma lista sem
  // o pôr na outra.
  if (pedidoRecebido(pedido)) return "a-receber";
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
  if (status === "recebido") return `Entrada em ${formatarData(pedido.revisaoConcluidaEm)}`;
  if (status === "a-receber") return "Falta a entrada no estoque";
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
 * MULTILANCAMENTO: pedido com mais de um material.
 *
 * Material e a COR do artigo — e a unidade que a casa lanca, confere e devolve
 * uma a uma: cada cor tem a sua metragem, chega no seu dia, reprova sozinha e
 * vira uma linha propria na Devolucao de pedidos ("Cor do material"). Pedido de
 * tres cores sao tres lancamentos sob um numero so.
 *
 * Por que isto conta: o pedido de varios materiais e o que chega pela metade,
 * confere parcial e reprova em parte. O indicador diz quantos dos pedidos de
 * hoje tem esse comportamento, para quem confere saber onde a tarde vai doer.
 *
 * Nao e filtro de estado como os outros cartoes: cancelado entra aqui tambem.
 * O numero de materiais e do pedido como ele foi lancado, e nao do que se
 * espera dele — um pedido cancelado continua tendo as tres cores que teve.
 */
export function multilancamentos(pedidos: readonly { readonly cores: readonly unknown[] }[]): number {
  return pedidos.filter((p) => p.cores.length > 1).length;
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

/**
 * Teto da justificativa da reprovacao. 250 porque e o que a casa pediu, e
 * porque ela sai inteira na aba de devolucao como "Descricao da Avaria" —
 * texto sem teto ali vira coluna de tabela que ninguem consegue ler.
 *
 * Nao e exigida: o conferente que marcou a cor errada precisa poder desfazer
 * sem escrever redacao, e campo obrigatorio ali so produziria "x" e ".".
 */
export const MAXIMO_MOTIVO_REPROVACAO = 250;

export const MotivoReprovacaoSchema = z.string().trim().max(MAXIMO_MOTIVO_REPROVACAO);

/**
 * O que o almoxarifado contou ao registrar a entrada.
 *
 * Tudo opcional e nulo quando nao se aplica: metragem so faz sentido em
 * tecido, porque aviamento se compra por peca. Zero NAO e ausencia — zero e
 * uma contagem, e diz que o volume chegou vazio, que e defeito a apontar e nao
 * campo em branco.
 */
export const EntradaContadaSchema = z.object({
  metros: z.number().nonnegative().max(1_000_000).nullable(),
  volumes: z.number().int().nonnegative().max(100_000).nullable(),
  rolos: z.number().int().nonnegative().max(100_000).nullable(),
  // A contagem de cada cor (23/12/2026): metros no tecido, pecas no aviamento.
  // Vindo, ela manda: o total do pedido vira a soma dela, no servidor.
  cores: z
    .array(
      z.object({
        posicao: z.number().int().nonnegative(),
        quantidade: z.number().nonnegative().max(1_000_000).nullable(),
      }),
    )
    .max(40)
    .default([]),
});

export type EntradaContada = z.infer<typeof EntradaContadaSchema>;

/**
 * A coluna por onde o pedido entra no fluxo: a de menor posicao.
 *
 * Derivada da posicao e nao do rotulo, porque o rotulo se renomeia na tela sem
 * migracao nenhuma — hoje ela se chama "Registrar entrada no sistema". E a
 * coluna que pede a contagem do almoxarifado, entao e ela que abre o dialogo.
 */
export function etapaDeEntrada(etapas: readonly EtapaRevisaoNaTela[]): EtapaRevisaoNaTela | null {
  return etapas.length === 0 ? null : etapas.reduce((a, b) => (b.posicao < a.posicao ? b : a));
}

/** Um movimento do card, como a tela o recebe. */
export type EventoRevisaoNaTela = {
  readonly id: string;
  /** Ids de EtapaRevisao; "" e fora do fluxo. */
  readonly de: string;
  readonly para: string;
  readonly quando: Date;
  /** O nome de quem moveu, ou null para "o sistema". */
  readonly porQuem: string | null;
};

/**
 * Uma passagem do pedido por uma coluna: quando entrou, quando saiu e quanto
 * tempo ficou.
 */
export type PassagemNaEtapa = {
  readonly etapaId: string;
  readonly entrouEm: Date;
  /** Null e "ainda esta nela". */
  readonly saiuEm: Date | null;
  readonly duracaoMs: number;
  readonly porQuem: string | null;
};

/**
 * O log de movimentacao vira a conta do tempo: a estadia numa coluna vai do
 * evento que pos o card nela ate o proximo evento, ou ate agora se for a atual.
 *
 * Uma funcao so para as duas perguntas da casa ("quanto tempo em cada etapa" e
 * "quem moveu o que") porque sao a mesma lista lida de dois jeitos. Duas
 * funcoes acabariam discordando sobre quando a estadia comecou.
 *
 * Passagem por passagem e nao somado por coluna: o pedido volta a uma coluna
 * que ja visitou (o botao Voltar existe para isso), e somar as duas estadias
 * esconderia que ele foi devolvido.
 *
 * Espera os eventos em ordem crescente de `quando`. Duracao negativa — relogio
 * do servidor mexido entre duas gravacoes — e presa em zero, senao a tela
 * escreveria tempo ao contrario.
 */
export function passagensDaRevisao(
  eventos: readonly EventoRevisaoNaTela[],
  agora: Date,
): PassagemNaEtapa[] {
  return eventos.map((e, i) => {
    const saiuEm = eventos[i + 1]?.quando ?? null;
    const ate = saiuEm ?? agora;
    const bruto = ate.getTime() - e.quando.getTime();
    return {
      etapaId: e.para,
      entrouEm: e.quando,
      saiuEm,
      duracaoMs: bruto < 0 ? 0 : bruto,
      porQuem: e.porQuem,
    };
  });
}

/**
 * A duracao como a fabrica a diz. Um degrau so, o maior que couber: "2 dias" e
 * o que se responde quando perguntam ha quanto tempo o rolo esta parado —
 * "2 dias, 3 horas e 11 minutos" e precisao que ninguem pediu.
 */
export function formatarDuracao(ms: number): string {
  const minutos = Math.floor(ms / 60_000);
  if (minutos < 1) return "agora";
  if (minutos < 60) return `${minutos} min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `${horas} h`;
  const dias = Math.floor(horas / 24);
  return dias === 1 ? "1 dia" : `${dias} dias`;
}

/**
 * O nome da coluna para a tela, incluindo a de fora do fluxo. A coluna some
 * (alguem a apagou) e o rastro fica: o id guardado no evento nao acha rotulo
 * nenhum, e escrever o uuid cru no historico nao diz nada a quem le.
 */
export function rotuloDaEtapaRevisao(etapas: readonly EtapaRevisaoNaTela[], id: string): string {
  if (id === "") return "Fora do fluxo";
  return etapas.find((e) => e.id === id)?.rotulo ?? "Coluna removida";
}

/**
 * O QUE A DOCA CONTOU, na unidade do artigo: metros no tecido, pecas no
 * aviamento. Nulo e "ainda nao contaram" — que nao e zero, e zero e uma
 * contagem que diz que o volume chegou vazio.
 *
 * O volume nao entra: caixa e como o material viaja, nao o que ele mede. Dois
 * volumes podem trazer 300 m ou 30, e o estoque recebe metro.
 */
type ContagemDoPedido = {
  readonly tipo: string;
  readonly metrosRecebidos: number | null;
  readonly rolosRecebidos: number | null;
  readonly cores?: readonly {
    readonly corFornecedor?: string;
    readonly quantidade?: number | null;
    readonly quantidadeRecebida?: number | null;
    readonly reprovadaEm: Date | null;
  }[];
};

/** Contou cor por cor? Pedido contado antes de 23/12/2026 so tem o total. */
const contouPorCor = (compra: ContagemDoPedido) => (compra.cores ?? []).some((c) => c.quantidadeRecebida != null);

export function contagemDaDoca(compra: ContagemDoPedido): number | null {
  // Por cor, so as de pe contam: a reprovada sai do pedido com os metros dela.
  if (contouPorCor(compra)) {
    const contadas = (compra.cores ?? []).filter((c) => c.reprovadaEm === null && c.quantidadeRecebida != null);
    return contadas.length === 0 ? null : contadas.reduce((s, c) => s + (c.quantidadeRecebida ?? 0), 0);
  }
  return compra.tipo === "aviamento" ? compra.rolosRecebidos : compra.metrosRecebidos;
}

/** Uma cor que chegou com menos do que foi pedido. `cor` vazia e o pedido inteiro. */
export type FaltaDaDoca = { readonly cor: string; readonly contada: number; readonly pedida: number };

/**
 * Onde a doca contou menos que o pedido — so a falta, que e o que a casa pediu
 * para marcar (a sobra nao). Cor por cor quando a contagem e por cor; no
 * pedido contado antes disso, o total contra o total das cores de pe.
 */
export function faltasDaDoca(compra: ContagemDoPedido): FaltaDaDoca[] {
  const dePe = (compra.cores ?? []).filter((c) => c.reprovadaEm === null);
  if (contouPorCor(compra)) {
    return dePe
      .filter((c) => c.quantidadeRecebida != null && c.quantidadeRecebida < (c.quantidade ?? 0) - 0.005)
      .map((c) => ({ cor: c.corFornecedor ?? "", contada: c.quantidadeRecebida ?? 0, pedida: c.quantidade ?? 0 }));
  }
  const pedida = dePe.reduce((s, c) => s + (c.quantidade ?? 0), 0);
  const contada = contagemDaDoca(compra);
  return contada !== null && contada < pedida - 0.005 ? [{ cor: "", contada, pedida }] : [];
}

/**
 * A quantidade que VALE PARA O ESTOQUE.
 *
 * Contada manda sobre pedida: o fornecedor mandou o que mandou, e lancar o
 * pedido quando a doca contou outra coisa poe no sistema um saldo que nao
 * existe na prateleira. O pedido continua gravado como foi feito — ele e o
 * combinado com o fornecedor, e e contra ele que a divergencia se reclama.
 *
 * Esta e a unica funcao que responde "quanto entrou": o lancamento ao estoque,
 * quando existir, le daqui e nao de `quantidadeTotal`.
 */
export function quantidadeParaEstoque(
  compra: ContagemDoPedido,
  pedida: number,
): number {
  return contagemDaDoca(compra) ?? pedida;
}

/** Como a contagem da doca ficou diante do pedido. */
export type Divergencia = "a-mais" | "a-menos" | "confere";

/**
 * Comparar o contado com o pedido. Nulo quando ninguem contou ainda — e aí a
 * tela nao diz nada, em vez de afirmar que confere.
 *
 * A folga de 0,005 existe porque metro e decimal: 329,999999 contra 330 e erro
 * de ponto flutuante, nao divergencia, e pintar o card de vermelho por isso
 * mandaria alguem conferir um rolo inteiro a toa.
 */
export function divergenciaDaDoca(
  compra: ContagemDoPedido,
  pedida: number,
): Divergencia | null {
  const contada = contagemDaDoca(compra);
  if (contada === null) return null;
  const d = contada - pedida;
  if (Math.abs(d) < 0.005) return "confere";
  return d > 0 ? "a-mais" : "a-menos";
}
