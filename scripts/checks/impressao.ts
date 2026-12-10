// A ficha impressa e o documento que vai para a faccao, e ninguem percebe que
// ela quebrou ate alguem imprimir. Estas asserts guardam o que a folha precisa
// ter: grade, faixa, valor em vermelho e cor de verdade no papel.
import { ler } from "../ler";

const css = ler("src/app/globals.css");
const cfg = ler("tailwind.config.ts");
const falhas: string[] = [];

const i = css.indexOf("@media print {");
if (i < 0) falhas.push("globals.css nao tem bloco @media print");
const print = i < 0 ? "" : css.slice(i);

const exige = (trecho: string, porque: string) => {
  if (!print.includes(trecho)) falhas.push(`impressao sem "${trecho}": ${porque}`);
};

exige("size: A4 landscape", "a planilha de origem e deitada; retrato corta a coluna de alteracoes");
exige(".nao-imprime", "botoes e avisos de tela sairiam na folha");
exige("print-color-adjust: exact", "sem isto o navegador lava os fundos e a folha sai sem faixa nem grade");
exige(".ficha .fio", "o fio da grade e fundo de container: sem a regra a folha sai sem grade");
exige(".ficha .faixa", "sem a faixa colorida a folha perde a separacao de secoes");
exige(".ficha .pauta", "sem a pauta a coluna de alteracoes sai em branco liso");

// Vermelho do valor preenchido: o mesmo da tela, fixo porque imprimir do tema
// noturno sairia num vermelho palido.
const vermelhoTela = css.match(/--preenchido: [^;]+; \/\* (#[0-9A-Fa-f]{6}) \*\//);
const vermelhoPapel = print.match(/\.ficha input,\s*\n\s*\.ficha textarea \{\s*\n\s*color: (#[0-9a-fA-F]{6})/);
if (vermelhoTela === null) falhas.push("globals.css: --preenchido nao encontrado no tema claro");
if (vermelhoPapel === null) falhas.push("impressao: o valor preenchido nao tem cor fixa");
if (vermelhoTela !== null && vermelhoPapel !== null) {
  if (vermelhoTela[1].toLowerCase() !== vermelhoPapel[1].toLowerCase()) {
    falhas.push(`vermelho da tela (${vermelhoTela[1]}) e do papel (${vermelhoPapel[1]}) divergiram`);
  }
}

// A pauta so funciona se o periodo das linhas for o line-height do texto que
// ela pauta; fora disso o texto escrito flutua entre as linhas.
const alturaLinha = cfg.match(/"body-md": \["\d+px", \{ lineHeight: "(\d+)px"/);
const periodo = css.match(/transparent 0 (\d+)px,\s*[^;]*?(\d+)px\s*\)/);
if (alturaLinha === null) falhas.push("tailwind.config.ts: lineHeight de body-md nao encontrado");
if (periodo === null) falhas.push("globals.css: gradiente da pauta nao encontrado");
if (alturaLinha !== null && periodo !== null && periodo[2] !== alturaLinha[1]) {
  falhas.push(`pauta de ${periodo[2]}px para texto de ${alturaLinha[1]}px: a escrita nao cai na linha`);
}

// O quadro do croqui existe para a imagem nao esticar a secao. Proporcao na
// tela e medida no papel sao o mesmo quadro: se divergirem, a marcacao feita
// na tela sai deslocada na folha.
const proporcao = css.match(/\.croqui-caixa \{\s*\n\s*aspect-ratio: (\d+) \/ (\d+);/);
const papel = print.match(/\.ficha \.croqui-caixa \{\s*\n\s*width: ([\d.]+)cm;\s*\n\s*height: ([\d.]+)cm;/);
if (proporcao === null) falhas.push("globals.css: .croqui-caixa sem aspect-ratio — a imagem mandaria no tamanho");
if (papel === null) falhas.push("impressao: .croqui-caixa sem medida em cm");
if (proporcao !== null && papel !== null) {
  const naTela = Number(proporcao[1]) / Number(proporcao[2]);
  const noPapel = Number(papel[1]) / Number(papel[2]);
  if (Math.abs(naTela - noPapel) > 0.005) {
    falhas.push(`quadro do croqui: ${naTela.toFixed(3)} na tela e ${noPapel.toFixed(3)} no papel`);
  }
  // A area util sai da margem declarada, nao de um numero escrito aqui: quem
  // mexer na margem do @page move estes limites junto, em vez de deixar a
  // checagem afirmando uma folha que nao existe mais.
  const margem = print.match(/@page \{[\s\S]*?margin: ([\d.]+)mm;/);
  if (margem === null) falhas.push("globals.css: @page sem margem declarada");
  else {
    const m = Number(margem[1]);
    const larguraUtil = (297 - 2 * m) / 10;
    const alturaUtil = (210 - 2 * m) / 10;
    if (m < 5) falhas.push(`margem de ${m}mm entra na faixa que muitas impressoras nao imprimem`);
    if (Number(papel[1]) > larguraUtil) {
      falhas.push(`croqui de ${papel[1]}cm nao cabe nos ${larguraUtil.toFixed(1)}cm uteis de largura`);
    }
    if (Number(papel[2]) > alturaUtil) {
      falhas.push(`croqui de ${papel[2]}cm nao cabe nos ${alturaUtil.toFixed(1)}cm uteis de altura`);
    }
  }
}

// O bug que custou quatro folhas: breakpoint do Tailwind mede o viewport, e a
// caixa de pagina do A4 e mais estreita que lg/xl. Sem uma variante print: a
// folha inteira cai no layout mobile — uma celula por linha — e a ficha deixa
// de caber numa pagina. Toda grade responsiva da ficha precisa dizer o que faz
// no papel.
const ficha = ler("src/components/ficha/ficha-prototipo.tsx");
const responsiva = /\b(?:sm|md|lg|xl|2xl):grid-cols-/;
for (const [, literal] of ficha.matchAll(/"([^"\n]*grid-cols-[^"\n]*)"/g)) {
  if (responsiva.test(literal) && !literal.includes("print:grid-cols-")) {
    falhas.push(`grade responsiva sem contrapartida print:grid-cols — no papel cai no layout mobile: "${literal}"`);
  }
}

if (falhas.length) {
  console.error(`impressao: ${falhas.length} falha(s)`);
  for (const f of falhas) console.error(`  - ${f}`);
  process.exit(1);
}
console.log("impressao: A4 deitado, colorida, com grade, faixa, pauta e valor em vermelho igual ao da tela.");
process.exit(0);
