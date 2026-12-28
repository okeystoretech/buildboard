// A ficha impressa e o documento que vai para a faccao, e ninguem percebe que
// ela quebrou ate alguem imprimir. Estas asserts guardam o que a folha precisa
// ter: o desenho do sistema, cor de verdade no papel e uma pagina so.
import { readdirSync } from "node:fs";

const FOLHAS = "src/components/ficha";
import { ler as lerArquivo } from "../ler";
import { AVIAMENTOS_POR_FOLHA, molduraDoDesenho, PROPORCAO_CAIXA, PROPORCAO_RETRATO, TECIDOS_POR_FOLHA } from "@/lib/ficha";

const falhas: string[] = [];

// O arranjo das folhas e `papel:` (23/12/2026): vale na impressao E na tela
// grande, onde a ficha e formulario com as colunas do papel. Para as regras
// abaixo `papel:` e um `print:`, desde que a variante continue incluindo print.
const variantePapel = lerArquivo("tailwind.config.ts").match(/addVariant\("papel", "([^"]*)"\)/)?.[1] ?? "";
if (!variantePapel.startsWith("@media print,")) {
  falhas.push(`tailwind.config.ts: a variante papel nao comeca por "@media print," ("${variantePapel}") — o arranjo das folhas deixa de valer no papel`);
}
const ler = (caminho: string) =>
  caminho.startsWith(FOLHAS) ? lerArquivo(caminho).replaceAll("papel:", "print:") : lerArquivo(caminho);

// O que depende do que esta escrito (secao opcional que some no papel) muda o
// arranjo so no papel. Na tela campo nao muda de lugar conforme o conteudo:
// `papel:` numa classe condicional levava a Combinacao vazia para baixo do
// croqui e a Ficha Tecnica rolava 753px em vez de 301px. Aceito so se a tela
// ja troca junto (`lg:`).
for (const nome of readdirSync(FOLHAS).filter((n) => n.endsWith(".tsx"))) {
  for (const [, classes] of lerArquivo(`${FOLHAS}/${nome}`).matchAll(/&&\s*"([^"]*\bpapel:[^"]*)"/g)) {
    if (!/\blg:/.test(classes)) {
      falhas.push(`${nome}: "${classes}" e condicional ao conteudo e usa papel: — na tela o campo mudaria de lugar; use print:`);
    }
  }
}

const css = ler("src/app/globals.css");

const i = css.indexOf("@media print {");
if (i < 0) falhas.push("globals.css nao tem bloco @media print");
const print = i < 0 ? "" : css.slice(i);

const exige = (trecho: string, porque: string) => {
  if (!print.includes(trecho)) falhas.push(`impressao sem "${trecho}": ${porque}`);
};

exige("size: A4 landscape", "retrato corta a coluna de alteracoes");
exige(".nao-imprime", "botoes e avisos de tela sairiam na folha");
// Ancorado no inicio da linha: "includes" casaria dentro de
// -webkit-print-color-adjust e deixaria passar a falta da propriedade padrao.
if (!/\n\s*print-color-adjust: exact;/.test(print)) {
  falhas.push("impressao sem print-color-adjust: o navegador lava os fundos e a folha sai sem faixa nem grade");
}

