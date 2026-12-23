// O estoque e a revisao de tecido. O risco aqui e silencioso de dois jeitos:
// um estado derivado errado pinta de vermelho pedido que o caminhao traz hoje
// (ou de verde o que ainda falta conferir), e um setor fora da paleta sai da
// tela sem cor nenhuma, passando em build, tsc e lint calados.
//
// A regra mais cara deste arquivo e a ultima: os dois campos do estoque nao
// podem entrar no CompraSchema. Dentro dele, toda gravacao pelo lapis da folha
// de compra devolveria a revisao ao comeco e ressuscitaria pedido cancelado —
// o mesmo defeito que o notaFiscalUrl teve de contornar carregando o valor no
// estado da folha (mutacao H6 de 17/12).
import {
  EntradaContadaSchema,
  EtapaRevisaoSchema,
  MAXIMO_MOTIVO_REPROVACAO,
  MotivoReprovacaoSchema,
  SETORES,
  STATUS,
  abaDoControleDeEntrada,
  contagemDaDoca,
  contarPorStatus,
  corDoSetor,
  detalheDoStatus,
  divergenciaDaDoca,
  faltasDaDoca,
  multilancamentos,
  diasDeAtraso,
  ehEtapaFinalDaRevisao,
  conferenciaEncerrada,
  etapaDeDevolucao,
  fluxoDaRevisao,
  ETAPA_DEVOLUCAO,
  ehSetor,
  ehStatus,
  etapaDeEntrada,
  etapaDoPedido,
  formatarDuracao,
  filtrarPorStatus,
  passagensDaRevisao,
  pedidosEmAberto,
  quantidadeParaEstoque,
  setorDe,
  statusDe,
  statusDoPedido,
  type EtapaRevisaoNaTela,
  type EventoRevisaoNaTela,
  type PedidoComEstado,
  ETAPAS_PADRAO_REVISAO,
} from "@/lib/estoque";
import { CORES_ETAPA } from "@/lib/ordens";
import { CompraSchema, chegadaDoPedido } from "@/lib/compras";
import { prisma } from "@/lib/db";
import { acharCompra, anexarNota, criarCompra, editarCompra } from "@/lib/compras-db";
import {
  alterarSituacao,
  concluirRevisao,
  criarEtapaRevisao,
  definirEtapaFinal,
  eventosDaRevisao,
  listarEtapasRevisao,
  moverPedido,
  registrarEntrada,
  reprovarCores,
} from "@/lib/estoque-db";
import { ler } from "../ler";

const falhas: string[] = [];
const igual = (achado: unknown, esperado: unknown, o_que: string) => {
  const a = JSON.stringify(achado);
  const e = JSON.stringify(esperado);
  if (a !== e) falhas.push(`${o_que}: esperava ${e}, veio ${a}`);
};

// Uma data a N dias de HOJE, no fuso de quem le. Nao e `new Date(hoje - n*dia)`
// porque horario de verao faz esse calculo cair na vespera: o que se quer aqui
// e o mesmo horario noutro dia do calendario.
const HOJE = new Date(2026, 11, 17, 14, 30);
const dia = (n: number) => new Date(2026, 11, 17 + n, 9, 0);

const pedido = (p: Partial<PedidoComEstado> = {}): PedidoComEstado => ({
  canceladaEm: null,
  chegadaEm: null,
  revisaoConcluidaEm: null,
  cores: [{ chegou: false, reprovadaEm: null }, { chegou: false, reprovadaEm: null }],
  ...p,
});

// --- o estado do pedido, e a precedencia entre os quatro ---

igual(statusDoPedido(pedido(), HOJE), "a-caminho", "pedido novo sem previsao esta a caminho");
igual(
  statusDoPedido(pedido({ cores: [{ chegou: true, reprovadaEm: null }, { chegou: true, reprovadaEm: null }] }), HOJE),
  "a-receber",
  "pedido com todas as cores chegadas, sem entrada no estoque, esta a receber",
);
// Recebido e o que deu entrada no estoque (23/12/2026): o Concluir da etapa
// final grava revisaoConcluidaEm, e e dali que o pedido vai ao Historico.
const ENTROU = new Date(2026, 11, 16, 11, 0);
igual(
  statusDoPedido(pedido({ revisaoConcluidaEm: ENTROU, cores: [{ chegou: true, reprovadaEm: null }] }), HOJE),
  "recebido",
  "pedido que deu entrada no estoque esta recebido",
);
igual(
  statusDoPedido(pedido({ revisaoConcluidaEm: ENTROU, chegadaEm: dia(-9), cores: [{ chegou: true, reprovadaEm: null }] }), HOJE),
  "recebido",
  "pedido que entrou no estoque depois da previsao e recebido, nao atrasado",
);
igual(
  statusDoPedido(pedido({ revisaoConcluidaEm: ENTROU, canceladaEm: dia(-1), cores: [{ chegou: true, reprovadaEm: null }] }), HOJE),
  "cancelado",
  "cancelado ganha ate de quem deu entrada",
);
igual(
  statusDoPedido(pedido({ cores: [{ chegou: true, reprovadaEm: null }, { chegou: false, reprovadaEm: null }] }), HOJE),
  "a-caminho",
  "pedido com uma cor faltando nao esta recebido",
);
igual(statusDoPedido(pedido({ chegadaEm: dia(-1) }), HOJE), "atrasado", "previsao de ontem atrasa o pedido");

// O caso que so se ve aqui: a previsao e um DIA combinado com o fornecedor, e
// pedido previsto para hoje ainda chega hoje. Pela comparacao de instante do
// quadro de producao ele nasceria atrasado a 00:00:01, e o almoxarifado veria
// vermelho em pedido que o caminhao traz a tarde.
igual(
  statusDoPedido(pedido({ chegadaEm: dia(0) }), HOJE),
  "a-caminho",
  "pedido previsto para hoje ainda nao atrasou",
);
igual(
  statusDoPedido(pedido({ chegadaEm: new Date(2026, 11, 17, 23, 59) }), HOJE),
  "a-caminho",
  "previsao de hoje a noite nao atrasa num pedido lido de tarde",
);
igual(statusDoPedido(pedido({ chegadaEm: dia(1) }), HOJE), "a-caminho", "previsao de amanha nao atrasa");

// Cancelado ganha de tudo: ninguem espera o pedido, e cobra-lo do fornecedor e
// o erro que a cor vermelha convida a cometer.
igual(
  statusDoPedido(pedido({ canceladaEm: dia(-5), chegadaEm: dia(-1) }), HOJE),
  "cancelado",
  "pedido cancelado com previsao vencida nao e atrasado",
);
igual(
  statusDoPedido(pedido({ canceladaEm: dia(-5), cores: [{ chegou: true, reprovadaEm: null }, { chegou: true, reprovadaEm: null }] }), HOJE),
  "cancelado",
  "pedido cancelado com tudo conferido nao e recebido",
);
// Chegou inteiro, ainda que tarde: o que a casa precisa conferir agora e outro.
igual(
  statusDoPedido(pedido({ chegadaEm: dia(-9), cores: [{ chegou: true, reprovadaEm: null }, { chegou: true, reprovadaEm: null }] }), HOJE),
  "a-receber",
  "pedido que chegou inteiro depois da previsao esta a receber, nao atrasado",
);
// Pedido sem cor nenhuma o schema recusa, mas a lista le do banco, que pode ser
// mais velho que o schema. Zero de zero conferidas nao e "recebido".
igual(
  statusDoPedido(pedido({ cores: [], chegadaEm: dia(-1) }), HOJE),
  "atrasado",
  "pedido sem cor nenhuma nao se declara recebido",
);

// --- os indicadores ---

const CARTEIRA: PedidoComEstado[] = [
  pedido(),
  pedido({ chegadaEm: dia(-2) }),
  pedido({ chegadaEm: dia(-3) }),
  pedido({ cores: [{ chegou: true, reprovadaEm: null }] }),
  pedido({ canceladaEm: dia(-1) }),
  pedido({ revisaoConcluidaEm: ENTROU, cores: [{ chegou: true, reprovadaEm: null }] }),
];
igual(
  contarPorStatus(CARTEIRA, HOJE),
  { "a-caminho": 1, "a-receber": 1, recebido: 1, atrasado: 2, reprovado: 0, cancelado: 1 },
  "contarPorStatus soma cada estado uma vez",
);
// Todo estado aparece mesmo zerado: "Atrasados" ausente se le como "ninguem
// sabe", nao como "nenhum", e o indicador trocaria de forma no dia tranquilo.
igual(
  Object.keys(contarPorStatus([], HOJE)).sort(),
  STATUS.map((s) => s.id).sort(),
  "contarPorStatus devolve os quatro estados numa carteira vazia",
);
igual(
  Object.values(contarPorStatus([], HOJE)),
  [0, 0, 0, 0, 0, 0],
  "carteira vazia conta zero em todo estado",
);

// Reprovado: a casa decidiu em 18/12/2026 que se reprova COR, e o pedido so
// cai quando nao sobra nenhuma de pe. Vem antes de "recebido" na precedencia —
// `chegadaDoPedido` ja tira as reprovadas da conta, entao um pedido todo
// reprovado tem zero cores ativas e nunca seria recebido; sem este estado ele
// voltaria a "a-caminho" e a casa ficaria esperando o que nao vem.
const caida = new Date(2026, 11, 18, 10, 0);
igual(
  statusDoPedido(pedido({ cores: [{ chegou: false, reprovadaEm: caida }] }), HOJE),
  "reprovado",
  "pedido com todas as cores reprovadas esta reprovado",
);
igual(
  statusDoPedido(pedido({ cores: [{ chegou: true, reprovadaEm: null }, { chegou: false, reprovadaEm: caida }] }), HOJE),
  "a-receber",
  "a cor reprovada sai da conta: com a outra chegada o pedido esta a receber",
);
igual(
  statusDoPedido(pedido({ canceladaEm: dia(-1), cores: [{ chegou: false, reprovadaEm: caida }] }), HOJE),
  "cancelado",
  "cancelado ganha de reprovado: ninguem espera o pedido cancelado",
);
igual(
  statusDoPedido(
    pedido({ chegadaEm: dia(-1), cores: [{ chegou: false, reprovadaEm: caida }] }),
    HOJE,
  ),
  "reprovado",
  "pedido reprovado com previsao vencida nao e atrasado: nao ha o que cobrar",
);

