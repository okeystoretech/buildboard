// As fontes sao auto-hospedadas. Arquivo faltando quebra a tipografia de todo
// o app sem quebrar o build, porque o var() tem fallback de sistema.
import { readFileSync, statSync } from "node:fs";
import { readdirSync } from "node:fs";
import { ler } from "../ler";

const fonts = ler("src/lib/fonts.ts");
const layout = ler("src/app/layout.tsx");
const falhas: string[] = [];

const esperados = [
  "public/fonts/mulish-latin-var.woff2",
  "public/fonts/instrument-sans-latin-var.woff2",
  "public/fonts/source-code-pro-500-latin.woff2",
];

for (const caminho of esperados) {
  let tamanho = 0;
  try {
    tamanho = statSync(caminho).size;
  } catch {
    falhas.push(`${caminho}: nao existe`);
    continue;
  }
  if (tamanho < 4000) falhas.push(`${caminho}: ${tamanho} bytes, pequeno demais para uma fonte`);
  const assinatura = readFileSync(caminho).subarray(0, 4).toString("latin1");
  if (assinatura !== "wOF2") falhas.push(`${caminho}: assinatura "${assinatura}", esperado wOF2`);
  const nome = caminho.replace("public/", "");
  if (!fonts.includes(nome)) falhas.push(`src/lib/fonts.ts nao referencia ${nome}`);
}

// As tres variaveis CSS precisam chegar ao <html>, senao o Tailwind cai no
// fallback e ninguem percebe.
for (const v of ["--font-display", "--font-body", "--font-mono"]) {
  if (!fonts.includes(`variable: "${v}"`)) falhas.push(`src/lib/fonts.ts nao declara ${v}`);
}
if (!layout.includes("classesDeFonte")) falhas.push("src/app/layout.tsx nao aplica classesDeFonte no <html>");

// Fonte de terceiro em runtime e proibida pelo stack-base. Procura o uso, nao
// a mencao: um comentario que diz "nao use next/font/google" e correto.
const proibidos: [RegExp, string][] = [
  [/from\s+["']next\/font\/google["']/, "import de next/font/google"],
  [/https?:\/\/fonts\.(googleapis|gstatic)\.com/, "URL do Google Fonts"],
  [/@import\s+url\(/, "@import de CSS externo"],
];
for (const [arquivo, texto] of [
  ["src/lib/fonts.ts", fonts],
  ["src/app/layout.tsx", layout],
  ["src/app/globals.css", ler("src/app/globals.css")],
] as const) {
  for (const [padrao, rotulo] of proibidos) {
    if (padrao.test(texto)) falhas.push(`${arquivo}: usa ${rotulo} em runtime`);
  }
}

// A marca do cliente pede Bauhaus 93, que nao e empacotada (licenca). Ela so
// aparece em quem a tem instalada, entao a queda e obrigatoria: sem ela, a
// maquina sem a fonte cairia no serif padrao do navegador no meio da ficha.
const familia = ler("tailwind.config.ts").match(/\n\s*marca: \[([^\]]*)\]/)?.[1] ?? "";
if (!familia.includes('"Bauhaus 93"')) falhas.push("tailwind.config.ts: familia marca sem Bauhaus 93");
if (!familia.includes("var(--font-display")) falhas.push("tailwind.config.ts: familia marca sem queda na display — maquina sem a fonte cai no serif do navegador");
// O cabecalho e um so para as oito abas desde que a ficha ganhou folhas: a
// conferencia e nele, e depois em quem o usa — folha que monte o proprio topo
// escapa da fonte da marca sem ninguem notar.
const folha = ler("src/components/ficha/folha.tsx");
if (!/className="font-marca[^"]*"[\s\S]{0,40}textoOuTraco\(marca\)/.test(folha)) {
  falhas.push("o nome da marca no cabecalho da ficha nao usa font-marca");
}

for (const arquivo of readdirSync("src/components/ficha").filter((f) => f.startsWith("folha-"))) {
  if (!ler(`src/components/ficha/${arquivo}`).includes("<CabecalhoFolha")) {
    falhas.push(`${arquivo} monta o proprio topo em vez de usar CabecalhoFolha — o nome da marca escapa da fonte`);
  }
}

if (falhas.length) {
  console.error(`fontes: ${falhas.length} falha(s)`);
  for (const f of falhas) console.error(`  - ${f}`);
  process.exit(1);
}
console.log(`fontes: ${esperados.length} woff2 locais validos, tres variaveis no <html>, nada de terceiro em runtime.`);
process.exit(0);
