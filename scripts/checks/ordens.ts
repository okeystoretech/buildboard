// O quadro de Ordens de Producao. O risco aqui nao e a tela: e o numero da OP
// e a etapa. Numero repetido e dois lotes com a mesma identidade no chao de
// fabrica; etapa que a tela conhece e o banco nao e card que some do quadro
// sem avisar ninguem.
import { CONTEUDO_VAZIO, textoDoConteudo } from "@/lib/conteudo";
import { MINIMO_TEXTO, derivarCor, ehHex, razao } from "@/lib/cor-livre";
import { prisma } from "@/lib/db";
import { SEM_VALOR } from "@/lib/format";
import {
  CORES_ETAPA,
  EtapaSchema,
  OrdemSchema,
  TagSchema,
  PRIMEIRA_SEQUENCIA_OP,
  SEQUENCIA_MAXIMA_OP,
  EdicaoOrdemSchema,
  atrasada,
  corDaEtapa,
  deInputEntrega,
  descreverEvento,
  COLUNAS_DO_QUADRO_NOVO,
  diaDaEntrega,
  diasNaEtapa,
  ehEtapa,
  encerraOLote,
  formatarNumero,
  MAXIMO_ANEXOS,
  MAXIMO_COMENTARIO,
  MAXIMO_TEXTO_SUBTAREFA,
  paraInputEntrega,
  proximaSequencia,
  sequenciaDoNumero,
} from "@/lib/ordens";
import {
  anexosDaOrdem,
  apagarAnexo,
  apagarEtapa,
  apagarSubtarefa,
  criarEtapa,
  gravarAnexo,
  gravarSubtarefa,
  mudarSubtarefa,
  subtarefasDaOrdem,
  comentariosDaOrdem,
  conteudoDaOrdem,
  gravarComentario,
  criarOrdem,
  editarOrdem,
  historicoDaOrdem,
  listarEtapas,
  listarOrdens,
  contarAtrasadas,
  listarQuadros,
  criarQuadro,
  renomearQuadro,
  apagarQuadro,
  quadroPadrao,
  moverOrdem,
  editarEtapa,
  moverEtapa,
  moverLotesDaColuna,
} from "@/lib/ordens-db";
import { ler } from "../ler";

const falhas: string[] = [];

// O que este portao criou no quadro de verdade, para a limpeza saber
// exatamente o que apagar. Por id e nao por padrao: "toda OP sem oficina com
// 10 pecas" tambem descreve lote de verdade da casa.
const criados: { ordens: string[]; etapas: string[]; quadros: string[]; porta: string | null } = {
  ordens: [],
  etapas: [],
  quadros: [],
  // A coluna por onde a ficha da casa entra. O portao precisa mexer nela para
  // provar as recusas, e devolve na limpeza — que roda tambem quando ele morre
  // no meio. Deixar a casa sem porta de entrada faria a proxima ficha de
  // verdade nascer sem lote, sem nada na tela dizendo por que.
  porta: null,
};

// Nesta ordem: a OP guarda o id da etapa, e a etapa guarda o do quadro.
const limpar = async () => {
  await prisma.ordemProducao.deleteMany({ where: { numero: { in: criados.ordens } } });
  await prisma.etapaProducao.deleteMany({ where: { id: { in: criados.etapas } } });
  await prisma.etapaProducao.deleteMany({ where: { quadroId: { in: criados.quadros } } });
  await prisma.quadro.deleteMany({ where: { id: { in: criados.quadros } } });
  if (criados.porta !== null) {
    await prisma.etapaProducao.updateMany({ where: { recebeFicha: true }, data: { recebeFicha: false } });
    await prisma.etapaProducao.update({ where: { id: criados.porta }, data: { recebeFicha: true } });
  }
};

// 1. A paleta das colunas e fechada e escrita por extenso. A cor e a unica
// parte da coluna que nao pode virar dado: o Tailwind so gera o que ve escrito
// no codigo, e uma cor inventada na tela sairia sem cor nenhuma.
if (CORES_ETAPA.length < 2) falhas.push("a paleta de coluna tem menos de duas cores: nao da para distinguir coluna");
for (const c of CORES_ETAPA) {
  if (c.nome.trim() === "") falhas.push(`a cor ${c.id} nao tem nome em texto para quem escolhe`);
  if (!c.pilula.includes(`-${c.id}-container`) || !c.ponto.endsWith(`-${c.id}`)) {
    falhas.push(`a cor ${c.id} nao aponta para os proprios tokens`);
  }
}
if (new Set(CORES_ETAPA.map((c) => c.id)).size !== CORES_ETAPA.length) {
  falhas.push("a paleta tem cor repetida: duas colunas sairiam indistinguiveis");
}
// `atrasado` e pilula de atraso, nao cor de coluna: vestida numa coluna, a
// casa leria a coluna inteira como atrasada.
if ((CORES_ETAPA as readonly { id: string }[]).some((c) => c.id === "atrasado")) {
  falhas.push("atrasado entrou na paleta de coluna: a cor do atraso deixaria de significar atraso");
}
// Cor que sumiu da paleta nao pode derrubar a tela: o banco guarda o id.
if (corDaEtapa("uma-cor-que-nao-existe") !== CORES_ETAPA[0]) {
  falhas.push("corDaEtapa nao tem queda para cor que saiu da paleta");
}

// 1b. O fim do fluxo e a ultima coluna, e nao uma chave fixa: "Concluido" se
// renomeia. Coluna nova entra antes dela — por isso o fim continua no fim.
{
  // A do meio encerra, de proposito: quem encerra e a coluna MARCADA e nao a
  // ultima da fila, e uma lista onde as duas coincidem passaria igual nas
  // duas regras — nao distinguiria a nova da antiga.
  const q = [
    { id: "a", rotulo: "A", cor: "roxo", posicao: 0, recebeFicha: false, encerra: false },
    { id: "m", rotulo: "M", cor: "verde", posicao: 1, recebeFicha: false, encerra: true },
    { id: "z", rotulo: "Z", cor: "coral", posicao: 2, recebeFicha: false, encerra: false },
  ];
  if (!encerraOLote(q, "m")) falhas.push("encerraOLote nao achou a coluna marcada");
  if (encerraOLote(q, "z")) falhas.push("a ultima coluna encerrou o lote sem estar marcada");
  if (encerraOLote(q, "a")) falhas.push("coluna sem marca encerrou o lote");
  if (encerraOLote([], "z")) falhas.push("quadro sem coluna devolveu etapa final");
  if (!ehEtapa(q, "a") || ehEtapa(q, "atrasado") || ehEtapa(q, "")) {
    falhas.push("ehEtapa deixou passar etapa que nao existe no quadro");
  }
}

// 1c. O nome da coluna e fronteira como qualquer outro campo.
for (const [caso, entrada] of [
  ["em branco", { rotulo: "   ", cor: "roxo" }],
  ["cor que nao existe", { rotulo: "Piloto", cor: "arco-iris" }],
  // O hex vale, mas so na forma exata. Estes nao sao capricho de formato: o
  // valor termina dentro de uma `style` inline, e o ponto-e-virgula e a
  // forma de escrever uma segunda regra de CSS ali dentro.
  ["hex curto", { rotulo: "Piloto", cor: "#ff000" }],
  ["hex com letra que nao e hex", { rotulo: "Piloto", cor: "#gggggg" }],
  ["cor por nome do CSS", { rotulo: "Piloto", cor: "red" }],
  ["hex sem o #", { rotulo: "Piloto", cor: "ff0000" }],
  ["hex com CSS pendurado", { rotulo: "Piloto", cor: "#ff0000; color: red" }],
  ["hex com funcao de CSS", { rotulo: "Piloto", cor: "#ff0000) url(http://x" }],
] as const) {
  if (EtapaSchema.safeParse(entrada).success) falhas.push(`EtapaSchema aceitou coluna ${caso}`);
}
if (!EtapaSchema.safeParse({ rotulo: "Piloto", cor: "indigo" }).success) {
  falhas.push("EtapaSchema recusou uma coluna valida");
}
// O hex de seis digitos passa, nas duas caixas: e o caminho que a casa pediu.
for (const hex of ["#2E7D32", "#2e7d32"]) {
  if (!EtapaSchema.safeParse({ rotulo: "Piloto", cor: hex }).success) {
    falhas.push(`EtapaSchema recusou o hex ${hex}, que e valido`);
  }
  if (!TagSchema.safeParse({ nome: "Urgente", cor: hex }).success) {
    falhas.push(`TagSchema recusou o hex ${hex}: a etiqueta usa a mesma paleta da coluna`);
  }
}

// 1d. O hex digitado vira um par legivel nos dois temas — a razao de ele
// poder entrar. Nao e conferido no olho de quem escolheu a cor: se esta
// derivacao parar de passar em AA, a coluna fica ilegivel e nada avisa.
for (const hex of ["#2E7D32", "#001133", "#FFFF00", "#FF0000", "#000000", "#FFFFFF", "#7B1FA2", "#808080"]) {
  const d = derivarCor(hex);
  const claro = razao(d.claro.fundo, d.claro.texto);
  const escuro = razao(d.escuro.fundo, d.escuro.texto);
  if (claro < MINIMO_TEXTO) falhas.push(`${hex} no tema claro saiu com ${claro.toFixed(2)}:1, abaixo de ${MINIMO_TEXTO}`);
  if (escuro < MINIMO_TEXTO) falhas.push(`${hex} no tema noturno saiu com ${escuro.toFixed(2)}:1, abaixo de ${MINIMO_TEXTO}`);
  // Os dois temas tem de sair diferentes: um par so, repetido, quer dizer que
  // a derivacao ignorou o tema — que e exatamente o que a paleta fixa evita.
  if (d.claro.fundo === d.escuro.fundo) falhas.push(`${hex} saiu com o mesmo fundo nos dois temas`);
}

// A cor derivada chega a tela por variavel inline; a da paleta, por classe.
// Trocar isso faz a coluna sair sem cor nenhuma, e sem erro nenhum.
{
  const daPaleta = corDaEtapa("indigo");
  if (daPaleta.style !== undefined) falhas.push("a cor da paleta veio com style inline: ela compila classe no build");
  if (!daPaleta.pilula.startsWith("bg-")) falhas.push("a cor da paleta parou de trazer a classe compilada");
  const livre = corDaEtapa("#2E7D32");
  if (livre.style === undefined) falhas.push("o hex veio sem style: a cor nao chegaria ao CSS");
  if (livre.pilula !== "cor-livre" || livre.ponto !== "cor-livre-ponto") {
    falhas.push("o hex parou de usar as classes que leem as variaveis");
  }
  // Cor que nao e nem paleta nem hex cai na primeira da paleta, nunca em
  // style inline: e por aqui que um valor velho do banco passaria.
  const invalida = corDaEtapa("fucsia-neon");
  if (invalida.style !== undefined || invalida.id !== CORES_ETAPA[0].id) {
    falhas.push("cor invalida do banco nao caiu na primeira da paleta");
  }
}