igual(filtrarPorStatus(CARTEIRA, null, HOJE).length, 6, "estado nulo nao filtra pedido nenhum");
igual(filtrarPorStatus(CARTEIRA, "atrasado", HOJE).length, 2, "o filtro por estado devolve so os daquele estado");
igual(filtrarPorStatus(CARTEIRA, "cancelado", HOJE).length, 1, "o filtro acha o pedido cancelado");

// Em aberto e o que ainda se espera. Somar cancelado no "a receber" faria a
// casa planejar compra que nao vem.
igual(pedidosEmAberto(CARTEIRA, HOJE).length, 3, "em aberto exclui o que ja chegou, o recebido e o cancelado");

// --- multilancamento: pedido com mais de um material ---
//
// Trocou o indicador de cancelados em 18/12/2026. Material e a COR: e o que se
// lanca, confere e devolve uma a uma. O corte e em DOIS, nao em "mais de um
// item da lista": pedido de uma cor so chega inteiro ou nao chega, e contado
// aqui ele faria o indicador repetir o total de pedidos.
igual(multilancamentos([]), 0, "carteira vazia nao tem multilancamento");
igual(multilancamentos([{ cores: [1] }]), 0, "pedido de uma cor nao e multilancamento");
igual(multilancamentos([{ cores: [1, 2] }]), 1, "duas cores ja sao multilancamento");
igual(
  multilancamentos([{ cores: [1] }, { cores: [1, 2] }, { cores: [1, 2, 3] }]),
  2,
  "conta os pedidos de varias cores, nao as cores deles",
);
// Cancelado ENTRA: o numero de materiais e do pedido como foi lancado, e nao
// do que ainda se espera dele. Os cartoes de estado ja filtram por estado.
igual(multilancamentos(CARTEIRA.filter((p) => p.canceladaEm !== null)), 1, "o pedido cancelado conta como lancado");

// --- o detalhe que a coluna de status escreve embaixo da pilula ---
//
// "Atrasado" sozinho nao diz se venceu ontem ou ha tres semanas, e e essa
// diferenca que decide quem o comprador liga para cobrar primeiro.

igual(diasDeAtraso(null, HOJE), 0, "pedido sem previsao nao acumula dia de atraso");
igual(diasDeAtraso(dia(0), HOJE), 0, "previsao de hoje nao acumula dia de atraso");
igual(diasDeAtraso(dia(1), HOJE), 0, "previsao futura nao acumula dia de atraso negativo");
igual(diasDeAtraso(dia(-1), HOJE), 1, "previsao de ontem venceu ha um dia");
igual(diasDeAtraso(dia(-14), HOJE), 14, "duas semanas de atraso sao 14 dias");
// A previsao e as 9h e a leitura as 14h30: contado pelos instantes crus, o
// atraso de um dia viraria zero pelo Math.floor de 0,77 dia.
igual(
  diasDeAtraso(new Date(2026, 11, 16, 9, 0), new Date(2026, 11, 17, 14, 30)),
  1,
  "o atraso conta dias de calendario, nao blocos de 24 horas",
);

igual(detalheDoStatus(pedido({ chegadaEm: dia(-1) }), HOJE), "Venceu há 1 dia", "um dia de atraso vai no singular");
igual(detalheDoStatus(pedido({ chegadaEm: dia(-3) }), HOJE), "Venceu há 3 dias", "tres dias de atraso vao no plural");
igual(
  detalheDoStatus(pedido({ cores: [{ chegou: true, reprovadaEm: null }] }), HOJE),
  "Falta a entrada no estoque",
  "o pedido a receber diz o que falta",
);
igual(
  detalheDoStatus(pedido({ revisaoConcluidaEm: new Date("2026-12-16T12:00:00-03:00"), cores: [{ chegou: true, reprovadaEm: null }] }), HOJE),
  "Entrada em 16/12/2026",
  "o pedido recebido diz o dia em que entrou no estoque",
);
// A data vem com fuso escrito e nao como meia-noite da maquina: o formatador
// fixa America/Sao_Paulo, entao meia-noite em UTC (o CI) e 21h do dia anterior
// aqui, e o portao reprovava so no CI.
igual(
  detalheDoStatus(pedido({ canceladaEm: new Date("2026-12-12T12:00:00-03:00") }), HOJE),
  "12/12/2026",
  "o pedido cancelado diz o dia em que foi cancelado",
);
// Sem previsao nao e "chega a qualquer momento": e pedido que ninguem combinou
// quando chega, e isso tem de aparecer em vez de um traco mudo.
igual(
  detalheDoStatus(pedido(), HOJE),
  "Sem previsão de chegada",
  "pedido sem previsao diz que ninguem combinou a chegada",
);
if (detalheDoStatus(pedido({ chegadaEm: dia(5) }), HOJE) === "") {
  falhas.push("pedido a caminho ficou sem detalhe nenhum na coluna de status");
}
// O detalhe acrescenta, nao repete: a pilula ao lado ja escreve o nome do
// estado, e repeti-lo gasta a unica linha que explica o porque.
for (const s of STATUS) {
  const exemplos: PedidoComEstado[] = [
    pedido(),
    pedido({ chegadaEm: dia(-2) }),
    pedido({ cores: [{ chegou: true, reprovadaEm: null }] }),
    pedido({ revisaoConcluidaEm: ENTROU, cores: [{ chegou: true, reprovadaEm: null }] }),
    pedido({ canceladaEm: dia(-1) }),
  ];
  for (const ex of exemplos) {
    if (statusDoPedido(ex, HOJE) === s.id && detalheDoStatus(ex, HOJE).includes(s.nome)) {
      falhas.push(`o detalhe do estado ${s.id} repete "${s.nome}", que a pilula ao lado ja diz`);
    }
  }
}

// --- os setores: a cor da coluna sai daqui ---

for (const s of SETORES) {
  // Uma chave fora da paleta sai da tela sem cor nenhuma e passa calada em
  // build, tsc e lint — a mesma classe de defeito que o portao tokens pega.
  if (!CORES_ETAPA.some((c) => c.id === s.cor)) {
    falhas.push(`o setor ${s.id} veste a cor "${s.cor}", que nao esta em CORES_ETAPA`);
  }
  if (corDoSetor(s.id).pilula.trim() === "") falhas.push(`o setor ${s.id} nao tem classe de pilula`);
  if (corDoSetor(s.id).ponto.trim() === "") falhas.push(`o setor ${s.id} nao tem classe de ponto`);
  if (s.nome.trim() === "") falhas.push(`o setor ${s.id} esta sem nome na tela`);
}
igual(new Set(SETORES.map((s) => s.id)).size, SETORES.length, "nao ha dois setores com a mesma chave");
igual(new Set(SETORES.map((s) => s.nome)).size, SETORES.length, "nao ha dois setores com o mesmo nome na tela");
// Dois setores de mesma cor nao se distinguem no quadro, que e justamente o
// destaque que a casa pediu.
igual(new Set(SETORES.map((s) => s.cor)).size, SETORES.length, "nao ha dois setores da mesma cor");

igual(ehSetor("criacao"), true, "ehSetor aceita a chave da Criação");
igual(ehSetor("Criação"), false, "ehSetor nao aceita o nome na tela no lugar da chave");
igual(ehSetor("tinturaria"), false, "ehSetor nao aceita setor que a casa nao tem");
igual(setorDe("tinturaria").id, SETORES[0].id, "setor desconhecido cai no primeiro em vez de estourar");

// --- os estados na tela ---

for (const s of STATUS) {
  if (s.nome.trim() === "") falhas.push(`o estado ${s.id} esta sem nome na tela`);
  if (s.descricao.trim() === "") falhas.push(`o estado ${s.id} esta sem descricao no indicador`);
  // Cor nunca carrega o significado sozinha: o par pilula/ponto acompanha o
  // rotulo escrito, como no StatusPill e nas colunas do quadro.
  if (!s.pilula.includes("text-")) falhas.push(`o estado ${s.id} tem fundo sem cor de texto pareada`);
}
igual(new Set(STATUS.map((s) => s.pilula)).size, STATUS.length, "nao ha dois estados com a mesma pilula");
igual(ehStatus("atrasado"), true, "ehStatus aceita um estado da lista");
igual(ehStatus("Atrasado"), false, "ehStatus nao aceita o nome na tela no lugar da chave");
igual(statusDe("inventado").id, STATUS[0].id, "estado desconhecido cai no primeiro em vez de estourar");
// Os quatro que a casa pediu, com estes nomes: a tabela, o filtro e os
// indicadores leem esta lista, e um renomeado aqui muda os tres de uma vez.
igual(
  STATUS.map((s) => s.id),
  ["a-caminho", "a-receber", "recebido", "atrasado", "reprovado", "cancelado"],
  "os seis estados pedidos estao na lista, nesta ordem",
);

// --- as colunas do fluxo ---

const COLUNAS: EtapaRevisaoNaTela[] = [
  { id: "a", rotulo: "Registrar entrada", setor: "almoxarifado", posicao: 0, devolucao: false },
  { id: "b", rotulo: "Separar", setor: "almoxarifado", posicao: 1, devolucao: false },
  { id: "c", rotulo: "Revisar tecido", setor: "almoxarifado", posicao: 2, devolucao: false },
  { id: "d", rotulo: "Devolução", setor: "financeiro", posicao: 3, devolucao: true },
];
igual(ehEtapaFinalDaRevisao(COLUNAS, "c"), true, "a ultima coluna do fluxo encerra a revisao");
// A Devolucao vem depois na tela, mas fica fora do fluxo: so a reprovacao leva
// o pedido ate ela, e concluir la daria entrada no estoque de tecido reprovado.
igual(ehEtapaFinalDaRevisao(COLUNAS, "d"), false, "a Devolucao nao encerra a revisao");
igual(fluxoDaRevisao(COLUNAS).map((e) => e.id), ["a", "b", "c"], "o fluxo deixa a Devolucao de fora");
igual(etapaDeDevolucao(COLUNAS)?.id, "d", "a Devolucao e achada pela marca, nao pelo nome");

// O Historico do Controle de Entrada: conferencia concluida, ou pedido todo
// reprovado com todas as devolucoes finalizadas. O resto fica em Pedidos.
const cor = (reprovada: boolean, posicao = 0) =>
  ({ posicao, chegou: true, reprovadaEm: reprovada ? HOJE : null }) as never;
