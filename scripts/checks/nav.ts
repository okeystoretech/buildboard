import { existsSync } from "node:fs";
import { NAVEGACAO, ROTA_INICIAL } from "@/lib/nav";

const falhas: string[] = [];
const grupos = NAVEGACAO.map((g) => g.grupo);
const esperados = ["Visão geral", "Produção", "Planejamento e insumos", "Sistema"];

if (grupos.join(" | ") !== esperados.join(" | ")) {
  falhas.push(`grupos: ${grupos.join(", ")} — esperado ${esperados.join(", ")}`);
}

const vistos = new Set<string>();
const itens = NAVEGACAO.flatMap((g) => g.itens);

for (const item of itens) {
  if (!item.href.startsWith("/")) falhas.push(`href "${item.href}" nao comeca com /`);
  if (vistos.has(item.href)) falhas.push(`href duplicado: ${item.href}`);
  vistos.add(item.href);

  // Menu que leva a 404 e bug, nao pendencia.
  const pagina = `src/app/(app)${item.href}/page.tsx`;
  if (!existsSync(pagina)) falhas.push(`${item.href}: falta ${pagina}`);

  // Sentence case: primeira maiuscula, resto nao em caixa alta.
  const primeira = item.rotulo[0];
  if (primeira !== primeira.toUpperCase()) falhas.push(`rotulo "${item.rotulo}" nao comeca com maiuscula`);
  const resto = item.rotulo.slice(1);
  if (resto !== resto.toLowerCase() && !/^[A-Z][a-zà-ú]+( (e|de|da|do|por) )?/.test(item.rotulo)) {
    falhas.push(`rotulo "${item.rotulo}" nao esta em sentence case`);
  }
  if (item.rotulo === item.rotulo.toUpperCase()) falhas.push(`rotulo "${item.rotulo}" esta em caixa alta`);
}

if (!vistos.has(ROTA_INICIAL)) falhas.push(`ROTA_INICIAL ${ROTA_INICIAL} nao esta na navegacao`);

if (falhas.length) {
  console.error(`nav: ${falhas.length} falha(s)`);
  for (const f of falhas) console.error(`  - ${f}`);
  process.exit(1);
}
console.log(`nav: ${grupos.length} grupos, ${itens.length} itens, todos com pagina e em sentence case.`);
process.exit(0);
