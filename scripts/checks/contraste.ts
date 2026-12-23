// WCAG AA nos dois temas. Cor bonita reprova com frequencia, e descobrir isso
// depois significa repintar todos os usos de uma vez.
// Texto desabilitado nao entra: a WCAG 1.4.3 isenta controle inativo.
import { ler } from "../ler";
import { MINIMO_TEXTO } from "@/lib/cor-livre";
import { MARCAS } from "@/lib/marcas";
import { PAPEL_KRAFT } from "@/lib/pastas";

// O numero vem da casa e NAO de uma copia local. Com a copia, baixar a regra
// em `cor-livre.ts` deixava a cor livre do quadro passar a 1:1 enquanto este
// portao continuava medindo 4,5 e dizendo que estava tudo em AA — os dois
// numeros divergiam em silencio. Descoberto na bateria de 18/12/2026.
//
// E o valor vai conferido logo abaixo, porque importar sozinho nao basta:
// baixado o minimo, o portao passaria a aprovar tudo em vez de reprovar.
// 4,5:1 nao e gosto da casa, e o piso da WCAG AA para texto comum.
const PISO_AA = 4.5;
const css = ler("src/app/globals.css");

if (MINIMO_TEXTO !== PISO_AA) {
  console.error(`contraste: 1 falha(s)`);
  console.error(`  - MINIMO_TEXTO virou ${MINIMO_TEXTO}: abaixo de ${PISO_AA} nao e mais WCAG AA, e este portao passaria a aprovar o que nao se le`);
  process.exit(1);
}

