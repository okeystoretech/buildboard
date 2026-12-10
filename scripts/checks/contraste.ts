// WCAG AA nos dois temas. Cor bonita reprova com frequencia, e descobrir isso
// depois significa repintar todos os usos de uma vez.
// Texto desabilitado nao entra: a WCAG 1.4.3 isenta controle inativo.
import { readFileSync } from "node:fs";

const MINIMO_TEXTO = 4.5;
const css = readFileSync("src/app/globals.css", "utf8");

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

const ETAPAS = ["em-corte", "em-costura", "acabamento", "concluido", "atrasado"];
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
for (const papel of ["primary", "secondary", "tertiary", "error", ...ETAPAS]) {
  pares.push([papel, `on-${papel}`]);
  pares.push([`${papel}-container`, `on-${papel}-container`]);
}
// Rotulo de grupo no trilho de navegacao: texto de verdade, entra no portao.
pares.push(["primary-container", "on-primary-container-variant"]);
// O valor preenchido da ficha e vermelho sobre a celula branca: e o texto que
// a faccao mais precisa ler, entao nao fica de fora do portao.
pares.push(["surface-container-lowest", "preenchido"]);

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

if (falhas.length) {
  console.error(`contraste: ${falhas.length} falha(s)`);
  for (const f of falhas) console.error(`  - ${f}`);
  process.exit(1);
}
console.log(`contraste: ${conferidos} pares superficie/texto em AA (>= ${MINIMO_TEXTO}:1) nos dois temas.`);
process.exit(0);
