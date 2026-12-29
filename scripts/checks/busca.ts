// A busca e a paginacao sao contas puras, e o que se perde nelas e silencioso:
// uma ficha que o acento esconde, ou um card que cai entre duas paginas. Esta
// checagem fecha as duas, e guarda os dois limites que o usuario pediu: cinco
// cards por linha, quinze por pagina, e a barra da topbar ligada de verdade.
import { ler } from "../ler";
import {
  CARDS_POR_PAGINA,
  LINHAS_POR_PAGINA,
  SUGESTOES,
  sugestoes,
  filtrarPastas,
  filtrarFichas,
  filtrarCompras,
  normalizar,
  paginar,
  paginasVisiveis,
  totalDePaginas,
} from "@/lib/busca";

const falhas: string[] = [];
const igual = (achado: unknown, esperado: unknown, o_que: string) => {
  const a = JSON.stringify(achado);
  const e = JSON.stringify(esperado);
  if (a !== e) falhas.push(`${o_que}: esperava ${e}, veio ${a}`);
};

// --- normalizar: acento e caixa nao podem esconder ficha ---
igual(normalizar("Coleção"), "colecao", 'normalizar("Coleção")');
igual(normalizar("  VESTIDO Flacon "), "vestido flacon", "normalizar apara e abaixa a caixa");

// --- filtrar: pela referencia ou pelo nome, nas duas direcoes do acento ---
const FICHAS = [
  { referencia: "REF-001", descricao: "Vestido Flacon" },
  { referencia: "REF-002", descricao: "Camisa Coleção Verão" },
  { referencia: "ABC-010", descricao: "Calça Reta" },
] as const;
const refs = (termo: string) => filtrarFichas(FICHAS, termo).map((f) => f.referencia);

igual(refs(""), ["REF-001", "REF-002", "ABC-010"], "termo vazio nao filtra");
igual(refs("   "), ["REF-001", "REF-002", "ABC-010"], "termo em branco nao filtra");
igual(refs("ref-00"), ["REF-001", "REF-002"], "acha pela referencia, ignorando a caixa");
igual(refs("flacon"), ["REF-001"], "acha pelo nome da ficha");
igual(refs("colecao"), ["REF-002"], "quem digita sem acento acha com acento");
igual(refs("CALÇA"), ["ABC-010"], "quem digita com acento acha tambem");
igual(refs("vestido longo"), [], "termo que nao casa devolve lista vazia");

// --- paginas: o limite pedido e a conta de quantas ---
igual(CARDS_POR_PAGINA, 15, "o pedido era 15 cards por pagina");
igual(LINHAS_POR_PAGINA, 6, "o pedido era 6 linhas por pagina na tabela");
// A tabela pagina com outro limite que a grade: passado por fora, a setima
// linha ficaria invisivel sem nada acusar.
igual(totalDePaginas(6, LINHAS_POR_PAGINA), 1, "6 linhas cabem numa pagina");
igual(totalDePaginas(7, LINHAS_POR_PAGINA), 2, "a 7a linha abre a segunda pagina");

