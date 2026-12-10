// A marca e "Build.Board" e o destaque e sempre de "Board". Regra de marca nao
// se defende sozinha: quem uniformizar os dois tons, inverter o destaque ou
// trazer o nome antigo de volta esbarra aqui antes de ir para a tela.
import { readFileSync, readdirSync } from "node:fs";

const MARCA = "Build.Board";
const ANTIGO = "AtelierFlow";
const PREFIXO_TOM = "text-on-primary-container-variant";
const DESTAQUE_TOM = "text-on-primary-container";

const falhas: string[] = [];
const shell = readFileSync("src/components/shell/app-shell.tsx", "utf8");

// O par de spans e a marca escrita: prefixo e destaque em tons diferentes.
const tomDe = (texto: string): string | null => {
  const m = shell.match(new RegExp(`<span className="([^"]*)">${texto.replace(".", "\\.")}</span>`));
  return m === null ? null : m[1];
};

const tomPrefixo = tomDe("Build.");
const tomDestaque = tomDe("Board");

if (tomPrefixo === null) falhas.push('a topbar nao escreve "Build." em span proprio');
if (tomDestaque === null) falhas.push('a topbar nao escreve "Board" em span proprio');
if (tomPrefixo !== null && tomDestaque !== null) {
  if (tomPrefixo === tomDestaque) falhas.push(`"Build." e "Board" no mesmo tom (${tomPrefixo}) — Board perde o destaque`);
  if (tomPrefixo !== PREFIXO_TOM) falhas.push(`"Build." devia usar ${PREFIXO_TOM}, usa "${tomPrefixo}"`);
  if (tomDestaque !== DESTAQUE_TOM) falhas.push(`"Board" devia usar ${DESTAQUE_TOM}, usa "${tomDestaque}"`);
}

// O nome na aba do navegador e o nome do pacote tambem sao a marca.
if (!readFileSync("src/app/layout.tsx", "utf8").includes(`title: "${MARCA}"`)) {
  falhas.push(`src/app/layout.tsx: title devia ser "${MARCA}"`);
}
if (!readFileSync("package.json", "utf8").includes('"name": "buildboard"')) {
  falhas.push('package.json: name devia ser "buildboard"');
}

// Nome antigo em codigo ou nos documentos normativos e rename pela metade. Os
// arquivos de docs/referencias/ ficam de fora: sao registro do que foi aprovado
// antes do rename, nao fonte viva.
const fontes = readdirSync("src", { recursive: true, encoding: "utf8" })
  .filter((f) => f.endsWith(".ts") || f.endsWith(".tsx") || f.endsWith(".css"))
  .map((f) => `src/${f.replace(/\\/g, "/")}`)
  .concat("DESIGN.md", "PRODUCT.md", ".impeccable/design.json");

for (const f of fontes) {
  const conteudo = readFileSync(f, "utf8");
  // A chave do localStorage guarda o prefixo antigo de proposito, com comentario.
  const sobras = conteudo.split("\n").filter((l) => l.includes(ANTIGO) && !l.includes("docs/referencias"));
  if (sobras.length > 0) falhas.push(`${f}: ainda cita ${ANTIGO} (${sobras.length} linha(s))`);
}

if (falhas.length) {
  console.error(`marca: ${falhas.length} falha(s)`);
  for (const f of falhas) console.error(`  - ${f}`);
  process.exit(1);
}
console.log(`marca: ${MARCA} escrita em dois tons, "Board" em destaque, nome antigo fora do codigo.`);
process.exit(0);