// 1e. A migration que trouxe o campo. O backfill e a unica parte deste
// trabalho que nao tem como ser conferida depois: aplicada sem ele, todo
// quadro ja existente acorda sem coluna que encerra, e tudo que saiu da
// fabrica volta a poder marcar atrasado. Em producao isso roda sozinho, no
// entrypoint, e ninguem esta olhando.
{
  const CAMINHO = "prisma/migrations/20261217180000_coluna_que_encerra/migration.sql";
  const sql = ler(CAMINHO);
  if (!/ALTER TABLE "EtapaProducao" ADD COLUMN\s+"encerra" BOOLEAN NOT NULL DEFAULT false/.test(sql)) {
    falhas.push(`${CAMINHO}: o campo encerra nao e criado com default false`);
  }
  if (!/UPDATE "EtapaProducao"/.test(sql) || !/SET "encerra" = true/.test(sql)) {
    falhas.push(`${CAMINHO}: sem o UPDATE, os quadros existentes ficam sem coluna que encerra`);
  }
  // Uma por quadro: sem o DISTINCT ON por quadroId, ou o UPDATE marca uma so
  // coluna no banco inteiro, ou marca varias no mesmo quadro.
  if (!/DISTINCT ON \("quadroId"\)/.test(sql)) {
    falhas.push(`${CAMINHO}: o backfill nao e por quadro — DISTINCT ON ("quadroId") sumiu`);
  }
  // A de maior posicao, que era exatamente a regra ate esta migration: sem o
  // DESC o backfill marcaria a PRIMEIRA coluna de cada quadro, e o fluxo de
  // todo mundo passaria a encerrar no comeco.
  if (!/ORDER BY "quadroId", "posicao" DESC/.test(sql)) {
    falhas.push(`${CAMINHO}: o backfill nao pega a coluna de maior posicao`);
  }

  // E as quatro regras acima conferidas contra SQL errado de proposito. Sem
  // isto elas seriam quatro regexes que ninguem viu reprovar nada: a
  // migration ja esta escrita e passa, entao um regex frouxo passaria junto e
  // pareceria que o backfill esta protegido.
  const confere = (texto: string) =>
    /ALTER TABLE "EtapaProducao" ADD COLUMN\s+"encerra" BOOLEAN NOT NULL DEFAULT false/.test(texto) &&
    /UPDATE "EtapaProducao"/.test(texto) &&
    /SET "encerra" = true/.test(texto) &&
    /DISTINCT ON \("quadroId"\)/.test(texto) &&
    /ORDER BY "quadroId", "posicao" DESC/.test(texto);
  for (const [caso, estragado] of [
    ["sem backfill nenhum", sql.replace(/UPDATE "EtapaProducao"[\s\S]*$/, "")],
    ["sem DISTINCT ON por quadro", sql.replace('DISTINCT ON ("quadroId") ', "")],
    ["marcando a primeira coluna", sql.replace('"posicao" DESC', '"posicao" ASC')],
    ["com o campo nascendo true", sql.replace("DEFAULT false", "DEFAULT true")],
  ] as const) {
    if (confere(estragado)) falhas.push(`a conferencia da migration passaria com o backfill ${caso}`);
  }
  if (!confere(sql)) falhas.push(`${CAMINHO}: a propria migration nao passa na conferencia`);
}

// 2. O numero. Mesma regra da referencia da ficha: a menor livre, para que OP
// cancelada devolva o numero ao pool.
if (formatarNumero(2055) !== "OP-2055") falhas.push(`formatarNumero(2055) = ${formatarNumero(2055)}`);
if (formatarNumero(53) !== "OP-0053") falhas.push("formatarNumero perdeu os zeros a esquerda");
if (sequenciaDoNumero("OP-2055") !== 2055) falhas.push("sequenciaDoNumero nao leu o numero de volta");
// O caderno da casa parou na OP-2054, e o sistema continua de la: comecar em
// 1 repetiria numero que ja existe no papel.
const P = PRIMEIRA_SEQUENCIA_OP;
if (P !== 2055) falhas.push(`a primeira OP do sistema e ${formatarNumero(P)}, e foi acordada a OP-2055`);
if (proximaSequencia([]) !== P) falhas.push(`quadro vazio devia comecar em ${formatarNumero(P)}`);
if (proximaSequencia([formatarNumero(P), formatarNumero(P + 2)]) !== P + 1) {
  falhas.push("a proxima devia ser a menor livre, reaproveitando o buraco");
}
if (proximaSequencia([formatarNumero(P), formatarNumero(P + 1)]) !== P + 2) {
  falhas.push("sem buraco, devia seguir no numero seguinte");
}
if (proximaSequencia([formatarNumero(1), formatarNumero(2)]) !== P) {
  falhas.push("numero abaixo da primeira OP mexeu na conta: o pool do sistema comeca em 2055");
}
{
  const cheio = Array.from({ length: SEQUENCIA_MAXIMA_OP - P + 1 }, (_, i) => formatarNumero(P + i));
  if (proximaSequencia(cheio) !== 0) falhas.push("pool cheio devia dar 0, para a criacao recusar em vez de repetir numero");
}

// 3. O tempo na coluna e derivado, e sai da data gravada. Numero guardado
// envelheceria em silencio no banco.
const agora = new Date("2027-01-10T12:00:00Z");
if (diasNaEtapa(new Date("2027-01-10T01:00:00Z"), agora) !== 0) falhas.push("entrou hoje e o quadro disse mais de zero dia");
if (diasNaEtapa(new Date("2027-01-03T12:00:00Z"), agora) !== 7) falhas.push("sete dias na etapa nao deram sete");
if (diasNaEtapa(new Date("2027-02-01T12:00:00Z"), agora) !== 0) falhas.push("data no futuro devia dar zero, nao negativo");

// 4. Atraso: entrega vencida com o lote ainda em producao. Concluido ja saiu.
if (!atrasada(new Date("2027-01-09T00:00:00Z"), false, agora)) falhas.push("entrega de ontem nao marcou atraso");
if (atrasada(new Date("2027-01-20T00:00:00Z"), false, agora)) falhas.push("entrega futura marcou atraso");
if (atrasada(new Date("2027-01-09T00:00:00Z"), true, agora)) falhas.push("lote na coluna final marcou atraso: ja saiu");
if (atrasada(null, false, agora)) falhas.push("ordem sem data de entrega marcou atraso");

// 5. O schema e fronteira: Server Action e endpoint publico, e o que chega
// dela nao e de confianca.
const base = {
  referencia: null,
  etapa: "uma-coluna-qualquer",
  pecas: 10,
  oficina: "",
  conteudo: CONTEUDO_VAZIO,
  entregaEm: null,
};
if (!OrdemSchema.safeParse(base).success) falhas.push("OrdemSchema recusou uma ordem valida");
let recusadas = 0;
for (const [caso, entrada] of [
  ["lote de zero peca", { ...base, pecas: 0 }],
  ["peca fracionada", { ...base, pecas: 1.5 }],
  ["etapa em branco", { ...base, etapa: "   " }],
  ["referencia vazia em vez de nula", { ...base, referencia: "" }],
] as const) {
  if (OrdemSchema.safeParse(entrada).success) falhas.push(`OrdemSchema aceitou ${caso}`);
  else recusadas += 1;
}

// 6b. Editar o card nao move o lote. A etapa e a referencia ficam fora do
// schema de edicao de proposito: quem move e moverOrdem, que reinicia o
// relogio da coluna junto, e um campo de etapa aqui seria um segundo caminho
// de mover sem esse relogio.
{
  const chaves = Object.keys(EdicaoOrdemSchema.shape);
  for (const proibida of ["etapa", "referencia"]) {
    if (chaves.includes(proibida)) {
      falhas.push(`EdicaoOrdemSchema deixa editar ${proibida}: o card moveria o lote sem reiniciar o tempo na coluna`);
    }
  }
  // E continua sendo fronteira para o que ele guarda.
  const valida = { pecas: 10, oficina: "Mesa 01", conteudo: CONTEUDO_VAZIO, entregaEm: null };
  if (!EdicaoOrdemSchema.safeParse(valida).success) falhas.push("EdicaoOrdemSchema recusou uma edicao valida");
  for (const [caso, entrada] of [
    ["lote de zero peca", { ...valida, pecas: 0 }],
    ["peca fracionada", { ...valida, pecas: 1.5 }],
  ] as const) {
    if (EdicaoOrdemSchema.safeParse(entrada).success) falhas.push(`EdicaoOrdemSchema aceitou ${caso}`);
  }
}

// 6c. A entrega e um dia de calendario gravado a meia-noite UTC, e lido de
// volta em UTC. Lida em America/Sao_Paulo — a convencao da ficha — a
// meia-noite UTC cai no dia anterior, e a data da OP andaria um dia para tras
// a cada ida e volta pelo formulario.
{
  const entrega = deInputEntrega("2027-01-18");
  if (entrega === null) falhas.push("deInputEntrega nao leu a data do formulario");
  else {
    if (entrega.toISOString() !== "2027-01-18T00:00:00.000Z") {
      falhas.push(`a entrega nao foi gravada a meia-noite UTC: ${entrega.toISOString()}`);
    }
    if (diaDaEntrega(entrega) !== "18/01") falhas.push(`a entrega saiu como ${diaDaEntrega(entrega)}, esperado 18/01`);
    if (paraInputEntrega(entrega) !== "2027-01-18") falhas.push("a entrega nao voltou igual para o formulario");
  }
  if (deInputEntrega("") !== null) falhas.push("campo de entrega em branco devia dar nulo, nao data");
  if (diaDaEntrega(null) !== "") falhas.push("ordem sem entrega devia sair sem texto de data");
}

// 6d. O historico e para ler. Cada evento vira uma linha de portugues com o
// rotulo do dia em que o fato aconteceu — nunca o id da coluna, que nao diz
// nada a quem abre o card.
{
  const linhas = [
    [{ tipo: "criou", campo: "etapa", de: "", para: "Corte" }, "Ordem criada em Corte"],
    [{ tipo: "moveu", campo: "etapa", de: "Corte", para: "Costura" }, "Movida de Corte para Costura"],
    [{ tipo: "editou", campo: "Oficina", de: "Mesa 01", para: "Mesa 02" }, "Oficina: Mesa 01 → Mesa 02"],
  ] as const;
  for (const [evento, esperado] of linhas) {
    const saiu = descreverEvento(evento);
    if (saiu !== esperado) falhas.push(`descreverEvento: "${saiu}", esperado "${esperado}"`);
  }
  // Campo que estava vazio nao vira linha truncada: o travessao e o vazio.
  if (!descreverEvento({ tipo: "editou", campo: "Oficina", de: "", para: "Mesa 01" }).includes(SEM_VALOR)) {
    falhas.push("evento com valor anterior vazio nao marcou o vazio: a linha some do historico");
  }
}

