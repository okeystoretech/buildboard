/**
 * Carga de demonstracao: enche o sistema inteiro com dado plausivel, para ver
 * com volume de verdade o que so aparece em volume — a paginacao de 15 cards,
 * a largura no celular, a Ficha Tecnica com peca cheia — e para mostrar cada
 * funcionalidade com a tela ocupada em vez de vazia.
 *
 * Fora do prisma/seed.ts de proposito: a CI e a base de quem usa nao devem
 * nascer com pedido inventado dentro. Roda a mao:
 *
 *   npm run db:carga            cria tudo
 *   npm run db:carga -- limpar  apaga tudo o que ela criou
 *
 * Em producao, pelo console do Easypanel, com o DATABASE_URL do painel.
 *
 * TUDO passa pelas funcoes da casa (criarCompra, criarOrdem, salvarDevolucao,
 * ...) e nao por prisma.create cru: assim a carga atravessa as mesmas
 * validacoes que a tela, e um dado que a carga grava e um dado que o
 * formulario aceitaria. Carga que escreve direto no banco mente sobre o que o
 * sistema aceita.
 *
 * O `limpar` so apaga o que esta marcado como desta carga: a pasta de fichas,
 * os pedidos da colecao abaixo, as ordens das fichas dela, as tags e os
 * fornecedores desta lista que ficarem sem pedido nenhum. Pedido, ficha ou
 * fornecedor que alguem lancou de verdade NAO e tocado, nem que tenha nome
 * parecido.
 *
 * Ano 2027 para nao gastar numero do pool de 2026, que e o ano de trabalho.
 */
import { readFileSync } from "node:fs";
import { CALCADORES, FICHA_EXEMPLO, GABARITOS, type FichaTecnica } from "@/lib/ficha";
import { gravarFicha } from "@/lib/ficha-db";
import { salvarCroqui } from "@/lib/croqui-arquivo";
import { totalDePaginas } from "@/lib/busca";
import { anexarNota, criarCompra, proximoNumero } from "@/lib/compras-db";
import {
  alterarSituacao,
  listarEtapasRevisao,
  moverPedido,
  registrarEntrada,
  reprovarCores,
} from "@/lib/estoque-db";
import { salvarDevolucao } from "@/lib/devolucao-db";
import {
  criarOrdem,
  criarTag,
  editarOrdem,
  garantirQuadroPadrao,
  gravarComentario,
  listarEtapas,
  listarTags,
  moverOrdem,
  quadroPadrao,
} from "@/lib/ordens-db";
import { criarUsuario } from "@/lib/usuarios-db";
import { prisma } from "@/lib/db";

const PASTA = { marca: "OKEY", ano: 2027, nome: "Alto Verão 2027" } as const;

// A segunda marca tem pasta propria porque pasta e (marca, ano, nome): sem
// ela, a ficha da Lov Club cairia na pasta da Okey e sairia com a faixa da
// marca errada na folha. Duas pastas tambem poem a tela inicial para
// funcionar com mais de um card, que e como a casa usa.
const PASTA_LOV = { marca: "LOV CLUB", ano: 2027, nome: "Alto Verão 2027" } as const;

/**
 * Pastas que o `limpar` varre. As duas primeiras sao as que o `criar` usa; as
 * outras sao nomes que esta carga ja usou em versoes anteriores e que
 * continuam no banco de quem rodou antes. Tirar o nome velho daqui deixaria a
 * pasta antiga orfa, sem comando nenhum que a apague.
 */
const PASTAS_DA_CARGA = [
  PASTA,
  PASTA_LOV,
  { marca: "OKEY", ano: 2027, nome: "Carga de teste" },
] as const;

/** A marca que liga o pedido a esta carga. E o campo "Coleção" da folha. */
const COLECAO = "Alto Verão 2027";

/**
 * As pecas vem das fichas tecnicas da casa, nao de nomes inventados:
 * referencia, descricao, colecao e croqui saidos das planilhas por
 * scripts/croquis/planilha-para-croqui.py, que gravou a pasta croquis/ ao
 * lado deste arquivo.
 *
 * Dado de verdade na vitrine mostra o sistema como a casa o usa. Nome
 * inventado mostra o sistema como ele foi programado — e esconde justamente
 * o que a QA precisa ver, como descricao comprida que quebra o card e croqui
 * de proporcao estranha.
 */
