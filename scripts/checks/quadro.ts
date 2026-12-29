// O que o quadro mostra: busca, filtro e ordenacao.
//
// O risco aqui e silencioso. Filtro que esconde demais e card que a casa jura
// ter perdido; ordenacao errada poe o lote que entrega amanha no pe da
// coluna, onde ninguem olha. Nenhum dos dois da erro em lugar nenhum — por
// isso a regra mora em funcao pura, e e aqui que ela e conferida.
import { normalizar } from "@/lib/busca";
import {
  type EtapaOrdem,
} from "@/lib/ordens";
import {
  FILTRO_VAZIO,
  INTERVALO_FOLGA,
  INTERVALO_RESERVA,
  ORDENACOES,
  ROTA_AO_VIVO,
  TODO_QUADRO,
  avisoEhMeu,
  combinaBusca,
  filtrarOrdens,
  ordenarOrdens,
  podeAtualizar,
  quantosFiltros,
  temFiltro,
  type FiltroOrdens,
  type OrdemNoQuadro,
} from "@/lib/quadro";
import { ler } from "../ler";

const falhas: string[] = [];

const ETAPAS: EtapaOrdem[] = [
  { id: "corte", rotulo: "Corte", cor: "coral", posicao: 0, recebeFicha: false, encerra: false },
  { id: "costura", rotulo: "Costura", cor: "azul", posicao: 1, recebeFicha: false, encerra: false },
  { id: "fim", rotulo: "Concluído", cor: "verde", posicao: 2, recebeFicha: false, encerra: true },
];

const AGORA = new Date("2027-01-20T12:00:00.000Z");
const dia = (iso: string | null) => (iso === null ? null : new Date(`${iso}T00:00:00.000Z`));

function op(n: string, extra: Partial<OrdemNoQuadro> = {}): OrdemNoQuadro {
  return {
    numero: n,
    etapa: "corte",
    oficina: "",
    referencia: null,
    peca: null,
    marca: null,
    entregaEm: null,
    entrouNaEtapaEm: new Date("2027-01-10T12:00:00.000Z"),
    tags: [],
    ...extra,
  };
}

const numeros = (os: readonly OrdemNoQuadro[]) => os.map((o) => o.numero).join(",");
const filtro = (p: Partial<FiltroOrdens>): FiltroOrdens => ({ ...FILTRO_VAZIO, ...p });

// 1. A busca. Sem acento e sem caixa dos dois lados: quem digita "macacao"
// tem de achar "Macacão", senao a barra so serve para quem lembra do til.
const macacao = op("OP-2055", { peca: "Macacão Pantalona", oficina: "Mesa 01", referencia: "0012027", marca: "OKEY" });
for (const termo of ["macacao", "MACACÃO", "  pantalona  ", "OP-2055", "op-2055", "mesa 01", "0012027", "okey", ""]) {
  if (!combinaBusca(macacao, termo)) falhas.push(`a busca nao achou o lote por "${termo}"`);
}
if (combinaBusca(macacao, "vestido")) falhas.push("a busca achou um lote que nao tem nada do termo");
// A busca nao pega o que o card nao mostra: a etapa e filtro, nao texto
// livre. Casar com ela por acaso faria "corte" trazer o quadro inteiro, sem
// explicacao na tela.
if (combinaBusca(op("OP-2056", { peca: null }), "corte")) {
  falhas.push("a busca casou com a etapa: termo que nao esta escrito no card traz lote");
}

// 1-bis. O texto guardado por lote tem de dizer o mesmo que olhar campo por
// campo. A busca parou de normalizar os cinco campos a cada tecla e passou a
// ler um texto guardado por objeto; se os dois discordarem, a barra esconde
// lote que existe sem dar erro em lugar nenhum.
const comoAntes = (o: OrdemNoQuadro, termo: string) => {
  const t = normalizar(termo);
  if (t === "") return true;
  return [o.numero, o.peca ?? "", o.oficina, o.referencia ?? "", o.marca ?? ""].some((campo) =>
    normalizar(campo).includes(t),
  );
};
const amostra = [
  macacao,
  op("OP-2060", { peca: "Vestido Flacon", oficina: "Mesa 02", referencia: "0022027", marca: "LOV CLUB" }),
  op("OP-2061"),
];
// "010012027" e o termo que atravessa dois campos: a oficina "Mesa 01" termina
// em 01 e a referencia e "0012027". Sem separador entre os campos, o texto
// guardado casaria com algo que nao esta escrito em campo nenhum.
for (const o of amostra) {
  for (const termo of ["macacao", "MACACÃO", "vestido", "mesa", "mesa 02", "0022027", "lov club", "okey", "op-206", "010012027", "", "   ", "zzz"]) {
    if (combinaBusca(o, termo) !== comoAntes(o, termo)) {
      falhas.push(`o texto guardado discorda de olhar campo por campo: ${o.numero} com "${termo}"`);
    }
  }
}
// Dois lotes sao dois objetos: o texto de um nao responde pelo outro.
if (combinaBusca(op("OP-2062", { peca: "Blusa Canelada" }), "vestido")) {
  falhas.push("o texto guardado de um lote vazou para outro");
}

// 2. Os filtros, um a um e combinados.
const lotes = [
  op("OP-2055", { entregaEm: dia("2027-01-10"), tags: [{ id: "urgente" }] }),
  op("OP-2056", { entregaEm: dia("2027-01-30"), tags: [{ id: "refazer" }] }),
  op("OP-2057", { entregaEm: null, tags: [{ id: "urgente" }, { id: "refazer" }] }),
  // Na coluna que encerra o lote, e com a entrega vencida: ja saiu da
  // fabrica, entao nao atrasa.
  op("OP-2058", { etapa: "fim", entregaEm: dia("2027-01-05") }),
];