igual(conferenciaEncerrada({ revisaoConcluidaEm: HOJE, cores: [cor(false)] }, []), true, "concluida vai para o historico");
igual(conferenciaEncerrada({ revisaoConcluidaEm: null, cores: [cor(false)] }, []), false, "em andamento fica em Pedidos");
igual(
  conferenciaEncerrada({ revisaoConcluidaEm: null, cores: [cor(true, 0), cor(true, 1)] }, [
    { posicao: 0, status: "finalizado" },
    { posicao: 1, status: "andamento" },
  ]),
  false,
  "toda reprovada com devolucao em andamento fica em Pedidos",
);
igual(
  conferenciaEncerrada({ revisaoConcluidaEm: null, cores: [cor(true, 0), cor(true, 1)] }, [
    { posicao: 0, status: "finalizado" },
    { posicao: 1, status: "finalizado" },
  ]),
  true,
  "toda reprovada com as devolucoes finalizadas vai para o historico",
);
// 23/12/2026 (2): o Controle de Entrada so acompanha o pedido Aprovado — e
// dali que a espera pela chegada comeca. Em espera e em negociacao nao estao
// em aba nenhuma; o Cancelado sai para o Historico.
const naAba = (situacao: string, concluida = false) =>
  abaDoControleDeEntrada({ situacao, revisaoConcluidaEm: concluida ? HOJE : null, cores: [cor(false)] } as never, []);
igual(naAba("espera"), null, "pedido em espera nao entra no Controle de Entrada");
igual(naAba("negociacao"), null, "pedido em negociacao nao entra no Controle de Entrada");
igual(naAba("aprovado"), "pedidos", "pedido aprovado entra em Pedidos");
igual(naAba("aprovado", true), "historico", "aprovado com a conferencia concluida vai para o Historico");
igual(naAba("cancelado"), "historico", "pedido cancelado vai para o Historico");
igual(ehEtapaFinalDaRevisao(COLUNAS, "a"), false, "a primeira coluna nao encerra a revisao");
igual(ehEtapaFinalDaRevisao([], "a"), false, "fluxo sem coluna nenhuma nao tem etapa final");

igual(etapaDoPedido(COLUNAS, { etapaRevisao: "c" })?.rotulo, "Revisar tecido", "o pedido acha a coluna em que esta");
// "" e "ainda nao entrou no fluxo", que e o que a primeira coluna existe para
// resolver: pousar o pedido la sozinho faria o sistema afirmar um trabalho que
// ninguem fez.
igual(etapaDoPedido(COLUNAS, { etapaRevisao: "" }), null, "pedido fora do fluxo nao esta na primeira coluna");
igual(etapaDoPedido(COLUNAS, { etapaRevisao: "sumiu" }), null, "coluna apagada nao deixa o pedido numa inexistente");

const semSetor = EtapaRevisaoSchema.safeParse({ rotulo: "Tingir", setor: "tinturaria" });
igual(semSetor.success, false, "coluna com setor fora da lista e recusada");
igual(EtapaRevisaoSchema.safeParse({ rotulo: "   ", setor: "corte" }).success, false, "coluna sem rotulo e recusada");
igual(EtapaRevisaoSchema.safeParse({ rotulo: "Tingir", setor: "corte" }).success, true, "coluna valida passa");

// --- as nove colunas padrao nascem na migracao, nao no seed ---
//
// Producao aplica `migrate deploy` sozinha no entrypoint da imagem, mas o
// db:seed so roda a mao pelo console: pelo seed, producao subiria com o kanban
// vazio. Esta regra confere o SQL, e nao o banco da casa — a casa cria e
// renomeia coluna pela tela, e comparar com o banco faria o portao acusar o
// uso normal do sistema.
const SQL = "prisma/migrations/20261217150000_revisao_de_tecido/migration.sql";
const sql = ler(SQL);
const linhas = [...sql.matchAll(/\(gen_random_uuid\(\), '([^']+)',\s*'([^']+)',\s*(\d+)\)/g)];
igual(linhas.length, 9, `${SQL}: as nove colunas do fluxo`);
igual(
  linhas.map((m) => Number(m[3])),
  [0, 1, 2, 3, 4, 5, 6, 7, 8],
  `${SQL}: a posicao e 0-based e sem buraco — buraco deixa duas colunas disputando o mesmo lugar`,
);
for (const m of linhas) {
  if (!ehSetor(m[2])) falhas.push(`${SQL}: a coluna "${m[1]}" nasce no setor "${m[2]}", que nao esta em SETORES`);
  if (m[1].trim() === "") falhas.push(`${SQL}: ha coluna nascendo sem rotulo`);
}
igual(new Set(linhas.map((m) => m[1])).size, linhas.length, `${SQL}: nao ha duas colunas de mesmo rotulo`);
// A ultima nasceu "Liberar saldo no estoque" e a 20261223 a fez Devolucao: o
// fluxo vivo termina em Revisar tecido, e a Devolucao fica fora dele.
igual(linhas[linhas.length - 1]?.[1], "Liberar saldo no estoque", `${SQL}: a revisao nascia liberando o saldo`);
const SQL_DEVOLUCAO = "prisma/migrations/20261223T150000_conferencia_devolucao/migration.sql";
if (
  !ler(SQL_DEVOLUCAO).includes(
    `SET "rotulo" = '${ETAPA_DEVOLUCAO.rotulo}', "setor" = '${ETAPA_DEVOLUCAO.setor}', "devolucao" = true\nWHERE "rotulo" = 'Liberar saldo no estoque'`,
  )
) {
  falhas.push(`${SQL_DEVOLUCAO}: "Liberar saldo no estoque" deixa de virar a Devolucao do Financeiro`);
}
if (!sql.includes('ON CONFLICT ("rotulo") DO NOTHING')) {
  falhas.push(`${SQL}: sem ON CONFLICT, um banco que ja tenha a coluna derruba o deploy inteiro no entrypoint`);
}

// E a lista viva diz o MESMO que a migracao congelada.
//
// O fluxo nasce em dois lugares de proposito: a migracao o instala, e
// ETAPAS_PADRAO_REVISAO o refaz quando a tabela esta vazia — que e o caso
// depois de um TRUNCATE, porque `_prisma_migrations` sobrevive e a migracao
// nunca mais roda. Dois lugares que podem discordar: se discordarem, a casa
// instala um fluxo e se recupera com outro, e ninguem percebe ate comparar.
igual(
  ETAPAS_PADRAO_REVISAO.map((e) => [e.rotulo, e.setor]),
  linhas.slice(0, -1).map((m) => [m[1], m[2]]),
  `${SQL}: ETAPAS_PADRAO_REVISAO fora de sincronia com a migracao — a casa se recuperaria com um fluxo diferente do que instala`,
);

// --- a regra cara: o estoque nao entra no CompraSchema ---

// Os campos de texto vao todos presentes e vazios, como a folha os envia: o
// CompraSchema nao poe default neles, e faltando um a recusa viria do campo
// que falta e nao da regra que este bloco quer provar.
const COMPRA_VALIDA = {
  numero: "41",
  artigo: "Linho Misto",
  codigoSistema: "",
  colecao: "",
  fornecedor: "Fornecedor do portao",
  valor: "10",
  composicoes: [],
  gramaturas: [],
  freteModo: "",
  freteValor: "",
  formaPagamento: "",
  condicoesPagamento: "",
  prazo: "",
  chegadaEm: null,
  pedidoAlpha: "",
  notaFiscal: "",
  cores: [{ corFornecedor: "Cru", corAlpha: "", quantidade: "2", chegou: false, amostraUrl: null, amostraAlt: "" }],
};
const analisada = CompraSchema.safeParse(COMPRA_VALIDA);
if (!analisada.success) {
  falhas.push(`o pedido de referencia deste portao parou de ser valido: ${analisada.error.issues[0]?.message}`);
} else {
  for (const campo of ["etapaRevisao", "canceladaEm", "situacao"]) {
    if (campo in analisada.data) {
      falhas.push(
        `${campo} entrou no CompraSchema: gravar pelo lapis da folha de compra passaria a desfazer a revisao e a ressuscitar pedido cancelado`,
      );
    }
  }
}
// E o caminho de gravacao tambem nao pode leva-los: paraBanco e o que o create
// e o update compartilham, e um campo do estoque ali faz a folha de compra
// sobrescrever o que o kanban gravou.
const db = ler("src/lib/compras-db.ts");
const paraBanco = db.match(/function paraBanco\([\s\S]*?\n\}/)?.[0] ?? "";
if (paraBanco === "") {
  falhas.push("compras-db: paraBanco() nao encontrado; ajuste esta checagem");
} else {
  for (const campo of ["etapaRevisao", "canceladaEm", "situacao"]) {
    if (paraBanco.includes(campo)) {
      falhas.push(`compras-db: paraBanco() grava ${campo} — a folha de compra passaria por cima do estoque`);
    }
  }
}
// Mas a LEITURA tem de traze-los, senao a tabela do estoque nasce sem estado.
const daBase = db.match(/function daBase\([\s\S]*?\n\}/)?.[0] ?? "";
if (daBase === "") {
  falhas.push("compras-db: daBase() nao encontrado; ajuste esta checagem");
} else {
  for (const campo of ["etapaRevisao", "canceladaEm", "situacao"]) {
    if (!daBase.includes(campo)) falhas.push(`compras-db: daBase() nao le ${campo} — o estoque leria o pedido sem estado`);
  }
}

// --- as gravacoes, contra o banco ---
//
// Cria o que precisa e devolve tudo ao lugar, inclusive quando FALHA: falha e a
// corrida com mais chance de ter deixado coluna de teste no fluxo da casa, e
// uma coluna a mais ali reordena o kanban de todos os pedidos.

const MOTIVO_DO_PORTAO = "rolo com furo, conferido na doca";
const COLUNA_DO_PORTAO = "Coluna do portao";
let compraDoPortao: string | null = null;

// A coluna que pergunta a contagem e a de MENOR POSICAO, e nao a de certo
// rotulo: a casa renomeia coluna na tela sem migracao nenhuma, e preso ao nome
// o dialogo pararia de abrir no dia em que alguem trocasse "Registrar entrada
// no sistema" por outra coisa.
igual(etapaDeEntrada([]), null, "fluxo sem coluna nenhuma nao tem coluna de entrada");
igual(
  etapaDeEntrada([
    { id: "meio", rotulo: "Meio", setor: "corte", posicao: 5, devolucao: false },
    { id: "entra", rotulo: "Entrada", setor: "almoxarifado", posicao: 0, devolucao: false },
    { id: "fim", rotulo: "Fim", setor: "corte", posicao: 9, devolucao: false },
  ])?.id,
  "entra",
  "a coluna de entrada sai da menor posicao, nao da ordem em que a lista chegou",
);