type PecaDaPlanilha = {
  readonly referencia: string;
  readonly marca: string;
  readonly descricao: string | null;
  readonly colecao: string | null;
  readonly arquivo: string;
};

const CROQUIS = new URL("croquis/", import.meta.url);
const PECAS: readonly PecaDaPlanilha[] = JSON.parse(
  readFileSync(new URL("fichas.json", CROQUIS), "utf8"),
);

// Tres tecidos, todos os calcadores e gabaritos, aviamentos em dobro: e a peca
// mais cheia que a ficha aceita, e e nela que a Ficha Tecnica estoura primeiro.
function cheia(f: FichaTecnica): FichaTecnica {
  return {
    ...f,
    tecidos: [...f.tecidos, { nome: "Forro Bemberg", composicao: "100% Viscose", larguraM: 1.4, consumoM: 1.1 }],
    aviamentos: [...f.aviamentos, ...f.aviamentos.map((a) => ({ ...a, codigo: `${a.codigo}B` }))],
    calcadores: [...CALCADORES],
    gabaritos: [...GABARITOS],
  };
}

/** Um dia relativo a hoje, as 12h — nunca meia-noite, que muda de dia por fuso. */
function dia(n: number): Date {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + n);
  return d;
}

/** O dia da entrega da OP: meia-noite UTC, a convencao que ordens.ts exige. */
function diaDaEntrega(n: number): Date {
  const d = dia(n);
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
}

function paragrafos(...linhas: readonly string[]) {
  return {
    type: "doc",
    content: linhas.map((t) => ({ type: "paragraph", content: [{ type: "text", text: t }] })),
  };
}

function erro(onde: string, r: { ok: false; erros: string[] } | { ok: true }): never | void {
  if (!r.ok) throw new Error(`${onde}: ${r.erros.join("; ")}`);
}

// ---------------------------------------------------------------- fichas

async function pastasDaCarga(): Promise<Map<string, string>> {
  const pastas = new Map<string, string>();
  for (const chave of [PASTA, PASTA_LOV]) {
    const p = await prisma.pasta.upsert({ where: { marca_ano_nome: chave }, create: { ...chave }, update: {} });
    pastas.set(chave.marca, p.id);
  }
  return pastas;
}

async function criarFichas(pastas: Map<string, string>): Promise<string[]> {
  const referencias: string[] = [];

  for (const [i, peca] of PECAS.entries()) {
    const pastaId = pastas.get(peca.marca);
    if (pastaId === undefined) throw new Error(`${peca.referencia}: a carga nao tem pasta da marca "${peca.marca}".`);

    // A planilha as vezes vem com o rotulo e a celula ao lado em branco; a
    // referencia, que vem do nome do arquivo, sempre da nome a peca.
    const descricao = peca.descricao ?? `Peça ${peca.referencia}`;

    // Pelo mesmo caminho do upload da tela: o sharp gira pelo EXIF, corta no
    // lado maximo, converte para webp e nomeia pelo sha256 do conteudo. Duas
    // fichas com o mesmo croqui viram um arquivo so no cofre.
    const { url } = await salvarCroqui(readFileSync(new URL(peca.arquivo, CROQUIS)));

    // Uma a cada quatro sai cheia: o resto fica com o peso da peca da planilha.
    const base: FichaTecnica = {
      ...FICHA_EXEMPLO,
      marca: peca.marca,
      // A pasta sai da colecao: com a da planilha estas fichas se misturariam as
      // de verdade, e o `limpar`, que apaga por pasta, levaria as duas.
      colecao: PASTA.nome,
      referencia: peca.referencia,
      descricao,
      croqui: { url, alt: `Croqui de ${descricao}` },
    };
    const r = await gravarFicha(i % 4 === 3 ? cheia(base) : base, null, pastaId);
    if (!r.ok) throw new Error(`${peca.referencia}: ${r.erros.join("; ")}`);
    referencias.push(peca.referencia);
    console.log(`carga: ficha ${peca.referencia} — ${descricao}${i % 4 === 3 ? " (cheia)" : ""}`);
  }

  // A carga so serve se a paginacao de verdade quebrar em mais de uma pagina.
  // Conta so a pasta da Okey: e a que recebe quase toda a planilha, e a da
  // Lov Club tem as duas fichas que a casa fez para a marca.
  const total = await prisma.ficha.count({
    where: { pasta: { marca: PASTA.marca, ano: PASTA.ano, nome: PASTA.nome } },
  });
  const paginas = totalDePaginas(total);
  if (paginas < 2) throw new Error(`${total} fichas dao ${paginas} pagina: a paginacao continua sem ser exercitada.`);
  console.log(`carga: ${total} fichas em "${PASTA.marca} / ${PASTA.nome}", ${paginas} paginas de card.\n`);
  return referencias;
}

