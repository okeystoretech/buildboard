// cn() descartava a cor quando ela vinha junto de um tamanho da escala: para o
// tailwind-merge sem configuracao, "text-label-lg" e "text-primary-container"
// sao a mesma coisa, e o ultimo vence. Esta checagem guarda as duas pontas:
// a lista de tamanhos bate com o tailwind.config.ts, e cor + tamanho convivem.
import { readFileSync } from "node:fs";
import { cn, TAMANHOS_DE_FONTE } from "@/lib/utils";

const falhas: string[] = [];
const cfg = readFileSync("tailwind.config.ts", "utf8");

const bloco = cfg.match(/fontSize: \{\n([\s\S]*?)\n      \},/);
if (!bloco) falhas.push("tailwind.config.ts: bloco fontSize nao encontrado");

const doConfig = [...(bloco?.[1] ?? "").matchAll(/^\s*"([a-z0-9-]+)": \[/gm)].map((m) => m[1]);
const daLista = [...TAMANHOS_DE_FONTE];

for (const k of doConfig) if (!daLista.includes(k)) falhas.push(`${k} esta no tailwind.config.ts e falta em TAMANHOS_DE_FONTE`);
for (const k of daLista) if (!doConfig.includes(k)) falhas.push(`${k} esta em TAMANHOS_DE_FONTE e nao e um tamanho do tailwind.config.ts`);

// Cor + tamanho juntos: as duas classes precisam sobreviver.
for (const tamanho of daLista) {
  const saida = cn(`text-${tamanho} text-primary`);
  if (!saida.includes(`text-${tamanho}`) || !saida.includes("text-primary")) {
    falhas.push(`cn perdeu classe em "text-${tamanho} text-primary" -> "${saida}"`);
  }
}

// E o conflito de verdade continua resolvendo: ultimo tamanho e ultima cor vencem.
if (cn("text-body-md text-label-lg") !== "text-label-lg") falhas.push("cn nao resolve conflito de tamanho");
if (cn("text-primary text-error") !== "text-error") falhas.push("cn nao resolve conflito de cor");

if (falhas.length) {
  console.error(`cn: ${falhas.length} falha(s)`);
  for (const f of falhas) console.error(`  - ${f}`);
  process.exit(1);
}
console.log(`cn: ${daLista.length} tamanhos pareados com o tailwind.config.ts, cor e tamanho convivem.`);
process.exit(0);
