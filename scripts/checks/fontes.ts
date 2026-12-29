// As fontes sao auto-hospedadas. Arquivo faltando quebra a tipografia de todo
// o app sem quebrar o build, porque o var() tem fallback de sistema.
//
// Tipografia do Build.Connect desde 22/12/2026 (fonts.ts explica): Outfit em
// toda a interface e JetBrains Mono so em identificador.
import { readFileSync, statSync } from "node:fs";
import { readdirSync } from "node:fs";
import { ler } from "../ler";

const fonts = ler("src/lib/fonts.ts");
const layout = ler("src/app/layout.tsx");
const css = ler("src/app/globals.css");
const falhas: string[] = [];

// Arquivo, variavel CSS e faixa de peso de cada familia. A mono para em 500 de
// proposito: e o que o Build.Connect sempre recebeu, e abrir a faixa muda o traco.
const familias = [
  { arquivo: "public/fonts/outfit-latin-variable.woff2", variavel: "--font-body", peso: "100 900" },
  { arquivo: "public/fonts/jetbrains-mono-latin-variable.woff2", variavel: "--font-mono", peso: "400 500" },
];

const blocos = [...fonts.matchAll(/export const \w+ = localFont\(\{([\s\S]*?)\n\}\);/g)].map(([, corpo]) => corpo);
if (blocos.length !== familias.length) {
  falhas.push(`achei ${blocos.length} localFont em fonts.ts para ${familias.length} familias: esta regra parou de olhar o que diz olhar`);
}
for (const f of familias) {
  let tamanho = 0;
  try {
    tamanho = statSync(f.arquivo).size;
  } catch {
    falhas.push(`${f.arquivo}: nao existe`);
    continue;
  }
  if (tamanho < 4000) falhas.push(`${f.arquivo}: ${tamanho} bytes, pequeno demais para uma fonte`);
  const assinatura = readFileSync(f.arquivo).subarray(0, 4).toString("latin1");
  if (assinatura !== "wOF2") falhas.push(`${f.arquivo}: assinatura "${assinatura}", esperado wOF2`);
  const bloco = blocos.find((c) => c.includes(f.arquivo.replace("public/", "")));
  if (!bloco) {
    falhas.push(`src/lib/fonts.ts nao referencia ${f.arquivo}`);
    continue;
  }
  if (!bloco.includes(`variable: "${f.variavel}"`)) falhas.push(`${f.arquivo}: fonts.ts nao declara ${f.variavel}`);
  if (!bloco.includes(`weight: "${f.peso}"`)) falhas.push(`${f.arquivo}: faixa de peso diferente de "${f.peso}"`);
}

// Todo papel de texto aponta para a Outfit, e so `mono` para a JetBrains Mono:
// um papel que aponte para uma variavel que nao existe cai no fallback do
// sistema, e a tela sai com duas letras sem ninguem notar.
const cfg = ler("tailwind.config.ts");
const blocoFamilias = cfg.match(/fontFamily: \{([\s\S]*?)\n      \},/)?.[1] ?? "";
for (const papel of ["display", "headline", "title", "body", "label", "mono"]) {
  const linha = new RegExp(`\\n\\s*${papel}: \\[([^\\]]*)\\]`).exec(blocoFamilias)?.[1] ?? "";
  const esperado = papel === "mono" ? '"var(--font-mono' : '"var(--font-body';
  if (!linha.startsWith(esperado)) falhas.push(`tailwind.config.ts: a familia ${papel} nao comeca em ${esperado.slice(1)})`);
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
  ["src/app/globals.css", css],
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
if (!familia.includes("var(--font-body")) falhas.push("tailwind.config.ts: familia marca sem queda na Outfit — maquina sem a fonte cai no serif do navegador");
// O cabecalho e um so para todas as abas desde que a ficha ganhou folhas: a
// conferencia e nele, e depois em quem o usa — folha que monte o proprio topo
// escapa da fonte da marca sem ninguem notar.
const folha = ler("src/components/ficha/folha.tsx");
if (!/className="font-marca[^"]*"[\s\S]{0,40}textoOuTraco\(marca\)/.test(folha)) {
  falhas.push("o nome da marca no cabecalho da ficha nao usa font-marca");
}

for (const arquivo of readdirSync("src/components/ficha").filter((f) => f.startsWith("folha-"))) {
  // A tabela do molde sai dentro da folha de imagens, debaixo do topo dela.
  if (arquivo === "folha-medidas-molde.tsx") continue;
  if (!ler(`src/components/ficha/${arquivo}`).includes("<CabecalhoFolha")) {
    falhas.push(`${arquivo} monta o proprio topo em vez de usar CabecalhoFolha — o nome da marca escapa da fonte`);
  }
}

if (falhas.length) {
  console.error(`fontes: ${falhas.length} falha(s)`);
  for (const f of falhas) console.error(`  - ${f}`);
  process.exit(1);
}
console.log(
  `fontes: ${familias.length} woff2 locais validos (Outfit e JetBrains Mono), todo papel de texto na familia certa, nada de terceiro em runtime.`,
);
process.exit(0);