// --------------------------------------------------------------- compras

/**
 * Os pedidos. Variados de proposito, porque cada indicador da tela de estoque
 * so aparece se houver pedido no estado dele: um sem nota fiscal, um sem
 * previsao de chegada, um atrasado, um com varias cores (o indicador de
 * multilancamentos conta esses) e um de aviamento, que nao guarda fio nem
 * gramatura.
 *
 * Numero e dinheiro vao como TEXTO porque o CompraSchema parte de z.string():
 * e o que o <input> devolve, e a virgula de pt-BR vira numero no mesmo parser
 * que a tela usa.
 */
const PEDIDOS = [
  {
    artigo: "Viscose Lisa 30/1", tipo: "tecido", fornecedor: "Döhler",
    valor: "18,90", composicoes: ["100% Viscose"], gramaturas: ["130 g/m²"],
    freteModo: "CIF", freteValor: "320,00", prazo: "30 dias",
    formaPagamento: "Boleto", condicoesPagamento: "28/56/84 dias",
    chegadaEm: dia(-6), notaFiscal: "000.123.456",
    cores: [
      { corFornecedor: "Off White", corAlpha: "Cru", quantidade: "420,5" },
      { corFornecedor: "Preto Ônix", corAlpha: "Preto", quantidade: "380" },
      { corFornecedor: "Verde Musgo", corAlpha: "Verde", quantidade: "260,75" },
    ],
  },
  {
    artigo: "Linho Misto Premium", tipo: "tecido", fornecedor: "Santista",
    valor: "42,00", composicoes: ["55% Linho", "45% Viscose"], gramaturas: ["190 g/m²"],
    freteModo: "FOB", freteValor: "540,00", prazo: "45 dias",
    formaPagamento: "Depósito", condicoesPagamento: "50% na compra, 50% na entrega",
    chegadaEm: dia(4), notaFiscal: "000.123.902",
    cores: [
      { corFornecedor: "Areia", corAlpha: "Bege", quantidade: "310" },
      { corFornecedor: "Terracota", corAlpha: "Laranja", quantidade: "190,25" },
    ],
  },
  {
    // Sem nota fiscal: e o indicador "Sem nota fiscal" do painel.
    artigo: "Malha Canelada 2x1", tipo: "tecido", fornecedor: "Cedro Têxtil",
    valor: "26,40", composicoes: ["96% Algodão", "4% Elastano"], gramaturas: ["220 g/m²"],
    freteModo: "CIF", freteValor: "180,00", prazo: "20 dias",
    formaPagamento: "Pix", condicoesPagamento: "À vista",
    chegadaEm: dia(11), notaFiscal: "",
    cores: [{ corFornecedor: "Rosa Chá", corAlpha: "Rosa", quantidade: "240" }],
  },
  {
    // Sem previsao: nao e "chega a qualquer momento", e "ninguem combinou".
    artigo: "Tricoline Fio Tinto", tipo: "tecido", fornecedor: "Tecelagem Panamericana",
    valor: "22,10", composicoes: ["100% Algodão"], gramaturas: ["115 g/m²"],
    freteModo: "", freteValor: "", prazo: "",
    formaPagamento: "", condicoesPagamento: "",
    chegadaEm: null, notaFiscal: "000.124.117",
    cores: [
      { corFornecedor: "Xadrez Vichy Azul", corAlpha: "Azul", quantidade: "150" },
      { corFornecedor: "Listrado Fino", corAlpha: "Branco", quantidade: "150" },
    ],
  },
  {
    // Atrasado: previsao no passado e nada conferido.
    artigo: "Crepe Alfaiataria", tipo: "tecido", fornecedor: "Vicunha",
    valor: "34,80", composicoes: ["63% Poliéster", "33% Viscose", "4% Elastano"], gramaturas: ["240 g/m²"],
    freteModo: "FOB", freteValor: "410,00", prazo: "35 dias",
    formaPagamento: "Boleto", condicoesPagamento: "30/60 dias",
    chegadaEm: dia(-14), notaFiscal: "000.123.774",
    cores: [
      { corFornecedor: "Marinho", corAlpha: "Azul", quantidade: "500" },
      { corFornecedor: "Grafite", corAlpha: "Cinza", quantidade: "450" },
      { corFornecedor: "Vinho", corAlpha: "Bordô", quantidade: "220" },
      { corFornecedor: "Caramelo", corAlpha: "Marrom", quantidade: "180" },
    ],
  },
  {
    // Aviamento: a folha esconde fio e gramatura, e a quantidade e em peca.
    artigo: "Zíper Invisível 50cm", tipo: "aviamento", fornecedor: "Coats Corrente",
    valor: "1,85", composicoes: [], gramaturas: [],
    freteModo: "CIF", freteValor: "90,00", prazo: "15 dias",
    formaPagamento: "Pix", condicoesPagamento: "À vista",
    chegadaEm: dia(2), notaFiscal: "000.124.233",
    cores: [
      { corFornecedor: "Preto", corAlpha: "Preto", quantidade: "2000" },
      { corFornecedor: "Branco", corAlpha: "Branco", quantidade: "1500" },
    ],
  },
  {
    artigo: "Botão Poliéster 4 Furos 18L", tipo: "aviamento", fornecedor: "Pavan Botões",
    valor: "0,42", composicoes: [], gramaturas: [],
    freteModo: "CIF", freteValor: "60,00", prazo: "10 dias",
    formaPagamento: "Boleto", condicoesPagamento: "28 dias",
    chegadaEm: dia(-2), notaFiscal: "000.124.301",
    cores: [{ corFornecedor: "Madrepérola", corAlpha: "Branco", quantidade: "5000" }],
  },
  {
    // Este a carga cancela depois: a pilula "Cancelado" do filtro precisa de um.
    artigo: "Sarja Stretch", tipo: "tecido", fornecedor: "Canatiba",
    valor: "29,50", composicoes: ["98% Algodão", "2% Elastano"], gramaturas: ["280 g/m²"],
    freteModo: "FOB", freteValor: "300,00", prazo: "40 dias",
    formaPagamento: "Boleto", condicoesPagamento: "30/60/90 dias",
    chegadaEm: dia(20), notaFiscal: "",
    cores: [{ corFornecedor: "Índigo Escuro", corAlpha: "Azul", quantidade: "600" }],
  },
] as const;

