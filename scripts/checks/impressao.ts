// A ficha impressa e o documento que vai para a faccao, e ninguem percebe que
// ela quebrou ate alguem imprimir. Estas asserts guardam o que a folha precisa
// ter: o desenho do sistema, cor de verdade no papel e uma pagina so.
import { readdirSync } from "node:fs";
import { ler } from "../ler";
import { AVIAMENTOS_POR_FOLHA, TECIDOS_POR_FOLHA } from "@/lib/ficha";

const css = ler("src/app/globals.css");
const falhas: string[] = [];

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
if (!/<img[^>]*className="w-full h-full object-contain"/.test(croquiTsx)) {
  falhas.push("a imagem do croqui nao cabe inteira no quadro — object-contain e o que a mostra sem corte");
}
// object-contain sozinho nao basta: numa linha de grid de altura automatica e
// a imagem que mede a linha, o h-full dela nao tem contra o que resolver e o
// quadro corta o que passa. A linha precisa de altura propria.
if (!/croqui-caixa[^"]*grid-rows-\[minmax\(0,1fr\)\]/.test(croquiTsx)) {
  falhas.push("quadro do croqui sem grid-rows-[minmax(0,1fr)]: a linha passa a medir a imagem e o croqui sai cortado");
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

// O canto de arrastar do textarea vira tres pontinhos soltos dentro do quadro.
if (!/\.ficha textarea \{\s*\n\s*resize: none/.test(print)) {
  falhas.push("textarea sem resize: none no papel: o canto de arrastar sai impresso");
}

// O subtitulo repete marca, descricao e referencia, que a folha ja traz na
// faixa e na primeira linha de campos. Na folha ele so gasta altura.
if (!/className="nao-imprime[^"]*"\s*>\s*\n\s*\{aba\} ·/.test(ficha)) {
  falhas.push("subtitulo 'Ficha Protótipo · ...' sem nao-imprime: repete na folha o que ja esta nos campos");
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
// nao tem. Fora de imprimir, ela ainda ocupa a folha inteira do A4.
const imagensTsx = ler("src/components/ficha/folha-imagens.tsx");
if (!/nao-imprime[^"]*"\s*>\s*\n\s*Nenhuma imagem auxiliar/.test(imagensTsx)) {
  falhas.push("aviso de folha de imagens vazia sem nao-imprime: o papel sai mandando clicar num botao");
}

// Impressora nao desenha o estado de um controle: a caixa de marcar sai
// vazia no papel nos dois casos. Sem o X ao lado dela, a folha chega na
// faccao com os sete calcadores listados e nenhum escolhido.
const tecnicaTsx = ler("src/components/ficha/folha-tecnica.tsx");
if (!/nao-imprime[^"]*"\s*\/?>/.test(tecnicaTsx) || !/print:inline[\s\S]{0,120}marcado \? "X"/.test(tecnicaTsx)) {
  falhas.push("lista de calcador/gabarito sem o X de impressao: no papel nenhum dos nomes aparece marcado");
}

// A folha tecnica tem oito blocos e cabe em 19,0cm dos 19,8cm da pagina, mas
// so por causa de tres arranjos: o tecido numa linha por tecido em vez de
// quatro, as duas fichas de tira lado a lado e a lista de sete nomes em duas
// colunas. Desfazer qualquer um deles joga a folha para a segunda pagina — e
// e isto que nenhum portao enxerga sozinho, porque altura nao esta no codigo.
for (const [padrao, erro] of [
  [/<caption className="sr-only">Tecidos da peça/, "bloco Detalhes fora de tabela: quatro linhas por tecido gastam 8,6cm e a folha vira duas paginas"],
  [/print:grid-cols-2[^>]*>\s*\n\s*<BlocoTira/, "Tiras/Rolote e Vies empilhados: 7,6cm onde caberiam 3,8cm"],
  [/<ul className=\{cn\("grid grid-cols-1[^"]*print:grid-cols-2/, "lista de calcador/gabarito numa coluna no papel: 5,0cm onde caberiam 3,2cm"],
] as const) {
  if (!padrao.test(tecnicaTsx)) falhas.push(erro);
}

if (!ficha.includes("print:break-before-page")) {
  falhas.push("sem print:break-before-page: a Base da folha 2 sai grudada na primeira pagina");
}

if (falhas.length) {
  console.error(`impressao: ${falhas.length} falha(s)`);
  for (const f of falhas) console.error(`  - ${f}`);
  process.exit(1);
}
console.log("impressao: A4 deitado, cores do sistema, noturno fora do papel, croqui inteiro dentro do quadro e na mesma proporcao nas duas midias, Base sem celula vazia, uma pagina.");
process.exit(0);