// 7. A cor da coluna nao pode ser classe montada na hora: o Tailwind so gera
// o que ve escrito, e `bg-${etapa}` compila, passa no build e sai sem cor.
// Sem os comentarios: o que explica a regra costuma citar a regra, e o
// portao reprovaria o aviso em vez do erro.
const quadro = ler("src/components/ordens/quadro-ordens.tsx").replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, "");
if (/`[^`]*bg-\$\{/.test(quadro)) {
  falhas.push("quadro-ordens monta classe de cor em tempo de execucao: a coluna sairia sem cor nenhuma");
}
if (!quadro.includes("etapa.rotulo")) {
  falhas.push("a coluna perdeu o rotulo em texto: sobraria a cor sozinha carregando o significado");
}
// As telas de coluna pintam a mesma amostra, e caem no mesmo buraco se
// montarem a classe na hora. Sao duas desde que criar e editar se separaram:
// o "+" depois da ultima coluna e o lapis no cabecalho de cada coluna.
const TELAS_DE_COLUNA = [
  "src/components/ordens/botao-colunas.tsx",
  "src/components/ordens/botao-editar-coluna.tsx",
] as const;
for (const caminho of TELAS_DE_COLUNA) {
  const tela = ler(caminho).replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, "");
  if (/`[^`]*bg-\$\{/.test(tela)) {
    falhas.push(`${caminho} monta classe de cor em tempo de execucao: a amostra sairia sem cor`);
  }
}
// Quem nao exclui nao pode ver o caminho de apagar coluna: ele move lote dos
// outros, e termina em recusa do servidor. A pergunta mora onde o apagar
// mora — que desde a separacao e a tela do lapis, e nao a de criar.
const telaEditarColuna = ler("src/components/ordens/botao-editar-coluna.tsx").replace(
  /\/\*[\s\S]*?\*\/|\/\/[^\n]*/g,
  "",
);
if (!telaEditarColuna.includes("apagarEtapa")) {
  falhas.push("a tela do lapis nao tem mais o caminho de apagar coluna: a regra do podeExcluir perdeu o alvo");
}
if (!telaEditarColuna.includes("podeExcluir")) {
  falhas.push("a tela de editar coluna oferece apagar sem perguntar podeExcluir");
}
// E a de criar nao pode ter ganho um caminho de apagar sem a mesma pergunta.
const telaCriarColuna = ler("src/components/ordens/botao-colunas.tsx").replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, "");
if (telaCriarColuna.includes("apagarEtapa") && !telaCriarColuna.includes("podeExcluir")) {
  falhas.push("a tela de criar coluna ganhou o apagar sem perguntar podeExcluir");
}
// 7b. Arrastar e o caminho do mouse. Quadro que so anda no arraste exclui
// quem navega por teclado, e o drag-and-drop do HTML nao tem equivalente de
// teclado nenhum — o caminho alternativo e codigo nosso ou nao existe.
//
// A seta saiu do card a pedido da casa e o caminho mudou de lugar: hoje e o
// seletor de quadro e coluna dentro do card aberto, que e <select> e responde
// a Tab por natureza. Mudou o arquivo, nao a exigencia.
const cardAberto = ler("src/components/ordens/dialogo-ordem.tsx");
if (quadro.includes("draggable") && !/Coluna de destino/.test(cardAberto)) {
  falhas.push("o card arrasta e nao tem caminho por teclado: o quadro so anda com mouse");
}
// E o seletor tem de mover de verdade, nao so listar.
if (!/aoMover\(e\.target\.value\)/.test(cardAberto)) {
  falhas.push("o seletor de coluna do card aberto deixou de mover o lote: virou enfeite");
}

// 7c. O historico nao se apaga, nem por quem administra: log que se edita nao
// responde pergunta nenhuma. A unica saida e o cascade da ordem.
for (const arquivo of ["src/lib/ordens-db.ts", "src/lib/acoes-ordens.ts"]) {
  if (/eventoOrdem\.(delete|deleteMany|update|updateMany)/.test(ler(arquivo))) {
    falhas.push(`${arquivo} apaga ou edita evento: o historico deixa de ser historico`);
  }
  // Recado tambem nao: leva o nome de quem escreveu, e quem reescreve depois
  // deixa a combinacao de ontem sem dono. A saida tambem e o cascade.
  if (/comentarioOrdem\.(delete|deleteMany|update|updateMany)/.test(ler(arquivo))) {
    falhas.push(`${arquivo} apaga ou edita recado: recado com autor que se reescreve nao combina nada`);
  }
}

// 7d. O card aberto mostra o historico e nao oferece mexer nele. Log com
// botao de apagar nao responde pergunta nenhuma, e a tela e onde a tentacao
// aparece primeiro.
// Sem comentarios e sem os imports: o que explica a regra costuma cita-la, e
// `descreverEvento` no topo do arquivo diz so que ele foi importado — nao que
// alguma linha do historico e desenhada com ele.
const dialogoCard = ler("src/components/ordens/dialogo-ordem.tsx")
  .replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, "")
  .replace(/^import[\s\S]*?;$/gm, "");
if (/(apagar|excluir|remover)\s*(evento|historico|histórico)/i.test(dialogoCard)) {
  falhas.push("o card aberto oferece apagar historico: log que se apaga deixa de ser log");
}
if (!dialogoCard.includes("descreverEvento")) {
  falhas.push("o card aberto nao desenha o historico: a fatia existe para ele aparecer");
}

