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
  { nome: "1º Dezembro", marca: "Okey", ano: 2026 },
  { nome: "Verão", marca: "Lov Club", ano: 2027 },
];
if (filtrarPastas(pastas, "").length !== 2) falhas.push("termo vazio devia devolver todas as pastas");
if (filtrarPastas(pastas, "verao")[0]?.nome !== "Verão") falhas.push("a busca de pasta nao ignora o acento");
if (filtrarPastas(pastas, "lov")[0]?.ano !== 2027) falhas.push("a busca de pasta nao acha pela marca");
if (filtrarPastas(pastas, "2026")[0]?.nome !== "1º Dezembro") falhas.push("a busca de pasta nao acha pelo ano");
if (filtrarPastas(pastas, "inverno").length !== 0) falhas.push("a busca de pasta achou o que nao existe");

// Sem value/onChange a barra volta a ser enfeite, e a busca morre sem erro.
const shell = ler("src/components/shell/app-shell.tsx");
const barra = shell.match(/<SearchInput[\s\S]*?\/>/)?.[0] ?? "";
if (!barra) falhas.push("app-shell: SearchInput da topbar nao encontrado");
if (!barra.includes("value={termo}")) falhas.push("app-shell: a barra da topbar nao mostra o termo da busca");
if (!barra.includes("definirTermo")) falhas.push("app-shell: digitar na barra da topbar nao muda a busca");

// Escondida atras de "hidden md:", a busca nao existe no celular. Precisa
// haver pelo menos um lugar onde ela aparece sem esse hidden.
const lugares = [...shell.matchAll(/barraBusca\("([^"]*)"\)/g)].map((m) => m[1]);
if (lugares.length === 0) falhas.push("app-shell: a barra nao e mais montada por barraBusca(); ajuste esta checagem");
if (!lugares.some((c) => !c.includes("hidden"))) falhas.push("app-shell: a busca so aparece a partir de md — no celular nao ha como procurar");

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
// telas de uma vez — Registro de compras e Estoque leem a mesma peneira.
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