const FORNECEDORES = PEDIDOS.map((p) => p.fornecedor);

async function criarCompras(): Promise<string[]> {
  const ids: string[] = [];
  let numero = await proximoNumero();

  for (const p of PEDIDOS) {
    const r = await criarCompra({
      ...p,
      numero: String(numero),
      colecao: COLECAO,
      codigoSistema: "",
      pedidoAlpha: "",
      cores: p.cores.map((c) => ({ ...c })),
    });
    if (!r.ok) throw new Error(`pedido ${numero}: ${r.erros.join("; ")}`);
    // Pedido novo nasce em espera; a carga os aprova para chegarem a doca.
    const aprovado = await alterarSituacao(r.id, "aprovado");
    if (!aprovado.ok) throw new Error(`pedido ${numero}: ${aprovado.erros.join("; ")}`);
    ids.push(r.id);
    console.log(`carga: pedido ${numero} — ${p.artigo} (${p.cores.length} cor/cores)`);
    numero += 1;
  }
  console.log(`carga: ${ids.length} pedidos e ${new Set(FORNECEDORES).size} fornecedores.\n`);
  return ids;
}

// --------------------------------------------------------------- estoque

/**
 * Poe os pedidos no fluxo de revisao. As colunas NAO sao criadas aqui: as nove
 * do fluxo da casa nascem na propria migration, e cria-las de novo daria
 * coluna repetida em quem ja tem as suas.
 */