// Os numeros da barra. Nasceram porque o cadastro tem 1472 fornecedores — 246
// paginas a 6 por pagina — e so havia as duas setas.
igual(paginasVisiveis(1, 1), [1], "uma pagina so mostra o 1");
igual(paginasVisiveis(3, 7), [1, 2, 3, 4, 5, 6, 7], "ate sete paginas saem todas, sem corte");
// LARGURA CONSTANTE: oito botoes em qualquer posicao. Barra que encolhe perto
// da ponta tira o botao de baixo do dedo que ia clicar nele.
const larguras = new Set<number>();
for (let p = 1; p <= 246; p++) larguras.add(paginasVisiveis(p, 246).length);
igual([...larguras], [7], "a barra tem sempre a mesma largura, em qualquer pagina");
igual(paginasVisiveis(1, 246), [1, 2, 3, 4, 5, null, 246], "na primeira pagina o corte fica so do lado direito");
igual(paginasVisiveis(246, 246), [1, null, 242, 243, 244, 245, 246], "na ultima o corte fica so do lado esquerdo");
// Reticencia que esconde UMA pagina so nao se escreve: ocupa o mesmo lugar
// que a pagina e esconde mais do que mostra.
for (const p of [1, 2, 3, 4, 5, 123, 242, 243, 244, 245, 246]) {
  const v = paginasVisiveis(p, 246);
  for (const [i, n] of v.entries()) {
    if (n !== null) continue;
    const antes = v[i - 1];
    const depois = v[i + 1];
    if (typeof antes === "number" && typeof depois === "number" && depois - antes === 2) {
      falhas.push(`na pagina ${p} a reticencia esconde a pagina ${antes + 1} sozinha`);
    }
  }
}
igual(paginasVisiveis(100, 246), [1, null, 99, 100, 101, null, 246], "no meio ha corte dos dois lados");
// A PRIMEIRA E A ULTIMA SEMPRE APARECEM: sao os dois destinos que alguem quer
// alcancar de um clique, e sem eles voltamos as 199 setas.
for (const p of [1, 2, 5, 123, 244, 246]) {
  const v = paginasVisiveis(p, 246);
  if (v[0] !== 1) falhas.push(`a pagina 1 sumiu da barra estando na ${p}`);
  if (v[v.length - 1] !== 246) falhas.push(`a ultima pagina sumiu da barra estando na ${p}`);
  if (!v.includes(p)) falhas.push(`a pagina atual (${p}) nao aparece na propria barra`);
}
// Pagina fora do intervalo nao quebra a barra: a tabela prende o valor, mas
// quem chamar direto nao deveria receber lista torta.
igual(paginasVisiveis(0, 10).length, 7, "pagina 0 ainda devolve uma barra inteira");
igual(paginasVisiveis(999, 10).length, 7, "pagina alem do fim ainda devolve uma barra inteira");
igual(paginar([1, 2, 3, 4, 5, 6, 7], 2, LINHAS_POR_PAGINA), [7], "a segunda pagina da tabela leva o resto");

// --- sugestoes: tres, so depois de digitar, e sem repetir ---
// Com 1472 fornecedores no cadastro, a lista inteira no datalist rolava mais
// do que digitar o nome; e sem tirar o acento ela falha no portugues de novo.
const CADASTRO = [
  { nome: "Döhler" },
  { nome: "DOHLER FILIAL" },
  { nome: "Dohler Malhas" },
  { nome: "Dohler Tecidos" },
  { nome: "Santista" },
] as const;
const sug = (termo: string) => sugestoes(CADASTRO, termo, (f) => f.nome).map((f) => f.nome);

igual(SUGESTOES, 3, "o pedido eram 3 sugestoes");
igual(sug(""), [], "campo vazio nao sugere o cadastro inteiro");
igual(sug("   "), [], "campo em branco nao sugere o cadastro inteiro");
igual(sug("dohler").length, 3, "a sugestao para no terceiro, mesmo com quatro combinando");
igual(sug("santista"), ["Santista"], "sugere pelo nome digitado");
igual(sug("coats"), [], "termo sem par nao sugere nada");
// Nome repetido so na caixa e no acento e a mesma sugestao: duas linhas
// identicas na lista nao dao escolha nenhuma a quem digita.
igual(sugestoes([{ n: "Döhler" }, { n: "DOHLER" }], "doh", (f) => f.n).length, 1, "sugestao repetida entra uma vez");
igual(totalDePaginas(0), 1, "lista vazia ainda e uma pagina");
igual(totalDePaginas(15), 1, "15 cabem numa pagina");
igual(totalDePaginas(16), 2, "o 16o abre a segunda pagina");
igual(totalDePaginas(45), 3, "45 dao exatamente tres paginas");

// --- paginar: nenhum card se perde nem aparece duas vezes ---
const itens = Array.from({ length: 38 }, (_, i) => i);
igual(paginar(itens, 1).length, 15, "primeira pagina cheia");
igual(paginar(itens, 3), [30, 31, 32, 33, 34, 35, 36, 37], "ultima pagina leva o resto");

const juntas = [1, 2, 3].flatMap((p) => paginar(itens, p));
igual(juntas, itens, "as paginas somadas reconstroem a lista, na ordem");

