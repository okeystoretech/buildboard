// Paridade dos tokens entre os dois temas, e entre o CSS e a fonte normativa.
// Um token declarado em so um tema compila, passa no build, e sai sem cor.
import { readdirSync, statSync } from "node:fs";
import { ler } from "../ler";
import { join } from "node:path";

const css = ler("src/app/globals.css");
const cfg = ler("tailwind.config.ts");
const falhas: string[] = [];

function bloco(seletor: string): Map<string, string> {
  const m = css.match(new RegExp(`${seletor} \\{\\n([\\s\\S]*?)\\n  \\}`));
  if (!m) {
    falhas.push(`globals.css: bloco ${seletor} nao encontrado`);
    return new Map();
  }
  const out = new Map<string, string>();
  for (const linha of m[1].split("\n")) {
    const t = linha.match(/^\s*--([a-z0-9-]+):\s*(.+?);\s*\/\* (#[0-9A-Fa-f]{6}) \*\/$/);
    if (t) out.set(t[1], t[3]);
    else if (linha.trim()) falhas.push(`${seletor}: linha sem hex de auditoria -> ${linha.trim()}`);
  }
  return out;
}

const claro = bloco(":root");
const noturno = bloco("\\.dark");

for (const k of claro.keys()) if (!noturno.has(k)) falhas.push(`--${k} existe no claro e falta no noturno`);
for (const k of noturno.keys()) if (!claro.has(k)) falhas.push(`--${k} existe no noturno e falta no claro`);

// Fonte normativa: DESIGN.md (claro) e o sidecar (noturno).
// A barra de rolagem e a unica peca que o navegador pinta sozinho: sem isto
// ela volta ao trilho branco, que no tema escuro atravessa a tela acesa. Cor
// de token e nao valor cru, como todo o resto — e o trilho transparente, para
// a barra servir qualquer superficie.
if (!/scrollbar-color:\s*hsl\(var\(--[\w-]+\)\)\s+transparent/.test(css)) {
  falhas.push("a barra de rolagem perdeu a cor do tema: volta a ser o trilho branco do navegador");
}

const design = ler("DESIGN.md");
const fm = design.slice(0, design.indexOf("\ntypography:"));
const normClaro = new Map<string, string>();
for (const linha of fm.split("\n")) {
  const m = linha.match(/^  ([a-z0-9-]+): "(#[0-9A-Fa-f]{6})"$/);
  if (m) normClaro.set(m[1], m[2]);
}
const normNoturno: Record<string, string> = JSON.parse(
  ler(".impeccable/design.json"),
).extensions.themes.dark;

if (normClaro.size === 0) falhas.push("DESIGN.md: nenhuma cor lida do frontmatter");
for (const [k, hex] of normClaro) {
  if (claro.get(k) !== hex) falhas.push(`--${k} claro: globals.css diz ${claro.get(k) ?? "nada"}, DESIGN.md diz ${hex}`);
}
for (const [k, hex] of Object.entries(normNoturno)) {
  if (noturno.get(k) !== hex) falhas.push(`--${k} noturno: globals.css diz ${noturno.get(k) ?? "nada"}, sidecar diz ${hex}`);
}
for (const k of claro.keys()) if (!normClaro.has(k)) falhas.push(`--${k} esta no CSS e nao na fonte normativa (DESIGN.md)`);

// Todo token do Tailwind precisa existir no CSS.
for (const m of cfg.matchAll(/var\(--([a-z0-9-]+)(?: \/ <alpha-value>)?\)/g)) {
  const k = m[1];
  if (k.startsWith("font-")) continue; // --font-display/body/mono vem de next/font
  if (!claro.has(k)) falhas.push(`tailwind.config.ts referencia var(--${k}), que nao existe em globals.css`);
}

// Os mockups usavam duas paletas paralelas light-*/dark-*. No codigo nao entra.
function varrer(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? varrer(p) : /\.(ts|tsx|css)$/.test(f) ? [p] : [];
  });
}
for (const arquivo of varrer("src")) {
  const texto = ler(arquivo);
  for (const m of texto.matchAll(/\b(?:bg|text|border|ring|fill|stroke|from|to|via)-(light|dark)-[a-z-]+/g)) {
    falhas.push(`${arquivo}: classe com prefixo de tema -> ${m[0]}`);
  }
}

// `current` nao aceita modificador de alfa: `currentColor` nao tem a forma
// `<h> <s>% <l>%` que o Tailwind precisa para injetar o canal. A classe fica
// no HTML, o Tailwind nao gera regra para ela, e a cor cai no que vier de
// fora — foi o que aconteceu com `border-current/30` no card da conferencia
// em 18/12/2026, que parecia certo na tela porque o `*` do globals.css pinta
// toda borda de `outline-variant`. Para tinta relativa ao tema com alfa, o
// token (`border-on-surface/25`) funciona, porque ele e um trio HSL.
for (const arquivo of varrer("src")) {
  for (const m of ler(arquivo).matchAll(/\b(?:bg|text|border|ring|fill|stroke|divide|outline|shadow)-current\/\d+/g)) {
    falhas.push(`${arquivo}: ${m[0]} nao gera regra nenhuma — \`current\` nao aceita alfa. Use o token (ex.: ${m[0].split("-")[0]}-on-surface/25).`);
  }
}

// A escala de corpo. Nome que nao esta nela nao vira regra nenhuma no CSS: a
// classe fica no HTML sem efeito, o texto herda o tamanho de quem esta em
// volta, e nada reclama — build passa, tsc passa, lint passa. Foi o que
// aconteceu com text-mono-md, escrito em quatro lugares (duas telas de
// credencial) e inexistente na escala ate 17/12/2026.
const escala = new Set<string>();
const blocoEscala = cfg.match(/fontSize: \{([\s\S]*?)\n      \},/);
if (blocoEscala === null) {
  falhas.push("tailwind.config.ts: bloco fontSize nao encontrado — nao da para conferir a escala de corpo");
} else {
  for (const m of blocoEscala[1].matchAll(/^\s*"([a-z0-9-]+)":/gm)) escala.add(m[1]);
  if (escala.size === 0) falhas.push("tailwind.config.ts: a escala de corpo saiu vazia");
}
// text- tambem nomeia cor e alinhamento: so sobra para a escala o que nao e
// nem um nem outro. As cores saem do proprio CSS, nao de uma lista a manter.
const palavrasDoTailwind = new Set([
  "left", "center", "right", "justify", "start", "end",
  "balance", "pretty", "wrap", "nowrap", "clip", "ellipsis",
  "transparent", "current", "inherit",
]);
for (const arquivo of varrer("src")) {
  for (const m of ler(arquivo).matchAll(/(?:^|[\s"'`:])text-([a-z][a-z0-9-]*)/g)) {
    const nome = m[1].split("/")[0];
    if (escala.has(nome) || claro.has(nome) || palavrasDoTailwind.has(nome)) continue;
    falhas.push(`${arquivo}: text-${nome} nao existe na escala nem nas cores — a classe sai sem efeito e o texto herda o tamanho de quem esta em volta`);
  }
}

if (falhas.length) {
  console.error(`tokens: ${falhas.length} falha(s)`);
  for (const f of falhas) console.error(`  - ${f}`);
  process.exit(1);
}
console.log(`tokens: ${claro.size} tokens pareados nos dois temas, conferidos contra DESIGN.md e o sidecar, e ${escala.size} degraus de corpo com toda classe text- do codigo achando o seu.`);
process.exit(0);