if (numeros(filtrarOrdens(lotes, FILTRO_VAZIO, ETAPAS, AGORA)) !== "OP-2055,OP-2056,OP-2057,OP-2058") {
  falhas.push("o filtro vazio escondeu card: sem filtro nenhum o quadro mostra tudo");
}
// Qualquer uma das marcadas, nao todas: marcar a segunda tag amplia o que se
// ve, e e isso que a tela promete.
if (numeros(filtrarOrdens(lotes, filtro({ tags: ["urgente"] }), ETAPAS, AGORA)) !== "OP-2055,OP-2057") {
  falhas.push("o filtro de uma tag nao trouxe os lotes com ela");
}
if (numeros(filtrarOrdens(lotes, filtro({ tags: ["urgente", "refazer"] }), ETAPAS, AGORA)) !== "OP-2055,OP-2056,OP-2057") {
  falhas.push("duas tags marcadas estreitaram em vez de ampliar: o filtro virou E em vez de OU");
}
// Atraso e entrega vencida com o lote ainda em producao. O da coluna final
// venceu e nao atrasa; o sem data nunca atrasa.
if (numeros(filtrarOrdens(lotes, filtro({ soAtrasadas: true }), ETAPAS, AGORA)) !== "OP-2055") {
  falhas.push("o filtro de atrasadas nao respeita a regra da casa (coluna final nao atrasa, sem data nao atrasa)");
}
// A marca filtra pelo slug, e lote sem marca nao passa por filtro de marca.
const deMarca = [op("OP-2055", { marca: "OKEY" }), op("OP-2056", { marca: "LOV CLUB" }), op("OP-2057")];
if (numeros(filtrarOrdens(deMarca, filtro({ marcas: ["okey"] }), ETAPAS, AGORA)) !== "OP-2055") {
  falhas.push("o filtro de marca nao trouxe so os lotes dela");
}
if (numeros(filtrarOrdens(deMarca, filtro({ marcas: ["okey", "lov-club"] }), ETAPAS, AGORA)) !== "OP-2055,OP-2056") {
  falhas.push("duas marcas marcadas deviam ampliar, e lote sem marca continuar de fora");
}
// Os criterios se somam: cada um estreita o anterior.
// A OP-2057 tambem tem "urgente", mas nao tem data e nunca atrasa: so a 2055
// cumpre os dois criterios.
if (numeros(filtrarOrdens(lotes, filtro({ tags: ["urgente"], soAtrasadas: true }), ETAPAS, AGORA)) !== "OP-2055") {
  falhas.push("os filtros nao se somam: tag e atraso juntos deviam estreitar");
}
if (filtrarOrdens(lotes, filtro({ tags: ["urgente"], soAtrasadas: true, termo: "nada" }), ETAPAS, AGORA).length !== 0) {
  falhas.push("o filtro trouxe card com um criterio que nenhum lote cumpre");
}

// 3. A ordenacao.
if (ORDENACOES.length < 2) falhas.push("o quadro ficou com uma ordenacao so: nao ha o que escolher");
// Entrega mais proxima em cima, e quem nao tem data vai para o fim: lote sem
// prazo nao disputa o topo da coluna com quem entrega amanha.
if (numeros(ordenarOrdens(lotes, "entrega")) !== "OP-2058,OP-2055,OP-2056,OP-2057") {
  falhas.push(`ordenar por entrega deu ${numeros(ordenarOrdens(lotes, "entrega"))}`);
}
if (numeros(ordenarOrdens(lotes, "numero")) !== "OP-2055,OP-2056,OP-2057,OP-2058") {
  falhas.push("ordenar por numero nao saiu em ordem de numero");
}
// Quem esta ha mais tempo parado na coluna fica em cima: e o lote que a casa
// precisa olhar.
const parados = [
  op("OP-0001", { entrouNaEtapaEm: new Date("2027-01-18T12:00:00.000Z") }),
  op("OP-0002", { entrouNaEtapaEm: new Date("2027-01-02T12:00:00.000Z") }),
];
if (numeros(ordenarOrdens(parados, "tempo")) !== "OP-0002,OP-0001") {
  falhas.push("ordenar por tempo na etapa nao poe em cima quem esta parado ha mais tempo");
}
// Desempate pelo numero: sem ele duas OPs iguais no criterio trocariam de
// lugar a cada recarga, e o quadro pareceria mexer sozinho.
const empate = [op("OP-0009"), op("OP-0002"), op("OP-0005")];
for (const { id } of ORDENACOES) {
  if (numeros(ordenarOrdens(empate, id)) !== "OP-0002,OP-0005,OP-0009") {
    falhas.push(`ordenar por ${id} com tudo empatado nao desempatou pelo numero`);
  }
}
// Pura: a lista que entra nao muda de ordem. Mutada, o quadro mudaria de
// forma por baixo de quem so olhou outra ordenacao.
const original = [op("OP-0009"), op("OP-0002")];
ordenarOrdens(original, "numero");
if (numeros(original) !== "OP-0009,OP-0002") falhas.push("ordenarOrdens mexeu na lista que recebeu");

// 4. temFiltro: e o que acende o "Limpar" e o que explica o quadro vazio.
if (temFiltro(FILTRO_VAZIO)) falhas.push("temFiltro disse que o filtro vazio filtra algo");
for (const p of [{ termo: "a" }, { tags: ["x"] }, { marcas: ["okey"] }, { soAtrasadas: true }] as Partial<FiltroOrdens>[]) {
  if (!temFiltro(filtro(p))) falhas.push(`temFiltro nao viu o filtro ${JSON.stringify(p)}`);
}
if (temFiltro(filtro({ termo: "   " }))) falhas.push("temFiltro contou espaco em branco como busca");
// O numero sai no botao "Filtros" da borda da tela, e a contagem e tambem a fonte
// do temFiltro, que explica o quadro vazio: contar errado e esconder card em
// silencio.
if (quantosFiltros(FILTRO_VAZIO) !== 0) falhas.push("quantosFiltros contou filtro onde nao ha nenhum");
for (const p of [{ termo: "a" }, { tags: ["x"] }, { marcas: ["okey"] }, { soAtrasadas: true }] as Partial<FiltroOrdens>[]) {
  if (quantosFiltros(filtro(p)) !== 1) falhas.push(`quantosFiltros nao contou o filtro ${JSON.stringify(p)}`);
}
// Tres tags marcadas sao um criterio, nao tres: a conta e de criterio ligado,
// senao ela diria "7" para quem so mexeu nas tags.
if (quantosFiltros(filtro({ tags: ["a", "b", "c"] })) !== 1) {
  falhas.push("quantosFiltros contou cada tag: o numero conta criterio ligado, nao etiqueta marcada");
}
if (quantosFiltros(filtro({ termo: "a", tags: ["x"], soAtrasadas: true })) !== 3) {
  falhas.push("quantosFiltros nao somou os tres criterios");
}
if (quantosFiltros(filtro({ termo: "   " })) !== 0) falhas.push("quantosFiltros contou espaco em branco como busca");
// As duas respondem a mesma pergunta: se divergirem, o "Limpar" aparece sem
// numero no botao, ou o contrario.
for (const p of [{}, { termo: "a" }, { termo: "   " }, { tags: ["x"] }, { soAtrasadas: true }] as Partial<FiltroOrdens>[]) {
  if (temFiltro(filtro(p)) !== quantosFiltros(filtro(p)) > 0) {
    falhas.push(`temFiltro e quantosFiltros discordam em ${JSON.stringify(p)}`);
  }
}