// Pagina fora do intervalo: a tela nao pode ficar vazia com cards existindo.
igual(paginar(itens, 9), paginar(itens, 3), "pagina alem da ultima cai na ultima");
igual(paginar(itens, 0), paginar(itens, 1), "pagina zero cai na primeira");
igual(paginar(itens, -4), paginar(itens, 1), "pagina negativa cai na primeira");
igual(paginar(itens, Number.NaN), paginar(itens, 1), "pagina invalida cai na primeira");
igual(paginar([], 1), [], "lista vazia nao inventa item");

// --- a tela: os dois limites e a ligacao da barra ---
const cartoes = ler("src/components/ficha/cartoes-ficha.tsx");
if (!cartoes.includes("xl:grid-cols-5")) falhas.push("cartoes-ficha: o pedido era chegar a 5 cards por linha");
const colunas = [...cartoes.matchAll(/grid-cols-(\d+)/g)].map((m) => Number(m[1]));
for (const n of colunas) if (n > 5) falhas.push(`cartoes-ficha: ${n} colunas passam do limite de 5 por linha`);

// A mesma barra procura pasta na pagina inicial e ficha dentro da pasta. Sem
// isto a caixa de busca ficaria na tela sem fazer nada na primeira pagina.
const pastas = [
  { nome: "1º Dezembro", marca: "OKEY", ano: 2026 },
  { nome: "Verão", marca: "LOV CLUB", ano: 2027 },
];
if (filtrarPastas(pastas, "").length !== 2) falhas.push("termo vazio devia devolver todas as pastas");
if (filtrarPastas(pastas, "verao")[0]?.nome !== "Verão") falhas.push("a busca de pasta nao ignora o acento");
if (filtrarPastas(pastas, "lov")[0]?.ano !== 2027) falhas.push("a busca de pasta nao acha pela marca");
if (filtrarPastas(pastas, "2026")[0]?.nome !== "1º Dezembro") falhas.push("a busca de pasta nao acha pelo ano");
if (filtrarPastas(pastas, "inverno").length !== 0) falhas.push("a busca de pasta achou o que nao existe");

// A busca saiu da barra lateral em 22/12/2026: cada tela que le o termo
// (useBusca) tem a sua caixa no proprio corpo. Toda tela que filtra pelo termo
// precisa mostrar a caixa, com value e onChange, e sem "hidden" que a tire do
// celular: termo sem caixa a vista e filtro que ninguem consegue desligar.
const shell = ler("src/components/shell/app-shell.tsx");
if (/<SearchInput|useBusca\(/.test(shell)) {
  falhas.push("app-shell: a busca voltou para a barra lateral; ela mora no corpo de cada tela, e no quadro na barra superior");
}
for (const caminho of [
  "src/components/ordens/barra-filtros.tsx",
  "src/components/ficha/cartoes-pasta.tsx",
  "src/components/ficha/cartoes-ficha.tsx",
]) {
  const tela = ler(caminho);
  const caixa = tela.match(/<SearchInput[\s\S]*?\/>/)?.[0] ?? "";
  if (!caixa) {
    falhas.push(`${caminho}: le o termo da busca e nao mostra a caixa`);
    continue;
  }
  if (!caixa.includes("value={termo}") || !caixa.includes("definirTermo")) {
    falhas.push(`${caminho}: a caixa nao mostra ou nao muda o termo da busca`);
  }
  if (/className="[^"]*\bhidden\b/.test(caixa)) falhas.push(`${caminho}: a caixa de busca some no celular`);
}

// --- filtrar pedidos: artigo, fornecedor e numero, nas duas grafias ---
//
// O numero e o caso que so se ve aqui: a tabela escreve "0010" e quem fala do
// pedido na fabrica diz "dez". Quem digita qualquer um dos dois tem de achar,
// e e por isso que filtrarCompras compara as duas formas.
// Um pedido com todo campo que a peneira le. Montado por funcao para que
// acrescentar um campo a filtrarCompras nao peca para reescrever cada linha.
const ped = (p: {
  numero: number;
  artigo?: string;
  fornecedor?: string;
  fornecedorCodigo?: string;
  colecao?: string;
  codigoSistema?: string;
  pedidoAlpha?: string;
  notaFiscal?: string;
  cores?: { corFornecedor: string; corAlpha: string }[];
}) => ({
  artigo: "",
  fornecedor: "",
  fornecedorCodigo: "",
  colecao: "",
  codigoSistema: "",
  pedidoAlpha: "",
  notaFiscal: "",
  cores: [],
  ...p,
});