// A folha usa as cores da ficha do sistema, nao uma paleta propria. O que
// garante isso e o tema noturno nao valer no papel: sem o @media screen, quem
// imprimisse do noturno levaria uma folha de fundo chapado escuro.
const noturnoSoNaTela = /@media screen \{\s*\n\s*\.dark \{/.test(css);
if (!noturnoSoNaTela) {
  falhas.push("bloco .dark fora de @media screen: imprimir do tema noturno sairia com fundo escuro");
}
for (const [, cor] of print.matchAll(/(?:^|\s)(?:background-)?color: (#[0-9a-fA-F]{3,8})/g)) {
  falhas.push(`cor fixa ${cor} no @media print: a folha segue os tokens do sistema, nao uma paleta de impressao`);
}

// A proporcao do quadro vive num lugar so: o aspect-ratio da classe, que vale
// na tela e no papel. A caixa manda no tamanho e a imagem se ajusta dentro,
// senao croqui alto estica a secao, empurra a Base para a segunda folha e
// cresce ao imprimir. Proporcao diferente entre as duas midias poe a marcacao
// — gravada em % do quadro — fora do lugar onde foi clicada.
const proporcao = css.match(/\.croqui-caixa \{\s*\n\s*aspect-ratio: (\d+) \/ (\d+);/);
if (proporcao === null) falhas.push("globals.css: .croqui-caixa sem aspect-ratio — a imagem mandaria na altura e a ficha estouraria a folha");
const croquiTsx = ler("src/components/ficha/croqui.tsx");
const tecnicaTsx = ler("src/components/ficha/folha-tecnica.tsx");
if (!/<img[^>]*className="w-full h-full object-contain"/.test(croquiTsx)) {
  falhas.push("a imagem do croqui nao cabe inteira no quadro — object-contain e o que a mostra sem corte");
}
// object-contain sozinho nao basta: numa linha de grid de altura automatica e
// a imagem que mede a linha, o h-full dela nao tem contra o que resolver e o
// quadro corta o que passa. A linha precisa de altura propria.
if (!/croqui-caixa[^"]*grid-rows-\[minmax\(0,1fr\)\]/.test(croquiTsx)) {
  falhas.push("quadro do croqui sem grid-rows-[minmax(0,1fr)]: a linha passa a medir a imagem e o croqui sai cortado");
}

// Sao duas caixas de proposito. A de fora (.croqui-caixa) reserva o espaco na
// folha e nao muda de tamanho; a de dentro (.croqui-desenho) abraca o desenho,
// na proporcao da imagem anexada. Se a imagem ditasse a altura, croqui em pe
// esticaria a secao e empurraria a Base para a segunda folha — que e o que o
// aspect-ratio da caixa existe para impedir. A moldura so encolhe dentro do que
// ja foi reservado, entao o formato do croqui nunca muda o tamanho da folha.
const molduraCss = css.match(/\.croqui-desenho \{\n([\s\S]*?)\n\}/);
if (molduraCss === null) {
  falhas.push("globals.css sem a regra .croqui-desenho: o croqui volta a flutuar na caixa, com faixa branca dos lados, e a marcacao cai ao lado do desenho");
} else {
  for (const [prop, porque] of [
    ["position: absolute", "em fluxo, a moldura passa a medir a linha do grid e a caixa perde o controle da altura"],
    ["inset: 0", "sem os quatro lados, margin: auto nao tem contra o que centrar"],
    ["margin: auto", "a moldura encostaria num canto em vez de ficar onde o object-contain punha a imagem"],
  ] as const) {
    if (!molduraCss[1].includes(prop)) falhas.push(`.croqui-desenho sem ${prop}: ${porque}`);
  }
  // Medida absoluta aqui e o caminho de volta para a folha esticada: a moldura
  // existe em % da caixa justamente para nao ter tamanho proprio.
  for (const [, prop, valor] of molduraCss[1].matchAll(/\s*([a-z-]+): ([^;]*\d(?:cm|mm|in|pt|px)[^;]*);/g)) {
    falhas.push(`.croqui-desenho com ${prop}: ${valor} — a moldura mede em % da caixa, sem tamanho proprio`);
  }
}

// A proporcao da caixa esta escrita duas vezes, no CSS e no TS, e tem de ser a
// mesma: a marcacao e gravada em % da moldura, e as duas discordando poriam a
// anotacao fora do lugar no papel.
if (proporcao !== null) {
  const doCss = Number(proporcao[1]) / Number(proporcao[2]);
  if (Math.abs(doCss - PROPORCAO_CAIXA) > 1e-9) {
    falhas.push(`PROPORCAO_CAIXA e ${PROPORCAO_CAIXA} e o CSS diz ${doCss}: a marcacao sai do lugar ao imprimir`);
  }
}
// O mesmo para a caixa em pe da Frente e das Costas (ParDeCroquis).
const retrato = css.match(/\.croqui-caixa\.croqui-retrato \{\s*\n\s*aspect-ratio: (\d+) \/ (\d+);/);
if (retrato === null) falhas.push("globals.css: .croqui-retrato sem aspect-ratio — a Frente e as Costas sairiam na caixa deitada");
else if (Math.abs(Number(retrato[1]) / Number(retrato[2]) - PROPORCAO_RETRATO) > 1e-9) {
  falhas.push(`PROPORCAO_RETRATO e ${PROPORCAO_RETRATO} e o CSS diz ${retrato[1]}/${retrato[2]}: a marcacao sai do lugar ao imprimir`);
}

// O aspect-ratio acima so vale enquanto nada corta a altura da caixa. Um
// max-height encolhe a altura sem encolher a largura: a caixa fica mais
// deitada que 209/135, o desenho se encaixa por object-contain na proporcao
// nova e a marcacao, que e gravada em % da CAIXA, deixa de cair sobre ele.
// Foi o que aconteceu com .croqui-prova (max-height: 140mm, caixa de 285mm):
// medido no navegador, uma nota em 36,47% do desenho na tela saia em 32,24%
// no papel. Pela largura o desenho sai do mesmo tamanho — some so a faixa
// vazia dos lados.
for (const m of css.matchAll(/\.croqui-caixa\s*\{([^}]*)\}/g)) {
  if (/max-height:/.test(m[1])) {
    falhas.push(
      "regra de .croqui-caixa com max-height: corta a altura e quebra o aspect-ratio 209/135 — a marcacao sai de cima do desenho no papel. Limite a largura (max-width: calc(Xmm * 209 / 135)).",
    );
  }
}

// O encaixe da moldura e o mesmo do object-contain: ela encolhe num dos lados e
// nunca passa de 100% da caixa. Passar de 100% e exatamente o que esticaria a
// folha, entao vale a pena medir, e nao so ler.
for (const p of [0.5, 1, 1.108, PROPORCAO_CAIXA, 2, 3.5, 0, -1, Number.NaN]) {
  const m = molduraDoDesenho(p);
  if (m.largura > 100 + 1e-9 || m.altura > 100 + 1e-9 || m.largura <= 0 || m.altura <= 0) {
    falhas.push(`molduraDoDesenho(${p}) da ${m.largura}x${m.altura}%: a moldura tem de caber na caixa`);
  }
  // Fora dos casos degenerados, um dos lados encosta na caixa e o outro guarda
  // a proporcao da imagem: moldura menor nos dois lados seria desenho menor que
  // o necessario, e em nenhum dos dois seria a caixa de novo.
  if (Number.isFinite(p) && p > 0) {
    const encosta = Math.abs(m.largura - 100) < 1e-9 || Math.abs(m.altura - 100) < 1e-9;
    if (!encosta) falhas.push(`molduraDoDesenho(${p}) nao encosta em nenhum lado da caixa: o desenho sai menor do que cabia`);
    if (Math.abs(m.largura / m.altura - p / PROPORCAO_CAIXA) > 1e-9) {
      falhas.push(`molduraDoDesenho(${p}) nao guarda a proporcao da imagem: a faixa branca volta`);
    }
  }
}

// A imagem mora dentro da moldura; a camada de marcacao, fora dela e do
// tamanho da caixa. Sao coisas diferentes de proposito, e foram ate 14/12:
// com a camada presa a moldura, a faixa ao lado de um croqui estreito nao
// existia no sistema de coordenadas e o ponteiro nao chegava la — anotar so
// valia sobre a foto. Em troca, a coordenada em % passa a ser da caixa: ela
// continua caindo no mesmo ponto na tela e no papel, porque a proporcao da
// caixa e a mesma nas duas midias (conferida acima), mas nao garante mais
// cair sobre o desenho. E o que se pediu.
const moldurraNoTsx = croquiTsx.indexOf('className="croqui-desenho"');
const fechaMoldura = croquiTsx.indexOf("</div>", moldurraNoTsx);
const imgNoTsx = croquiTsx.indexOf("<img", moldurraNoTsx);
const svgNoTsx = croquiTsx.indexOf("<svg", moldurraNoTsx);
if (moldurraNoTsx < 0) {
  falhas.push("croqui.tsx nao usa .croqui-desenho: a imagem volta a flutuar na caixa, com faixa branca dos lados");
} else if (imgNoTsx < 0 || imgNoTsx > fechaMoldura) {
  falhas.push("a imagem saiu da moldura: sem ela o croqui volta a flutuar na caixa em vez de abracar o desenho");
} else if (svgNoTsx < 0 || svgNoTsx < fechaMoldura) {
  falhas.push("a camada de marcacao voltou para dentro da moldura: anotar deixa de alcancar a faixa ao lado do desenho");
}
// E ela tem de cobrir a caixa inteira, nao um pedaco: e a area coberta que
// vira o espaco anotavel, e `emPorcento` mede o retangulo desta camada.
if (!/<svg[\s\S]{0,600}absolute inset-0 w-full h-full/.test(croquiTsx)) {
  falhas.push("a camada de marcacao nao cobre a caixa inteira: sobra canto onde o ponteiro nao chega");
}

// Croqui de largura inteira: so quando nao ha Combinacao, e so com teto de
// altura. Dobrar a largura dobraria a altura pelo aspect-ratio (~90mm numa
// folha que tinha ~24mm de folga), e manter o quadro vazio da Combinacao
// impresso somaria a altura dele por cima. Qualquer um dos dois empurra a Base
// para a folha 2 — que e exatamente o que o pedido de uma folha so proibe.
// O teto e escrito como largura (max-width: calc(Xmm * 209 / 135)) e nao como
// altura: max-height quebraria o aspect-ratio e tiraria a marcacao de cima do
// desenho. O X capturado continua sendo a altura que a caixa passa a ter.
const teto = css.match(/\.ficha \.croqui-largo \.croqui-caixa,?[^{]*\{\s*\n\s*max-width: calc\((\d+)mm \* 209 \/ 135\);/);
if (teto === null) {
  falhas.push("globals.css sem teto para .croqui-largo: o croqui de largura inteira estoura a folha");
} else if (Number(teto[1]) > 70) {
  falhas.push(`croqui-largo com teto de ${teto[1]}mm: acima dos 70mm que a folga medida da folha aguenta`);
}
if (!/!combinacaoEscrita\(f\) && "croqui-largo/.test(tecnicaTsx)) {
  falhas.push("a folha tecnica alarga o croqui sem olhar a Combinacao: os dois na mesma linha nao cabem");
}
// So no papel. Na tela os dois dividem a linha sempre: campo que muda de
// lugar conforme o que ha escrito dentro dele some de onde quem usa o
// procura, e a Combinacao em branco e justamente a que se vai preencher.
if (/croqui-largo[^"]*sm:col-span-2/.test(tecnicaTsx)) {
  falhas.push("o croqui toma as duas colunas tambem na tela: a Combinacao vazia desce para baixo dele em vez de ficar ao lado");
}
if (!/!combinacaoEscrita\(f\) && "nao-imprime"/.test(tecnicaTsx)) {
  falhas.push("Combinacao vazia continua saindo no papel: quadro vazio nao e dado e rouba a altura do croqui");
}
// A Combinacao virou editor de texto. No papel vale o que foi escrito, nao a
// ferramenta: a barra sai, e a caixa do editor perde borda, cantos e altura
// minima, que dentro de uma secao que ja tem os seus desenham caixa dentro de
// caixa e roubam altura do croqui ao lado.
const editorTsx = ler("src/components/ordens/editor-conteudo.tsx");
if (!/className="nao-imprime sticky/.test(editorTsx)) {
  falhas.push("a barra do editor sai no papel: vinte botoes de formatacao impressos no meio da ficha");
}
// A caixa da Combinacao tem tamanho fixo. Com altura minima em vez de
// proporcao ela cresceria com o que se escreve, esticaria a linha do grid e
// empurraria a ficha para a folha 2 — e e essa caixa fixa que da sentido ao
// teto de caracteres. No papel (24/12/2026) o croqui fica com 2/3 da linha e
// a Combinacao com 1/3: o par de croquis em pe tem a altura de UMA caixa em pe
// de 1/3, entao a Combinacao na proporcao em pe (209/270) mede o mesmo que o
// croqui ao lado — nem mais alta, nem com faixa em branco embaixo.
if (!/altura="aspect-\[209\/270\]/.test(tecnicaTsx)) {
  falhas.push("a Combinacao nao tem a caixa fixa em pe (209/270): no terco da linha ela fica mais alta ou mais baixa que o croqui ao lado");
}
if (!/print:grid-cols-\[minmax\(0,2fr\)_minmax\(0,1fr\)\]/.test(tecnicaTsx)) {
  falhas.push("croqui e Combinacao dividem a linha ao meio no papel: a Combinacao e que deve ser estreita, para o croqui e as notas sairem maiores");
}
if (!/limite=\{MAXIMO_COMBINACAO\}/.test(tecnicaTsx)) {
  falhas.push("a Combinacao abre sem teto de caracteres: o que passar da caixa some do papel sem avisar");
}
if (!/nao-imprime self-end font-body text-label-sm/.test(editorTsx)) {
  falhas.push("o contador de caracteres sai no papel: ele e ajuda de quem escreve, nao dado da ficha");
}
for (const classe of ["print:border-0", "print:p-0", "print:min-h-0"]) {
  if (!editorTsx.includes(classe)) falhas.push(`o corpo do editor sem ${classe}: no papel a Combinacao vira caixa dentro de caixa e estica a linha do croqui`);
}

// O circulo numerado do Descritivo mede em % da moldura e tira a altura da
// proporcao dela. Fixa no arquivo, ele vira elipse em todo croqui que nao for
// o da caixa — que agora e a maioria.
const descritivoTsx = ler("src/components/ficha/folha-descritivo.tsx");
if (/const PROPORCAO = \d/.test(descritivoTsx)) {
  falhas.push("folha-descritivo.tsx com proporcao fixa: o circulo da chamada vira elipse na moldura do desenho");
}

// No papel o quadro nao tem medida propria: ocupa o que sobra da pagina e a
// imagem se ajusta dentro dele. Medida em cm aqui volta a esticar a secao e a
// empurrar a Base para a segunda folha.
const quadroNoPapel = print.match(/\.ficha \.croqui-caixa \{\n([\s\S]*?)\n  \}/);
if (quadroNoPapel === null) falhas.push("impressao: .ficha .croqui-caixa sem regra no @media print");
else {
  for (const [, prop, valor] of quadroNoPapel[1].matchAll(/\s*([a-z-]+): ([^;]*\d(?:cm|mm|in|pt)[^;]*);/g)) {
    falhas.push(`quadro do croqui com ${prop}: ${valor} — no papel ele acompanha o espaco que sobra, sem medida propria`);
  }
  // Altura ou proporcao so no papel muda a caixa em relacao a tela, e a
  // marcacao, que e % da caixa, deixa de cair sobre o traco que marcava.
  for (const [, prop] of quadroNoPapel[1].matchAll(/\s*(aspect-ratio|height|max-height): /g)) {
    falhas.push(`quadro do croqui com ${prop} so no papel: a marcacao sai do lugar ao imprimir`);
  }
}

// O rotulo da marcacao. Ate 15/12/2026 ele era um <text> de SVG com a letra em
// px: num quadro de ~1030px na tela e de ~530px no papel a letra saia do mesmo
// tamanho, ou seja, do dobro no papel, texto de SVG nao quebra linha e o
// textAnchor="middle" cortava na borda metade de quase todo rotulo da direita.
// As quatro regras abaixo sao as quatro pecas da correcao; cada uma sozinha
// deixa o papel errado de novo.
if (!/\.croqui-caixa \{[^}]*container-type: inline-size;/.test(css)) {
  falhas.push(".croqui-caixa sem container-type: inline-size — a letra e o traco da marcacao voltam a px fixo e dobram de tamanho no papel");
}
if (!/fontSize: `\$\{escala\.fonte\}cqw`/.test(croquiTsx)) {
  falhas.push("a letra da marcacao nao esta em cqw: no papel ela sai do tamanho da tela, num quadro quase metade menor");
}
for (const [trecho] of croquiTsx.matchAll(/strokeWidth=\{[^}]*escala\.traco[^}]*\}/g)) {
  falhas.push(`traco da marcacao em unidade de usuario (${trecho.slice(0, 40)}): no papel ele engrossa junto com a letra`);
}
if (!/<foreignObject[\s\S]{0,3000}\{m\.texto\}/.test(croquiTsx)) {
  falhas.push("o rotulo da marcacao voltou a ser texto de SVG: ele nao quebra linha e sai cortado na borda do papel");
}
// Nao basta quebrar linha: o rotulo tem de saber a propria largura para o
// centro dele parar a meia largura da borda. Sem o max-content a caixa se
// encolhe ao que sobra ate a borda direita e quebra linha a toa.
if (!/const larguraRotulo = Math\.min\(45, m\.texto\.length \* [\d.]+ \* escala\.fonte\);/.test(croquiTsx)) {
  falhas.push("croqui.tsx sem a largura estimada do rotulo: sem ela nao ha como manter o rotulo dentro do quadro");
}
if (!/Math\.min\(Math\.max\(tx, larguraRotulo \/ 2\), 100 - larguraRotulo \/ 2\)/.test(croquiTsx)) {
  falhas.push("o rotulo nao desliza para dentro perto da borda: no papel ele volta a sair pela lateral do quadro");
}
if (!/width: "max-content"/.test(croquiTsx)) {
  falhas.push('rotulo sem width: "max-content": encostado na borda direita ele quebra linha mesmo cabendo');
}

// As Alteracoes preenchem a altura do croqui em vez de ditá-la. Sem o h-0 as
// 7 linhas do textarea voltam a esticar a linha do grid, e encolher o croqui
// para a ficha caber numa folha deixa de ter efeito — custa uma pagina.
// A ficha virou varias folhas. O portao le todas de uma vez: aba nova que
// entre sem contrapartida de impressao tem que esbarrar aqui, nao no papel.
const folhas = ["ficha-prototipo.tsx", ...readdirSync("src/components/ficha").filter((f) => f.startsWith("folha"))];
const ficha0 = folhas.map((f) => ler(`src/components/ficha/${f}`)).join("\n");
if (!/className="print:h-0[^"]*"/.test(ficha0)) {
  falhas.push("textarea da alteracao sem print:h-0: as 7 linhas voltam a mandar na altura da folha");
}

// E o flex da alteracao precisa ser em coluna: em linha o flex-1 da textarea
// cresce para o lado, a altura fica nos 2px do padding e o texto digitado sai
// cortado da folha — com a barra de rolagem impressa no canto.
if (!/print:flex print:flex-1 print:min-h-0 print:flex-col/.test(ficha0)) {
  falhas.push("quadro da alteracao sem print:flex-col: a textarea fica com 2px de altura e o texto nao sai na folha");
}

// O bug que custou quatro folhas: breakpoint do Tailwind mede o viewport, e a
// caixa de pagina do A4 e mais estreita que lg/xl. Sem uma variante print: a
// folha inteira cai no layout mobile — uma celula por linha — e a ficha deixa
// de caber numa pagina. Toda grade responsiva da ficha precisa dizer o que faz
// no papel.
const ficha = ficha0;
const responsiva = /\b(?:sm|md|lg|xl|2xl):grid-cols-/;
for (const [, literal] of ficha.matchAll(/"([^"\n]*grid-cols-[^"\n]*)"/g)) {
  if (responsiva.test(literal) && !literal.includes("print:grid-cols-")) {
    falhas.push(`grade responsiva sem contrapartida print:grid-cols — no papel cai no layout mobile: "${literal}"`);
  }
}

// A dica cinza do campo vazio e ajuda de tela. Impressa, ela se le como dado:
// um campo em branco sai com "92% Poliester 8% Elastano" dentro.
if (!/\.ficha input::placeholder[\s\S]{0,120}color: transparent/.test(print)) {
  falhas.push("placeholder visivel no papel: campo vazio sai parecendo preenchido");
}

// O aviso de lista vazia ("Nenhum aviamento. Use “Aviamento”…") e irmao da
// dica cinza: ajuda de tela que, impressa, se le como conteudo da ficha — e
// ainda manda clicar num botao que no papel nao existe. Ele vive num lugar so,
// AvisoVazio, porque espalhado ele ja falhou: cinco das onze listas estavam
// com nao-imprime e seis sem, e o aviso saia impresso no Descritivo, nas duas
// folhas de Medidas, na Operacional e no Pre Custo.
const avisoVazio = ler("src/components/ficha/folha.tsx");
if (!/export function AvisoVazio[\s\S]{0,400}"nao-imprime /.test(avisoVazio)) {
  falhas.push("AvisoVazio sem nao-imprime: o aviso de lista vazia volta a sair impresso na ficha");
}
// E ninguem reescreve o paragrafo a mao ao lado dele: e assim que a classe se
// perde de novo.
// So <p>: a nota de rodape da tabela de medidas tem a mesma cara e tem de sair
// impressa — e ela que diz como ler a tolerancia, e quem mede le o papel.
for (const [, literal] of ficha.matchAll(/<p\s+className="([^"\n]*border-outline-variant[^"\n]*text-on-surface-variant[^"\n]*)"/g)) {
  if (!literal.includes("nao-imprime")) {
    falhas.push(`aviso de lista vazia escrito a mao e sem nao-imprime — use AvisoVazio: "${literal}"`);
  }
}

// O <input type="date"> vazio desenha "dd/mm/aaaa" sozinho. Nao e placeholder,
// entao a regra acima nao o alcanca, e no papel essa mascara se le como a data
// preenchida. O campo de data sai pelo gemeo de texto, como o de texto.
if (!/type="date"[\s\S]{0,300}print:hidden[\s\S]{0,400}<ValorImpresso/.test(avisoVazio)) {
  falhas.push("CampoData sem gemeo impresso: campo de data vazio sai com 'dd/mm/aaaa' no papel");
}

// Quadro em branco nao vai para o papel. Ate 15/12 todos estes saiam como uma
// faixa de titulo rosa sobre nada: na ficha 0242027 eram Gabaritos, Vies, Fio,
// Informacoes sobre a peca, Observacao, as tres Alteracoes e a coluna de
// tolerancia. Nenhum deles muda contagem de pagina — mudam o que a faccao le.
// Na tela todos continuam: e neles que se preenche.
const quadrosVazios: readonly (readonly [string, string, RegExp])[] = [
  ["folha-tecnica.tsx", "Tiras/Rolote e Vies", /!tiraEscrita\(tira\)\s*&&\s*"print:hidden"/],
  ["folha-tecnica.tsx", "Calcadores e Gabaritos", /marcados\.length === 0\s*&&\s*"print:hidden"/],
  ["folha-tecnica.tsx", "Linha, Fio e Ziper", /doTipo\.length === 0\s*&&\s*"print:hidden"/],
  ["folha-tecnica.tsx", "Informacoes sobre a peca", /f\.informacoesPeca\.trim\(\) === ""\s*&&\s*"print:hidden"/],
  ["folha-operacional.tsx", "Observacao", /semObservacao && "print:hidden"/],
  ["folha-medidas.tsx", 'coluna "Tole. \u00b1"', /semTolerancia && "print:hidden"/],
];
for (const [arquivo, bloco, regra] of quadrosVazios) {
  if (!regra.test(ler(`src/components/ficha/${arquivo}`))) {
    falhas.push(`${bloco} (${arquivo}) voltou a imprimir vazio: so a faixa do titulo sobre um quadro em branco`);
  }
}
// E o vazio e lido do dado, nao de um atalho: `semTolerancia` fixo em false
// passaria na regra acima sem esconder nada.
if (!/const semTolerancia =\s*\n?\s*tabela\.tolerancia && linhas\.every\(\(l\) => l\.medida\.toleranciaCm === null\)/.test(
  ler("src/components/ficha/folha-medidas.tsx"),
)) {
  falhas.push("semTolerancia nao e mais 'nenhuma linha tem tolerancia': a coluna pode sumir com dado dentro");
}

// As tres Alteracoes saem SEMPRE no papel, escritas ou nao (23/12/2026): sao
// preenchidas a lapis na prova, depois de impressa, e na tela nem existem mais.
// Ate entao a Alteracao em branco saia da folha e, sem nenhuma escrita, o
// Croqui tomava a linha inteira (croqui-prova) — o quadro onde se anotava a
// prova nao chegava ao papel.
const prova = ler("src/components/ficha/folha-prototipo.tsx");
if (/semAlteracoes|alteracao\.texto\.trim\(\)|croqui-prova/.test(prova)) {
  falhas.push("folha-prototipo.tsx: Alteracao em branco saindo da folha, mas e nela que a prova e anotada a lapis");
}

// O canto de arrastar do textarea vira tres pontinhos soltos dentro do quadro.
if (!/\.ficha textarea \{\s*\n\s*resize: none/.test(print)) {
  falhas.push("textarea sem resize: none no papel: o canto de arrastar sai impresso");
}

// O topo de cada folha e a barra com o logotipo da marca, e nao a faixa
// colorida com marca, aba, descricao e referencia (pedido de 23/12/2026).
const topo = ficha.match(/export function CabecalhoFolha[\s\S]*?\n\}\n/)?.[0] ?? "";
if (!topo.includes("/marcas/${") || /<Faixa|\{aba\}/.test(topo)) {
  falhas.push("CabecalhoFolha voltou a ser a faixa da marca com a identificacao: o topo impresso e o logotipo");
}

// Contorno impresso e sempre preto: borda e fio das grades vem do mesmo token.
if (!/\.ficha \{\s*\n\s*--outline-variant: 0 0% 0%;/.test(print)) {
  falhas.push("o papel nao troca --outline-variant por preto: os contornos da ficha saem azuis");
}

// Toda linha da ficha sai fina (pedido de 23/12/2026). Duas coisas dobravam a
// espessura no PDF: o cabecalho da tabela, repetido por pagina, nao colapsa a
// borda com o corpo e deixa 1px de vao entre as duas linhas; e a borda de fora
// das celulas encosta no contorno da secao.
if (!/\.ficha thead \{\s*\n\s*display: table-row-group;/.test(print)) {
  falhas.push("o thead da ficha sai como table-header-group no papel: a linha sob o cabecalho dobra");
}
if (!/\.ficha table \{\s*\n\s*border-style: hidden;/.test(print)) {
  falhas.push("a tabela da ficha mostra a borda de fora no papel: ela dobra com o contorno da secao");
}

// Dois tecidos por folha: o terceiro vai para a proxima em vez de encolher a
// ficha inteira. Sem a quebra, o terceiro bloco volta a espremer todo mundo.
if (TECIDOS_POR_FOLHA !== 2) falhas.push(`TECIDOS_POR_FOLHA e ${TECIDOS_POR_FOLHA}: o combinado sao 2 tecidos por folha`);
if (!ficha.includes("emFolhas(f.tecidos)")) {
  falhas.push("a Base nao esta dividida em folhas: o terceiro tecido volta a espremer a ficha");
}
// Quatorze aviamentos por folha, medido no layout de impressao: com quinze a
// Ficha Tecnica passa de 19,8cm e o que sobra cai numa pagina sem cabecalho —
// folha que a faccao recebe sem saber de que peca e. A continuacao repete o
// cabecalho e comeca em pagina propria, como a Base faz com o terceiro tecido.
const tecnica = ler("src/components/ficha/folha-tecnica.tsx");
if (AVIAMENTOS_POR_FOLHA !== 14) {
  falhas.push(`AVIAMENTOS_POR_FOLHA e ${AVIAMENTOS_POR_FOLHA}: o medido na folha sao 14 por pagina`);
}
if (!tecnica.includes("emFolhas(f.aviamentos, AVIAMENTOS_POR_FOLHA)")) {
  falhas.push("os aviamentos nao estao divididos em folhas: do decimo quinto em diante a Ficha Tecnica vaza");
}
if (!/continuacoes\.map\([\s\S]{0,400}print:break-before-page/.test(tecnica)) {
  falhas.push("a continuacao dos aviamentos nao comeca em pagina propria");
}
if (!/print:break-before-page[\s\S]{0,120}\{cabecalho\}/.test(tecnica)) {
  falhas.push("a continuacao dos aviamentos sai sem cabecalho: a pagina nao diz de que peca e");
}

// A identificacao da peca no alto da Ficha Tecnica: dez campos na ordem
// pedida. Nove so de leitura — sao da Protótipo, a aba dona — e a data de
// liberacao editavel, que nasceu aqui. As contagens de prova e repilotagem
// sao so da Protótipo (28/12/2026) e nao entram.
const IDENTIFICACAO = [
  ["Referência", "f.referencia"],
  ["Estilista", "f.estilista"],
  ["Descrição", "f.descricao"],
  ["Pilotista", "f.pilotista"],
  ["Coleção", "f.colecao"],
  ["Categoria", "f.categoria"],
  ["Grade", "f.grade.join(\"/\")"],
  ["Ticket de produção", "f.ticketProducao"],
  ["Tam. piloto", "f.tamanhoPiloto"],
] as const;
for (const [rotulo, valor] of IDENTIFICACAO) {
  if (!tecnica.includes(`<CampoLido rotulo="${rotulo}" valor={${valor}}`)) {
    falhas.push(`o cabecalho da Ficha Tecnica perdeu "${rotulo}" (ou ele deixou de ser so de leitura)`);
  }
}
if (!/<CampoData\s+rotulo="Data de liberação"/.test(tecnica)) {
  falhas.push("a data de liberacao sumiu do cabecalho da Ficha Tecnica: e o campo que se preenche la");
}
if (/rotulo="Qtd\. de (?:provas|repilotagens)"/.test(tecnica)) {
  falhas.push("as contagens de prova e repilotagem voltaram a Ficha Tecnica: sao da Protótipo");
}
// Dez campos em cinco colunas fecham duas fileiras cheias. Em qualquer numero
// que nao divida 10 a fileira fecha com celula vazia, que no papel se le como
// campo que ninguem preencheu.
if (!/print:grid-cols-5[\s\S]{0,600}<CampoLido rotulo="Referência"/.test(tecnica)) {
  falhas.push("o cabecalho da Ficha Tecnica nao sai em cinco colunas no papel: os 10 campos deixam de fechar as fileiras");
}
for (const rotulo of ["Descrição", "Ticket de produção", "Tam. piloto"]) {
  if (!new RegExp(`<CampoLido rotulo="${rotulo}" valor=\\{[^}]+\\} />`).test(tecnica)) {
    falhas.push(`"${rotulo}" esticado no cabecalho da Ficha Tecnica: com 5 colunas os 10 campos tem todos a mesma medida`);
  }
}

// A grade da Base pinta o fundo para desenhar os fios de 1px, entao celula
// vazia nao fica vazia: fica cinza. Com um tecido so na folha, meia pagina
// sai como bloco cinza — e ficha nova nasce com um tecido, entao era toda
// ficha nova. Duas colunas so quando ha dois na folha.
if (!/daFolha\.length > 1 && "lg:grid-cols-2 print:grid-cols-2"/.test(ficha)) {
  falhas.push("a Base usa duas colunas mesmo com um tecido: a celula vazia sai como bloco cinza no papel");
}

// Tabela de medida sem linha nenhuma gasta 2,1cm da folha — mais que tres
// linhas de medida — para imprimir um cabecalho e a frase de que esta vazia.
// A folha de Medidas cabe numa pagina com 2,4cm de sobra; sem isto, com 0,3cm.
if (!/linhas\.length === 0 && "print:hidden"/.test(ficha)) {
  falhas.push("tabela de medida vazia volta a imprimir: gasta 2,1cm da folha para dizer que esta vazia");
}

// A folha de imagens vazia so tem a frase que manda usar um botao que o papel
// nao tem. Quem a esconde agora e o AvisoVazio, conferido la em cima junto com
// as outras dez listas — a regra que olhava so esta folha saiu daqui.
const imagensTsx = ler("src/components/ficha/folha-imagens.tsx");
if (!/<AvisoVazio[^>]*>\s*\n\s*Nenhuma imagem auxiliar/.test(imagensTsx)) {
  falhas.push("o aviso da folha de imagens saiu do AvisoVazio: so ele garante o nao-imprime");
}

// Impressora nao desenha o estado de um controle: a caixa de marcar sai vazia
// no papel. Antes o X ao lado dela resolvia, porque a folha trazia os sete
// nomes; agora ela traz so os marcados, e e a ausencia do nome que diz que o
// calcador nao foi pedido. O que nao pode e a caixa sair impressa.
if (!/type="checkbox"[\s\S]{0,200}className="nao-imprime/.test(tecnicaTsx)) {
  falhas.push("caixa de marcar sem nao-imprime: ela sai vazia no papel ao lado de todo nome");
}

// A folha tecnica tem oito blocos e cabe em 19,0cm dos 19,8cm da pagina, mas
// so por causa de tres arranjos: o tecido numa linha por tecido em vez de
// quatro, as duas fichas de tira lado a lado e a lista de sete nomes em duas
// colunas. Desfazer qualquer um deles joga a folha para a segunda pagina — e
// e isto que nenhum portao enxerga sozinho, porque altura nao esta no codigo.
for (const [padrao, erro] of [
  [/<caption className="sr-only">Tecidos da peça/, "bloco Detalhes fora de tabela: quatro linhas por tecido gastam 8,6cm e a folha vira duas paginas"],
  // Desde 28/12/2026 sao listas: os blocos saem de um .map dentro da grade.
  [/print:grid-cols-2[^>]*>\s*\n\s*\{f\.tiras\.map\([^\n]*\n\s*<BlocoTira/, "Tiras/Rolote e Vies empilhados: 7,6cm onde caberiam 3,8cm"],
  [/<ul className=\{cn\("grid grid-cols-1[^"]*print:grid-cols-2/, "lista de calcador/gabarito numa coluna no papel: 5,0cm onde caberiam 3,2cm"],
] as const) {
  if (!padrao.test(tecnicaTsx)) falhas.push(erro);
}

// A dica do quadro vazio e ajuda de tela. No papel ela vira dado: "Arraste uma
// imagem para ca" impresso dentro do quadro da Combinacao le-se como conteudo
// da ficha, e e a mesma razao pela qual o placeholder dos campos some no
// @media print.
if (!/<EmptyState\s+className="nao-imprime/.test(croquiTsx)) {
  falhas.push("a dica de quadro vazio sai no papel: a faccao leria \"Arraste uma imagem para ca\" como conteudo da ficha");
}

// Calcador e gabarito: na tela a lista inteira, que e onde se escolhe; no
// papel so o marcado. A folha serve para separar equipamento, e os quatorze
// nomes com dois marcados fazem a faccao procurar o que importa no meio do
// que nao foi pedido.
const tecnicaMarcavel = tecnicaTsx.match(/<li\n?\s*key=\{nome\}([\s\S]*?)<\/li>/);
if (tecnicaMarcavel === null) falhas.push("nao achei a lista de calcador/gabarito para conferir o papel");
else {
  if (!/!marcado && "print:hidden"/.test(tecnicaMarcavel[1])) {
    falhas.push("calcador/gabarito nao marcado continua saindo no papel");
  }
  // Com so os marcados na folha, o X perde a funcao que tinha: ele existia
  // para distinguir numa lista que trazia todos.
  if (/\{marcado \? "X" : ""\}/.test(tecnicaMarcavel[1])) {
    falhas.push("o X continua na lista: numa folha so com os marcados ele nao distingue nada");
  }
}

if (!ficha.includes("print:break-before-page")) {
  falhas.push("sem print:break-before-page: a Base da folha 2 sai grudada na primeira pagina");
}

// A tipografia e o respiro do papel.
//
// A escala da tela foi desenhada para monitor: 14px de corpo, 16px entre
// secoes. No papel 14px sao ~3,7mm de altura de linha, e a ficha ja saia em 10
// paginas para 8 folhas — qualquer campo novo empurrava uma folha para a
// segunda pagina. O papel tem escala propria.
//
// O que esta regra guarda nao e o tamanho escolhido, e a COBERTURA: toda
// classe de texto e de respiro que as folhas usam tem de estar remapeada no
// @media print. Uma classe nova numa folha, sem par la, volta a sair no
// tamanho de monitor — e ninguem percebe ate alguem imprimir.
const usadas = new Set<string>();
for (const arquivo of readdirSync("src/components/ficha")) {
  if (!arquivo.endsWith(".tsx")) continue;
  const fonte = ler(`src/components/ficha/${arquivo}`);
  const padrao = /\b((?:text-(?:display|headline|title|body|label|mono)|(?:gap|p|px|py|pt|pb)-gutter)-[a-z]+)\b/g;
  for (const [, classe] of fonte.matchAll(padrao)) usadas.add(classe);
}
if (usadas.size === 0) {
  falhas.push("nenhuma classe de texto ou respiro achada nas folhas: o scanner da tipografia parou de achar o que confere");
}
for (const classe of [...usadas].sort()) {
  // Como seletor, nao como texto solto: dentro de um comentario a classe
  // passaria por regra, que foi o buraco do portao sessao em 9b01642.
  if (!new RegExp(`\\.${classe}\\b\\s*[,{]`).test(print)) {
    falhas.push(`${classe} sai no tamanho de tela no papel: as folhas a usam e o @media print nao a remapeia`);
  }
}

// Em pt e nao px: pt e a unidade do papel (1/72 de polegada), e e o que sai
// medido na folha. px no papel e o tamanho de monitor com outro nome.
for (const [, valor] of print.matchAll(/font-size: ([^;]+);/g)) {
  if (!/\bpt\b|var\(/.test(valor)) {
    falhas.push(`font-size: ${valor} no @media print: a folha mede em pt, nao em pixel de monitor`);
  }
}

// O valor de texto sai do papel como texto, nao como campo.
//
// <input> nunca quebra linha: o que nao cabe na largura da celula desaparece
// para fora da borda, sem reticencia e sem aviso. Na tela isso e so rolagem
// dentro do campo; no papel e dado que a faccao nao recebe. A composicao do
// tecido e onde bate primeiro — o catalogo da casa ja tem uma de 35
// caracteres —, e composicao cortada e defeito de contrato.
//
// O remedio e um so, entao a definicao tambem: ValorImpresso, em folha.tsx.
const folha = ler("src/components/ficha/folha.tsx");
const valorImpresso = folha.slice(folha.indexOf("export function ValorImpresso"), folha.indexOf("export function CampoTexto"));
if (!folha.includes("export function ValorImpresso")) {
  falhas.push("folha.tsx nao exporta ValorImpresso: cada folha voltaria a escrever o seu gemeo");
}
if (!/valor-impresso/.test(valorImpresso) || !/print:block/.test(valorImpresso)) {
  falhas.push("o ValorImpresso nao e o gemeo do papel: no papel o valor volta a sair de dentro de um <input>");
}
if (!/whitespace-pre-wrap/.test(valorImpresso)) {
  falhas.push("o ValorImpresso nao quebra linha: trocar <input> por texto so resolve se o texto puder quebrar");
}

// E todo campo de texto de TODA folha usa ele. A regra varre o diretorio e le
// os arquivos, em vez de guardar uma lista: folha nova e campo novo ja nascem
// cobertos, sem ninguem lembrar de vir aqui.
let campos = 0;
for (const nome of readdirSync(FOLHAS).filter((f) => /^folha.*\.tsx$/.test(f))) {
  const arquivo = `${FOLHAS}/${nome}`;
  const fonte = ler(arquivo);
  for (const m of fonte.matchAll(/<input\b[\s\S]*?\/>/g)) {
    const campo = m[0];
    if (!/type="text"/.test(campo) || !/\bENTRADA\b/.test(campo)) continue;
    campos++;
    // O rotulo e so para a mensagem: o que o campo mostra e o que o humano
    // reconhece mais rapido do que a linha onde ele esta.
    const rotulo = /value=\{([^}]+)\}/.exec(campo)?.[1] ?? `campo ${campos}`;
    if (!/print:hidden/.test(campo)) {
      falhas.push(`${arquivo}: o input de ${rotulo} nao se esconde na impressao: o campo volta a cortar o valor que nao cabe`);
    }
    // O gemeo vem logo depois do input, antes do proximo elemento irmao.
    const depois = fonte.slice(m.index + campo.length, m.index + campo.length + 400);
    if (!depois.includes("<ValorImpresso")) {
      falhas.push(`${arquivo}: o input de ${rotulo} nao tem ValorImpresso em seguida: no papel esse valor sai de dentro de um <input>`);
    }
  }
}
// A dispensa de break-inside, e o preco dela.
//
// Secao mais alta que a folha nao pode pedir break-inside: avoid — o
// navegador empurra a secao inteira para a pagina seguinte e quebra assim
// mesmo, gastando uma folha quase em branco. Quem abre mao protege as
// proprias linhas: senao um passo nasce numa pagina e termina na outra, que
// e pior do que a folha perdida.
if (!/\.ficha section:not\(\.flui-no-papel\),/.test(print)) {
  falhas.push(
    "a regra de break-inside nao dispensa .flui-no-papel: a secao que precisa atravessar a quebra volta a ser empurrada inteira, e a folha some quase em branco",
  );
}
for (const nome of readdirSync(FOLHAS).filter((f) => /^folha.*\.tsx$/.test(f))) {
  const fonte = ler(`${FOLHAS}/${nome}`);
  for (const m of fonte.matchAll(/<section[^>]*flui-no-papel[\s\S]*?<\/section>/g)) {
    if (!/<tr[^>]*print:break-inside-avoid/.test(m[0])) {
      falhas.push(
        `${nome}: a secao flui-no-papel nao protege as linhas com print:break-inside-avoid — um passo pode nascer numa pagina e terminar na outra`,
      );
    }
  }
}

// Folha sem campo de texto e normal (o Descritivo e o Prototipo nao tem). O
// que nao e normal e nenhuma folha ter: ai a expressao parou de casar.
if (campos === 0) {
  falhas.push("nao achei campo de texto em folha nenhuma: esta regra parou de olhar o que diz olhar");
}
// E o gemeo entra na mesma compactacao do input, senao cada celula de texto
// ganha o respiro de tela de volta e a folha cresce meio centimetro por linha.
const compacta = print.slice(print.indexOf(".ficha label,"));
if (!compacta.slice(0, compacta.indexOf("}")).includes(".ficha .valor-impresso")) {
  falhas.push("o gemeo impresso fica fora da regra que compacta o papel: a folha volta a crescer");
}

// Todo valor da folha tem de entrar na regra de impressao, ou leva o alvo de
// toque de 44px para o papel: numa grade de 10 celulas sao tres fileiras com
// ~1,5cm cada, e o cabecalho da Ficha Tecnica sozinho comia um quinto da
// folha. A regra em globals.css pega `label`, `input`, `textarea` e
// `.valor-impresso` — entao todo elemento que veste ENTRADA e fica no papel
// precisa de uma dessas marcas. Foi o CampoLido que escapou (18/12/2026):
// `<span>` so de leitura, sem <input> para esconder, sem a classe.
const folhaBase = ler("src/components/ficha/folha.tsx");

// O rotulo da celula e <label> quando ha campo dentro e <div> quando nao ha
// (CampoLido: <label> apontando para nada e anunciado solto pelo leitor de
// tela). A regra de impressao lista `label`, entao a metade <div> escapava e
// levava os 16px de respiro de tela para o papel: o cabecalho da Ficha Tecnica
// media 24,1mm e passou a medir 8,7mm quando a classe entrou na regra
// (18/12/2026). Por isso a marca e a classe, e nao a tag.
const REGRA_DO_PAPEL = /\.ficha label,[\s\S]*?\{\s*min-height: 0/;
const regra = REGRA_DO_PAPEL.exec(css)?.[0] ?? "";
if (regra === "") {
  falhas.push("globals.css: nao achei a regra que tira o respiro de tela da folha no papel");
} else {
  if (!regra.includes(".ficha .rotulo-celula")) {
    falhas.push(
      "a regra de impressao nao alcanca .rotulo-celula: o rotulo que sai como <div> leva 16px de respiro de tela por fileira para o papel",
    );
  }
  if (!regra.includes(".ficha .valor-impresso")) {
    falhas.push("a regra de impressao nao alcanca .valor-impresso: o valor leva o alvo de toque de 44px para o papel");
  }
}
if (!/Rotulo\n?\s+htmlFor=\{id\}\n?\s+className="rotulo-celula/.test(folhaBase)) {
  falhas.push("a Celula perdeu a classe rotulo-celula: a regra de impressao deixa de alcancar o rotulo");
}
for (const m of folhaBase.matchAll(/cn\(ENTRADA,([^)]*)\)/g)) {
  const resto = m[1];
  const ehCampoDeDigitar = resto.includes("print:hidden") || resto.includes("resize-y");
  if (!ehCampoDeDigitar && !resto.includes("valor-impresso")) {
    falhas.push(
      `folha.tsx: cn(ENTRADA,${resto.trim()}) nao e print:hidden nem .valor-impresso — no papel esta celula fica com os 44px do alvo de toque.`,
    );
  }
}

if (falhas.length) {
  console.error(`impressao: ${falhas.length} falha(s)`);
  for (const f of falhas) console.error(`  - ${f}`);
  process.exit(1);
}
console.log("impressao: A4 deitado, cores do sistema, noturno fora do papel, croqui inteiro dentro do quadro e na mesma proporcao nas duas midias (letra e traco da marcacao medidos no quadro, rotulo que quebra linha e desliza para dentro da borda), valor de texto saindo como texto e quebrando linha, Base sem celula vazia, quadro em branco fora do papel, uma pagina, a Ficha Tecnica com os 10 campos de identificacao no alto (9 so de leitura e a data de liberacao editavel), e a regra que tira o respiro de tela no papel alcancando as duas pontas da celula — o rotulo (que sai como <div> quando nao ha campo dentro) e o valor —, que e o que levou o cabecalho da Ficha Tecnica de 24,1mm para 8,7mm.");
process.exit(0);
