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
// No papel o quadro nao tem medida fixa: ele encolhe para a ficha caber numa
// folha so com qualquer numero de tecidos. O que nao pode mudar e a proporcao,
// porque a marcacao e gravada em % do quadro — com outra proporcao o quadrado
// desenhado na tela sai retangulo no papel, fora do lugar que marcava.
const papel = print.match(/\.ficha \.croqui-caixa \{[\s\S]*?max-width: ([\d.]+)cm;/);
const tetoAltura = print.match(/\.ficha \.croqui-caixa \{[\s\S]*?max-height: ([\d.]+)cm;/);
if (proporcao === null) falhas.push("globals.css: .croqui-caixa sem aspect-ratio — a imagem mandaria no tamanho");
if (papel === null) falhas.push("impressao: .croqui-caixa sem max-width em cm");
if (tetoAltura === null) {
  falhas.push("impressao: .croqui-caixa sem max-height — sobrando espaco o quadro estica so em altura e achata o croqui");
}
// Os dois tetos sao o mesmo quadro visto de cada lado: se divergirem da
// proporcao, o quadro deixa de ser o quadro da tela em algum tamanho.
if (proporcao !== null && papel !== null && tetoAltura !== null) {
  const esperado = Number(papel[1]) / (Number(proporcao[1]) / Number(proporcao[2]));
  if (Math.abs(esperado - Number(tetoAltura[1])) > 0.05) {
    falhas.push(
      `tetos do croqui fora da proporcao: ${papel[1]}cm de largura pede ${esperado.toFixed(2)}cm de altura, ` +
        `nao ${tetoAltura[1]}cm`,
    );
  }
}
if (print.match(/\.ficha \.croqui-caixa \{[\s\S]*?\n\s*height: [\d.]+cm;/)) {
  falhas.push("quadro do croqui com altura fixa em cm: nao encolhe, e a Base vai para a segunda folha");
}
if (proporcao !== null && papel !== null) {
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
    // A folha e cortada nessa altura para repartir o espaco entre as secoes.
    // Se ela discordar da margem, o croqui encolhe contra uma pagina que nao
    // existe: ou sobra faixa em branco, ou a Base cai na segunda folha.
    const util = print.match(/--pagina-util: ([\d.]+)cm;/);
    if (util === null) falhas.push("globals.css: --pagina-util nao declarada no @media print");
    else if (Math.abs(Number(util[1]) - alturaUtil) > 0.01) {
      falhas.push(`--pagina-util e ${util[1]}cm, mas margem de ${m}mm deixa ${alturaUtil.toFixed(1)}cm uteis`);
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