// 8. Contra o banco: a OP que aponta para referencia que nao existe nao entra.
// Card orfao no quadro e lote que a fabrica nao acha.
async function main() {
  // Todo quadro tem as suas colunas. O portao trabalha no quadro da casa — o
  // mesmo que a pagina abre quando o endereco nao diz qual — e nunca em
  // quadro de teste: as colunas daqui sao as de verdade.
  const quadro = await quadroPadrao();
  if (quadro === null) {
    falhas.push("o sistema esta sem quadro nenhum: as colunas ficaram sem dono");
    console.error("ordens: 1 falha(s)");
    for (const f of falhas) console.error(`  - ${f}`);
    process.exit(1);
  }

  const inventada = await criarOrdem({ ...base, referencia: "0009999" });
  if (inventada.ok) {
    falhas.push("criarOrdem aceitou referencia que nao existe");
    await prisma.ordemProducao.delete({ where: { numero: inventada.numero } });
  }

  // A coluna existe? Quem responde e o banco: o zod so confere a forma do id.
  // Card apontando para coluna que nao existe some do quadro sem avisar.
  for (const [caso, etapa] of [
    ["etapa que nao existe", "enfesto"],
    ["atrasado como etapa", "atrasado"],
  ] as const) {
    const r = await criarOrdem({ ...base, etapa });
    if (r.ok) {
      falhas.push(`criarOrdem aceitou ${caso}`);
      await prisma.ordemProducao.delete({ where: { numero: r.numero } });
    }
  }

  // As colunas sao dado. O portao usa as que o quadro tem hoje, nunca chave
  // fixa: um rename ou um reseed nao pode quebrar o teste.
  const vivas = await listarEtapas(quadro.id);
  if (vivas.length < 3) falhas.push(`o quadro tem ${vivas.length} coluna(s); o portao precisa de 3`);
  const partida = vivas[0];
  const destino = vivas[2];
  const baseDb = { ...base, etapa: partida.id };

  // O selo de atraso da barra lateral conta no banco o mesmo que o filtro
  // "Só atrasadas" conta na tela, quadro a quadro. O lote vencido de teste
  // garante que a conta nao passa por 0 == 0, e sai do banco logo depois,
  // para nao mudar o que os testes abaixo contam.
  const seloAntes = await contarAtrasadas(new Date());
  const aberta = vivas.find((c) => !c.encerra);
  const vencida = aberta
    ? await criarOrdem({ ...base, etapa: aberta.id, entregaEm: new Date(Date.now() - 2 * 86_400_000) })
    : null;
  if (vencida?.ok) criados.ordens.push(vencida.numero);
  const momentoDoSelo = new Date();
  let naTela = 0;
  for (const q of await listarQuadros()) {
    const finais = new Set((await listarEtapas(q.id)).filter((c) => c.encerra).map((c) => c.id));
    naTela += (await listarOrdens(q.id)).filter((o) => atrasada(o.entregaEm, finais.has(o.etapa), momentoDoSelo)).length;
  }
  const seloDepois = await contarAtrasadas(momentoDoSelo);
  if (!vencida?.ok) falhas.push("o portao nao criou o lote vencido do selo de atraso");
  else if (seloDepois !== seloAntes + 1) falhas.push("o selo de atraso nao contou o lote vencido numa coluna aberta");
  if (seloDepois !== naTela) {
    falhas.push(`o selo de atraso conta ${seloDepois} e o filtro "Só atrasadas" ${naTela}: as duas regras divergiram`);
  }
  if (vencida?.ok) await prisma.ordemProducao.delete({ where: { numero: vencida.numero } });

  const criada = await criarOrdem(baseDb);
  if (criada.ok) criados.ordens.push(criada.numero);
  if (!criada.ok) falhas.push(`criarOrdem recusou ordem valida: ${criada.erros.join("; ")}`);
  else {
    const gravada = await prisma.ordemProducao.findUnique({ where: { numero: criada.numero } });
    if (gravada === null) falhas.push("a ordem criada nao esta no banco");
    else {
      if (gravada.etapa !== partida.id) falhas.push(`a ordem nasceu em ${gravada.etapa}, nao em ${partida.id}`);
      // entrouNaEtapaEm e o que o tempo na coluna le: nascer sem ela deixaria
      // todo card novo dizendo que esta parado desde 1970.
      const nascimento = Math.abs(gravada.entrouNaEtapaEm.getTime() - gravada.criadaEm.getTime());
      if (nascimento > 5000) falhas.push("a ordem nasceu com entrouNaEtapaEm longe da criacao");
    }
    // Mover: etapa, data de entrada e evento mudam juntos. Gravados em
    // passos separados, uma falha no meio deixaria o card numa coluna e o
    // historico dizendo outra.
    const antes = await prisma.ordemProducao.findUniqueOrThrow({ where: { numero: criada.numero } });
    const movida = await moverOrdem(criada.numero, destino.id);
    if (!movida.ok) falhas.push(`moverOrdem recusou destino valido: ${movida.erros.join("; ")}`);
    const depois = await prisma.ordemProducao.findUniqueOrThrow({ where: { numero: criada.numero } });
    if (depois.etapa !== destino.id) falhas.push(`mover nao trocou a etapa: ${depois.etapa}`);
    if (depois.entrouNaEtapaEm.getTime() <= antes.entrouNaEtapaEm.getTime()) {
      falhas.push("mover nao reiniciou entrouNaEtapaEm: o card diria que esta parado desde a etapa anterior");
    }

    const historico = await historicoDaOrdem(criada.numero);
    if (historico.length !== 2) falhas.push(`o historico tem ${historico.length} evento(s), esperados 2 (criou + moveu)`);
    const [ultimo] = historico;
    if (ultimo?.tipo !== "moveu") falhas.push(`o evento mais novo e "${ultimo?.tipo}", esperado "moveu"`);
    if (ultimo?.de !== partida.rotulo || ultimo?.para !== destino.rotulo) {
      falhas.push(`o evento nao guardou de->para: "${ultimo?.de}" -> "${ultimo?.para}"`);
    }

    // Soltar o card onde ele ja estava nao e movimentacao: gravar isso
    // encheria o historico de linhas que nao contam nada.
    await moverOrdem(criada.numero, destino.id);
    if ((await historicoDaOrdem(criada.numero)).length !== 2) {
      falhas.push("mover para a mesma coluna gravou evento: o historico enche de linha vazia");
    }

    // 8b. Editar o card. Cada campo que muda deixa o seu proprio evento, com o
    // valor de antes e o de depois: um evento so dizendo "editou" nao responde
    // a pergunta que a casa faz ao abrir o card — quem mudou a entrega, e de
    // que dia para que dia.
    const antesDaEdicao = await prisma.ordemProducao.findUniqueOrThrow({ where: { numero: criada.numero } });
    const edicao = {
      pecas: 42,
      oficina: "Mesa 01 (portao)",
      conteudo: {
        type: "doc",
        content: [{ type: "paragraph", content: [{ type: "text", text: "lote do portao" }] }],
      },
      entregaEm: deInputEntrega("2027-01-18"),
    };
    const editada = await editarOrdem(criada.numero, edicao);
    if (!editada.ok) falhas.push(`editarOrdem recusou uma edicao valida: ${editada.erros.join("; ")}`);
    else {
      if (editada.mudancas !== 4) falhas.push(`a edicao contou ${editada.mudancas} mudanca(s), esperadas 4`);
      const agoraNoBanco = await prisma.ordemProducao.findUniqueOrThrow({ where: { numero: criada.numero } });
      if (
        agoraNoBanco.pecas !== 42 ||
        agoraNoBanco.oficina !== edicao.oficina ||
        textoDoConteudo(agoraNoBanco.conteudo) !== "lote do portao"
      ) {
        falhas.push("editarOrdem nao gravou os campos do card");
      }
      if (agoraNoBanco.entregaEm?.toISOString() !== "2027-01-18T00:00:00.000Z") {
        falhas.push(`a entrega gravada foi ${agoraNoBanco.entregaEm?.toISOString()}, nao a meia-noite UTC do dia 18`);
      }
      // Editar nao move: quem move e moverOrdem, que reinicia o relogio da
      // coluna. Gravado por aqui, o lote mudaria de coluna com o cronometro
      // da anterior ainda correndo — e o card diria "7 dias em Costura" de um
      // lote que entrou nela agora.
      if (agoraNoBanco.etapa !== antesDaEdicao.etapa) falhas.push("editar o card mudou a etapa do lote");
      if (agoraNoBanco.entrouNaEtapaEm.getTime() !== antesDaEdicao.entrouNaEtapaEm.getTime()) {
        falhas.push("editar o card reiniciou o relogio da coluna: o tempo na etapa voltou a zero sem o lote andar");
      }

      const comEdicao = await historicoDaOrdem(criada.numero);
      const editados = comEdicao.filter((e) => e.tipo === "editou");
      if (editados.length !== 4) falhas.push(`a edicao gravou ${editados.length} evento(s), esperado um por campo (4)`);
      const campos = new Set(editados.map((e) => e.campo));
      for (const campo of ["Peças", "Oficina", "Descrição", "Entrega"]) {
        if (!campos.has(campo)) falhas.push(`a edicao nao deixou evento de ${campo} no historico`);
      }
      const dePecas = editados.find((e) => e.campo === "Peças");
      if (dePecas?.de !== String(antesDaEdicao.pecas) || dePecas?.para !== "42") {
        falhas.push(`o evento de peças nao guardou de->para: "${dePecas?.de}" -> "${dePecas?.para}"`);
      }
      // A data no historico sai como a fabrica le, nao como o banco guarda.
      const deEntrega = editados.find((e) => e.campo === "Entrega");
      if (deEntrega?.para !== "18/01") falhas.push(`o evento de entrega guardou "${deEntrega?.para}", esperado 18/01`);

      // 8c. O quadro desce a primeira linha, nunca o documento. A pagina baixa
      // todas as OPs de uma vez e o card mostra uma linha so: carregar o
      // documento rico de cada lote para isso era baixar ate 20 000 caracteres
      // por card para jogar fora quase tudo. O documento tem dono proprio
      // (conteudoDaOrdem), buscado quando o card abre, como o historico.
      const noQuadro = (await listarOrdens(quadro.id)).find((x) => x.numero === criada.numero);
      if (noQuadro === undefined) falhas.push("a OP editada sumiu do quadro");
      else {
        if (noQuadro.primeiraLinha !== "lote do portao") {
          falhas.push(`o card do quadro traz "${noQuadro.primeiraLinha}" como primeira linha, nao o que foi gravado`);
        }
        if ("conteudo" in noQuadro) {
          falhas.push("o quadro voltou a descer o documento rico de toda OP para mostrar uma linha de card");
        }
      }
      const doDialogo = await conteudoDaOrdem(criada.numero);
      if (textoDoConteudo(doDialogo) !== "lote do portao") {
        falhas.push(`conteudoDaOrdem deu "${textoDoConteudo(doDialogo)}": o card abriria sem a descricao gravada`);
      }
      // Ordem que nao existe e null, e nao documento vazio: o dialogo trava o
      // Salvar no null, e documento vazio ali gravaria por cima da descricao.
      if ((await conteudoDaOrdem(`${criada.numero}-nao-existe`)) !== null) {
        falhas.push("conteudoDaOrdem devolveu documento para uma OP que nao existe");
      }

      // Salvar sem ter mudado nada nao e alteracao: gravar isso encheria o
      // historico de linha vazia e mexeria na "ultima atualizacao" do card.
      const antesDoSalvarVazio = await prisma.ordemProducao.findUniqueOrThrow({ where: { numero: criada.numero } });
      const semMudanca = await editarOrdem(criada.numero, edicao);
      if (!semMudanca.ok) falhas.push("editarOrdem recusou salvar os mesmos valores");
      else if (semMudanca.mudancas !== 0) falhas.push(`salvar sem mudar nada contou ${semMudanca.mudancas} mudanca(s)`);
      if ((await historicoDaOrdem(criada.numero)).length !== comEdicao.length) {
        falhas.push("salvar sem mudar nada gravou evento: o historico enche de linha que nao conta nada");
      }
      const depoisDoSalvarVazio = await prisma.ordemProducao.findUniqueOrThrow({ where: { numero: criada.numero } });
      if (depoisDoSalvarVazio.atualizadaEm.getTime() !== antesDoSalvarVazio.atualizadaEm.getTime()) {
        falhas.push("salvar sem mudanca mexeu na ultima atualizacao: o card diria que algo mudou agora");
      }
    }

    const fantasma = await editarOrdem("OP-9998", edicao);
    if (fantasma.ok) falhas.push("editarOrdem disse ok para ordem que nao existe");
    const zeroPecas = await editarOrdem(criada.numero, { ...edicao, pecas: 0 });
    if (zeroPecas.ok) falhas.push("editarOrdem aceitou lote de zero peca");

    const inexistente = await moverOrdem(criada.numero, "enfesto");
    if (inexistente.ok) falhas.push("moverOrdem aceitou etapa que nao existe no quadro");
    const some = await moverOrdem("OP-9998", destino.id);
    if (some.ok) falhas.push("moverOrdem disse ok para ordem que nao existe");

    // 8a. As subtarefas: entram na ordem em que foram escritas, marcar e
    // corrigir nao se atropelam, e o card recebe a conta certa.
    {
      for (const ruim of ["  ", "x".repeat(MAXIMO_TEXTO_SUBTAREFA + 1), 42]) {
        if ((await gravarSubtarefa(criada.numero, ruim)).ok) falhas.push(`gravarSubtarefa aceitou ${JSON.stringify(ruim).slice(0, 20)}`);
      }
      if ((await gravarSubtarefa("OP-9998", "oi")).ok) falhas.push("gravarSubtarefa disse ok para ordem que nao existe");
      await gravarSubtarefa(criada.numero, " cortar ");
      await gravarSubtarefa(criada.numero, "costurar");
      const [primeira] = await subtarefasDaOrdem(criada.numero);
      await mudarSubtarefa(primeira.id, { feita: true });
      await mudarSubtarefa(primeira.id, { texto: "cortar o forro" });
      if ((await mudarSubtarefa(primeira.id, { texto: " " })).ok) falhas.push("mudarSubtarefa aceitou texto em branco");
      const lidas = (await subtarefasDaOrdem(criada.numero)).map((x) => `${x.texto}/${x.feita}`).join();
      if (lidas !== "cortar o forro/true,costurar/false") falhas.push(`as subtarefas voltaram como ${lidas}`);
      const conta = (await listarOrdens(quadro.id)).find((x) => x.numero === criada.numero)?.subtarefas;
      if (conta?.feitas !== 1 || conta.total !== 2) falhas.push(`o card conta ${JSON.stringify(conta)}, e sao 1 de 2`);
      await apagarSubtarefa(primeira.id);
      if ((await subtarefasDaOrdem(criada.numero)).length !== 1) falhas.push("apagarSubtarefa nao tirou so a subtarefa pedida");
    }

    // 8b. Os recados do lote. Nao sao historico: o historico e o que o sistema
    // registrou, e o recado e o que uma pessoa disse para a outra. Por isso
    // tem autor, nao tem apagar, e nao pode escrever evento nenhum.
    {
      if ((await gravarComentario(criada.numero, "   ", null)).ok) {
        falhas.push("gravarComentario aceitou recado em branco");
      }
      if ((await gravarComentario(criada.numero, "x".repeat(MAXIMO_COMENTARIO + 1), null)).ok) {
        falhas.push(`gravarComentario aceitou recado acima de ${MAXIMO_COMENTARIO} caracteres`);
      }
      if ((await gravarComentario(criada.numero, 42, null)).ok) {
        falhas.push("gravarComentario aceitou recado que nao e texto");
      }
      if ((await gravarComentario("OP-9998", "oi", null)).ok) {
        falhas.push("gravarComentario disse ok para ordem que nao existe");
      }

      const eventosAntes = await prisma.eventoOrdem.count({ where: { numero: criada.numero } });
      const antesDoRecado = await prisma.ordemProducao.findUniqueOrThrow({ where: { numero: criada.numero } });

      // Usuario de verdade, so lido: o nome do autor e montado de nome +
      // sobrenome, e um recado sem autor na tela e recado que ninguem cobra.
      const alguem = await prisma.usuario.findFirst({ select: { id: true, nome: true, sobrenome: true } });
      if (!(await gravarComentario(criada.numero, "  primeiro recado  ", alguem?.id ?? null)).ok) {
        falhas.push("gravarComentario recusou um recado valido");
      }
      if (!(await gravarComentario(criada.numero, "segundo recado", null)).ok) {
        falhas.push("gravarComentario recusou o segundo recado");
      }

      const recados = await comentariosDaOrdem(criada.numero);
      if (recados.length !== 2) falhas.push(`o lote ficou com ${recados.length} recado(s), e foram gravados 2`);
      else {
        // Mais antigo em cima: recado e conversa, e conversa se le na ordem
        // em que foi dita.
        if (recados[0]!.texto !== "primeiro recado") {
          falhas.push("os recados nao vieram do mais antigo para o mais novo, ou o texto nao foi aparado");
        }
        if (recados[1]!.texto !== "segundo recado") falhas.push("o segundo recado nao veio como foi escrito");
        const esperado = alguem === null ? null : `${alguem.nome} ${alguem.sobrenome}`.trim();
        if (recados[0]!.quem !== esperado) falhas.push("o recado nao veio com o nome de quem escreveu");
        if (recados[1]!.quem !== null) falhas.push("recado sem autor veio com autor");
      }

      // O contador do card sai do quadro, com o resto do lote: uma consulta
      // por card seria uma consulta por lote a cada abertura da pagina.
      const noQuadro = (await listarOrdens(quadro.id)).find((o) => o.numero === criada.numero);
      if (noQuadro === undefined) falhas.push("a ordem com recado sumiu do quadro");
      else if (noQuadro.recados !== 2) falhas.push(`o card contou ${noQuadro.recados} recado(s), e sao 2`);

      if ((await prisma.eventoOrdem.count({ where: { numero: criada.numero } })) !== eventosAntes) {
        falhas.push("escrever recado gravou evento: a mesma frase apareceria duas vezes no mesmo card");
      }
      const depoisDoRecado = await prisma.ordemProducao.findUniqueOrThrow({ where: { numero: criada.numero } });
      if (depoisDoRecado.atualizadaEm.getTime() !== antesDoRecado.atualizadaEm.getTime()) {
        falhas.push("escrever recado mexeu na ultima atualizacao do lote: comentar nao e editar o lote");
      }
    }

    // 8c. Os anexos. Imagem so, e so do cofre do sistema: o endereco vai
    // direto para o src de uma <img> na tela de todo mundo que abre o lote.
    {
      const UMA = `/croqui/${"a".repeat(64)}.webp`;
      const OUTRA = `/croqui/${"b".repeat(64)}.webp`;
      for (const [caso, url] of [
        ["endereco de terceiro", "https://exemplo.com/foto.webp"],
        ["data: URL", "data:image/webp;base64,AAAA"],
        ["caminho fora da rota", "/uploads/foto.webp"],
        ["nome que nao e sha256", "/croqui/foto.webp"],
        ["outra extensao", `/croqui/${"a".repeat(64)}.svg`],
        ["vazio", ""],
      ] as const) {
        if ((await gravarAnexo(criada.numero, url, null)).ok) {
          falhas.push(`gravarAnexo aceitou ${caso}: o endereco vira src de <img> na tela`);
        }
      }
      if ((await gravarAnexo("OP-9998", UMA, null)).ok) falhas.push("gravarAnexo disse ok para ordem que nao existe");

      const eventosAntes = await prisma.eventoOrdem.count({ where: { numero: criada.numero } });
      const antesDoAnexo = await prisma.ordemProducao.findUniqueOrThrow({ where: { numero: criada.numero } });

      const alguem = await prisma.usuario.findFirst({ select: { id: true, nome: true, sobrenome: true } });
      if (!(await gravarAnexo(criada.numero, UMA, alguem?.id ?? null)).ok) {
        falhas.push("gravarAnexo recusou uma imagem do proprio cofre");
      }
      // O nome do arquivo e o sha256 do conteudo: a mesma foto duas vezes no
      // mesmo lote seria a mesma miniatura repetida, sem nada a dizer.
      if ((await gravarAnexo(criada.numero, UMA, null)).ok) falhas.push("gravarAnexo aceitou a mesma imagem duas vezes");
      if (!(await gravarAnexo(criada.numero, OUTRA, null)).ok) falhas.push("gravarAnexo recusou a segunda imagem");

      const anexos = await anexosDaOrdem(criada.numero);
      if (anexos.length !== 2) falhas.push(`o lote ficou com ${anexos.length} anexo(s), e foram presos 2`);
      else {
        if (anexos[0]!.url !== UMA) falhas.push("os anexos nao vieram do mais antigo para o mais novo");
        const esperado = alguem === null ? null : `${alguem.nome} ${alguem.sobrenome}`.trim();
        if (anexos[0]!.quem !== esperado) falhas.push("o anexo nao veio com o nome de quem anexou");
        if (anexos[1]!.quem !== null) falhas.push("anexo sem autor veio com autor");
      }

      const comAnexo = (await listarOrdens(quadro.id)).find((o) => o.numero === criada.numero);
      if (comAnexo === undefined) falhas.push("a ordem com anexo sumiu do quadro");
      else if (comAnexo.anexos !== 2) falhas.push(`o card contou ${comAnexo.anexos} anexo(s), e sao 2`);

      if ((await prisma.eventoOrdem.count({ where: { numero: criada.numero } })) !== eventosAntes) {
        falhas.push("anexar gravou evento: anexar nao muda campo nenhum do lote");
      }
      const depoisDoAnexo = await prisma.ordemProducao.findUniqueOrThrow({ where: { numero: criada.numero } });
      if (depoisDoAnexo.atualizadaEm.getTime() !== antesDoAnexo.atualizadaEm.getTime()) {
        falhas.push("anexar mexeu na ultima atualizacao do lote: anexar nao e editar o lote");
      }

      // Tirar sai so da lista do lote. O arquivo fica no cofre: o nome dele e
      // o sha256 do conteudo, e outro lote pode apontar para a mesma foto.
      if ((await apagarAnexo("nao-existe")).ok) falhas.push("apagarAnexo disse ok para anexo que nao existe");
      const primeiro = (await anexosDaOrdem(criada.numero))[0];
      if (primeiro !== undefined) {
        if (!(await apagarAnexo(primeiro.id)).ok) falhas.push("apagarAnexo recusou um anexo que existe");
        if ((await anexosDaOrdem(criada.numero)).some((a) => a.id === primeiro.id)) {
          falhas.push("apagarAnexo deixou o anexo preso ao lote");
        }
      }

      // Teto: a grade do card e miniatura, e cada linha e um arquivo no
      // volume de upload.
      for (let i = 0; i < MAXIMO_ANEXOS; i++) {
        await gravarAnexo(criada.numero, `/croqui/${i.toString(16).padStart(64, "0")}.webp`, null);
      }
      if ((await anexosDaOrdem(criada.numero)).length > MAXIMO_ANEXOS) {
        falhas.push(`o lote passou de ${MAXIMO_ANEXOS} anexos`);
      }
      if ((await gravarAnexo(criada.numero, `/croqui/${"f".repeat(64)}.webp`, null)).ok) {
        falhas.push(`gravarAnexo aceitou o anexo ${MAXIMO_ANEXOS + 1}`);
      }
    }

    await prisma.ordemProducao.delete({ where: { numero: criada.numero } });
    // O cascade e a unica saida do evento: historico de ordem que nao existe
    // mais nao responde pergunta nenhuma.
    if ((await prisma.eventoOrdem.count({ where: { numero: criada.numero } })) !== 0) {
      falhas.push("apagar a ordem deixou o historico orfao no banco");
    }
    if ((await prisma.comentarioOrdem.count({ where: { numero: criada.numero } })) !== 0) {
      falhas.push("apagar a ordem deixou os recados orfaos no banco");
    }
    if ((await prisma.anexoOrdem.count({ where: { numero: criada.numero } })) !== 0) {
      falhas.push("apagar a ordem deixou os anexos orfaos no banco");
    }
  }

  // 8d. O que a migration de fato deixou no banco, e nao o que o SQL diz que
  // ia deixar: cada quadro com exatamente uma coluna encerrando. Um quadro a
  // zero nao da erro nenhum — so faz o lote entregue voltar a poder atrasar.
  {
    const porQuadro = new Map<string, number>();
    for (const e of await prisma.etapaProducao.findMany({ select: { quadroId: true, encerra: true } })) {
      porQuadro.set(e.quadroId, (porQuadro.get(e.quadroId) ?? 0) + (e.encerra ? 1 : 0));
    }
    const errados = [...porQuadro.entries()].filter(([, n]) => n !== 1);
    if (errados.length > 0) {
      falhas.push(
        `${errados.length} quadro(s) com numero errado de coluna encerrando (${errados
          .map(([id, n]) => `${id}: ${n}`)
          .join(", ")}) — e exatamente 1 por quadro`,
      );
    }
  }

  // 9. As colunas, contra o banco. Criar, renomear e apagar sao o que a casa
  // faz na tela, e cada um tem um jeito proprio de estragar o quadro.
  const originais = await listarEtapas(quadro.id);
  const fim = originais[originais.length - 1];

  const nova = await criarEtapa(quadro.id, { rotulo: "Enfesto (portao)", cor: "indigo" });
  if (nova.ok) criados.etapas.push(nova.id);
  if (!nova.ok) falhas.push(`criarEtapa recusou coluna valida: ${nova.erros.join("; ")}`);
  else {
    const comNova = await listarEtapas(quadro.id);
    // Entra no fim da FILA — isso mudou quando quem encerra virou campo. O que
    // nao pode mudar e o fim do FLUXO: a coluna nova nasce sem a marca, e
    // quem encerrava continua encerrando.
    if (comNova[comNova.length - 1]?.id !== nova.id) falhas.push("a coluna nova nao entrou no fim da fila");
    if (comNova.find((e) => e.id === nova.id)?.encerra === true) {
      falhas.push("a coluna nova nasceu encerrando o lote sem ninguem pedir");
    }
    if (!encerraOLote(comNova, fim.id)) {
      falhas.push("criar coluna tirou a marca de quem encerrava: o fim do fluxo mudou de lugar sozinho");
    }
    // Posicao sem buraco e sem empate: duas colunas no mesmo lugar sairiam
    // em ordem que o Postgres escolhe, e o quadro mudaria de forma sozinho.
    if (comNova.some((e, i) => e.posicao !== i)) falhas.push("as posicoes das colunas sairam com buraco ou empate");

    // Nome repetido: duas colunas que ninguem distingue ao mover um lote.
    const repetida = await criarEtapa(quadro.id, { rotulo: "enfesto (PORTAO)", cor: "indigo" });
    if (repetida.ok) {
      falhas.push("criarEtapa aceitou nome repetido (so a caixa alta mudou)");
      await prisma.etapaProducao.delete({ where: { id: repetida.id } });
    }

    // Renomear nao pode encostar em lote nenhum: a OP guarda o id.
    const lote = await criarOrdem({ ...base, etapa: nova.id });
    if (lote.ok) criados.ordens.push(lote.numero);
    if (!lote.ok) falhas.push(`criarOrdem recusou a coluna recem-criada: ${lote.erros.join("; ")}`);
    else {
      const renomeada = await editarEtapa(nova.id, { rotulo: "Enfesto e risco (portao)", cor: "indigo" });
      if (!renomeada.ok) falhas.push(`editarEtapa recusou nome valido: ${renomeada.erros.join("; ")}`);
      const depois = await prisma.ordemProducao.findUniqueOrThrow({ where: { numero: lote.numero } });
      if (depois.etapa !== nova.id) falhas.push("renomear a coluna mexeu na etapa do lote: a OP guarda o id, nao o rotulo");
      // O historico guarda o rotulo do dia do movimento. Reescrito para casar
      // com o nome de hoje, deixaria de ser historico.
      const h = await historicoDaOrdem(lote.numero);
      if (h.at(-1)?.para !== "Enfesto (portao)") {
        falhas.push(`renomear reescreveu o historico: o evento de criacao diz "${h.at(-1)?.para}"`);
      }
      if ((await editarEtapa(nova.id, { rotulo: "   ", cor: "indigo" })).ok) {
        falhas.push("editarEtapa aceitou nome em branco");
      }
      if ((await editarEtapa(nova.id, { rotulo: fim.rotulo, cor: "indigo" })).ok) {
        falhas.push("editarEtapa aceitou o nome de outra coluna");
      }

      // Trocar so a cor, com o nome que a coluna ja tem: e o caso que o C4
      // existe para resolver, e o que um check de duplicata sem `e.id !== id`
      // recusaria dizendo que a coluna ja existe — ela mesma.
      const recolorida = await editarEtapa(nova.id, { rotulo: "Enfesto e risco (portao)", cor: "turquesa" });
      if (!recolorida.ok) falhas.push(`editarEtapa recusou trocar so a cor: ${recolorida.erros.join("; ")}`);
      const corGravada = (await listarEtapas(quadro.id)).find((e) => e.id === nova.id)?.cor;
      if (corGravada !== "turquesa") falhas.push(`editarEtapa nao gravou a cor: a coluna ficou "${corGravada}"`);
      // Cor fora da paleta nao entra: o Tailwind compila as classes no build,
      // entao um id inventado pinta a coluna de nada.
      if ((await editarEtapa(nova.id, { rotulo: "Enfesto e risco (portao)", cor: "fucsia-neon" })).ok) {
        falhas.push("editarEtapa aceitou cor fora da paleta");
      }
      const aposCor = await prisma.ordemProducao.findUniqueOrThrow({ where: { numero: lote.numero } });
      if (aposCor.etapa !== nova.id) falhas.push("trocar a cor da coluna mexeu na etapa do lote");
      if ((await historicoDaOrdem(lote.numero)).length !== h.length) {
        falhas.push("trocar a cor gravou evento no historico: o lote nao mudou de lugar");
      }

      // Apagar move os lotes e deixa rastro: lote que troca de coluna sem
      // evento e lote que alguem procura na coluna errada amanha.
      const antesDoApagar = (await historicoDaOrdem(lote.numero)).length;
      const apagada = await apagarEtapa(nova.id, fim.id);
      if (!apagada.ok) falhas.push(`apagarEtapa recusou um caso valido: ${apagada.erros.join("; ")}`);
      else if (apagada.movidos !== 1) falhas.push(`apagarEtapa disse ter movido ${apagada.movidos} lote(s), e era 1`);
      const mudado = await prisma.ordemProducao.findUniqueOrThrow({ where: { numero: lote.numero } });
      if (mudado.etapa !== fim.id) falhas.push("apagar a coluna deixou o lote apontando para coluna que nao existe");
      if ((await historicoDaOrdem(lote.numero)).length !== antesDoApagar + 1) {
        falhas.push("apagar a coluna moveu o lote sem gravar evento: o historico perde o pulo");
      }
      if ((await listarEtapas(quadro.id)).some((e) => e.id === nova.id)) falhas.push("apagarEtapa nao apagou a coluna");
      await prisma.ordemProducao.delete({ where: { numero: lote.numero } });
    }
    await prisma.etapaProducao.deleteMany({ where: { id: nova.id } });
  }

  // A ultima coluna nao se apaga: sem ela, a anterior herdaria em silencio o
  // papel de encerrar o lote.
  if ((await apagarEtapa(fim.id, originais[0].id)).ok) {
    falhas.push("apagarEtapa apagou a coluna que encerra o lote");
    // Repoe o que a falha derrubou. Este portao mexe no quadro de verdade, e
    // coluna estrutural apagada por uma regressao deixaria a casa sem fim de
    // fluxo depois de um `npm run check` que so devia acusar o problema.
    await prisma.etapaProducao.create({ data: { ...fim, quadroId: quadro.id } });
  }
  if ((await apagarEtapa(originais[0].id, originais[0].id)).ok) {
    falhas.push("apagarEtapa aceitou mandar os lotes para a propria coluna apagada");
  }
  if ((await apagarEtapa("coluna-que-nao-existe", fim.id)).ok) falhas.push("apagarEtapa aceitou coluna inventada");
  if ((await apagarEtapa(originais[0].id, "coluna-que-nao-existe")).ok) {
    falhas.push("apagarEtapa aceitou destino inventado");
  }
  if ((await listarEtapas(quadro.id)).length !== originais.length) {
    falhas.push("o portao deixou coluna de teste no banco");
  }

  // 10. Varios quadros. O que um quadro tem nao aparece no outro, e e isso
  // que faz dois fluxos serem dois fluxos: sem a separacao, criar o segundo
  // quadro so acrescentaria colunas ao primeiro.
  const antesDosQuadros = await listarQuadros();
  const NOME_DO_OUTRO = "Acabamento (portao)";
  // A marca da casa e lida antes de criar: o quadro novo leva a porta quando
  // o sistema nao tem nenhuma (o banco da CI nasce assim), e a guardada aqui e
  // a que volta no fim.
  criados.porta = (await prisma.etapaProducao.findFirst({ where: { recebeFicha: true }, select: { id: true } }))?.id ?? null;
  const outro = await criarQuadro(NOME_DO_OUTRO);
  if (!outro.ok) falhas.push(`criarQuadro recusou um nome valido: ${outro.erros.join("; ")}`);
  else {
    criados.quadros.push(outro.id);

    const portasDoOutro = (await listarEtapas(outro.id)).filter((e) => e.recebeFicha);
    if (criados.porta !== null && portasDoOutro.length > 0) {
      falhas.push("criarQuadro levou a porta de entrada que ja estava noutro quadro");
    }
    if (criados.porta === null && (portasDoOutro.length !== 1 || portasDoOutro[0].posicao !== 0)) {
      falhas.push("criarQuadro, num sistema sem porta de entrada, nao a pos na primeira coluna");
    }
    // Daqui em diante o portao roda igual nos dois bancos: sem a porta no
    // quadro de teste, senao ela esconde as outras recusas de apagarQuadro.
    if (criados.porta === null) {
      await prisma.etapaProducao.updateMany({ where: { quadroId: outro.id }, data: { recebeFicha: false } });
    }

    // Quadro nasce com colunas: sem elas nao aceita OP nenhuma, e nao ha tela
    // para consertar isso depois.
    const colunasNovas = await listarEtapas(outro.id);
    if (colunasNovas.length !== COLUNAS_DO_QUADRO_NOVO.length) {
      falhas.push(`o quadro novo nasceu com ${colunasNovas.length} coluna(s), e nascem ${COLUNAS_DO_QUADRO_NOVO.length}`);
    }
    if (colunasNovas.length < 2) falhas.push("o quadro novo nasceu sem fluxo: precisa de uma coluna de trabalho e a que encerra");
    if (colunasNovas.some((e, i) => e.posicao !== i)) {
      falhas.push("as posicoes do quadro novo sairam com buraco ou empate");
    }

    // 9b. Quem encerra, e como a marca anda. Tudo neste quadro descartavel:
    // reordenar e remarcar o quadro de verdade da casa e mexer no chao de
    // fabrica para provar uma regra.
    {
      const comMarca = colunasNovas.filter((e) => e.encerra);
      if (comMarca.length !== 1) {
        falhas.push(`o quadro novo nasceu com ${comMarca.length} coluna(s) encerrando, e e exatamente 1`);
      }
      if (comMarca[0]?.id !== colunasNovas[colunasNovas.length - 1]?.id) {
        falhas.push("o quadro novo nao nasceu com a ultima coluna encerrando");
      }

      const [primeira, meio, ultima] = colunasNovas;

      // Desmarcar a unica que encerra deixaria o quadro sem fim de fluxo, e
      // tudo que saiu da fabrica voltaria a poder atrasar sem aviso.
      const desmarcar = await editarEtapa(ultima.id, { rotulo: ultima.rotulo, cor: ultima.cor, encerra: false });
      if (desmarcar.ok) falhas.push("editarEtapa desligou a unica coluna que encerra o lote");
      if ((await listarEtapas(outro.id)).filter((e) => e.encerra).length !== 1) {
        falhas.push("o quadro ficou sem (ou com duas) coluna que encerra depois da recusa");
      }

      // A marca MUDA DE LUGAR: marcar outra tira a da anterior, e sem passo
      // nenhum em que o quadro fique sem fim.
      const remarcar = await editarEtapa(meio.id, { rotulo: meio.rotulo, cor: meio.cor, encerra: true });
      if (!remarcar.ok) falhas.push(`editarEtapa recusou mudar quem encerra: ${remarcar.erros.join("; ")}`);
      const depoisDeRemarcar = await listarEtapas(outro.id);
      if (!encerraOLote(depoisDeRemarcar, meio.id)) falhas.push("marcar outra coluna nao a fez encerrar o lote");
      if (encerraOLote(depoisDeRemarcar, ultima.id)) falhas.push("duas colunas encerrando o lote no mesmo quadro");
      // Quem encerra nao e mais a ultima da fila. E essa a diferenca entre a
      // regra nova e a antiga: numa lista onde as duas coincidem, as duas
      // regras passariam igual.
      if (depoisDeRemarcar[depoisDeRemarcar.length - 1]?.id === meio.id) {
        falhas.push("o teste nao distingue a regra nova da antiga: quem encerra ficou sendo a ultima");
      }

      // E so deste quadro: a marca dos outros 20 nao se mexe.
      if ((await listarEtapas(quadro.id)).filter((e) => e.encerra).length !== 1) {
        falhas.push("remarcar neste quadro mexeu na coluna que encerra do quadro da casa");
      }

      // Apagar quem encerra continua recusado — agora pela marca, e nao por
      // ser a ultima. `meio` nao e a ultima, entao so a regra nova a protege.
      if ((await apagarEtapa(meio.id, primeira.id)).ok) {
        falhas.push("apagarEtapa apagou a coluna que encerra so porque ela nao era a ultima");
      }

      // 9c. Reordenar. Nenhum lote muda de coluna: a fila e que muda.
      const ordemAntes = (await listarEtapas(outro.id)).map((e) => e.rotulo);
      if (!(await moverEtapa(primeira.id, ultima.id)).ok) falhas.push("moverEtapa recusou levar a coluna para a direita");
      const paraDireita = await listarEtapas(outro.id);
      if (paraDireita[paraDireita.length - 1]?.id !== primeira.id) {
        falhas.push("mover para a direita nao pos a coluna no lugar do destino");
      }
      if (paraDireita.some((e, i) => e.posicao !== i)) falhas.push("reordenar deixou posicao com buraco ou empate");
      if (paraDireita.length !== colunasNovas.length) falhas.push("reordenar perdeu ou duplicou coluna");

      // De volta, pela esquerda: as duas direcoes, porque so uma delas precisa
      // do ajuste de indice e a outra passaria com a conta errada.
      if (!(await moverEtapa(primeira.id, paraDireita[0].id)).ok) {
        falhas.push("moverEtapa recusou levar a coluna para a esquerda");
      }
      const paraEsquerda = await listarEtapas(outro.id);
      if (paraEsquerda[0]?.id !== primeira.id) falhas.push("mover para a esquerda nao pos a coluna no lugar do destino");
      if (paraEsquerda.map((e) => e.rotulo).join("|") !== ordemAntes.join("|")) {
        falhas.push("ir e voltar nao devolveu a fila a ordem original");
      }
      // Reordenar nao mexe em quem encerra: sao duas coisas separadas desde
      // que o fim do fluxo deixou de ser derivado da posicao.
      if (!encerraOLote(paraEsquerda, meio.id)) falhas.push("reordenar mudou quem encerra o lote");

      // Fronteira: coluna inventada, e coluna de outro quadro. A segunda
      // levaria os lotes dela para fora do quadro sem nada dizer.
      if ((await moverEtapa(primeira.id, "coluna-que-nao-existe")).ok) falhas.push("moverEtapa aceitou destino inventado");
      if ((await moverEtapa("coluna-que-nao-existe", primeira.id)).ok) falhas.push("moverEtapa aceitou coluna inventada");
      if ((await moverEtapa(primeira.id, fim.id)).ok) falhas.push("moverEtapa aceitou destino de outro quadro");
      if ((await listarEtapas(outro.id)).map((e) => e.rotulo).join("|") !== ordemAntes.join("|")) {
        falhas.push("uma recusa de moverEtapa mexeu na fila assim mesmo");
      }

      // 9d. O hex, ida e volta pelo banco. A paleta compila classe; o hex vai
      // como texto, e tem de voltar como texto — truncado ou normalizado, a
      // coluna sai sem cor.
      const HEX = "#2E7D32";
      const pintada = await editarEtapa(primeira.id, { rotulo: primeira.rotulo, cor: HEX });
      if (!pintada.ok) falhas.push(`editarEtapa recusou um hex valido: ${pintada.erros.join("; ")}`);
      const corDoBanco = (await listarEtapas(outro.id)).find((e) => e.id === primeira.id)?.cor ?? "";
      if (corDoBanco !== HEX) falhas.push(`o hex voltou do banco como "${corDoBanco}", e foi gravado "${HEX}"`);
      if (!ehHex(corDoBanco)) falhas.push("o que voltou do banco nao passa por ehHex: a tela o desenharia como cor da paleta");
      if (corDaEtapa(corDoBanco).style === undefined) falhas.push("a cor lida do banco nao gerou style: a coluna sairia sem cor");
      // E o CSS injetado nao entra nem por aqui, que e o caminho que a tela usa.
      if ((await editarEtapa(primeira.id, { rotulo: primeira.rotulo, cor: "#2E7D32; color: red" })).ok) {
        falhas.push("editarEtapa aceitou hex com CSS pendurado");
      }
      await editarEtapa(primeira.id, { rotulo: primeira.rotulo, cor: primeira.cor });
    }

    // A separacao, nos dois sentidos: nenhuma coluna de um aparece no outro.
    const daCasa = await listarEtapas(quadro.id);
    if (daCasa.some((e) => colunasNovas.some((n) => n.id === e.id))) {
      falhas.push("as colunas dos dois quadros se misturaram: o quadro deixou de separar fluxo");
    }
    if (daCasa.length !== originais.length) {
      falhas.push("criar um quadro mexeu nas colunas do quadro da casa");
    }

    // O mesmo nome em dois quadros e o caso normal: todo quadro tem o seu fim
    // de fluxo, e nenhum deles e o do outro.
    // Banco zerado nasce com a casa nas mesmas colunas de partida do quadro de
    // teste: a homonima dele sai do caminho, senao a recusa seria a certa (o
    // nome repetiria DENTRO do quadro de teste) e o portao reprovaria a toa.
    const homonima = (await listarEtapas(outro.id)).find((e) => e.rotulo === originais[0].rotulo);
    if (homonima) await prisma.etapaProducao.update({ where: { id: homonima.id }, data: { rotulo: `${homonima.rotulo} (portao)` } });
    const repetidoNoOutro = await criarEtapa(outro.id, { rotulo: originais[0].rotulo, cor: "indigo" });
    if (!repetidoNoOutro.ok) {
      falhas.push(`criarEtapa recusou em outro quadro um nome que so existe no da casa: ${repetidoNoOutro.erros.join("; ")}`);
    } else await prisma.etapaProducao.delete({ where: { id: repetidoNoOutro.id } });
    if (homonima) await prisma.etapaProducao.update({ where: { id: homonima.id }, data: { rotulo: homonima.rotulo } });

    // O lote atravessa quadro pelo seletor do card, e o historico tem de dizer
    // para onde. Os quadros da casa repetem "A fazer" e "Concluído": gravado
    // so o rotulo, a linha sairia "moveu de A fazer para A fazer".
    const loteDaCasa = await criarOrdem({ ...base, etapa: originais[0].id });
    if (!loteDaCasa.ok) falhas.push(`criarOrdem recusou lote no quadro da casa: ${loteDaCasa.erros.join("; ")}`);
    else {
      criados.ordens.push(loteDaCasa.numero);
      const atravessou = await moverOrdem(loteDaCasa.numero, colunasNovas[0].id);
      if (!atravessou.ok) {
        falhas.push(`moverOrdem recusou levar o lote para outro quadro: ${atravessou.erros.join("; ")}`);
      }
      // Atravessou de verdade: o quadro de destino o mostra, o de origem nao.
      if (!(await listarOrdens(outro.id)).some((o) => o.numero === loteDaCasa.numero)) {
        falhas.push("o lote nao chegou ao quadro de destino: mover entre quadros nao moveu nada");
      }
      if ((await listarOrdens(quadro.id)).some((o) => o.numero === loteDaCasa.numero)) {
        falhas.push("o lote ficou nos dois quadros: listarOrdens deixou de filtrar pelo quadro");
      }
      const viagem = (await historicoDaOrdem(loteDaCasa.numero)).find((e) => e.tipo === "moveu");
      if (viagem === undefined) {
        falhas.push("atravessar quadro nao deixou evento: o lote muda de fabrica sem registro");
      } else if (!viagem.de.includes(quadro.nome) || !viagem.para.includes(NOME_DO_OUTRO)) {
        falhas.push(
          `o evento da travessia nao diz os quadros ("${viagem.de}" -> "${viagem.para}"): com o rotulo repetido nos quadros, o historico fica ilegivel`,
        );
      }
      // De volta ao quadro da casa, e dentro dele o nome do quadro nao se
      // repete em cada linha do historico.
      await moverOrdem(loteDaCasa.numero, originais[0].id);
      const volta = await moverOrdem(loteDaCasa.numero, originais[1].id);
      if (!volta.ok) falhas.push(`moverOrdem recusou mover dentro do mesmo quadro: ${volta.erros.join("; ")}`);
      const dentro = (await historicoDaOrdem(loteDaCasa.numero)).find(
        (e) => e.tipo === "moveu" && e.para === originais[1].rotulo,
      );
      if (dentro === undefined) {
        falhas.push("mover dentro do quadro passou a escrever o nome do quadro: repeticao em toda linha do historico");
      }
      if ((await apagarEtapa(originais[1].id, colunasNovas[0].id)).ok) {
        falhas.push("apagarEtapa mandou os lotes para a coluna de outro quadro");
      }

      // Mover tudo de uma vez (22/12/2026): a coluna inteira atravessa para
      // a coluna de outro quadro, cada lote com o seu evento. A origem e a do
      // quadro de teste, para o portao nunca levar lote de verdade da casa.
      await moverOrdem(loteDaCasa.numero, colunasNovas[0].id);
      const emLote = await moverLotesDaColuna(colunasNovas[0].id, originais[1].id);
      if (!emLote.ok) falhas.push(`moverLotesDaColuna recusou um caso valido: ${emLote.erros.join("; ")}`);
      else if (emLote.movidos !== 1) falhas.push(`moverLotesDaColuna disse ter movido ${emLote.movidos}, e era 1`);
      const ondeFicou = await prisma.ordemProducao.findUnique({ where: { numero: loteDaCasa.numero }, select: { etapa: true } });
      if (ondeFicou?.etapa !== originais[1].id) falhas.push("moverLotesDaColuna nao levou o lote para a coluna escolhida");
      const rastro = (await historicoDaOrdem(loteDaCasa.numero)).find(
        (e) => e.tipo === "moveu" && e.de === `${NOME_DO_OUTRO} · ${colunasNovas[0].rotulo}`,
      );
      if (rastro === undefined) falhas.push("moverLotesDaColuna moveu sem deixar no historico de que quadro o lote saiu");
      // A coluna de origem acabou de se esvaziar: mover "nada" e recusa em frase,
      // e nao um ok que fecha o dialogo sem dizer que nao havia lote.
      if ((await moverLotesDaColuna(colunasNovas[0].id, originais[1].id)).ok) {
        falhas.push("moverLotesDaColuna aceitou mover uma coluna vazia");
      }
      if ((await moverLotesDaColuna(colunasNovas[0].id, colunasNovas[0].id)).ok) {
        falhas.push("moverLotesDaColuna aceitou mandar os lotes para a propria coluna");
      }
      if ((await moverLotesDaColuna(colunasNovas[0].id, "coluna-que-nao-existe")).ok) {
        falhas.push("moverLotesDaColuna aceitou destino inventado");
      }
      if ((await moverLotesDaColuna("coluna-que-nao-existe", originais[1].id)).ok) {
        falhas.push("moverLotesDaColuna aceitou coluna inventada");
      }
      await prisma.ordemProducao.delete({ where: { numero: loteDaCasa.numero } });
    }

    // Nome repetido e nome em branco: dois quadros que ninguem distingue no
    // seletor, e um sem nome nenhum.
    const repetido = await criarQuadro("acabamento (PORTAO)");
    if (repetido.ok) falhas.push("criarQuadro aceitou nome repetido (so a caixa alta mudou)");
    // Pelo nome, e nao por uma recusa qualquer: com a casa perto do teto de
    // quadros, esta regra passava verde recusada pelo LIMITE, provando nada
    // sobre o nome — o mesmo buraco que a cor "ameixa" ja abriu na paleta.
    else if (!repetido.erros.some((e) => e.includes("Já existe um quadro"))) {
      falhas.push(`criarQuadro recusou o nome repetido por outro motivo: ${repetido.erros.join("; ")}`);
    }
    if ((await criarQuadro("   ")).ok) falhas.push("criarQuadro aceitou nome em branco");

    // 11. A engrenagem do quadro: renomear e apagar.
    if ((await renomearQuadro(outro.id, "   ")).ok) falhas.push("renomearQuadro aceitou nome em branco");
    if ((await renomearQuadro(outro.id, quadro.nome)).ok) {
      falhas.push("renomearQuadro aceitou o nome de outro quadro");
    }
    if ((await renomearQuadro("00000000-0000-0000-0000-000000000000", "x")).ok) {
      falhas.push("renomearQuadro disse ok para quadro que nao existe");
    }
    // O proprio nome passa: sem isto, salvar sem mexer no nome seria recusado.
    if (!(await renomearQuadro(outro.id, NOME_DO_OUTRO)).ok) {
      falhas.push("renomearQuadro recusou o quadro regravando o proprio nome");
    }
    const RENOMEADO = "Acabamento II (portao)";
    if (!(await renomearQuadro(outro.id, RENOMEADO)).ok) falhas.push("renomearQuadro recusou um nome valido");
    if ((await listarQuadros()).find((q) => q.id === outro.id)?.nome !== RENOMEADO) {
      falhas.push("renomearQuadro nao mudou o nome do quadro");
    }
    // Renomear nao pode mexer em coluna: o lote guarda o id dela.
    if ((await listarEtapas(outro.id)).length !== COLUNAS_DO_QUADRO_NOVO.length) {
      falhas.push("renomear o quadro mexeu nas colunas dele");
    }

    // Quadro com lote dentro nao se apaga: o lote e trabalho da fabrica, e
    // apagar o quadro o levaria junto sem aviso.
    const colunaDoOutro = (await listarEtapas(outro.id))[0]!;
    const refem = await criarOrdem({ ...base, etapa: colunaDoOutro.id });
    if (!refem.ok) falhas.push(`criarOrdem recusou o lote refem: ${refem.erros.join("; ")}`);
    else {
      criados.ordens.push(refem.numero);
      if ((await apagarQuadro(outro.id)).ok) falhas.push("apagarQuadro levou junto um quadro com lote dentro");
      await prisma.eventoOrdem.deleteMany({ where: { numero: refem.numero } });
      await prisma.ordemProducao.delete({ where: { numero: refem.numero } });
    }

    // O quadro que tem a porta de entrada tambem nao se apaga, nem a propria
    // coluna: a ficha seguinte nasceria sem lote e ninguem veria por que.
    // A marca da casa e guardada e devolvida — portao que muda por onde a
    // ficha de verdade entra e portao que quebra a casa.
    await editarEtapa(colunaDoOutro.id, { rotulo: colunaDoOutro.rotulo, cor: colunaDoOutro.cor, recebeFicha: true });
    if ((await apagarQuadro(outro.id)).ok) falhas.push("apagarQuadro levou junto o quadro da coluna de entrada");
    // Sem o `!`: se uma recusa acima tiver deixado passar, o quadro ja nao
    // existe aqui — e o portao tem de dizer isso em vez de morrer na linha
    // seguinte com a falha de verdade ainda nao impressa.
    const destinoQualquer = (await listarEtapas(outro.id)).find((e) => e.id !== colunaDoOutro.id);
    if (destinoQualquer === undefined) {
      falhas.push("o quadro do portao sumiu antes da hora: alguma recusa de apagarQuadro deixou passar");
    } else if ((await apagarEtapa(colunaDoOutro.id, destinoQualquer.id)).ok) {
      falhas.push("apagarEtapa apagou a coluna por onde a ficha nova entra");
    }
    await editarEtapa(colunaDoOutro.id, { rotulo: colunaDoOutro.rotulo, cor: colunaDoOutro.cor, recebeFicha: false });
    if (criados.porta !== null) {
      await prisma.etapaProducao.update({ where: { id: criados.porta }, data: { recebeFicha: true } });
    }

    // A quarta recusa de apagarQuadro — "este e o unico quadro do sistema" —
    // nao e conferida aqui, e o resumo abaixo nao a promete: ela so dispara
    // com um quadro no banco, e o portao roda contra o banco da casa, que tem
    // dezenove. Cobri-la exigiria o portao tentar apagar o quadro da casa.
    // Mutada (count() <= 1 -> <= 0), o portao passa verde: a guarda esta sem
    // rede, e e no primeiro dia de uma instalacao nova que ela importa.
    //
    // Vazio, ele se apaga — e leva as colunas junto, senao o Restrict do
    // banco mataria a tela em vez de avisar.
    if (!(await apagarQuadro(outro.id)).ok) falhas.push("apagarQuadro recusou um quadro vazio");
    if ((await listarEtapas(outro.id)).length !== 0) falhas.push("apagar o quadro deixou as colunas dele no banco");
    if ((await apagarQuadro(outro.id)).ok) falhas.push("apagarQuadro disse ok para quadro que nao existe");
  }
  if ((await listarQuadros()).length !== antesDosQuadros.length) {
    falhas.push("o portao deixou quadro de teste no banco");
  }

  if (await prisma.ordemProducao.findFirst({ where: { oficina: "", pecas: 10, referencia: null } })) {
    // So falha se o portao tiver deixado a sua propria ordem para tras: a
    // busca e exatamente a forma da ordem de teste.
    falhas.push("o portao deixou ordem de teste no banco");
  }

  // A limpeza roda tambem quando o portao falha, e nao so quando ele morre:
  // falha e justamente a corrida com mais chance de ter deixado quadro, coluna
  // ou lote de teste dentro do quadro da casa.
  if (falhas.length) {
    await limpar().catch(() => {});
    console.error(`ordens: ${falhas.length} falha(s)`);
    for (const f of falhas) console.error(`  - ${f}`);
    process.exit(1);
  }
  console.log(
    `ordens: colunas vindas do banco com ${CORES_ETAPA.length} cores compiladas e atrasado fora delas, coluna nova entrando no fim da fila sem herdar o fim do fluxo, quem encerra o lote sendo a coluna MARCADA e nao a ultima (a marca so muda de lugar, nunca se desliga, nao atravessa quadro, e a coluna que encerra nao se apaga mesmo no meio da fila), reordenar nos dois sentidos sem mexer em lote, em evento nem em quem encerra, e recusando destino inventado ou de outro quadro, a migration marcando uma coluna por quadro pela maior posicao e o banco confirmando que marcou, cor da paleta compilando classe e o hex digitado derivando par claro/noturno conferido em 4.5:1, com hex curto, sem #, por nome do CSS e com CSS pendurado recusados na coluna e na etiqueta, e o hex voltando do banco intacto, mudar nome e cor da coluna nao toca em lote, nao reescreve historico e nao grava evento, apagar move os lotes com evento, numero OP comecando na 2055 com buraco reaproveitado e pool cheio recusado, tempo na coluna derivado da data gravada, atraso so em lote em producao, schema recusa ${recusadas} invalidas e referencia inventada, mover grava etapa/data/evento na mesma transacao, editar o card deixa um evento por campo sem mover o lote nem reiniciar o relogio da coluna, salvar sem mudanca nao grava nada e o historico nao se apaga, recado com autor que entra na ordem em que foi dito, conta no card, nao vira evento, nao mexe na ultima atualizacao do lote e sai junto com o lote, anexo so do cofre do sistema (endereco de terceiro, data: e nome fora do sha256 recusados), sem repetir a mesma foto no lote, com teto, autor, contagem no card, tambem sem evento e sem mexer na atualizacao, e tirar saindo so da lista, quadro novo nascendo com ${COLUNAS_DO_QUADRO_NOVO.length} colunas proprias, lote atravessando quadro pelo card com os dois quadros no evento e o nome do quadro fora do evento de dentro do mesmo quadro, e a engrenagem do quadro renomeando (sem tocar nas colunas) e apagando so o quadro vazio que nao tem a coluna de entrada — conferido contra o banco.`,
  );
  process.exit(0);
}

// A limpeza roda tambem quando o portao morre no meio. Ele cria coluna e lote
// no quadro de verdade: sobra dali aparece na tela como trabalho da casa.
main().catch(async (erro) => {
  await limpar().catch(() => {});
  // As falhas que o portao ja tinha achado saem antes do tombo: sem isto, uma
  // regra que disparou e so depois derrubou o portao aparece como TypeError, e
  // o diagnostico de verdade some da tela.
  for (const f of falhas) console.error(`  - ${f}`);
  console.error("ordens: erro inesperado", erro);
  process.exit(1);
});
