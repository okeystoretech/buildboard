// A etiqueta do rolo leva estes campos, nesta ordem, e NENHUM outro. A lista
// foi ditada pela casa em 21/12/2026 depois de duas correcoes: entrou campo a
// mais duas vezes (romaneio, cor do fornecedor) e a ordem saiu trocada uma.
// Campo e ordem de etiqueta nao se defendem sozinhos — quem imprime 500
// adesivos so descobre no rolo colado. Esbarra aqui antes.
// Em 22/12/2026 "Cód. cor" saiu: a Cor da etiqueta JA E o codigo da cor no
// sistema (corAlpha, o "Cor no sistema" do Registro de compras).
import { ler } from "../ler";

const CAMPOS = [
  "Nº do rolo",
  "Fornecedor",
  "Nota fiscal",
  "Lote",
  "Data de entrada",
  "Artigo",
  "Descrição",
  "Composição",
  "Cor",
  "Largura (m)",
  "Peso (kg)",
  "Metragem (m)",
  "Endereço",
  // O circulo da amostra e o QR nao sao campos, mas o circulo tem rotulo na
  // etiqueta e por isso entra na lista. O QR nao tem — a legenda em letra
  // saiu, porque repetia o Nº do rolo que ja sai em 17pt no alto.
  "Amostra",
];

const falhas: string[] = [];
const fonte = ler("src/components/estoque/rolos/impressao-etiquetas.tsx");

// So o <article> conta: o cabecalho do dialogo e texto de tela, nao vai ao papel.
const inicio = fonte.indexOf("<article");
const fim = fonte.indexOf("</article>");
if (inicio < 0 || fim < 0) {
  console.error("etiqueta-rolo: nao achei o <article> da etiqueta");
  process.exit(1);
}
const etiqueta = fonte.slice(inicio, fim);

// Os rotulos saem todos do mesmo corpo de 5,5pt, seja pelo <Campo> ou escritos
// na mao. Pegar pelo corpo e o que garante que nenhum escape da contagem.
// Uma varredura so, senao os rotulos do <Campo> viriam todos antes dos
// escritos a mao e a ordem lida nao seria a ordem do papel.
const achados: string[] = [];
const RE = /rotulo="([^"]+)"|text-\[6pt\][^>]*>\s*([^<]+?)\s*<\/span>/g;
for (const m of etiqueta.matchAll(RE)) achados.push((m[1] ?? m[2]).trim());

// Ordem de leitura = ordem no codigo, porque a etiqueta e uma coluna de linhas
// e os pares lado a lado tambem saem na ordem da esquerda para a direita.
const ordem: string[] = [];
for (const r of achados) if (!ordem.includes(r)) ordem.push(r);

// O valor tambem, nao so o rotulo: a cor do fornecedor ja entrou aqui por engano.
if (!/rotulo="Cor" valor=\{textoOuTraco\(r\.corAlpha\)\}/.test(etiqueta)) {
  falhas.push('o campo "Cor" deve mostrar a cor no sistema (r.corAlpha)');
}

const sobrando = ordem.filter((r) => !CAMPOS.includes(r));
const faltando = CAMPOS.filter((r) => !ordem.includes(r));
for (const r of sobrando) falhas.push(`campo "${r}" nao esta na lista que a casa ditou`);
for (const r of faltando) falhas.push(`campo "${r}" sumiu da etiqueta`);
if (!sobrando.length && !faltando.length && ordem.join("|") !== CAMPOS.join("|")) {
  falhas.push(`ordem trocada: ${ordem.join(" > ")}`);
}

// O peso nao tem campo no rolo: tem de sair como caixa em branco, nunca como
// numero inventado. Se um dia virar valor, este portao cai junto com o comentario.
if (!/aria-label="Espaço em branco para anotar o peso em quilos"/.test(etiqueta)) {
  falhas.push("a caixa em branco do peso sumiu: sem campo de peso no rolo, kg vai a mao");
}
if (!/aria-label="Círculo em branco para colar a amostra do tecido"/.test(etiqueta)) {
  falhas.push("o circulo da amostra sumiu");
}

if (falhas.length) {
  console.error(`etiqueta-rolo: ${falhas.length} falha(s)`);
  for (const f of falhas) console.error(`  - ${f}`);
  process.exit(1);
}
console.log(
  `etiqueta-rolo: os ${CAMPOS.length - 1} campos da casa na ordem ditada e nenhum a mais, com a caixa em branco do peso e o circulo da amostra.`,
);
process.exit(0);
