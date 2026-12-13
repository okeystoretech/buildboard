import {
  formatarCm,
  formatarCodigoOP,
  formatarDiferencaCm,
  formatarData,
  deInputData,
  formatarGrade,
  paraInputData,
  formatarMetros,
  formatarPercentual,
  formatarQuantidade,
  SEM_VALOR,
  formatarReais,
  semUnidade,
} from "@/lib/format";
import { interpretarDecimal } from "@/lib/ficha";

const falhas: string[] = [];
let conferidos = 0;
const eq = (rotulo: string, obtido: string, esperado: string) => {
  conferidos++;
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

// Metragem da ficha: "0,3m" na planilha vira "0,30 m" aqui, porque consumo
// com uma casa so esconde centimetro que vira metro no lote.
eq("metros", formatarMetros(1.44), "1,44 m");
eq("metros uma casa", formatarMetros(0.3), "0,30 m");
eq("metros inteiro", formatarMetros(2), "2,00 m");
eq("metros nulo", formatarMetros(null), SEM_VALOR);

eq("grade", formatarGrade(["36", "38", "40"]), "36/38/40");
eq("grade um tamanho", formatarGrade(["38"]), "38");
eq("grade vazia", formatarGrade([]), SEM_VALOR);
eq("grade nula", formatarGrade(null), SEM_VALOR);

// <input type="date"> e o fuso: a ida e a volta nao podem andar um dia.
eq("input data", paraInputData(new Date("2026-07-02T12:00:00Z")), "2026-07-02");
// 00:30 UTC do dia 9 ainda e dia 8 em Sao Paulo — o mesmo caso do formatarData.
eq("input data vira o dia", paraInputData(new Date("2026-12-09T00:30:00Z")), "2026-12-08");
eq("input data nula", paraInputData(null), "");
eq("input data invalida", paraInputData(new Date("nao e data")), "");
eq("volta do input", formatarData(deInputData("2026-07-02")), "02/07/2026");
eq("ida e volta", paraInputData(deInputData("2026-12-31")), "2026-12-31");
eq("input vazio", String(deInputData("")), "null");
eq("input lixo", String(deInputData("02/07/2026")), "null");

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

// Dinheiro em pt-BR, com tres casas no maximo: o pre-custo do usuario tem
// linha de R$ 0,009 e total de R$ 93,273. Cortar em duas casas mudaria o
// numero que ele confere contra a planilha dele, e 0,009 viraria R$ 0,01.
// O separador de milhar e o espaco antes do R$ sao os do Intl pt-BR: compara-
// se por normalizacao porque o espaco e NBSP, nao espaco comum.
const reais = (n: number) => formatarReais(n).replace(/\u00A0/g, " ");
eq("reais inteiro", reais(22), "R$ 22,00");
eq("reais com centavos", reais(13.92), "R$ 13,92");
eq("reais sub-centavo", reais(0.009), "R$ 0,009");
eq("reais total da planilha", reais(93.273), "R$ 93,273");
eq("reais milhar", reais(1234.5), "R$ 1.234,50");
eq("reais zero", reais(0), "R$ 0,00");
for (const [rotulo, valor] of [
  ["NaN", NaN],
  ["null", null],
  ["undefined", undefined],
] as const) {
  eq(`reais ${rotulo}`, formatarReais(valor), SEM_VALOR);
}

// Centimetro da ficha. Sem casa minima de proposito: a planilha escreve "17 CM"
// e "4,5 CM", e "17,00 cm" sugere uma precisao que a fita metrica nao tem.
eq("cm inteiro", formatarCm(17), "17 cm");
eq("cm com meia casa", formatarCm(4.5), "4,5 cm");
eq("cm com um decimo", formatarCm(18.2), "18,2 cm");
eq("cm zero", formatarCm(0), "0 cm");

// A diferenca entre molde e piloto leva sinal sempre, menos no zero: "0,7" e
// "-0,7" sao erros opostos de modelagem e sem o sinal se leem igual. O zero
// sai sem "+" porque zero nao e uma direcao.
eq("diferenca negativa", formatarDiferencaCm(-0.2), "-0,2 cm");
eq("diferenca positiva", formatarDiferencaCm(0.7), "+0,7 cm");
eq("diferenca zero", formatarDiferencaCm(0), "0 cm");
// A subtracao em ponto flutuante nao da exatamente -0,2: o formatador e que
// arredonda para o que a folha mostra.
eq("diferenca de ponto flutuante", formatarDiferencaCm(18 - 18.2), "-0,2 cm");
for (const [rotulo, valor] of [["NaN", NaN], ["null", null], ["undefined", undefined]] as const) {
  eq(`cm ${rotulo}`, formatarCm(valor), SEM_VALOR);
  eq(`diferenca ${rotulo}`, formatarDiferencaCm(valor), SEM_VALOR);
}

// A unidade sai quando a pessoa volta ao campo, e tem de ser desfeita como foi
// escrita. Os dois formatadores separam o rotulo de jeitos diferentes hoje —
// formatarReais com espaco fixo (\u00A0), formatarCm com espaco comum —, entao
// semUnidade cobre os dois com \s em vez de depender de qual veio.
eq("sem unidade: reais", semUnidade(formatarReais(8)), "8,00");
eq("sem unidade: reais com milhar", semUnidade(formatarReais(1079.9)), "1.079,90");
eq("sem unidade: cm", semUnidade(formatarCm(18)), "18");
eq("sem unidade: cm com fracao", semUnidade(formatarCm(18.2)), "18,2");
eq("sem unidade: cm com espaco fixo", semUnidade("18\u00A0cm"), "18");
eq("sem unidade: campo vazio fica vazio", semUnidade(""), "");
// O campo e texto livre. Tirar tudo que nao e digito apagaria o que a pessoa
// escreveu ali, entao so os dois rotulos da casa saem.
eq("sem unidade: nao mexe no resto", semUnidade("a combinar"), "a combinar");
eq("sem unidade: nao come palavra terminada em cm", semUnidade("5 dcm"), "5 dcm");
// O que importa de verdade: o numero sobrevive a ida e volta pelo campo.
for (const n of [8, 0.056, 1079.9, 18.2]) {
  conferidos++;
  const volta = interpretarDecimal(semUnidade(formatarReais(n)));
  if (Math.abs(volta - n) > 1e-9) falhas.push(`ida e volta de ${n} pelo campo: voltou ${volta}`);
}

if (falhas.length) {
  console.error(`format: ${falhas.length} falha(s)`);
  for (const f of falhas) console.error(`  - ${f}`);
  process.exit(1);
}
console.log(`format: ${conferidos} asserts pt-BR ok (fuso fixo America/Sao_Paulo).`);
process.exit(0);