// 5. A tela usa estas funcoes, e nao uma segunda copia delas. Duas buscas na
// mesma pagina divergem na primeira correcao que so uma receber.
// E a mesma regra de "achar sem acento" das fichas e das pastas, nao uma
// copia: duas normalizacoes divergem na primeira correcao que so uma receber.
if (!ler("src/lib/quadro.ts").includes('from "@/lib/busca"')) {
  falhas.push("a busca do quadro nao usa o normalizar da casa: e a segunda copia da mesma regra");
}
// Voltar a normalizar campo a cada tecla da exatamente o mesmo resultado, so
// que lento: o ganho nao aparece em teste de comportamento nenhum. Por isso a
// regra olha o texto do arquivo.
if (!/new WeakMap<OrdemNoQuadro, string>/.test(ler("src/lib/quadro.ts"))) {
  falhas.push("a busca do quadro nao guarda mais o texto do lote: voltou a normalizar cinco campos por tecla");
}
// A seta aponta num sentido so: o quadro sabe o que e um lote, o lote nao
// sabe que existe um quadro. Invertida, as duas coisas voltam a ser uma.
if (/from "@\/lib\/quadro"/.test(ler("src/lib/ordens.ts"))) {
  falhas.push("ordens.ts passou a depender do quadro: a separacao se desfaz no proximo import");
}
const quadro = ler("src/components/ordens/quadro-ordens.tsx");
for (const nome of ["filtrarOrdens", "ordenarOrdens"]) {
  if (!quadro.includes(nome)) falhas.push(`o quadro nao usa ${nome}: a regra ficou dentro do componente`);
}
if (/\.toLowerCase\(\)\s*\.includes\(/.test(quadro) || /function combina\b/.test(quadro)) {
  falhas.push("o quadro tem a sua propria busca: duas copias divergem na primeira correcao que so uma receber");
}

// 6. O desenho do card, e o cursor que ele herda.
const cartao = ler("src/components/ordens/cartao-ordem.tsx");
const dialogo = ler("src/components/ordens/dialogo-ordem.tsx");
// Altura mandada, nao teto. Com max-h o dialogo encolhia ate o tamanho do que
// estava escrito: um lote de duas linhas abria uma janelinha no meio da tela
// com o editor espremido, justamente onde se escreve o lote.
if (!/className="m-auto h-\[\d+vh\] w-\[\d+vw\]/.test(dialogo)) {
  falhas.push("o dialogo do lote voltou a ter altura por teto: em lote curto ele encolhe e espreme o editor");
}
// O titulo do lote avulso mora na primeira linha da descricao, e o cabecalho
// do dialogo tem de cair nela como o card ja cai: senao o lote que a pessoa
// acabou de nomear abre chamado "Ordem sem peca".
if (!/\{o\.peca \?\? \(o\.primeiraLinha \|\| "Ordem sem pe/.test(dialogo)) {
  falhas.push("o cabecalho do dialogo ignora a primeira linha: lote avulso abre como 'Ordem sem peca' mesmo tendo titulo");
}

// A referencia e o que a casa procura; o numero da OP e a chave do lote. Sao
// coisas diferentes e o card as separou. Sem o rotulo "Ref." a linha vira um
// numero solto que ninguem sabe se e OP ou peca. O espaco e o inseparavel
// (\u00a0, 22/12/2026): "Ref." sozinho no fim de uma linha e o numero na de
// baixo e o mesmo numero solto, so que partido.
if (!/`Ref\.\\u00a0\$\{o\.referencia\}`/.test(cartao)) {
  falhas.push("o card nao escreve 'Ref.' colado a referencia: a linha pode partir entre o rotulo e o numero");
}
// O numero da OP saiu da vista a pedido da casa: desde que o lote nasce da
// ficha, a referencia e a unica chamada dele. O numero segue sendo a chave no
// banco, no historico e no nome acessivel do botao que abre o card — o que a
// regra guarda e que ele nao volte ao texto do cartao.
if (/>\{o\.numero\}</.test(cartao) || /\$\{o\.numero\}`\}?\s*<\/span>/.test(cartao)) {
  falhas.push("o numero da OP voltou ao texto do card: a casa procura por referencia, nao por OP");
}
// O tempo na etapa e o contador da Conferencia do Pedido (22/12/2026): o
// pingo que pulsa e a duracao no maior degrau que couber, e nao o relogio com
// "hoje" — o mesmo dado nao pode ter duas caras no sistema.
if (/\bClock\b/.test(cartao) || !/formatarDuracao\(/.test(cartao) || !/pulso-etapa/.test(cartao)) {
  falhas.push("o card voltou ao relogio: o tempo na etapa e o contador da Conferencia do Pedido");
}
// Lote sem ficha — carga antiga ou de teste — ainda precisa dizer alguma
// coisa, senao sobra uma linha vazia no lugar de destaque.
if (!/Sem referência/.test(cartao)) {
  falhas.push("o card sem referencia ficou mudo: sobra uma linha vazia onde estava o identificador");
}
// A oficina, a grade e a contagem de pecas sairam do card em 29/12/2026, a pedido
// da casa (seguem no card aberto).
if (/o\.oficina|o\.grade|o\.pecas/.test(cartao)) falhas.push("a oficina, a grade ou a contagem de pecas voltou ao card do quadro");
// As tags moram no canto inferior direito: sem esticar a coluna de texto, o
// mt-auto nao desce ate o pe do card quando a miniatura e mais alta.
if (!/<ul className="mt-auto [^"]*justify-end/.test(cartao) || !/flex-1 flex-col[^"]*self-stretch/.test(cartao)) {
  falhas.push("as tags sairam do canto inferior direito do card");
}
// Posicao, nao so presenca: a fila de tags fecha o card, abaixo da entrega
// (29/12/2026), com a da marca por ultimo, que e a ponta da direita. Quem a mover nao quebra teste de
// comportamento nenhum — por isso a regra le a ordem do arquivo.
const abreTags = cartao.indexOf("<ul");
const fechaTags = cartao.indexOf("</ul>");
const fila = abreTags === -1 || fechaTags === -1 ? "" : cartao.slice(abreTags, fechaTags);
if (!fila.includes("o.tags.map")) {
  falhas.push("a fila de tags sumiu do card");
} else if (abreTags < cartao.indexOf("diaDaEntrega(o.entregaEm)")) {
  falhas.push("a fila de tags subiu no card: ela vem abaixo da data de entrega");
} else if (!/o\.tags\.map[\s\S]*aoFiltrarMarca\(cor\.slug\)/.test(fila)) {
  falhas.push("a tag da marca saiu da ponta direita da fila, ou deixou de filtrar no clique");
}
// Sem subir acima da sobreposicao do h3, clicar na marca abriria o card.
if (!/<li className="relative z-10/.test(fila)) falhas.push("a tag da marca ficou debaixo do clique que abre o card");
// A miniatura do croqui. Duas pontas, porque cada uma passa sozinha sem a
// outra: o card tem de desenhar o caminho guardando o nulo (lote sem ficha
// ganharia imagem quebrada), e listarOrdens tem de trazer o campo da ficha
// — sem isso o card desenharia um undefined para sempre.
if (!/o\.croquiUrl === null \? null :/.test(cartao) || !/src=\{o\.croquiUrl\}/.test(cartao)) {
  falhas.push("o card nao desenha a miniatura do croqui guardando o nulo");
}
// A esquerda da informacao, a pedido da casa, e grande o bastante para
// reconhecer a peca — a 56px de antes nao dava. Posicao se confere pela ordem
// no arquivo: dentro da linha do corpo, a imagem vem antes da referencia.
// A lamina branca vai junto na regra porque e o que faz foto e croqui caberem
// na mesma moldura nos dois temas.
const ondeMiniatura = cartao.indexOf("src={o.croquiUrl}");
const ondeReferencia = cartao.indexOf("`Ref.\\u00a0${o.referencia}`");
if (ondeMiniatura === -1 || ondeReferencia === -1) {
  falhas.push("o card perdeu a miniatura do croqui ou a referencia");
} else if (ondeMiniatura > ondeReferencia) {
  falhas.push("a miniatura do croqui saiu da esquerda: ela vem antes da informacao do lote");
}
// A regra de cima le a ordem do arquivo, e no CSS ha dois jeitos de desmentir
// a ordem do arquivo sem tocar nela: `order-*` e `flex-row-reverse`. Sem esta
// linha, a miniatura volta para a direita com o portao verde.
if (/flex-row-reverse|\border-(first|last|none|\d)/.test(cartao)) {
  falhas.push("o card reordena por CSS: a posicao da miniatura deixa de ser a ordem do arquivo");
}
if (!/className="h-auto max-h-36 w-24 shrink-0[^"]*bg-white[^"]*"/.test(cartao)) {
  falhas.push("a miniatura do croqui encolheu ou perdeu a lamina branca");
}
// A referencia e a chamada do card e leva o maior corpo dele: um degrau acima
// do nome da peca (label-lg). Quem a igualar ao resto nao quebra teste de
// comportamento nenhum.
if (!/text-title-md tabular-nums[\s\S]{0,300}Ref\.\\u00a0\$\{o\.referencia\}/.test(cartao)) {
  falhas.push("a referencia perdeu o destaque: ela e o maior corpo do card");
}
// O "+" da coluna. Tres pontas, cada uma quebrando calada sozinha: ele tem de
// estar dentro da coluna (no topo da tela seria o "Nova ordem" que saiu), tem
// de levar a coluna onde foi clicado — passar outro id criaria o lote na
// coluna errada, e a tela nao mostraria diferenca — e o formulario nao pode
// voltar a oferecer escolha de etapa, que e o que o botao por coluna resolve.
if (!/<BotaoNovaOrdem[^>]*etapa=\{etapa\.id\}/.test(quadro)) {
  falhas.push("o + nao nasce na coluna ou nao leva o id dela: o lote cairia na coluna errada");
}
const novaOrdem = ler("src/components/ordens/botao-nova-ordem.tsx");
if (/etapas\.map/.test(novaOrdem)) {
  falhas.push("o formulario do + voltou a escolher a etapa: a coluna e a do botao, nao a de um campo");
}
if (!/criarOrdem\(\{[\s\S]{0,200}etapa,/.test(novaOrdem)) {
  falhas.push("o + nao manda a etapa recebida para criarOrdem");
}
// Montado so aberto. Ha um "+" por coluna e o quadro da casa tem 18: sempre
// montado, cada coluna carregaria um formulario escondido com a lista inteira
// de fichas dentro. Nao aparece na tela, entao so uma regra pega.
if (!/\{aberto \? \(\s*<dialog/.test(novaOrdem)) {
  falhas.push("o formulario do + voltou a ficar montado fechado: uma lista de fichas escondida por coluna");
}
const bancoDasOrdens = ler("src/lib/ordens-db.ts");
if (!/croquiUrl: true/.test(bancoDasOrdens) || !/croquiUrl: o\.ficha\?\.croquiUrl/.test(bancoDasOrdens)) {
  falhas.push("listarOrdens nao traz o croqui da ficha: a miniatura do card nasceria vazia");
}
// O <dialog> e filho do CartaoOrdem, que mora no involucro de arraste do
// quadro. Sem cortar a heranca, a mao aberta do `cursor-grab` vale dentro do
// dialogo inteiro — inclusive sobre o editor, onde o cursor tem de ser o de
// texto. A regra so cobra o corte enquanto o arraste pintar o cursor.
if (/cursor-grab/.test(quadro) && !/cursor-auto/.test(dialogo)) {
  falhas.push("o dialogo nao corta o cursor-grab do quadro: a mao de arrastar volta a valer sobre a area de digitacao");
}

// 7. As acoes na barra superior, e os filtros numa gaveta.
//
// O "+" cria lote avulso, com titulo digitado. Escolher referencia ali nao
// cria lote de peca da casa: esse nasce da propria ficha, com marca, grade e
// croqui — o seletor so dava um segundo caminho, pior, para a mesma coisa.
if (/referenciasParaOrdem\(\)/.test(ler("src/app/(app)/ordens/page.tsx"))) {
  falhas.push("a pagina do quadro voltou a ler as fichas para o +: o lote de peca da casa nasce da ficha, nao de um seletor no quadro");
}
if (!/label="T[^"]*tulo"[\s\S]{0,200}obrigatorio/.test(novaOrdem)) {
  falhas.push("o + perdeu o campo de titulo obrigatorio: o lote avulso nasceria sem nome no quadro");
}
if (/<Select[\s\S]{0,200}referencia/.test(novaOrdem)) {
  falhas.push("o seletor de referencia voltou ao +: o lote de peca da casa nasce da ficha");
}
// O titulo vira a primeira linha da descricao, que e por onde o card ja
// chamava o lote sem ficha — e de la continua editavel. Coluna nova no banco
// precisaria tambem de um campo para corrigi-la depois.
if (!/conteudo: conteudoComTitulo\(titulo\)/.test(novaOrdem)) {
  falhas.push("o titulo do + deixou de virar a descricao do lote: o card nasceria sem nome");
}
if (!/disabled=\{titulo\.trim\(\) === ""/.test(novaOrdem)) {
  falhas.push("o + aceita criar lote sem titulo: o card nasceria chamado 'Sem peca'");
}

const barra = ler("src/components/ordens/barra-filtros.tsx");
// Os filtros ja moraram num dialogo, abertos na barra (18/12/2026) e num painel
// fixo. Desde 29/12/2026 sao uma gaveta na direita, aberta pelo botao na borda
// da tela: icone e nome na mesma linha, deitados, como na imagem que a casa
// mandou. Fechada ela esconde o que esta ligado: o botao tem de dizer quantos.
if (!/className=\{cn\(\s*"[^"]*fixed right-0 top-1\/2[^"]*",/.test(barra)) {
  falhas.push("o botao Filtros saiu da borda direita da tela");
}
if (!/<SlidersHorizontal[^\n]*rotate-90[^\n]*\n\s*<span className="\[writing-mode:vertical-rl\]">Filtros</.test(barra)) {
  falhas.push("o botao Filtros deixou de ser icone + nome na mesma linha, deitados");
}
if (!/quantosFiltros\(\{ \.\.\.filtro, termo: "" \}\)/.test(barra) || !/`Filtros, \$\{ligados\}/.test(barra)) {
  falhas.push("o botao Filtros nao diz quantos filtros estao ligados: fechada, ela esconde card em silencio");
}
const gaveta = barra.slice(barra.indexOf("<dialog"));
for (const [nome, ancora] of [
  ["o so atrasadas", "checked={filtro.soAtrasadas}"],
  ["as marcas", "MARCAS.map("],
  ["as tags", "tags.map("],
  ["o criar e editar tags", "<BotaoTags"],
  ["a contagem de lotes", 'aria-live="polite"'],
] as const) {
  if (!barra.includes("<dialog") || !gaveta.includes(ancora)) falhas.push(`${nome} saiu da gaveta de filtros`);
}
// O close do dialogo de tags sobe ate a gaveta pelo React: sem a peneira do alvo,
// fechar as tags fecharia os filtros junto.
if (!/onClose=\{\(e\) => \{\s*if \(e\.target === e\.currentTarget\)/.test(gaveta)) {
  falhas.push("fechar o dialogo de tags volta a fechar a gaveta de filtros");
}
// Quadro e Tela cheia a direita da busca, com divisor entre eles. A barra
// superior fica fora da tela cheia do navegador: em cheia os tres tem de estar
// no quadro, senao quem entra nao busca nem acha o botao de sair.
if (!/\{divisor\}\s*<SeletorQuadro[^>]*>\s*\{divisor\}\s*\{telaCheia\}\s*\{divisor\}/.test(barra)) {
  falhas.push("os botoes da barra sairam da ordem Quadro e Tela cheia, ou perderam os divisores");
}
if (!/\{cheia \|\| vaga === null \? null : createPortal\(controles, vaga\)\}/.test(barra)) {
  falhas.push("Quadro e Tela cheia sairam da barra superior");
}
if (!/\{cheia \? \([\s\S]{0,120}<SearchInput[\s\S]{0,500}\{controles\}/.test(barra)) {
  falhas.push("em tela cheia o quadro ficou sem busca ou sem os botoes da barra");
}
const topbar = ler("src/components/shell/barra-localizacao.tsx");
if (!/\{noQuadro \? \(\s*<SearchInput[\s\S]{0,300}value=\{termo\}[\s\S]{0,120}definirTermo\(e\.target\.value\)/.test(topbar)) {
  falhas.push("a busca do quadro saiu da barra superior, ou deixou de ser a mesma da tela cheia");
}
if (!/md:grid-cols-\[minmax\(0,1fr\)_auto_minmax\(max-content,1fr\)\]/.test(topbar)) {
  falhas.push("a busca do quadro saiu do centro da barra superior");
}
if (!/<SearchInput[\s\S]*ref=\{definirVaga\}[\s\S]*<form action=\{sair\}>/.test(topbar)) {
  falhas.push("a vaga dos botoes do quadro saiu da direita da busca");
}
if (!/useBusca\(\)/.test(barra) || !/onChange=\{\(e\) => definirTermo\(e\.target\.value\)\}/.test(barra)) {
  falhas.push("a busca da barra do quadro nao e a mesma da topbar: dois termos na mesma tela");
}
// Nova coluna e o "+" no vao depois da ultima coluna (22/12/2026), e nao um
// botao na barra: a coluna nova nasce no fim da fila, e o botao fica onde ela
// vai aparecer.
if (barra.includes("<BotaoColunas")) {
  falhas.push("o botao de nova coluna voltou para a barra: ele mora no vao depois da ultima coluna");
}
const mapaDeColunas = quadro.indexOf("{etapas.map((etapa) =>");
const maisColuna = quadro.indexOf("<BotaoColunas");
if (mapaDeColunas === -1 || maisColuna < mapaDeColunas) {
  falhas.push("o + de nova coluna nao esta depois das colunas do quadro");
}

if (!/Limpar filtros/.test(barra) || !/FILTRO_VAZIO/.test(barra)) {
  falhas.push("a barra perdeu o Limpar filtros: sem ele nao ha como desligar tudo de uma vez");
}

// 7b. O card aberto comeca pela Descricao e tem Subtarefas; o Croqui saiu dele
// (29/12/2026). A miniatura do card continua, e e a regra 6 que a guarda.
const abasDoCard = [...(dialogo.match(/const ABAS = \[[\s\S]*?\] as const/)?.[0] ?? "").matchAll(/id: "([a-z]+)"/g)].map((m) => m[1]);
if (abasDoCard.join(" ") !== "descricao subtarefas comentarios anexos historico") {
  falhas.push(`as abas do card aberto mudaram: ${abasDoCard.join(", ")}`);
}
if (!/useState<Aba>\("descricao"\)/.test(dialogo)) falhas.push("o card aberto deixou de abrir na Descricao");
if (!/o\.subtarefas\.feitas/.test(cartao)) falhas.push("o card nao conta as subtarefas feitas");

// 8. Qual quadro esta na tela mora no endereco, e nao no estado da pagina.
//
// Filtro e ordenacao sao da tela porque so escondem card que ja desceu; o
// quadro decide o que o servidor busca. Guardado so em memoria, recarregar a
// pagina ou mandar o link abriria outro quadro, e o card "perdido" estaria no
// quadro que a pessoa nao esta vendo.
const pagina = ler("src/app/(app)/ordens/page.tsx");
if (!/searchParams/.test(pagina) || !/\.quadro\b/.test(pagina)) {
  falhas.push("a pagina das ordens nao le mais o quadro do endereco: a escolha deixa de caber num link");
}
for (const [nome, chamada] of [
  ["os lotes", "listarOrdens(atual.id)"],
  ["as colunas", "listarEtapas(atual.id)"],
] as const) {
  if (!pagina.includes(chamada)) {
    falhas.push(`a pagina nao busca ${nome} do quadro escolhido: ${chamada} saiu do arquivo`);
  }
}
// Tela cheia pelo navegador, nao por um z-index que finge: so a cheia de
// verdade devolve a tela no Esc sem a pagina tratar tecla, e so ela ganha a
// altura da barra do navegador. Quatro pontas, porque cada uma passa sozinha:
// pedir, sair, ouvir quem saiu por fora, e pintar o fundo.
if (!/\.requestFullscreen\(\)/.test(quadro) || !/document\.exitFullscreen\(\)/.test(quadro)) {
  falhas.push("a tela cheia do quadro deixou de usar a do navegador: sem requestFullscreen/exitFullscreen ela vira um z-index que o Esc nao fecha");
}
if (!/addEventListener\("fullscreenchange"/.test(quadro) || !/removeEventListener\("fullscreenchange"/.test(quadro)) {
  falhas.push("o quadro nao ouve (ou nao solta) o fullscreenchange: saindo pelo Esc ou F11 o botao continuaria dizendo 'Sair da tela cheia'");
}
// O que entra em cheia e o involucro inteiro, com a barra dentro. Mandar so a
// faixa de colunas deixaria quem esta em cheia sem filtrar, sem trocar de
// quadro e sem criar coluna. Ordem no arquivo aqui nao serve de prova — o
// corpo do quadro e declarado acima do return —, entao a regra pede o
// aninhamento pelo unico jeito que a leitura alcanca: a barra e a primeira
// coisa dentro do elemento que leva o ref, sem nenhuma outra tag entre os
// dois. Distancia em caracteres nao serve de medida: comentario escrito ali
// empurra um do outro sem mudar o aninhamento, e a regra reprovaria o certo.
const ondeRef = quadro.indexOf("ref={involucro}");
const ondeBarra = quadro.indexOf("{barra}");
const entreRefEBarra =
  ondeRef === -1 || ondeBarra === -1 || ondeBarra < ondeRef
    ? null
    : quadro
        .slice(ondeRef, ondeBarra)
        .replace(/\/\/[^\n]*/g, "")
        // O embrulho do pre-carregamento e `contents`: nao muda o aninhamento
        // que a tela cheia ve, so leva o inert.
        .replace('<div inert={!preparado} className="contents">', "");
if (entreRefEBarra === null || /<[a-zA-Z]/.test(entreRefEBarra)) {
  falhas.push("a tela cheia deixou de envolver a barra de acoes: em cheia o quadro ficaria sem filtro, sem troca de quadro e sem nova coluna");
}
if (!/cheia \?[^:]*bg-surface/.test(quadro)) {
  falhas.push("o involucro em cheia perdeu o fundo: o navegador desenha o preto dele por baixo do quadro");
}
// A pagina nao rola: quem rola e a coluna. Para isso o involucro tem a altura
// da tela nos dois estados — a conta com 100vh na pagina, a tela inteira em
// cheia. Sem altura mandada ele cresce com o conteudo, a pagina volta a rolar
// e a barra de acoes e o cabecalho das colunas saem da tela.
if (!/cheia \? "h-screen[^"]*" : "-mb-[a-z-]+ h-\[calc\(100vh-/.test(quadro)) {
  falhas.push("o involucro perdeu a altura da tela: a pagina volta a rolar em vez de so a coluna");
}
// A faixa de colunas fica com o que sobra depois da barra, e por isso tem de
// poder encolher: sem min-h-0 o conteudo segura a altura e estoura a tela.
// items-start para a coluna ter a altura do que tem dentro — esticadas ate a
// mais cheia, as etapas vazias viram caixas de cor com uma frase no topo e
// meia tela de vazio embaixo, e 18 dos 19 quadros da casa tem etapa vazia.
if (!/flex min-h-0 flex-1 items-start gap-gutter-md overflow-x-auto/.test(quadro)) {
  falhas.push("a faixa de colunas perdeu o min-h-0/flex-1/items-start: ou estoura a tela, ou a etapa vazia vira caixa de cor com meia tela de vazio");
}
// A coluna nao passa da faixa. Sem o teto ela cresce com os cards, empurra a
// faixa e devolve a rolagem para a pagina. Nem da tela: com rem fixos ela
// passava dos 390px de um celular e cortava o prazo e o lapis da coluna.
if (!/"flex max-h-full w-\[min\(24rem,85vw\)\] shrink-0 flex-col/.test(quadro)) {
  falhas.push("a coluna perdeu o teto da faixa ou da tela: com 30 lotes ela estoura a altura, e num celular passa da largura");
}
// Abaixo de lg os controles quebram em linhas e a conta de 5rem nao fecha:
// o quadro ganha a tela inteira, senao no celular sobram 350px de quadro.
if (!/h-\[calc\(100vh-5rem\)\] max-lg:h-dvh/.test(quadro)) {
  falhas.push("o quadro perdeu a altura de tela inteira abaixo de lg: no celular ele volta a ter 350px");
}
// A lista de cards: a unica barra de rolagem vertical do quadro. min-h-0 e o
// par obrigatorio do teto — sem ele o conteudo segura a altura e quem cede e
// a tela. O cabecalho da coluna nao encolhe junto, senao o nome da etapa
// some antes dos cards. Quantos cards aparecem nao e numero escrito em lugar
// nenhum: e o que couber.
const listaCards = quadro.slice(quadro.indexOf("ordens.map((o) =>") - 600, quadro.indexOf("ordens.map((o) =>"));
if (!/<ul className="flex min-h-0 flex-col[^"]*overflow-y-auto/.test(listaCards)) {
  falhas.push("a lista de cards da coluna perdeu o min-h-0 ou a rolagem: a coluna volta a esticar e a pagina a rolar");
}
// Pelo conteudo da className e nao pelo `<h2 className="...` literal: o
// cabecalho virou a alca de arrastar a coluna e ganhou atributos antes da
// classe, que agora sai de um cn(). O que a regra protege continua sendo o
// mesmo: o shrink-0 do cabecalho.
if (!/<h2\b[\s\S]{0,600}?"flex shrink-0 [^"]*items-center/.test(quadro)) {
  falhas.push("o cabecalho da coluna voltou a encolher junto com os cards: o nome da etapa some antes deles");
}
// Folga entre o card e a barra de rolagem. Encostada nele a barra parece
// parte do cartao, e o dedo que quer rolar pega a borda do card.
if (!/overflow-y-auto[^"]*pr-/.test(listaCards)) {
  falhas.push("a barra de rolagem da coluna voltou a encostar no card: falta a folga a direita da lista");
}

// O quadro vazio tambem desenha. A barra de acoes mora dentro do quadro desde
// que as quatro acoes se juntaram, e 18 dos 19 quadros da casa ainda nao
// receberam lote: uma tela de "nenhuma ordem" no lugar do quadro deixaria
// justamente esses sem como trocar de quadro e sem como criar coluna.
if (/ordens\.length === 0/.test(pagina)) {
  falhas.push("a pagina voltou a trocar o quadro vazio por um aviso: quadro sem lote perde a barra de acoes inteira");
}
const seletor = ler("src/components/ordens/seletor-quadro.tsx");
if (!/<SeletorQuadro/.test(barra)) {
  falhas.push("a barra nao mostra mais o seletor: sem ele nao ha como saber em que quadro se esta, nem trocar");
}
if (!/\/ordens\?quadro=/.test(seletor)) {
  falhas.push("o seletor deixou de navegar: trocar de quadro virou estado de tela e some no F5");
}
// A lista de quadros tem teto e rola. Sem isso os 19 quadros da casa empurram
// o campo "Novo quadro", que fica embaixo dela, para fora da tela — e a lista
// nao tem limite: quem criar o vigesimo piora o que ja esta ruim.
if (!/max-h-\[/.test(seletor) || !/overflow-y-auto/.test(seletor)) {
  falhas.push("a lista de quadros perdeu o teto e a rolagem: com os quadros da casa ela sai da tela");
}
// A engrenagem de cada quadro: renomear e apagar moram ali. Apagar pede a
// senha de um administrador pelo dialogo comum a toda exclusao (22/12/2026) —
// sessao aberta num computador sozinho basta para um clique, e quadro apagado
// nao volta.
if (!/aria-label=\{`Configurar \$\{q\.nome\}`\}/.test(seletor)) {
  falhas.push("o quadro perdeu a engrenagem: nao ha por onde renomear nem apagar quadro");
}
if (!/renomearQuadro\(/.test(seletor) || !/apagarQuadro\(/.test(seletor)) {
  falhas.push("a engrenagem do quadro nao chama renomearQuadro e apagarQuadro");
}
if (!/pedirSenha\(\{/.test(seletor) || !/apagarQuadro\(emEdicao\.id, senha\)/.test(seletor)) {
  falhas.push("apagar quadro deixou de pedir a senha na tela");
}
// Visto na tela: com `current-password` o Chrome oferece a senha salva e
// despeja o usuario no campo de busca do topo, que e o texto mais proximo.
const dialogoSenha = ler("src/components/shell/contexto-senha-admin.tsx");
if (!/type="password"/.test(dialogoSenha) || !/autoComplete="new-password"/.test(dialogoSenha)) {
  falhas.push("o campo de senha das exclusoes voltou a convidar o preenchimento automatico do navegador");
}
// Visto na tela (22/12/2026): a senha fecha antes de responder, senao o
// close() devolve o foco ao botao do item ja apagado e ele cai na pagina.
if (!/const terminar = [^{]*\{\s*(\/\/[^\n]*\s*)*dialogo\.current\?\.close\(\);\s*resolver\.current\?\.\(r\)/.test(dialogoSenha)) {
  falhas.push("a senha das exclusoes responde antes de fechar: o foco volta ao item apagado e cai na pagina");
}
// O navegador fecha todo popover quando um modal abre: depois da senha o
// painel de quadros volta aberto, sem a limpeza de toda abertura.
if (!/reabrir\(\);/.test(seletor) || !/abrindo && !voltandoDaSenha/.test(seletor)) {
  falhas.push("o painel de quadros nao volta depois da senha de admin: quem cancela perde o quadro que editava");
}
// A atualizacao ao vivo. O risco e o mesmo da ordenacao: nada da erro. Um
// quadro que recarrega enquanto alguem arrasta ou escreve dentro do card
// estraga o trabalho em silencio, e um que nunca recarrega deixa duas pessoas
// olhando quadros diferentes sem nenhuma das duas saber.
{
  const LIVRE = { visivel: true, cardAberto: false, arrastando: false };
  if (!podeAtualizar(LIVRE)) falhas.push("o quadro nao recarrega nem com a aba aberta e nada em uso");
  if (podeAtualizar({ ...LIVRE, visivel: false })) {
    falhas.push("o quadro recarrega com a aba escondida: consulta que ninguem esta olhando");
  }
  if (podeAtualizar({ ...LIVRE, cardAberto: true })) {
    falhas.push("o quadro recarrega com o card aberto: tira o cartao do lugar com alguem escrevendo dentro");
  }
  if (podeAtualizar({ ...LIVRE, arrastando: true })) {
    falhas.push("o quadro recarrega no meio do arraste: redesenha o cartao que esta na mao do mouse");
  }

  // Teto e piso dos dois relogios. A folga e a janela que solta a recarga
  // presa: mais longa e espera a toa depois de fechar o card. A reserva so
  // roda com a conexao caida de vez, e longa demais deixa de ser "ao vivo".
  if (INTERVALO_FOLGA < 500 || INTERVALO_FOLGA > 5_000) {
    falhas.push(`a folga do quadro ficou em ${INTERVALO_FOLGA}ms, fora da faixa de 0,5s a 5s`);
  }
  if (INTERVALO_RESERVA < 5_000 || INTERVALO_RESERVA > 60_000) {
    falhas.push(`a reserva do quadro ficou em ${INTERVALO_RESERVA}ms, fora da faixa de 5s a 60s`);
  }

  // A peneira do aviso: cada aba recarrega so pelo quadro que esta vendo.
  if (!avisoEhMeu(TODO_QUADRO, "um-quadro")) falhas.push("o aviso para todos nao alcancou uma aba qualquer");
  if (!avisoEhMeu("um-quadro", "um-quadro")) falhas.push("a aba ignorou o aviso do proprio quadro: fica com o quadro velho");
  if (avisoEhMeu("outro-quadro", "um-quadro")) {
    falhas.push("a aba recarrega por aviso de outro quadro: consulta do quadro inteiro a toa");
  }

  // A tela tem de usar as duas coisas, e nao ter a sua propria copia da
  // regra: `podeAtualizar` provado aqui nao protege um `if` escrito a mao la.
  const quadroNaTela = ler("src/components/ordens/quadro-ordens.tsx");
  if (
    !/podeAtualizar\(/.test(quadroNaTela) ||
    !/ROTA_AO_VIVO/.test(quadroNaTela) ||
    !/avisoEhMeu\(/.test(quadroNaTela)
  ) {
    falhas.push("o quadro na tela nao usa podeAtualizar, ROTA_AO_VIVO e avisoEhMeu: a regra provada aqui nao e a que roda");
  }
  if (!/new EventSource\(/.test(quadroNaTela) || !/router\.refresh\(\)/.test(quadroNaTela)) {
    falhas.push("o quadro deixou de abrir a conexao ao vivo");
  }
  // O aviso que chega com o card aberto nao pode ser perdido: e justamente o
  // que a outra pessoa acabou de mudar.
  if (!/pendente = true/.test(quadroNaTela) || !/INTERVALO_FOLGA/.test(quadroNaTela)) {
    falhas.push("o quadro joga fora o aviso que chega enquanto a recarga esta presa");
  }
  // Conexao caida de vez sem reserva e quadro parado sem ninguem saber.
  if (!/EventSource\.CLOSED/.test(quadroNaTela) || !/INTERVALO_RESERVA/.test(quadroNaTela)) {
    falhas.push("o quadro nao tem reserva para a conexao que cai de vez");
  }
  // Voltar para a aba recarrega na hora: a conexao pode ter morrido com a
  // maquina dormindo, e ai o aviso que faltou nunca chegou.
  if (!/visibilitychange/.test(quadroNaTela)) {
    falhas.push("o quadro nao recarrega ao voltar para a aba");
  }
  if (
    !/removeEventListener\("visibilitychange"/.test(quadroNaTela) ||
    !/clearInterval\(/.test(quadroNaTela) ||
    !/fonte\.close\(\)/.test(quadroNaTela)
  ) {
    falhas.push("o quadro deixa relogio, ouvinte ou conexao para tras ao sair da tela");
  }

  // A rota. Conexao aberta sem porta e aviso de movimentacao da casa para
  // quem tiver o endereco; sem batimento, proxy corta a conexao parada e a
  // aba reconecta sem parar; e sem desligar no abort, cada aba fechada deixa
  // um ouvinte e um relogio na memoria do servidor para sempre.
  const rota = ler(`src/app${ROTA_AO_VIVO}/route.ts`);
  if (!/sessaoAtual\(\)/.test(rota) || !/ferramentas\.includes\("\/ordens"\)/.test(rota)) {
    falhas.push("a rota ao vivo nao confere a sessao: avisa a movimentacao da casa a quem tiver o endereco");
  }
  if (!/text\/event-stream/.test(rota)) falhas.push("a rota ao vivo nao responde como event-stream");
  if (!/X-Accel-Buffering/.test(rota)) {
    falhas.push("a rota ao vivo nao desliga o buffer do proxy: nenhum aviso chegaria antes de a conexao fechar");
  }
  if (!/setInterval\(/.test(rota) || !/": batimento/.test(rota)) {
    falhas.push("a rota ao vivo nao manda batimento: proxy corta conexao parada e a aba reconecta sem parar");
  }
  if (!/req\.signal\.addEventListener\("abort"/.test(rota) || !/clearInterval\(/.test(rota)) {
    falhas.push("a rota ao vivo nao desliga no abort: cada aba fechada deixa ouvinte e relogio no servidor");
  }

  // Quem grava tem de avisar. Uma acao que revalida e nao avisa deixa a outra
  // pessoa olhando o quadro de antes — e a falha aparece so na tela dela.
  const acoes = ler("src/lib/acoes-ordens.ts");
  const semAviso = acoes
    .split("\n")
    .filter((l) => /revalidatePath\(/.test(l) && !/^function quadroMudou|^\s*(\/\/|\*)/.test(l));
  if (semAviso.length !== 2) {
    falhas.push(
      `${semAviso.length} linha(s) chamam revalidatePath fora de quadroMudou: gravacao que nao avisa ninguem`,
    );
  }
  if (!/avisarQuadro\(quadro\)/.test(acoes)) falhas.push("as acoes do quadro nao avisam as abas abertas");
  // Aviso sem quadro nenhum e aviso para todo mundo: a peneira da aba so
  // serve se quem grava disser qual quadro mudou.
  if (/quadroMudou\(\)/.test(acoes)) {
    falhas.push("alguma acao chama quadroMudou sem dizer o quadro: toda aba recarregaria a toa");
  }
  // Mover pode atravessar quadro: o lote some de um e aparece no outro.
  if (!/if \(origem !== null && origem !== chegada\) avisarQuadro\(origem\);/.test(acoes)) {
    falhas.push("mover entre quadros nao avisa o quadro de origem: o lote ficaria la ate alguem recarregar");
  }
}

// O pre-carregamento (22/12/2026): o quadro fica coberto e inerte ate as
// miniaturas chegarem. Com loading="lazy" no card, a de baixo da rolagem
// nunca chega e a espera so termina no limite.
const quadroComEspera = ler("src/components/ordens/quadro-ordens.tsx");
if (!/inert=\{!preparado\}/.test(quadroComEspera) || !/aria-busy=\{!preparado\}/.test(quadroComEspera)) {
  falhas.push("o quadro deixou de esperar as imagens: da para arrastar card antes de ele parar de crescer");
}
if (/loading="lazy"/.test(ler("src/components/ordens/cartao-ordem.tsx"))) {
  falhas.push("a miniatura do card voltou a ser preguicosa: o pre-carregamento esperaria por imagem que nao vem");
}

const acoesDoQuadro = ler("src/lib/acoes-ordens.ts");
const corpoApagarQuadro = acoesDoQuadro.slice(acoesDoQuadro.indexOf("export async function apagarQuadro"));
if (!/^[^}]*await autorizarExclusao\("\/ordens", senha\)/.test(corpoApagarQuadro)) {
  falhas.push("a Server Action de apagar quadro nao confere a senha: a tela pedindo sozinha nao protege nada");
}

if (falhas.length) {
  console.error(`quadro: ${falhas.length} falha(s)`);
  for (const f of falhas) console.error(`  - ${f}`);
  process.exit(1);
}
console.log(
  `quadro: busca sem acento e sem caixa por numero/peca/oficina/referencia/marca, ${ORDENACOES.length} ordenacoes, entrega sem data no fim, parado ha mais tempo em cima e desempate estavel pelo numero, filtros de tag/marca/atraso que se somam (tags e marcas em OU), a tela sem segunda copia da regra, os filtros na gaveta que o botao da borda abre e conta (com o criar tags dentro), Quadro e Tela cheia a direita da busca com divisores, o + de nova coluna depois da ultima coluna, a lista de quadros com teto e rolagem, o quadro vazio desenhando em vez de virar aviso, o quadro escolhido vindo do endereco, e o card com as tags no canto inferior direito e a da marca na ponta, filtrando, a miniatura do croqui vinda da ficha e guardada contra o nulo, o + de cada coluna criando o lote nela mesma com as fichas lidas pela pagina, "Ref." antes da referencia e o numero da OP fora do texto do card, o tempo na etapa no contador da Conferencia, sem oficina, grade nem contagem de pecas, e o dialogo cortando o cursor de arraste; a engrenagem do quadro pedindo a senha na tela e conferindo-a no servidor; e a atualizacao ao vivo por conexao aberta (rota atras da sessao, com batimento e desligamento no abort; toda gravacao dizendo num lugar so qual quadro mudou, os dois quando o lote atravessa, e a aba recarregando so pelo que esta vendo), que guarda o aviso chegado com a aba escondida, o card aberto ou o arraste em curso, tem reserva de ${INTERVALO_RESERVA / 1000}s para a conexao caida de vez, recarrega ao voltar para a aba e recolhe relogio, ouvinte e conexao ao sair.`,
);
process.exit(0);