async function encaminharNoEstoque(ids: readonly string[]) {
  const etapas = await listarEtapasRevisao();
  if (etapas.length === 0) throw new Error("o fluxo de revisao esta sem coluna nenhuma.");
  const entrada = etapas[0];

  // 1. Entrou pelo almoxarifado com a contagem feita. Aqui a metragem e numero
  //    de verdade: o EntradaContadaSchema pede number, ao contrario do pedido.
  erro("entrada do pedido 1", await registrarEntrada(ids[0], entrada.id, { metros: 1055.5, volumes: 12, rolos: 12 }));

  // 2. Dois ja adiantados no fluxo, para o kanban nao ficar todo na primeira.
  if (etapas.length > 3) erro("mover pedido 2", await moverPedido(ids[1], etapas[3].id));
  if (etapas.length > 6) erro("mover pedido 5", await moverPedido(ids[4], etapas[6].id));

  // 3. Uma cor reprovada COM motivo: e o motivo que a aba Devolucao mostra na
  //    coluna "Descrição da avaria". Sem ele a coluna nasce com um traco.
  erro(
    "reprovar cor do pedido 1",
    await reprovarCores(ids[0], [2], true, "Rolo com furo em toda a ourela e diferença de tom entre as pontas."),
  );
  if (etapas.length > 6) {
    erro("mover pedido 5 antes de reprovar", await moverPedido(ids[4], etapas[6].id));
    erro(
      "reprovar cor do pedido 5",
      await reprovarCores(ids[4], [1, 3], true, "Mancha de óleo da máquina em três rolos e largura 4 cm abaixo do pedido."),
    );
  }

  // 4. Um pedido inteiro conferido na doca, para o indicador "Recebido" nao
  //    ficar em zero. Quem marca a chegada da cor e o dialogo da nota fiscal,
  //    nao a folha do pedido — por isso anexarNota e nao editarCompra.
  erro("nota do pedido 3", await anexarNota(ids[2], { notaFiscal: "000.124.455", notaFiscalUrl: "", chegaram: [0] }));

  // 5. Um pedido com a UNICA cor reprovada: com todas caidas o pedido inteiro
  //    vira "Reprovado", que e o indicador seguinte. Entra numa coluna antes,
  //    porque a reprovacao guarda em que coluna o rolo caiu.
  if (etapas.length > 7) {
    erro("mover pedido 7", await moverPedido(ids[6], etapas[7].id));
    erro(
      "reprovar o pedido 7 inteiro",
      await reprovarCores(ids[6], [0], true, "Furo do botão fora de centro em toda a remessa; a casa recusou o lote inteiro."),
    );
  }

  // 6. Um cancelado, para o Historico do Controle de Entrada ter o que mostrar.
  erro("cancelar o ultimo pedido", await alterarSituacao(ids[ids.length - 1], "cancelado"));

  console.log(
    "carga: fluxo de revisao — 1 entrada contada, 3 pedidos adiantados, 1 recebido, 4 cores reprovadas (1 pedido inteiro), 1 cancelado.\n",
  );
}

// ------------------------------------------------------------- devolucao

/**
 * A papelada das cores reprovadas, uma em cada estado. O "finalizado" cobra
 * nota, as duas datas, metragem e preco — e de proposito: devolucao dada por
 * encerrada sem papel e o que a aba existe para nao deixar acontecer.
 */
