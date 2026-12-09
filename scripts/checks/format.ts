import {
  formatarCodigoOP,
  formatarData,
  formatarPercentual,
  formatarQuantidade,
  SEM_VALOR,
} from "@/lib/format";

const falhas: string[] = [];
const eq = (rotulo: string, obtido: string, esperado: string) => {
  if (obtido !== esperado) falhas.push(`${rotulo}: obtido "${obtido}", esperado "${esperado}"`);
};

// Instante em UTC, nao data construida no fuso local: o teste tem que dar o
// mesmo resultado na maquina do dev (UTC-3) e no CI (UTC).
eq("data", formatarData(new Date("2026-12-09T12:00:00Z")), "09/12/2026");
// 00:30 UTC do dia 9 ainda e dia 8 em Sao Paulo. E o caso que o fuso fixo pega.
eq("data vira o dia", formatarData(new Date("2026-12-09T00:30:00Z")), "08/12/2026");

eq("quantidade", formatarQuantidade(1240), "1.240 pçs");
eq("quantidade zero", formatarQuantidade(0), "0 pçs");
eq("quantidade grande", formatarQuantidade(1234567), "1.234.567 pçs");

eq("percentual", formatarPercentual(94.2), "94,2%");
eq("percentual zero", formatarPercentual(0), "0%");

eq("op numero", formatarCodigoOP(2048), "OP-2048");
eq("op minuscula", formatarCodigoOP("op-2048"), "OP-2048");
eq("op ja formatada", formatarCodigoOP("OP-2048"), "OP-2048");

for (const [rotulo, valor] of [
  ["NaN", NaN],
  ["null", null],
  ["undefined", undefined],
] as const) {
  eq(`quantidade ${rotulo}`, formatarQuantidade(valor), SEM_VALOR);
  eq(`percentual ${rotulo}`, formatarPercentual(valor), SEM_VALOR);
}
eq("data invalida", formatarData(new Date("nao e data")), SEM_VALOR);
eq("data null", formatarData(null), SEM_VALOR);
eq("op null", formatarCodigoOP(null), SEM_VALOR);
eq("op vazia", formatarCodigoOP("  "), SEM_VALOR);

if (falhas.length) {
  console.error(`format: ${falhas.length} falha(s)`);
  for (const f of falhas) console.error(`  - ${f}`);
  process.exit(1);
}
console.log("format: 18 asserts pt-BR ok (fuso fixo America/Sao_Paulo).");
process.exit(0);