// A justificativa da reprovacao: teto de 250 e nao exigida.
igual(MotivoReprovacaoSchema.safeParse("").success, true, "reprovar sem justificativa e aceito");
igual(
  MotivoReprovacaoSchema.safeParse("x".repeat(MAXIMO_MOTIVO_REPROVACAO)).success,
  true,
  `justificativa de ${MAXIMO_MOTIVO_REPROVACAO} caracteres passa`,
);
igual(
  MotivoReprovacaoSchema.safeParse("x".repeat(MAXIMO_MOTIVO_REPROVACAO + 1)).success,
  false,
  "justificativa de um caractere a mais e recusada",
);

// A contagem da doca: ZERO NAO E AUSENCIA. Zero diz que o volume chegou vazio,
// que e defeito a apontar; nulo diz que ninguem contou ainda. Tratar os dois
// como a mesma coisa apagaria a diferenca entre "sem rolo" e "sem conferir".
igual(
  EntradaContadaSchema.safeParse({ metros: null, volumes: null, rolos: null }).success,
  true,
  "entrada sem nenhuma contagem e aceita: nulo e 'ainda nao contaram'",
);
igual(
  EntradaContadaSchema.safeParse({ metros: 0, volumes: 0, rolos: 0 }).success,
  true,
  "zero e uma contagem valida: o volume chegou vazio",
);
for (const [caso, entrada] of [
  ["metragem negativa", { metros: -1, volumes: null, rolos: null }],
  ["volume fracionado", { metros: null, volumes: 1.5, rolos: null }],
  ["rolo fracionado", { metros: null, volumes: null, rolos: 2.5 }],
  ["campo faltando", { metros: null, volumes: null }],
  ["texto no lugar do numero", { metros: "12", volumes: null, rolos: null }],
] as const) {
  igual(EntradaContadaSchema.safeParse(entrada).success, false, `a contagem recusa ${caso}`);
}

// O TEMPO EM CADA ETAPA SAI DO LOG, e nao de um campo gravado: a estadia numa
// coluna vai do evento que pos o card nela ate o proximo, ou ate agora se for a
// atual. Sem isto o card diria "0 min" em tudo, ou pior, o tempo da coluna
// errada.
{
  const t = (iso: string) => new Date(iso);
  const evento = (de: string, para: string, iso: string, porQuem: string | null = null): EventoRevisaoNaTela => ({
    id: `${de}-${para}-${iso}`,
    de,
    para,
    quando: t(iso),
    porQuem,
  });
  const agora = t("2027-01-10T12:00:00.000Z");
  const passagens = passagensDaRevisao(
    [
      evento("", "a", "2027-01-05T12:00:00.000Z", "Doca"),
      evento("a", "b", "2027-01-07T12:00:00.000Z", "Doca"),
      evento("b", "c", "2027-01-10T09:00:00.000Z"),
    ],
    agora,
  );
  igual(passagens.map((p) => p.etapaId), ["a", "b", "c"], "cada evento vira a estadia na coluna para onde levou");
  igual(passagens[0]?.duracaoMs, 2 * 86_400_000, "a estadia acaba no proximo evento, nao agora");
  igual(passagens[1]?.saiuEm !== null, true, "a estadia ja encerrada sabe quando acabou");
  igual(passagens[2]?.saiuEm, null, "a coluna atual ainda nao tem saida");
  igual(passagens[2]?.duracaoMs, 3 * 3_600_000, "a estadia da coluna atual conta ate agora");
  igual(passagens[0]?.porQuem, "Doca", "a estadia guarda quem moveu o card para ela");
  igual(passagensDaRevisao([], agora), [], "pedido sem evento nenhum nao inventa estadia");
  // O pedido volta a uma coluna que ja visitou — e para isso que o botao Voltar
  // existe. Somadas por coluna, as duas estadias esconderiam a devolucao.
  const idaEVolta = passagensDaRevisao(
    [
      evento("", "a", "2027-01-05T12:00:00.000Z"),
      evento("a", "b", "2027-01-06T12:00:00.000Z"),
      evento("b", "a", "2027-01-07T12:00:00.000Z"),
    ],
    agora,
  );
  igual(idaEVolta.map((p) => p.etapaId), ["a", "b", "a"], "a volta para uma coluna ja visitada e outra estadia");
  // Relogio do servidor mexido entre duas gravacoes: tempo ao contrario na tela
  // e pior que tempo zerado.
  const aoContrario = passagensDaRevisao([evento("", "a", "2027-01-20T12:00:00.000Z")], agora);
  igual(aoContrario[0]?.duracaoMs, 0, "duracao negativa e presa em zero");
}

// Um degrau so, o maior que couber: "2 dias, 3 horas e 11 minutos" e precisao
// que ninguem pediu na doca.
igual(formatarDuracao(0), "agora", "menos de um minuto e 'agora'");
igual(formatarDuracao(59_000), "agora", "59 segundos ainda e 'agora'");
igual(formatarDuracao(60_000), "1 min", "um minuto ja conta");
igual(formatarDuracao(59 * 60_000), "59 min", "ate 59 minutos sai em minutos");
igual(formatarDuracao(60 * 60_000), "1 h", "uma hora vira hora");
igual(formatarDuracao(23 * 3_600_000), "23 h", "ate 23 horas sai em horas");
igual(formatarDuracao(86_400_000), "1 dia", "um dia sai no singular");
igual(formatarDuracao(2 * 86_400_000), "2 dias", "dois dias no plural");