async function criarDevolucoes(ids: readonly string[]) {
  const reprovadas = await prisma.corDaCompra.findMany({
    where: { compraId: { in: [...ids] }, reprovadaEm: { not: null } },
    select: { compraId: true, posicao: true },
    orderBy: [{ compraId: "asc" }, { posicao: "asc" }],
  });
  if (reprovadas.length === 0) throw new Error("nenhuma cor reprovada para devolver.");

  const estados = [
    { status: "finalizado", notaFiscal: "DEV-000.981", devolvidaEm: dia(-9), pagoEm: dia(-2), codigoOperacional: "52", rolosAvariados: "3", metros: "86,5", valorUnitario: "18,90", representante: "Juliana Prado" },
    { status: "andamento", notaFiscal: "DEV-001.004", devolvidaEm: dia(-3), pagoEm: null, codigoOperacional: "51", rolosAvariados: "2", metros: "54", valorUnitario: "34,80", representante: "Carlos Menezes" },
    { status: "pendente", notaFiscal: "", devolvidaEm: null, pagoEm: null, codigoOperacional: "", rolosAvariados: "1", metros: "27,25", valorUnitario: "34,80", representante: "" },
  ] as const;

  for (const [i, cor] of reprovadas.entries()) {
    const e = estados[Math.min(i, estados.length - 1)];
    erro(`devolucao ${i + 1}`, await salvarDevolucao({ compraId: cor.compraId, posicao: cor.posicao, ...e }));
    console.log(`carga: devolucao da cor ${cor.posicao} — ${e.status}`);
  }
  console.log(`carga: ${reprovadas.length} devolucoes.\n`);
}

// ---------------------------------------------------------------- ordens

const TAGS = [
  { nome: "Urgente", cor: "coral" },
  { nome: "Piloto aprovado", cor: "verde" },
  { nome: "Aguarda tecido", cor: "ambar" },
  { nome: "Reposição", cor: "azul" },
] as const;

async function criarOrdens(referencias: readonly string[]) {
  await garantirQuadroPadrao();
  const quadro = await quadroPadrao();
  if (quadro === null) throw new Error("o banco ficou sem quadro depois de garantir o padrao.");
  const etapas = await listarEtapas(quadro.id);
  if (etapas.length === 0) throw new Error(`o quadro "${quadro.nome}" esta sem coluna nenhuma.`);

  const existentes = (await listarTags()).map((t) => t.nome.toLocaleLowerCase("pt-BR"));
  for (const t of TAGS) {
    if (existentes.includes(t.nome.toLocaleLowerCase("pt-BR"))) continue;
    erro(`tag "${t.nome}"`, await criarTag({ ...t }));
  }

  const oficinas = ["Oficina Dona Ivone", "Facção Boa Costura", "Oficina São Jorge", "Facção Ramos", ""] as const;
  const criadas: { numero: string; dados: Record<string, unknown> }[] = [];

  // Uma ordem a cada duas fichas, espalhadas pelas colunas: quadro com tudo na
  // primeira coluna nao mostra o kanban, mostra uma lista.
  for (let i = 0; i < referencias.length; i += 2) {
    const etapa = etapas[Math.floor((i / 2) % etapas.length)];
    const dados = {
      referencia: referencias[i],
      etapa: etapa.id,
      pecas: 60 + ((i * 37) % 540),
      oficina: oficinas[(i / 2) % oficinas.length],
      conteudo: paragrafos(
        `Lote da referência ${referencias[i]}.`,
        i % 4 === 0 ? "Conferir a gradação antes de cortar: a peça repetiu o molde da coleção passada." : "Piloto conferido na 2ª triagem.",
      ),
      entregaEm: i % 3 === 0 ? null : diaDaEntrega(7 + i),
    };
    // A ficha ja abriu o proprio lote na porta de entrada: preenche esse, em
    // vez de dar a ela um segundo. Sem porta no sistema ela nasceu sem lote, e
    // ai sim a carga cria um.
    const aberto = await prisma.ordemProducao.findFirst({ where: { referencia: referencias[i] }, select: { numero: true } });
    if (aberto !== null) {
      erro(`preencher o lote da ficha ${referencias[i]}`, await editarOrdem(aberto.numero, dados));
      erro(`levar o lote da ficha ${referencias[i]}`, await moverOrdem(aberto.numero, etapa.id));
      criadas.push({ numero: aberto.numero, dados });
      continue;
    }
    const r = await criarOrdem(dados);
    if (!r.ok) throw new Error(`ordem da ficha ${referencias[i]}: ${r.erros.join("; ")}`);
    criadas.push({ numero: r.numero, dados });
  }
  const numeros = criadas.map((o) => o.numero);

  // Etiquetar metade dos lotes. Tag que existe e nao esta em card nenhum so
  // aparece na barra de filtro, e o filtro sozinho nao mostra para que ela
  // serve. O editarOrdem descarta `referencia` e `etapa`, que ele nao edita de
  // proposito — por isso da para mandar os mesmos dados de volta.
  const etiquetas = await listarTags();
  for (const [i, o] of criadas.entries()) {
    if (i % 2 !== 0 || etiquetas.length === 0) continue;
    const escolhidas = [etiquetas[i % etiquetas.length].id];
    if (i % 4 === 0 && etiquetas.length > 1) escolhidas.push(etiquetas[(i + 1) % etiquetas.length].id);
    erro(`etiquetar a ordem ${o.numero}`, await editarOrdem(o.numero, { ...o.dados, tags: escolhidas }));
  }

  // Movimentar algumas: sem movimento o historico nasce vazio e a estadia em
  // cada coluna — que sai do log, nao de coluna no banco — nao tem o que somar.
  for (const [i, numero] of numeros.entries()) {
    if (i % 3 !== 0 || etapas.length < 3) continue;
    erro(`mover a ordem ${numero}`, await moverOrdem(numero, etapas[(i + 2) % etapas.length].id));
  }

  for (const [i, numero] of numeros.entries()) {
    if (i % 2 !== 0) continue;
    erro(
      `comentario na ordem ${numero}`,
      await gravarComentario(numero, i % 4 === 0 ? "Oficina avisou que o tecido chegou com 3 cm a menos de largura." : "Entrega combinada com a oficina para sexta.", null),
    );
  }

  console.log(`carga: ${numeros.length} ordens no quadro "${quadro.nome}", ${TAGS.length} tags, com movimento e recado.\n`);
}