const PEDIDOS = [
  ped({
    numero: 10,
    artigo: "Linho Misto",
    fornecedor: "J. ARY TECIDOS LTDA",
    fornecedorCodigo: "001047",
    colecao: "Alto Verão",
    codigoSistema: "TEC-4471",
    pedidoAlpha: "AL-9920",
    notaFiscal: "88.214",
    cores: [{ corFornecedor: "Off White", corAlpha: "Cru" }],
  }),
  ped({
    numero: 7,
    artigo: "Viscose Rayon",
    fornecedor: "PURA FIBRA TECIDOS",
    fornecedorCodigo: "000458",
    cores: [{ corFornecedor: "Marinho", corAlpha: "Azul Noite" }],
  }),
];
const achadosDe = (termo: string) => filtrarCompras(PEDIDOS, termo).map((c) => c.numero);
igual(achadosDe("linho"), [10], "filtrarCompras acha pelo artigo");
igual(achadosDe("LINHO"), [10], "filtrarCompras ignora a caixa");
igual(achadosDe("rayon"), [7], "filtrarCompras acha pelo artigo da outra linha");
igual(achadosDe("pura fibra"), [7], "filtrarCompras acha pelo nome do fornecedor");
igual(achadosDe("001047"), [10], "filtrarCompras acha pelo codigo do fornecedor, que a tabela mostra");
igual(achadosDe("10"), [10], "filtrarCompras acha pelo numero como se fala");
igual(achadosDe("0010"), [10], "filtrarCompras acha pelo numero como a tabela escreve");
igual(achadosDe("0007"), [7], "filtrarCompras acha o numero curto na grafia de quatro digitos");
igual(achadosDe(""), [10, 7], "termo vazio nao filtra pedido nenhum");
igual(achadosDe("   "), [10, 7], "so espaco nao filtra pedido nenhum");
igual(achadosDe("jacquard"), [], "filtrarCompras nao inventa achado");
// Acento nos dois sentidos, como na busca de ficha: "colecao" acha "Coleção".
igual(
  filtrarCompras([ped({ numero: 1, artigo: "Algodão Cardado" })], "algodao").length,
  1,
  "filtrarCompras acha o artigo acentuado sem o acento",
);

// O pedido se procura por qualquer informacao dele, nao so pelo que a tabela
// mostra: o almoxarifado fala do rolo pela cor ("chegou o cru?") e quem
// confere pagamento procura pelo numero da nota. Estas sao as regras das duas
// telas de uma vez — Registro de Compras e Estoque leem a mesma peneira.
igual(achadosDe("alto verao"), [10], "filtrarCompras acha pela colecao, sem o acento");
igual(achadosDe("TEC-4471"), [10], "filtrarCompras acha pelo codigo do artigo no sistema");
igual(achadosDe("al-9920"), [10], "filtrarCompras acha pelo numero do pedido no outro sistema");
igual(achadosDe("88.214"), [10], "filtrarCompras acha pelo numero da nota fiscal");
igual(achadosDe("off white"), [10], "filtrarCompras acha pelo nome da cor do fornecedor");
igual(achadosDe("azul noite"), [7], "filtrarCompras acha pela cor como o sistema a chama");
igual(achadosDe("marinho"), [7], "filtrarCompras acha a cor do outro pedido");
// Campo vazio nao pode casar com tudo: `"".includes("")` e verdadeiro, e um
// termo que sobra do normalizar acharia a carteira inteira.
igual(achadosDe("inexistente"), [], "campo em branco nao faz a peneira achar todo pedido");

if (falhas.length) {
  console.error(`busca: ${falhas.length} falha(s)`);
  for (const f of falhas) console.error(`  - ${f}`);
  process.exit(1);
}
console.log(`busca: filtro sem acento, ${CARDS_POR_PAGINA} cards e ${LINHAS_POR_PAGINA} linhas por pagina, paginas sem perder card, ${SUGESTOES} sugestoes so depois de digitar e sem repetir, barra ligada, e o pedido achado por qualquer informacao dele — artigo, fornecedor (nome e codigo), numero nas duas grafias, colecao, os dois codigos do outro sistema, a nota fiscal e o nome das cores —, sem campo em branco casando com tudo.`);
process.exit(0);