// A coluna de acao da lista abre o MESMO dialogo do Registro de Compras. Uma
// segunda tela de receber acabaria discordando sobre o que conta como recebido.
{
  const painel = ler("src/components/estoque/painel-estoque.tsx");
  if (!painel.includes("<DialogoNotaFiscal")) {
    falhas.push("a lista do estoque recebe por outra porta que nao o dialogo da nota do Registro de Compras");
  }
  // O titulo diz de qual pedido e a nota (pedido de 23/12/2026): com o modal
  // aberto sobre a lista, "Nota fiscal" sozinho deixava o conferente perdido.
  if (!ler("src/components/compras/dialogo-nota-fiscal.tsx").includes("Pedido n° {formatarNumeroCompra(compra.numero)} (Nota Fiscal)")) {
    falhas.push('o titulo do dialogo da nota deixou de ser "Pedido n° xxxx (Nota Fiscal)"');
  }
  if (!/chave: "receber"/.test(painel)) {
    falhas.push("a coluna de acao de receber saiu da tabela do estoque");
  }
  // 23/12/2026: a coluna virou "Ações" (receber + Visualizar a conferencia),
  // e a aba Devolucao de pedidos virou o Historico da conferencia encerrada.
  if (!/titulo: "Ações"/.test(painel) || !painel.includes("href={`/estoque/${c.id}`}\n                aria-label={`Visualizar")) {
    falhas.push("a coluna Ações do Controle de Entrada perdeu o Visualizar que abre a conferencia");
  }
  // Tres abas desde 23/12/2026: Pedidos · Histórico · Devoluções. A lista das
  // devolucoes voltou como aba propria, com o nome curto.
  if (
    !painel.includes('{ id: "historico", nome: "Histórico" }') ||
    !painel.includes('{ id: "devolucoes", nome: "Devoluções" }') ||
    !painel.includes("<Devolucoes devolucoes={devolucoes} />") ||
    painel.includes("Devolução de pedidos")
  ) {
    falhas.push("o Controle de Entrada tem de ter as abas Pedidos, Histórico e Devoluções, com a lista das devolucoes");
  }
  // 23/12/2026 (2): so o Aprovado entra no Controle de Entrada, e o Cancelado
  // vai ao Historico. Quem parte a lista e a funcao, nao um filtro na tela.
  if (
    !painel.includes("abaDoControleDeEntrada(") ||
    !painel.includes('const abertos = compras.filter((c) => abaDe(c) === "pedidos");') ||
    !painel.includes('const historico = compras.filter((c) => abaDe(c) === "historico");')
  ) {
    falhas.push("o Controle de Entrada nao parte a lista por abaDoControleDeEntrada: pedido em espera apareceria na doca");
  }
  // O receber e o square-arrow-down-enter do Lucide, nao mais a caixa conferida.
  if (!painel.includes("<SquareArrowDownEnter") || painel.includes("PackageCheck")) {
    falhas.push("o botao de receber do Controle de Entrada nao e o square-arrow-down-enter");
  }
  // A receber e Recebido sao estados (23/12/2026): o que chegou e espera a
  // entrada no estoque, e o que entrou. Nenhum dos dois e mais "sem nota".
  if (painel.includes("semNotaFiscal") || painel.includes("Sem nota fiscal")) {
    falhas.push("o indicador A receber voltou a contar pedido sem nota fiscal");
  }
  // O Recebido mora no Historico: o indicador conta la, e nao na lista de
  // Pedidos, que nunca o tem.
  if (!painel.includes('filtrarPorStatus(historico, "recebido", momento).length')) {
    falhas.push("o indicador Recebido nao conta os recebidos do Historico");
  }
  if (!painel.includes('INDICADORES = ["a-caminho", "a-receber", "recebido", "atrasado", "reprovado", "multilancamentos"]')) {
    falhas.push("os indicadores do Controle de Entrada sairam da ordem do fluxo (a caminho, a receber, recebido...)");
  }

  // Visto no navegador: o dialogo escondia a metragem do aviamento e dizia
  // "Pecas", e a gaveta respondia "Metros recebidos —" e "Rolos". Perguntar
  // numa palavra e responder noutra faz duvidar do numero, nao do rotulo.
  const conferencia = ler("src/components/estoque/conferencia-pedido.tsx");

  // A conferencia segue a Ficha Tecnica (pedido de 23/12/2026): fundo azul
  // arredondado e, sobre ele, as secoes brancas — o quadro em cima e as
  // Informacoes do pedido embaixo, as duas no mesmo fundo.
  if (
    !/rounded-xl bg-surface-container-high p-gutter-sm[\s\S]*rounded-t-lg bg-surface-container-lowest[\s\S]*Revisão do tecido[\s\S]*estagios\.map[\s\S]*rounded-b-lg bg-surface-container-lowest[\s\S]*Informações do pedido/.test(conferencia) ||
    conferencia.includes("<MolduraTabela>")
  ) {
    falhas.push("a conferencia saiu do fundo sobre fundo da Ficha Tecnica: quadro e informacoes do pedido sao secoes brancas no fundo azul");
  }

  // A PULSACAO. Primeira animacao da casa, entao a regra do movimento tem de
  // viajar com ela: quem pediu "sem animacao" no sistema recebe o ponto aceso
  // e parado. Sem isto, a tela pisca a cada card para quem tem enxaqueca ou
  // sensibilidade vestibular, o turno inteiro.
  const estilos = ler("src/app/globals.css");
  if (!/@media \(prefers-reduced-motion: reduce\)[\s\S]{0,160}\.pulso-etapa[\s\S]{0,80}animation:\s*none/.test(estilos)) {
    falhas.push("a pulsacao da etapa perdeu a regra de prefers-reduced-motion: ela piscaria para quem pediu parar");
  }
  if (!conferencia.includes("pulso-etapa")) {
    falhas.push("o ponto que pulsa saiu do card da conferencia");
  }

  // O historico abre do card, nao de uma gaveta ao lado: foi o que a casa
  // pediu em 18/12/2026, e a gaveta saiu junto para a informacao nao morar em
  // dois lugares que podem discordar.
  if (!conferencia.includes("aoAbrirHistorico")) {
    falhas.push("o card deixou de abrir o historico");
  }
  if (!conferencia.includes("<DialogoHistorico")) {
    falhas.push("o modal do historico sumiu da conferencia");
  }
  if (conferencia.includes("Histórico e tempo nas etapas")) {
    falhas.push("a gaveta do historico voltou: a mesma informacao em dois lugares acaba discordando");
  }
  // O <article> clicavel carrega tres botoes dentro. Sem parar a subida do
  // clique, Reprovar abriria o historico por cima do dialogo que a pessoa
  // pediu — e Continuar moveria o card E abriria o modal.
  if (!conferencia.includes("e.stopPropagation()")) {
    falhas.push("o clique dos botoes do card voltou a subir para o card, que abre o historico");
  }
  if (!conferencia.includes('compra.tipo === "aviamento" ? "Peças" : "Rolos"')) {
    falhas.push("a gaveta da contagem parou de trocar o rotulo dos rolos no aviamento");
  }
  // O dialogo da entrada pergunta UMA coisa pelo tipo (23/12/2026): metros no
  // tecido, pecas no aviamento. Volume e rolo sairam da pergunta.
  // E desde 23/12/2026 um campo POR COR de pe: cada cor vira o rolo dela.
  if (!conferencia.includes("{dePe.map((c) => (") || !conferencia.includes("cores: dePe.map((c) => {")) {
    falhas.push("o dialogo da entrada parou de contar cor por cor, e a reprovada volta a levar metros ao estoque");
  }
  for (const fora of ['label="Volumes recebidos"', '"Rolos recebidos"']) {
    if (conferencia.includes(fora)) falhas.push(`o dialogo da entrada voltou a perguntar ${fora}: a casa pediu so metros ou pecas`);
  }
  // Os dois lugares que escrevem metragem — o dialogo e a gaveta — ficam cada
  // um atras da sua guarda de tipo. Contar ocorrencias quebraria a cada rotulo
  // movido; o que importa e que nenhuma escape da guarda.
  for (const [onde, guarda] of [
    ["o dialogo", '${comMetros ? "metros recebidos" : "peças recebidas"}'],
    ["a gaveta", 'compra.tipo === "aviamento"'],
  ] as const) {
    if (!conferencia.includes(guarda)) {
      falhas.push(`${onde} perdeu a guarda que esconde a metragem no aviamento`);
    }
  }

  // O CARD DIZ O RECEBIDO (casa, 18/12/2026), e desde 23/12/2026 marca a
  // FALTA: veio menos que o pedido, o numero fica vermelho e uma nota escreve
  // "Divergência" ao lado. Cor sem a palavra engana, e a sobra nao se marca.
  if (!conferencia.includes("const faltas = faltasDaDoca(compra);") || !conferencia.includes("const faltou = faltas.length > 0;")) {
    falhas.push("o card parou de marcar quando a doca contou menos que o pedido");
  }
  if (!conferencia.includes('faltou && "text-error"') || !conferencia.includes("Divergência:")) {
    falhas.push("a falta no card precisa do numero em vermelho E da nota Divergência: cor sozinha nao diz nada");
  }
  if (/divergencia(DaDoca\([^)]*\))? === "a-mais"/.test(conferencia)) {
    falhas.push("a sobra virou divergencia no card: a casa pediu so a falta");
  }
  // O numero sozinho nao diz se e o que chegou ou o que se pediu. Sem esta
  // palavra o card afirma uma contagem que pode nao ter acontecido.
  if (!conferencia.includes('contagemDaDoca(compra) === null ? "pedidos" : "recebidos"')) {
    falhas.push("o card parou de dizer se o numero e o recebido ou o pedido");
  }

  // CANCELAR MUDOU DE TELA (casa, 18/12/2026): saiu da Conferencia e virou o
  // "X" do Registro de Compras. Os dois lados sao cobrados — so apagar de la
  // deixaria a casa sem cancelamento nenhum, e so acrescentar aqui deixaria a
  // acao em duas telas.
  if (conferencia.includes("alterarSituacao")) {
    falhas.push("o cancelamento voltou a Conferencia do Pedido: ele mora no Status do Registro de Compras");
  }
  const listaDeCompras = ler("src/components/compras/lista-compras.tsx");
  // A CHAMADA, e nao o nome: procurar so pelo nome passava com a palavra
  // escrita num comentario e a acao trocada por outra — foi o que a 7a
  // mutacao desta leva mostrou. Portao que um comentario satisfaz nao vigia
  // codigo nenhum. Desde 23/12/2026 o X virou a coluna Status, que cancela,
  // reativa e aprova pelo mesmo controle.
  if (!/titulo: "Status"/.test(listaDeCompras) || !/await alterarSituacao\(c\.id, /.test(listaDeCompras)) {
    falhas.push("a coluna Status sumiu do Registro de Compras: a casa ficou sem como aprovar ou cancelar pedido");
  }
  // 23/12/2026: dar entrada saiu do Registro de Compras (o Controle de Entrada
  // recebe), no lugar entrou o Visualizar, e o Historico mudou para o estoque.
  if (listaDeCompras.includes("<DialogoNotaFiscal") || !listaDeCompras.includes("onClick={() => setVendo(c)}")) {
    falhas.push("o Registro de Compras voltou a dar entrada ou perdeu o Visualizar do pedido");
  }
  if (ler("src/components/compras/painel-compras.tsx").includes('id: "historico"')) {
    falhas.push("a aba Histórico voltou ao Registro de Compras: ela mora no Controle de Entrada");
  }
  if (!listaDeCompras.includes('from "@/lib/acoes-estoque"')) {
    falhas.push("o Registro de Compras parou de usar a acao de status do estoque");
  }
  // Cor sozinha nao conta estado: a pilula do Status escreve o nome.
  if (!/<option key=\{s\.id\} value=\{s\.id\}[^>]*>\s*\{s\.nome\}/.test(listaDeCompras)) {
    falhas.push("o Status do Registro de Compras deixou de escrever o nome de cada opcao");
  }

  // O INDICADOR DE CANCELADOS VIROU MULTILANCAMENTOS (casa, 18/12/2026). O
  // cartao sai, a PILULA fica: deixar de destacar o numero nao e deixar de
  // poder achar a lista.
  if (!painel.includes('STATUS.filter((s) => s.id !== "cancelado"')) {
    falhas.push("o cartao de cancelados voltou a faixa de indicadores");
  }
  if (!painel.includes("multilancamentos(abertos)")) {
    falhas.push("o indicador de multilancamentos sumiu da faixa");
  }
  // Desde 23/12/2026 o cancelado mora no Historico, entao a pilula dele sai
  // do filtro de Pedidos: filtraria uma lista que nunca o tem.
  if (!painel.includes('{STATUS.filter((s) => s.id !== "cancelado" && s.id !== "recebido").map((s) => (')) {
    falhas.push("a pilula de filtro de Pedidos oferece Cancelado ou Recebido, que moram no Historico");
  }
}

// --- a contagem da doca contra o pedido ---
{
  const tecido = (m: number | null) => ({ tipo: "tecido", metrosRecebidos: m, rolosRecebidos: 9 });
  const aviamento = (r: number | null) => ({ tipo: "aviamento", metrosRecebidos: 999, rolosRecebidos: r });

  // A unidade sai do ARTIGO: metro no tecido, peca no aviamento. Trocadas, o
  // card compararia 330 metros com 4200 pecas e gritaria divergencia sempre.
  igual(contagemDaDoca(tecido(328.5)), 328.5, "no tecido a contagem e a metragem");
  igual(contagemDaDoca(aviamento(4200)), 4200, "no aviamento a contagem e a peca, nao a metragem");
  igual(contagemDaDoca(tecido(null)), null, "sem metragem contada a contagem e nula");
  // Zero e contagem: o volume chegou vazio, e isso diverge de um pedido de 330.
  igual(contagemDaDoca(tecido(0)), 0, "zero contado e zero, e nao ausencia");
  igual(divergenciaDaDoca(tecido(0), 330), "a-menos", "contagem zerada diverge a menos, em vez de ser ignorada");

  igual(divergenciaDaDoca(tecido(null), 330), null, "sem contagem nao ha divergencia a declarar");
  igual(divergenciaDaDoca(tecido(330), 330), "confere", "contagem igual ao pedido confere");
  igual(divergenciaDaDoca(tecido(340), 330), "a-mais", "veio mais que o pedido");
  igual(divergenciaDaDoca(tecido(328.5), 330), "a-menos", "veio menos que o pedido");
  // Metro e decimal: 329,999999 contra 330 e erro de ponto flutuante, e
  // pintar o card de vermelho por isso manda conferir um rolo a toa.
  igual(divergenciaDaDoca(tecido(329.999999), 330), "confere", "a sobra de ponto flutuante nao e divergencia");
  igual(divergenciaDaDoca(tecido(330.006), 330), "a-mais", "acima da folga a divergencia aparece");

  // O QUE VALE PARA O ESTOQUE: o contado manda sobre o pedido.
  igual(quantidadeParaEstoque(tecido(328.5), 330), 328.5, "o estoque recebe o que a doca contou");
  igual(quantidadeParaEstoque(tecido(null), 330), 330, "sem contagem o estoque cai no pedido");
  igual(quantidadeParaEstoque(tecido(0), 330), 0, "contagem zerada lanca zero, e nao os 330 do pedido");

  // CONTADA POR COR (23/12/2026). O total gravado no pedido ainda carrega os
  // 100 m da Cru, reprovada depois da contagem: a reprovada sai da conta.
  const cor = (corFornecedor: string, quantidade: number, quantidadeRecebida: number | null, reprovada = false) => ({
    corFornecedor,
    quantidade,
    quantidadeRecebida,
    reprovadaEm: reprovada ? new Date() : null,
  });
  const porCor = (...cores: ReturnType<typeof cor>[]) => ({ ...tecido(320), cores });
  igual(
    contagemDaDoca(porCor(cor("Cru", 100, 100, true), cor("Areia", 140, 120))),
    120,
    "contada por cor, a contagem e a soma das cores de pe, sem os metros da reprovada",
  );
  igual(
    faltasDaDoca(porCor(cor("Cru", 100, 100, true), cor("Areia", 140, 120))),
    [{ cor: "Areia", contada: 120, pedida: 140 }],
    "a falta diz a cor que veio curta, e nao o pedido inteiro",
  );
  igual(
    faltasDaDoca(porCor(cor("Cru", 100, 80), cor("Areia", 140, 160))),
    [{ cor: "Cru", contada: 80, pedida: 100 }],
    "uma cor sobrando nao esconde a outra que faltou",
  );
  igual(faltasDaDoca(porCor(cor("Cru", 100, 50, true), cor("Areia", 140, 140))), [], "a reprovada curta nao e falta");
  igual(contagemDaDoca(porCor(cor("Cru", 100, null), cor("Areia", 140, null))), 320, "ninguem contou por cor: vale o total do pedido");
  igual(
    faltasDaDoca({ ...tecido(200), cores: [cor("Cru", 100, null), cor("Areia", 140, null)] }),
    [{ cor: "", contada: 200, pedida: 240 }],
    "pedido contado antes da contagem por cor compara o total com as cores de pe",
  );
}