// -------------------------------------------------------------- usuarios

/**
 * As contas de demonstracao. A SENHA NAO E ESCOLHIDA AQUI: quem a sorteia e o
 * criarUsuario, do mesmo jeito que na tela de Configuracoes, e ela nasce com
 * `precisaTrocarSenha` — serve uma vez e a pessoa troca ao entrar.
 *
 * A senha sorteada sai NO CONSOLE, uma vez, como a tela tambem a mostra uma
 * vez. Em producao isso quer dizer que ela fica no log do console do
 * Easypanel: anote e feche. Se preferir que nao fique em log nenhum, pule esta
 * parte e crie as contas por Configuracoes > Usuarios.
 */
const USUARIOS = [
  { nome: "Marina", sobrenome: "Alves", perfil: "admin", ferramentas: [], abasFicha: [] },
  { nome: "Rafael", sobrenome: "Souza", perfil: "user", ferramentas: [], abasFicha: [] },
] as const;

async function criarUsuarios() {
  for (const u of USUARIOS) {
    const r = await criarUsuario({ ...u, ferramentas: [...u.ferramentas], abasFicha: [...u.abasFicha] });
    if (!r.ok) {
      console.log(`carga: usuario ${u.nome} ${u.sobrenome} nao criado — ${r.erros.join("; ")}`);
      continue;
    }
    console.log(`carga: usuario ${r.usuario} — senha desta vez: ${r.senha} (troca no primeiro acesso)`);
  }
  console.log("");
}

// ------------------------------------------------------------------ vida

async function criar() {
  const pastas = await pastasDaCarga();
  const referencias = await criarFichas(pastas);
  const pedidos = await criarCompras();
  await encaminharNoEstoque(pedidos);
  await criarDevolucoes(pedidos);
  await criarOrdens(referencias);
  await criarUsuarios();
  console.log(`carga: pronta. Para desfazer: npm run db:carga -- limpar`);
}