function tema(seletor: string): Record<string, string> {
  const m = css.match(new RegExp(`${seletor} \\{\\n([\\s\\S]*?)\\n  \\}`));
  if (!m) throw new Error(`globals.css: bloco ${seletor} nao encontrado`);
  const out: Record<string, string> = {};
  for (const linha of m[1].split("\n")) {
    const t = linha.match(/--([a-z0-9-]+):.*\/\* (#[0-9A-Fa-f]{6}) \*\//);
    if (t) out[t[1]] = t[2];
  }
  return out;
}

function luminancia(hex: string): number {
  const canais = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * canais[0] + 0.7152 * canais[1] + 0.0722 * canais[2];
}

function razao(a: string, b: string): number {
  const [l1, l2] = [luminancia(a), luminancia(b)];
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

const ETAPAS = ["modelagem", "em-corte", "em-costura", "acabamento", "concluido", "atrasado"];
// As cores da paleta de coluna que nenhuma etapa de fabrica usa por padrao:
// entram no portao porque uma coluna criada na tela pode vestir qualquer uma.
const CORES_LIVRES = ["coral", "laranja", "ambar", "limao", "verde", "turquesa", "azul", "indigo", "roxo", "rosa"];
const SUPERFICIES = [
  "surface",
  "surface-container-lowest",
  "surface-container-low",
  "surface-container",
  "surface-container-high",
  "surface-container-highest",
];

const pares: [string, string][] = [];
for (const s of SUPERFICIES) for (const t of ["on-surface", "on-surface-variant"]) pares.push([s, t]);
for (const papel of ["primary", "secondary", "tertiary", "catalogo", "error", ...ETAPAS, ...CORES_LIVRES]) {
  pares.push([papel, `on-${papel}`]);
  pares.push([`${papel}-container`, `on-${papel}-container`]);
}
// O valor preenchido da ficha e vermelho sobre a celula branca: e o texto que
// a faccao mais precisa ler, entao nao fica de fora do portao.
pares.push(["surface-container-lowest", "preenchido"]);
// O semaforo da diferenca do molde, na folha Medidas do Molde: vermelho,
// cinza e azul sobre a celula branca. O azul e texto de verdade e entra aqui —
// primary nasceu como cor de fundo de botao, e nunca tinha sido conferido
// como tinta sobre superficie.
pares.push(["surface-container-lowest", "primary"]);
// O lapis de linha de tabela: icone azul de editar sobre a folha branca.
pares.push(["surface-container-lowest", "azul"]);
// A barra lateral: rotulo, rotulo de grupo, a marca e o item ativo em dourado.
// A barra lateral e branca (paleta Nevoa): o dourado da 2,2:1 nela e saiu
// dela. Texto e icone da barra usam so `on-trilho` e `on-trilho-variant`.
pares.push(["trilho", "on-trilho"], ["trilho", "on-trilho-variant"]);
pares.push(["trilho-container", "on-trilho"]);
// O icone em repouso no ladrilho da barra: aco sobre o gelo do ladrilho.
pares.push(["surface-container-high", "on-trilho-variant"]);
// O fundo da pagina e o azul #98C1D9: link e destaque em primary pousam nele.
pares.push(["surface", "primary"]);

const falhas: string[] = [];
let conferidos = 0;

for (const nome of ["claro", "noturno"] as const) {
  const t = tema(nome === "claro" ? ":root" : "\\.dark");
  for (const [bg, fg] of pares) {
    if (!t[bg] || !t[fg]) {
      falhas.push(`${nome}: par ${bg} + ${fg} tem token faltando`);
      continue;
    }
    conferidos++;
    const r = razao(t[bg], t[fg]);
    if (r < MINIMO_TEXTO) {
      falhas.push(`${nome}: ${bg} (${t[bg]}) + ${fg} (${t[fg]}) = ${r.toFixed(2)}:1, minimo ${MINIMO_TEXTO}:1`);
    }
  }
}

// A faixa da ficha leva a cor da marca nos dois temas, entao o par faixa/tinta
// nao passa pelos tokens: e aqui que ele e conferido. Marca nova com cor
// escolhida no olho sai ilegivel na folha que vai para a faccao.
let marcasConferidas = 0;
for (const m of MARCAS) {
  for (const [campo, hex] of [["faixa", m.faixa], ["tinta", m.tinta]] as const) {
    if (!/^#[0-9A-Fa-f]{6}$/.test(hex)) falhas.push(`marca ${m.nome}: ${campo} "${hex}" nao e hex de 6 digitos`);
  }
  if (!/^#[0-9A-Fa-f]{6}$/.test(m.faixa) || !/^#[0-9A-Fa-f]{6}$/.test(m.tinta)) continue;
  const r = razao(m.faixa, m.tinta);
  if (r < MINIMO_TEXTO) {
    falhas.push(`marca ${m.nome}: faixa ${m.faixa} + tinta ${m.tinta} = ${r.toFixed(2)}:1, minimo ${MINIMO_TEXTO}:1`);
  }
  marcasConferidas++;
}

// A pasta kraft da Ficha Tecnica tem cor de objeto, fora dos tokens: o nome
// vai na etiqueta e o ano/fichas direto no kraft.
for (const fundo of ["etiqueta", "corpo"] as const) {
  const r = razao(PAPEL_KRAFT[fundo], PAPEL_KRAFT.tinta);
  if (r < MINIMO_TEXTO) {
    falhas.push(`pasta kraft: ${fundo} ${PAPEL_KRAFT[fundo]} + tinta ${PAPEL_KRAFT.tinta} = ${r.toFixed(2)}:1, minimo ${MINIMO_TEXTO}:1`);
  }
}

// A tinta da faixa e da marca. Cor propria em filho da faixa escapa dela e,
// no noturno, um on-surface claro cai sobre o tom pastel e some.
const prototipo = ler("src/components/ficha/ficha-prototipo.tsx");
for (const [bloco] of prototipo.matchAll(/<Faixa[\s\S]*?<\/Faixa>/g)) {
  const cor = bloco.match(/\btext-on-[a-z-]+/)?.[0];
  if (cor) falhas.push(`dentro da Faixa ha ${cor}: no noturno essa cor some sobre o tom da marca`);
}

// Sem a queda do var() a ficha de uma marca sem cor sai com faixa transparente.
const regraFaixa = css.match(/\.folha \.faixa \{\n([\s\S]*?)\n\}/)?.[1] ?? "";
if (!regraFaixa.includes("var(--faixa-marca, hsl(var(--surface-container-high)))")) {
  falhas.push(".folha .faixa sem queda no token: ficha de marca sem cor sairia com faixa transparente");
}
if (!regraFaixa.includes("var(--tinta-faixa-marca, hsl(var(--on-surface)))")) {
  falhas.push(".folha .faixa sem queda da tinta: ficha de marca sem cor ficaria sem cor de texto");
}

if (falhas.length) {
  console.error(`contraste: ${falhas.length} falha(s)`);
  for (const f of falhas) console.error(`  - ${f}`);
  process.exit(1);
}
console.log(
  `contraste: ${conferidos} pares superficie/texto e ${marcasConferidas} marca(s) em AA (>= ${MINIMO_TEXTO}:1) nos dois temas.`,
);
process.exit(0);