async function limpar() {
  await prisma.etapaRevisao.deleteMany({ where: { rotulo: COLUNA_DO_PORTAO } });
  if (compraDoPortao !== null) {
    await prisma.compra.deleteMany({ where: { id: compraDoPortao } });
    compraDoPortao = null;
  }
  await prisma.fornecedor.deleteMany({ where: { nome: FORNECEDOR_DO_PORTAO } });
  // As posicoes voltam ao 0..N-1 da ordem que a casa tinha: apagar a coluna de
  // teste deixa buraco, e buraco acaba em duas colunas disputando o mesmo lugar.
  const sobraram = await prisma.etapaRevisao.findMany({ orderBy: [{ posicao: "asc" }, { rotulo: "asc" }] });
  for (const [i, e] of sobraram.entries()) {
    if (e.posicao !== i) await prisma.etapaRevisao.update({ where: { id: e.id }, data: { posicao: i } });
  }
}

const FORNECEDOR_DO_PORTAO = "Fornecedor do portao do estoque";

async function main() {
  const antes = await listarEtapasRevisao();
  const ordemOriginal = antes.map((e) => e.rotulo);

  // --- mover o pedido ---
  const nova = await criarCompra({
    ...COMPRA_VALIDA,
    numero: String(999_999),
    fornecedor: FORNECEDOR_DO_PORTAO,
  });
  if (!nova.ok) {
    falhas.push(`o portao nao conseguiu criar o pedido de teste: ${nova.erros.join(" ")}`);
  } else {
    compraDoPortao = nova.id;
    const lerPedido = async () => (await acharCompra(nova.id))!;

    // Pedido novo nasce FORA do fluxo: registrar a entrada e o trabalho da
    // primeira coluna, e pousa-lo la sozinho afirmaria um trabalho nao feito.
    igual((await lerPedido()).etapaRevisao, "", "pedido novo nasce fora do fluxo de revisao");
    igual((await lerPedido()).canceladaEm, null, "pedido novo nasce ativo");
    // 23/12/2026 (2): o status da compra. Nasce em espera e anda pela coluna
    // Status do Registro de Compras ate Aprovado, que o leva a doca.
    igual((await lerPedido()).situacao, "espera", "pedido novo nasce em espera");
    igual((await alterarSituacao(nova.id, "negociacao")).ok, true, "pedido fora do fluxo vai para negociacao");
    igual((await lerPedido()).situacao, "negociacao", "a negociacao ficou gravada");
    igual((await alterarSituacao(nova.id, "aprovado")).ok, true, "aprovar o pedido e aceito");
    igual((await lerPedido()).situacao, "aprovado", "a aprovacao ficou gravada");
    // A trava mora no banco: cancelado sem data (ou data sem cancelado) seriam
    // dois lugares discordando sobre o mesmo pedido.
    const furou = await prisma.compra
      .update({ where: { id: nova.id }, data: { situacao: "cancelado" } })
      .then(() => true, () => false);
    igual(furou, false, "o banco recusa pedido cancelado sem a data do cancelamento");
    if (furou) await prisma.compra.update({ where: { id: nova.id }, data: { situacao: "aprovado" } });

    const destino = antes[1];
    igual((await moverPedido(nova.id, destino.id)).ok, true, "mover o pedido para uma coluna e aceito");
    igual((await lerPedido()).etapaRevisao, destino.id, "o pedido ficou na coluna de destino");

    // E a volta: desfaz um registro de entrada feito por engano, que sem isto
    // so se corrigiria no banco.
    igual((await moverPedido(nova.id, "")).ok, true, 'destino vazio tira o pedido do fluxo');
    igual((await lerPedido()).etapaRevisao, "", "o pedido voltou para fora do fluxo");

    const inventada = await moverPedido(nova.id, "coluna-que-nao-existe");
    igual(inventada.ok, false, "coluna inexistente e recusada");
    if (!inventada.ok && !inventada.erros[0].includes("não existe mais")) {
      falhas.push(`a recusa da coluna inexistente nao explica o que houve: ${inventada.erros[0]}`);
    }
    igual((await moverPedido("pedido-que-nao-existe", destino.id)).ok, false, "pedido inexistente e recusado");
    igual((await moverPedido(nova.id, null)).ok, false, "destino nulo e recusado, e nao lido como tirar do fluxo");

    // Mover NAO confere a chegada: quem a confere e o Registro de Compras, cor
    // por cor, e um atalho aqui faria o sistema afirmar o que ninguem fez.
    const ultima = fluxoDaRevisao(antes)[fluxoDaRevisao(antes).length - 1];
    await moverPedido(nova.id, ultima.id);
    const naUltima = await lerPedido();
    igual(
      naUltima.cores.every((c) => !c.chegou),
      true,
      "chegar na etapa final nao marca cor nenhuma como chegada",
    );
    igual(statusDoPedido(naUltima, HOJE), "a-caminho", "pedido na etapa final nao vira recebido sozinho");

    // Pedido que ja entrou na revisao nao volta a negociar: sumiria da doca no
    // meio da conferencia. Cancelar continua podendo.
    igual(
      (await alterarSituacao(nova.id, "negociacao")).ok,
      false,
      "pedido que ja entrou na revisao nao volta para negociacao",
    );

    // --- cancelar e reativar ---
    igual((await alterarSituacao(nova.id, "cancelado")).ok, true, "cancelar o pedido e aceito");
    const cancelada = (await lerPedido()).canceladaEm;
    igual(cancelada === null, false, "o cancelamento gravou a data");
    igual(statusDoPedido(await lerPedido(), HOJE), "cancelado", "o pedido cancelado aparece como cancelado");
    // A coluna nao muda: cancelar nao e tirar do fluxo, e o pedido cancelado no
    // meio da revisao e justamente o que o almoxarifado precisa ver para parar.
    igual((await lerPedido()).etapaRevisao, ultima.id, "cancelar nao tira o pedido da coluna em que estava");

    igual((await lerPedido()).situacao, "cancelado", "o status virou cancelado");
    igual((await alterarSituacao(nova.id, "aprovado")).ok, true, "reativar o pedido e aceito");
    igual((await lerPedido()).canceladaEm, null, "reativar limpa a data do cancelamento");
    igual((await alterarSituacao(nova.id, "sim")).ok, false, "status fora da lista e recusado");
    igual((await alterarSituacao(nova.id, true)).ok, false, "status exige texto, nao booleano");
    igual((await alterarSituacao("nao-existe", "cancelado")).ok, false, "cancelar pedido inexistente e recusado");

    // --- reprovar cor ---
    // A casa decidiu em 18/12/2026 que se reprova COR e nao pedido: um rolo
    // com defeito nao condena os outros do mesmo pedido, e so com todas as
    // cores caidas o pedido inteiro cai. Contra o banco porque e la que o
    // caminho inteiro existe — a linha FICA na tabela, sai da contagem, e
    // guarda em que coluna o rolo caiu. Ate a aba de devolucao de materiais
    // existir, esses dois campos sao o unico rastro do que saiu do pedido;
    // apagar a linha perderia quanto foi reprovado e de qual cor.
    await alterarSituacao(nova.id, "aprovado");
    const duasCores = await editarCompra(nova.id, {
      ...COMPRA_VALIDA,
      numero: String(999_999),
      fornecedor: FORNECEDOR_DO_PORTAO,
      cores: [
        { corFornecedor: "Cru", corAlpha: "", quantidade: "2", amostraUrl: null, amostraAlt: "" },
        { corFornecedor: "Areia", corAlpha: "", quantidade: "3", amostraUrl: null, amostraAlt: "" },
      ],
    });
    igual(duasCores.ok, true, "o pedido de teste aceitou duas cores");
    // A chegada entra pela nota fiscal, que desde 18/12/2026 e a unica porta:
    // a folha de compra nao declara mais chegada nenhuma.
    igual(
      (await anexarNota(nova.id, { notaFiscal: "NF-PORTAO", notaFiscalUrl: "", chegaram: [0] })).ok,
      true,
      "a nota marcou a primeira cor como chegada",
    );
    await moverPedido(nova.id, destino.id);

    igual((await reprovarCores(nova.id, [1], true)).ok, true, "reprovar uma cor e aceito");
    const comUma = await lerPedido();
    igual(comUma.cores.length, 2, "a cor reprovada NAO sai da tabela: e o rastro ate a aba de devolucao existir");
    igual(comUma.cores[1]?.reprovadaEm !== null, true, "a cor marcada ficou reprovada");
    igual(comUma.cores[1]?.reprovadaNaEtapa, destino.id, "a reprovacao guardou em que coluna o rolo caiu");
    // Reprovou, foi para a Devolucao, de qualquer coluna (23/12/2026). A seta
    // nao leva ninguem para la: so a reprovacao.
    const devolucao = etapaDeDevolucao(antes);
    igual(comUma.etapaRevisao, devolucao?.id, "reprovar uma cor levou o pedido para a Devolucao");
    if (devolucao !== null) {
      igual((await moverPedido(nova.id, devolucao.id)).ok, false, "a seta nao leva o pedido para a Devolucao");
    }
    igual((await concluirRevisao(nova.id)).ok, false, "concluir fora da etapa final e recusado");
    igual(
      chegadaDoPedido(comUma.cores),
      { chegaram: 1, total: 1, completo: true },
      "a cor reprovada sai da contagem da chegada, e nao conta como nao-chegada",
    );
    igual(statusDoPedido(comUma, HOJE), "a-receber", "com a cor que sobrou chegada o pedido esta a receber");

    igual((await reprovarCores(nova.id, [0], true)).ok, true, "reprovar a cor que sobrou e aceito");
    const caido = await lerPedido();
    igual(statusDoPedido(caido, HOJE), "reprovado", "com todas as cores reprovadas o pedido inteiro cai");
    igual(caido.cores.length, 2, "o pedido reprovado por inteiro mantem as duas linhas no banco");

    // Desfazer e a unica porta de volta de quem marcou o rolo errado: sem ela
    // a correcao so sairia no banco.
    igual((await reprovarCores(nova.id, [0, 1], false)).ok, true, "desfazer a reprovacao e aceito");
    const devolta = await lerPedido();
    igual(
      devolta.cores.every((c) => c.reprovadaEm === null && c.reprovadaNaEtapa === ""),
      true,
      "desfazer limpou a data e a coluna das duas cores",
    );
    igual(devolta.etapaRevisao, destino.id, "desfazer a ultima reprovacao devolveu o pedido a coluna em que caiu");

    // A JUSTIFICATIVA: guardada com a reprovacao, apagada no desfazer. Sem a
    // terceira ponta, sobraria o motivo de uma reprovacao que nao existe mais —
    // e seria ele que a aba de devolucao leria como "Descricao da Avaria".
    igual(
      (await reprovarCores(nova.id, [1], true, "  furo a 12 m da ponta  ")).ok,
      true,
      "reprovar com justificativa e aceito",
    );
    igual(
      (await lerPedido()).cores[1]?.reprovadaMotivo,
      "furo a 12 m da ponta",
      "a justificativa foi gravada sem o espaco das pontas",
    );
    igual((await reprovarCores(nova.id, [1], false)).ok, true, "desfazer a cor com justificativa e aceito");
    igual((await lerPedido()).cores[1]?.reprovadaMotivo, "", "desfazer apagou tambem a justificativa");
    igual(
      (await reprovarCores(nova.id, [1], true, "x".repeat(MAXIMO_MOTIVO_REPROVACAO + 1))).ok,
      false,
      "justificativa acima do teto e recusada pela fronteira, nao cortada em silencio",
    );
    igual(
      (await lerPedido()).cores[1]?.reprovadaEm,
      null,
      "a reprovacao recusada pela justificativa nao gravou a cor pela metade",
    );

    // O LOG DO CARD. Cada movimento deixa o seu evento na mesma transacao: e
    // dele que sai o tempo na coluna, entao movimento sem evento deixaria a
    // estadia anterior correndo para sempre.
    {
      const antesDoLog = (await eventosDaRevisao(nova.id)).length;
      const outra = antes[2] ?? antes[1];
      igual((await moverPedido(nova.id, outra.id)).ok, true, "mover o pedido de teste e aceito");
      const log = await eventosDaRevisao(nova.id);
      igual(log.length, antesDoLog + 1, "mover deixou exatamente um evento");
      igual(log[log.length - 1]?.para, outra.id, "o evento guardou para que coluna o card foi");
      igual(log[log.length - 1]?.de, destino.id, "o evento guardou de que coluna o card saiu");
      // Crescente: `passagensDaRevisao` le o proximo evento para saber quando a
      // estadia acabou, e de tras para a frente contaria ao contrario.
      igual(
        log.every((e, i) => i === 0 || log[i - 1]!.quando.getTime() <= e.quando.getTime()),
        true,
        "o log vem do mais antigo para o mais novo",
      );
      // Mover para onde ja esta nao e movimento: gravaria uma estadia de zero e
      // faria o card parecer recem-chegado na coluna em que esta parado.
      igual((await moverPedido(nova.id, outra.id)).ok, true, "mover para a mesma coluna nao da erro");
      igual((await eventosDaRevisao(nova.id)).length, log.length, "mover para a mesma coluna nao gravou evento");
    }

    // A ENTRADA: move e conta na mesma transacao. Contado depois de mover, quem
    // fechasse o dialogo deixaria o card na coluna afirmando uma entrada que
    // ninguem contou.
    {
      const entrada = etapaDeEntrada(antes);
      if (entrada === null) falhas.push("o fluxo da casa ficou sem coluna de entrada");
      else {
        const quantos = (await eventosDaRevisao(nova.id)).length;
        igual(
          (await registrarEntrada(nova.id, entrada.id, { metros: 42.5, volumes: 3, rolos: 7 })).ok,
          true,
          "registrar a entrada com a contagem da doca e aceito",
        );
        const contado = await lerPedido();
        igual(contado.etapaRevisao, entrada.id, "registrar a entrada pos o card na coluna de entrada");
        igual(contado.metrosRecebidos, 42.5, "a metragem contada foi gravada");
        igual(contado.volumesRecebidos, 3, "os volumes contados foram gravados");
        igual(contado.rolosRecebidos, 7, "os rolos contados foram gravados");
        igual((await eventosDaRevisao(nova.id)).length, quantos + 1, "registrar a entrada deixou o seu evento");

        // Zero e contagem, nao ausencia: o volume chegou vazio.
        igual(
          (await registrarEntrada(nova.id, entrada.id, { metros: 0, volumes: 0, rolos: 0 })).ok,
          true,
          "contagem zerada e aceita",
        );
        igual((await lerPedido()).rolosRecebidos, 0, "zero foi gravado como zero, e nao como nulo");

        // A fronteira, que tambem e endpoint publico.
        igual(
          (await registrarEntrada(nova.id, entrada.id, { metros: -1, volumes: null, rolos: null })).ok,
          false,
          "metragem negativa e recusada",
        );
        igual(
          (await registrarEntrada(nova.id, entrada.id, { volumes: null, rolos: null })).ok,
          false,
          "contagem sem o campo de metros e recusada, e nao gravada pela metade",
        );
        igual(
          (await registrarEntrada(nova.id, "", { metros: null, volumes: null, rolos: null })).ok,
          false,
          "registrar entrada sem coluna e recusado: fora do fluxo nao e entrada",
        );
        igual(
          (await registrarEntrada(nova.id, "coluna-que-nao-existe", { metros: null, volumes: null, rolos: null })).ok,
          false,
          "coluna inventada e recusada contra o banco",
        );
        igual(
          (await registrarEntrada("pedido-que-nao-existe", entrada.id, { metros: null, volumes: null, rolos: null }))
            .ok,
          false,
          "pedido inventado e recusado",
        );
        // POR COR: o total do pedido e a soma das cores, feita no servidor, e
        // cor que nao existe no pedido nao entra na soma.
        igual(
          (
            await registrarEntrada(nova.id, entrada.id, {
              metros: 999,
              volumes: null,
              rolos: null,
              cores: [
                { posicao: 0, quantidade: 1.5 },
                { posicao: 7, quantidade: 99 },
              ],
            })
          ).ok,
          true,
          "a entrada contada por cor e aceita",
        );
        const porCor = await lerPedido();
        igual(porCor.cores[0].quantidadeRecebida, 1.5, "a contagem da cor foi gravada nela");
        igual(porCor.metrosRecebidos, 1.5, "o total do pedido e a soma das cores, e nao o numero que o navegador mandou");
        await registrarEntrada(nova.id, entrada.id, { metros: null, volumes: null, rolos: null, cores: [{ posicao: 0, quantidade: null }] });
        igual((await lerPedido()).cores[0].quantidadeRecebida, null, "a cor apagada volta a ser nao contada");
        await registrarEntrada(nova.id, entrada.id, { metros: 0, volumes: 0, rolos: 0 });

        // Devolve o pedido de teste a coluna de onde o resto do portao o espera.
        await moverPedido(nova.id, destino.id);
      }
    }

    // A fronteira: a Server Action e endpoint publico.
    igual((await reprovarCores(nova.id, [], true)).ok, false, "reprovar sem escolher cor nenhuma e recusado");
    igual((await reprovarCores(nova.id, [0], "sim")).ok, false, "reprovar exige booleano, nao texto");
    igual((await reprovarCores(nova.id, "0", true)).ok, false, "a lista de cores precisa ser lista");
    igual((await reprovarCores(nova.id, [-1], true)).ok, false, "posicao negativa e recusada");
    igual((await reprovarCores(nova.id, [1.5], true)).ok, false, "posicao quebrada e recusada");
    igual((await reprovarCores("nao-existe", [0], true)).ok, false, "reprovar em pedido inexistente e recusado");

    // A folha de compra nao pode desfazer o que o kanban gravou — e a prova
    // viva da regra que o CompraSchema e o paraBanco ja guardam no texto.
    await moverPedido(nova.id, destino.id);
    await alterarSituacao(nova.id, "cancelado");
    // Reprovada AQUI, e nao la em cima: as checagens do meio desfazem o que
    // marcam, e um teste que dependesse delas passaria a provar outra coisa
    // assim que uma fosse mexida.
    await reprovarCores(nova.id, [1], true, MOTIVO_DO_PORTAO);
    const etapaAntesDoLapis = (await lerPedido()).etapaRevisao;
    const reeditado = await editarCompra(nova.id, {
      ...COMPRA_VALIDA,
      numero: String(999_999),
      fornecedor: FORNECEDOR_DO_PORTAO,
      artigo: "Linho Misto editado",
      // As MESMAS duas cores, na mesma ordem: a reposicao e por posicao, e
      // uma folha com uma cor so nao teria onde provar que a segunda manteve
      // a reprovacao.
      cores: [
        { corFornecedor: "Cru", corAlpha: "", quantidade: "2", amostraUrl: null, amostraAlt: "" },
        { corFornecedor: "Areia", corAlpha: "", quantidade: "3", amostraUrl: null, amostraAlt: "" },
      ],
    });
    igual(reeditado.ok, true, "a edicao do pedido de teste foi aceita");
    const depoisDaEdicao = await lerPedido();
    igual(depoisDaEdicao.artigo, "Linho Misto editado", "a edicao gravou o artigo novo");
    igual(depoisDaEdicao.etapaRevisao, etapaAntesDoLapis, "gravar pelo lapis nao devolveu a revisao ao comeco");
    igual(depoisDaEdicao.canceladaEm === null, false, "gravar pelo lapis nao ressuscitou o pedido cancelado");

    // E nem o que a doca gravou NA COR. A edicao apaga e recria as linhas, e
    // os tres campos da conferencia nao viajam mais pela folha: sem repo-los
    // por posicao, corrigir o nome do artigo desmarcaria a chegada que a nota
    // registrou e apagaria a justificativa de uma reprovacao que continua de
    // pe. Antes de 18/12/2026 o `chegou` se salvava por viajar no formulario
    // — que era tambem o que deixava forja-lo.
    igual(depoisDaEdicao.cores[0]?.chegou, true, "gravar pelo lapis desmarcou a chegada que a nota fiscal gravou");
    igual(depoisDaEdicao.cores[1]?.chegou, false, "gravar pelo lapis marcou como chegada uma cor que nao chegou");
    igual(
      depoisDaEdicao.cores[1]?.reprovadaEm !== null,
      true,
      "gravar pelo lapis desfez a reprovacao da cor",
    );
    igual(
      depoisDaEdicao.cores[1]?.reprovadaMotivo,
      MOTIVO_DO_PORTAO,
      "gravar pelo lapis apagou a justificativa da reprovacao",
    );
  }

  // --- criar coluna e definir a etapa final ---
  const criada = await criarEtapaRevisao({ rotulo: COLUNA_DO_PORTAO, setor: "corte" });
  igual(criada.ok, true, "criar coluna com rotulo e setor validos e aceito");
  if (criada.ok) {
    const comNova = await listarEtapasRevisao();
    const fluxoNovo = fluxoDaRevisao(comNova);
    const fluxoAntes = fluxoDaRevisao(antes);
    igual(comNova.length, antes.length + 1, "a coluna nova entrou no fluxo");
    // Antes da ultima: a ultima encerra a revisao, e coluna nova no fim
    // mudaria o fim do fluxo sem ninguem pedir.
    igual(
      fluxoNovo[fluxoNovo.length - 1].rotulo,
      fluxoAntes[fluxoAntes.length - 1].rotulo,
      "a coluna nova entrou ANTES da ultima, que continua encerrando a revisao",
    );
    igual(fluxoNovo[fluxoNovo.length - 2].rotulo, COLUNA_DO_PORTAO, "a coluna nova ficou na penultima posicao do fluxo");
    igual(comNova[comNova.length - 1].devolucao, true, "a Devolucao continua depois do fluxo");
    igual(
      comNova.map((e) => e.posicao),
      comNova.map((_, i) => i),
      "as posicoes foram renumeradas sem buraco",
    );
    igual(ehEtapaFinalDaRevisao(comNova, criada.id), false, "a coluna recem-criada nao e a etapa final");

    const repetida = await criarEtapaRevisao({ rotulo: COLUNA_DO_PORTAO, setor: "corte" });
    igual(repetida.ok, false, "duas colunas de mesmo nome sao recusadas");
    if (!repetida.ok && !repetida.erros[0].toLowerCase().includes("já existe")) {
      falhas.push(`a recusa do nome repetido nao explica o que houve: ${repetida.erros[0]}`);
    }
    igual((await criarEtapaRevisao({ rotulo: "Tingir", setor: "tinturaria" })).ok, false, "setor de fora e recusado");
    igual((await criarEtapaRevisao({ rotulo: "   ", setor: "corte" })).ok, false, "coluna sem rotulo e recusada");

    // Definir a etapa final move a coluna para o fim. E so isso: nao ha marca
    // num campo a parte que pudesse discordar da posicao.
    igual((await definirEtapaFinal(criada.id)).ok, true, "definir a etapa final e aceito");
    const comFinal = await listarEtapasRevisao();
    const fluxoFinal = fluxoDaRevisao(comFinal);
    igual(fluxoFinal[fluxoFinal.length - 1].rotulo, COLUNA_DO_PORTAO, "a coluna escolhida foi para o fim do fluxo");
    igual(comFinal[comFinal.length - 1].devolucao, true, "a Devolucao continua depois do fluxo novo");
    const daDevolucao = etapaDeDevolucao(comFinal);
    if (daDevolucao !== null) {
      igual((await definirEtapaFinal(daDevolucao.id)).ok, false, "a Devolucao nao vira etapa final");
    }
    igual(ehEtapaFinalDaRevisao(comFinal, criada.id), true, "e agora ela encerra a revisao");
    igual(
      comFinal.map((e) => e.posicao),
      comFinal.map((_, i) => i),
      "o fluxo continua sem buraco depois de trocar a etapa final",
    );
    igual(comFinal.length, antes.length + 1, "trocar a etapa final nao criou nem perdeu coluna");
    igual((await definirEtapaFinal("coluna-que-nao-existe")).ok, false, "etapa final de coluna inexistente e recusada");
  }

  await limpar();

  // O fluxo da casa voltou exatamente ao que era: coluna de teste no kanban
  // reordena a revisao de TODOS os pedidos.
  const depois = await listarEtapasRevisao();
  igual(depois.map((e) => e.rotulo), ordemOriginal, "o portao devolveu o fluxo da casa a ordem original");
  igual(depois.map((e) => e.posicao), depois.map((_, i) => i), "o fluxo ficou sem buraco de posicao");
  if ((await prisma.compra.count({ where: { numero: 999_999 } })) !== 0) {
    falhas.push("o portao deixou o pedido de teste no banco");
  }

  // O vermelho cheio e so do atraso (critica de 22/12/2026): a pilula de
  // atraso usa o token `atrasado`, e nenhum outro estado do pedido veste
  // vermelho — `error` e `coral` se liam como o mesmo atraso na lista.
  // Excecao decidida em 23/12/2026: o Cancelado e vermelho como no Registro
  // de Compras. Ele so aparece no Historico, nunca ao lado do atraso.
  for (const st of STATUS) {
    const vermelho = /\b(bg|text)-(atrasado|error|coral)\b/.test(`${st.pilula} ${st.ponto}`);
    if (st.id === "atrasado" && !/bg-atrasado-container/.test(st.pilula)) {
      falhas.push("a pilula de atraso saiu do token atrasado");
    } else if (st.id === "cancelado") {
      if (st.pilula !== "bg-error-container text-on-error-container" || st.ponto !== "bg-error") {
        falhas.push("o Cancelado do Historico precisa do mesmo vermelho do Registro de Compras");
      }
    } else if (st.id !== "atrasado" && vermelho) {
      falhas.push(`o estado ${st.id} veste vermelho: o vermelho cheio e so do atraso`);
    }
  }

  if (falhas.length) {
    await limpar().catch(() => {});
    console.error(`estoque: ${falhas.length} falha(s)`);
    for (const f of falhas) console.error(`  - ${f}`);
    process.exit(1);
  }
  console.log(
    `estoque: os ${STATUS.length} estados do pedido saem por precedencia (cancelado ganha do atraso e do recebido, recebido ganha do atraso) com o atraso contado por dia — previsao de hoje ainda chega hoje —, pedido sem cor nao se declara recebido, os indicadores contam todo estado mesmo zerado e deixam cancelado fora do que se espera; os ${SETORES.length} setores tem chave, nome e cor unicos e todos na paleta da casa, e setor ou estado desconhecido cai no primeiro em vez de estourar; a ultima coluna encerra a revisao, pedido fora do fluxo nao e pousado na primeira, coluna com setor de fora e recusada, as 9 colunas padrao nascem na propria migracao em posicao 0-8 sem buraco e a ultima vira a Devolucao do Financeiro, fora do fluxo, que so a reprovacao alcanca; o detalhe da coluna de status conta o atraso em dias de calendario (singular no primeiro) e nunca repete o nome que a pilula ao lado ja escreve; os dois campos do estoque ficam fora do CompraSchema e do paraBanco, e dentro do daBase; e contra o banco: o pedido nasce fora do fluxo e ativo, anda para a coluna e volta para fora dela, recusa coluna e pedido inexistentes e destino nulo, chega na etapa final sem conferir cor nenhuma nem virar recebido, cancela e reativa guardando a data sem sair da coluna, reprova COR guardando em que coluna o rolo caiu e sem apagar a linha (a reprovada sai da contagem em vez de contar como nao-chegada, com todas caidas o pedido inteiro vira reprovado, e desfazer limpa as TRES pontas, justificativa incluida, e acima de ${MAXIMO_MOTIVO_REPROVACAO} caracteres a reprovacao e recusada em vez de cortada; lista vazia, posicao quebrada ou negativa e pedido inventado recusados), e GRAVADO PELO LAPIS da folha de compra nao perde a revisao nem ressuscita cancelado; a coluna de entrada sai da menor posicao e nao do rotulo, mover grava um evento por movimento (e nenhum ao mover para a mesma coluna), a estadia em cada coluna sai do log e acaba no proximo evento (volta para coluna ja visitada e outra estadia, duracao negativa presa em zero) com a duracao em um degrau so, registrar entrada move e conta na mesma transacao guardando zero como zero e nulo como "ainda nao contaram" (metragem negativa, campo faltando, coluna vazia, coluna e pedido inventados recusados), e a lista recebe pelo MESMO dialogo da nota do Registro de Compras; a coluna nova entra antes da ultima com as posicoes renumeradas, nome repetido e setor de fora sao recusados, definir a etapa final move a coluna para o fim sem buraco — e o fluxo da casa volta a ordem original, sem residuo; o card da conferencia diz a quantidade RECEBIDA e marca a falta com o numero em vermelho e a nota Divergência ao lado, e a palavra "recebidos"/"pedidos" fica para o numero nao mentir contagem que nao houve; o status da compra (espera, negociacao, aprovado, cancelado) mora na coluna Status do Registro de Compras, cobrado pela CHAMADA, com o banco travando cancelado e data juntos e o pedido da doca sem voltar a negociar; so o Aprovado entra no Controle de Entrada e o Cancelado vai ao Historico; e os indicadores seguem o fluxo (a caminho, a receber, recebido, atrasado, reprovado, multilancamentos), sem a pilula de cancelado no filtro de Pedidos.`,
  );
  process.exit(0);
}

main().catch(async (erro) => {
  await limpar().catch(() => {});
  for (const f of falhas) console.error(`  - ${f}`);
  console.error("estoque: erro inesperado", erro);
  process.exit(1);
});
