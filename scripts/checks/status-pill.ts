import { ETAPAS, type Etapa } from "@/components/ui/status-pill";

const esperado: Record<Etapa, string> = {
  modelagem: "Modelagem",
  "em-corte": "Corte",
  "em-costura": "Costura",
  acabamento: "Acabamento e revisão",
  concluido: "Concluído",
  atrasado: "Atrasado",
};

const falhas: string[] = [];
const chaves = Object.keys(esperado) as Etapa[];

for (const etapa of chaves) {
  const e = ETAPAS[etapa];
  if (!e) {
    falhas.push(`etapa ${etapa} nao existe em ETAPAS`);
    continue;
  }
  if (e.rotulo !== esperado[etapa]) falhas.push(`${etapa}: rotulo "${e.rotulo}", esperado "${esperado[etapa]}"`);
  // Fundo sem o par on-* e texto sem contraste garantido.
  if (!e.pilula.includes(`bg-${etapa}-container`)) falhas.push(`${etapa}: falta bg-${etapa}-container`);
  if (!e.pilula.includes(`text-on-${etapa}-container`)) falhas.push(`${etapa}: falta text-on-${etapa}-container`);
  if (e.ponto !== `bg-${etapa}`) falhas.push(`${etapa}: ponto deveria ser bg-${etapa}, e "${e.ponto}"`);
}

const extras = Object.keys(ETAPAS).filter((k) => !chaves.includes(k as Etapa));
if (extras.length) falhas.push(`etapas nao previstas no sistema de design: ${extras.join(", ")}`);

if (falhas.length) {
  console.error(`status-pill: ${falhas.length} falha(s)`);
  for (const f of falhas) console.error(`  - ${f}`);
  process.exit(1);
}
console.log(`status-pill: ${chaves.length} etapas com par container/on-container e rotulo em texto.`);
process.exit(0);