async function limpar() {
  // Ordem inversa da criacao, e cada passo so apaga o que esta marcado como
  // desta carga.
  for (const chave of PASTAS_DA_CARGA) {
    const pasta = await prisma.pasta.findUnique({ where: { marca_ano_nome: chave } });
    if (pasta === null) continue;

    const fichas = await prisma.ficha.findMany({ where: { pastaId: pasta.id }, select: { referencia: true } });
    const referencias = fichas.map((f) => f.referencia);

    // As ordens primeiro: elas apontam para a referencia da ficha.
    if (referencias.length > 0) {
      const { count } = await prisma.ordemProducao.deleteMany({ where: { referencia: { in: referencias } } });
      if (count > 0) console.log(`limpar: ${count} ordens das fichas de "${pasta.nome}".`);
    }

    // As fichas antes da pasta: a pasta e Restrict e nao Cascade, justamente
    // para que apagar pasta nunca leve peca embora sem alguem pedir.
    const { count } = await prisma.ficha.deleteMany({ where: { pastaId: pasta.id } });
    await prisma.pasta.delete({ where: { id: pasta.id } });
    console.log(`limpar: ${count} fichas e a pasta "${pasta.nome}".`);
  }

  // Os pedidos levam cores, devolucoes e eventos junto (Cascade no schema).
  const pedidos = await prisma.compra.deleteMany({ where: { colecao: COLECAO } });
  if (pedidos.count > 0) console.log(`limpar: ${pedidos.count} pedidos da coleção "${COLECAO}", com cores e devoluções.`);

  // Fornecedor so sai se ficou sem pedido nenhum: o que respondeu por pedido
  // de verdade fica, mesmo tendo nascido desta carga.
  for (const nome of new Set(FORNECEDORES)) {
    const f = await prisma.fornecedor.findFirst({
      where: { nome: { equals: nome, mode: "insensitive" } },
      select: { id: true, nome: true, _count: { select: { compras: true } } },
    });
    if (f === null) continue;
    if (f._count.compras > 0) {
      console.log(`limpar: fornecedor "${f.nome}" mantido — responde por ${f._count.compras} pedido(s).`);
      continue;
    }
    await prisma.fornecedor.delete({ where: { id: f.id } });
    console.log(`limpar: fornecedor "${f.nome}".`);
  }

  // Tag so sai se ficou sem lote nenhum, pela mesma razao do fornecedor — e
  // aqui o cuidado e maior: "Urgente" e "Reposição" sao nomes que a casa cria
  // de verdade, e apagar pelo nome levaria a etiqueta de quem a usa junto.
  for (const t of TAGS) {
    const tag = await prisma.tag.findUnique({
      where: { nome: t.nome },
      select: { id: true, nome: true, _count: { select: { ordens: true } } },
    });
    if (tag === null) continue;
    if (tag._count.ordens > 0) {
      console.log(`limpar: tag "${tag.nome}" mantida — está em ${tag._count.ordens} lote(s).`);
      continue;
    }
    await prisma.tag.delete({ where: { id: tag.id } });
    console.log(`limpar: tag "${tag.nome}".`);
  }

  // Usuario sai pelo par nome+sobrenome exato E so se a conta nunca foi usada
  // (ainda pede a troca de senha do primeiro acesso). Alguem de verdade com o
  // mesmo nome ja trocou a senha no primeiro dia, e nao e apagado.
  for (const u of USUARIOS) {
    const contas = await prisma.usuario.findMany({
      where: { nome: u.nome, sobrenome: u.sobrenome },
      select: { id: true, usuario: true, precisaTrocarSenha: true },
    });
    for (const c of contas) {
      if (!c.precisaTrocarSenha) {
        console.log(`limpar: usuário ${c.usuario} mantido — a conta já foi usada e a senha, trocada.`);
        continue;
      }
      await prisma.usuario.delete({ where: { id: c.id } });
      console.log(`limpar: usuário ${c.usuario}.`);
    }
  }

  console.log("\nlimpar: pronto.");
}

(process.argv.includes("limpar") ? limpar() : criar())
  .catch((erro) => {
    console.error(erro);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
