// O quadro de Ordens de Producao. O risco aqui nao e a tela: e o numero da OP
// e a etapa. Numero repetido e dois lotes com a mesma identidade no chao de
// fabrica; etapa que a tela conhece e o banco nao e card que some do quadro
// sem avisar ninguem.
import { ETAPAS } from "@/components/ui/status-pill";
import { prisma } from "@/lib/db";
import {
  DIFICULDADES,
  ETAPAS_ORDEM,
  OrdemSchema,
  SEQUENCIA_MAXIMA_OP,
  atrasada,
  diasNaEtapa,
  ehEtapa,
  formatarNumero,
  proximaSequencia,
  sequenciaDoNumero,
} from "@/lib/ordens";
import { criarOrdem } from "@/lib/ordens-db";
import { ler } from "../ler";

const falhas: string[] = [];

// 1. Uma lista de etapa so. A coluna do quadro e a pilula de status saem do
// mesmo lugar: duas listas divergem no primeiro nome novo, e a cor da coluna
// deixa de ser a cor da etapa.
for (const etapa of ETAPAS_ORDEM) {
  if (!(etapa in ETAPAS)) falhas.push(`a coluna ${etapa} nao existe em ETAPAS: a cor dela nao existe`);
}
if ((ETAPAS_ORDEM as readonly string[]).includes("atrasado")) {
  falhas.push("atrasado virou coluna: atraso e data vencida em qualquer etapa, e como coluna esconde onde o lote parou");
}
if (ETAPAS_ORDEM.length !== 5) falhas.push(`o quadro tem ${ETAPAS_ORDEM.length} colunas, e foram cinco as acordadas`);
if (ETAPAS_ORDEM[0] !== "modelagem" || ETAPAS_ORDEM[ETAPAS_ORDEM.length - 1] !== "concluido") {
  falhas.push("a ordem das colunas nao e a do fluxo: modelagem abre e concluido fecha");
}
if (!ehEtapa("em-corte") || ehEtapa("atrasado") || ehEtapa("")) falhas.push("ehEtapa deixou passar etapa que nao existe");

// 2. O numero. Mesma regra da referencia da ficha: a menor livre, para que OP
// cancelada devolva o numero ao pool.
if (formatarNumero(1) !== "OP-0001") falhas.push(`formatarNumero(1) = ${formatarNumero(1)}`);
if (formatarNumero(53) !== "OP-0053") falhas.push("formatarNumero perdeu os zeros a esquerda");
if (sequenciaDoNumero("OP-0053") !== 53) falhas.push("sequenciaDoNumero nao leu o numero de volta");
if (proximaSequencia([]) !== 1) falhas.push("quadro vazio devia comecar em 1");
if (proximaSequencia(["OP-0001", "OP-0003"]) !== 2) falhas.push("a proxima devia ser a menor livre (2)");
if (proximaSequencia(["OP-0001", "OP-0002"]) !== 3) falhas.push("sem buraco, devia seguir em 3");
{
  const cheio = Array.from({ length: SEQUENCIA_MAXIMA_OP }, (_, i) => formatarNumero(i + 1));
  if (proximaSequencia(cheio) !== 0) falhas.push("pool cheio devia dar 0, para a criacao recusar em vez de repetir numero");
}

// 3. O tempo na coluna e derivado, e sai da data gravada. Numero guardado
// envelheceria em silencio no banco.
const agora = new Date("2027-01-10T12:00:00Z");
if (diasNaEtapa(new Date("2027-01-10T01:00:00Z"), agora) !== 0) falhas.push("entrou hoje e o quadro disse mais de zero dia");
if (diasNaEtapa(new Date("2027-01-03T12:00:00Z"), agora) !== 7) falhas.push("sete dias na etapa nao deram sete");
if (diasNaEtapa(new Date("2027-02-01T12:00:00Z"), agora) !== 0) falhas.push("data no futuro devia dar zero, nao negativo");

// 4. Atraso: entrega vencida com o lote ainda em producao. Concluido ja saiu.
if (!atrasada(new Date("2027-01-09T00:00:00Z"), "em-costura", agora)) falhas.push("entrega de ontem nao marcou atraso");
if (atrasada(new Date("2027-01-20T00:00:00Z"), "em-costura", agora)) falhas.push("entrega futura marcou atraso");
if (atrasada(new Date("2027-01-09T00:00:00Z"), "concluido", agora)) falhas.push("lote concluido marcou atraso: ja saiu");
if (atrasada(null, "em-costura", agora)) falhas.push("ordem sem data de entrega marcou atraso");

// 5. O schema e fronteira: Server Action e endpoint publico, e o que chega
// dela nao e de confianca.
const base = {
  referencia: null,
  etapa: "modelagem",
  dificuldade: "indefinida",
  pecas: 10,
  oficina: "",
  descricao: "",
  entregaEm: null,
};
if (!OrdemSchema.safeParse(base).success) falhas.push("OrdemSchema recusou uma ordem valida");
let recusadas = 0;
for (const [caso, entrada] of [
  ["lote de zero peca", { ...base, pecas: 0 }],
  ["peca fracionada", { ...base, pecas: 1.5 }],
  ["etapa que nao existe", { ...base, etapa: "enfesto" }],
  ["atrasado como etapa", { ...base, etapa: "atrasado" }],
  ["dificuldade inventada", { ...base, dificuldade: "impossivel" }],
  ["referencia vazia em vez de nula", { ...base, referencia: "" }],
] as const) {
  if (OrdemSchema.safeParse(entrada).success) falhas.push(`OrdemSchema aceitou ${caso}`);
  else recusadas += 1;
}

// 6. A escala de dificuldade e fechada e cada degrau leva rotulo em texto:
// a pilula colorida sozinha nao diz nada a quem nao distingue a cor.
if (DIFICULDADES[0].id !== "indefinida") falhas.push("a dificuldade nao nasce indefinida");
for (const d of DIFICULDADES) {
  if (d.nome.trim() === "") falhas.push(`a dificuldade ${d.id} nao tem rotulo em texto`);
}

// 7. A cor da coluna nao pode ser classe montada na hora: o Tailwind so gera
// o que ve escrito, e `bg-${etapa}` compila, passa no build e sai sem cor.
// Sem os comentarios: o que explica a regra costuma citar a regra, e o
// portao reprovaria o aviso em vez do erro.
const quadro = ler("src/components/ordens/quadro-ordens.tsx").replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, "");
if (/`[^`]*bg-\$\{/.test(quadro)) {
  falhas.push("quadro-ordens monta classe de cor em tempo de execucao: a coluna sairia sem cor nenhuma");
}
if (!quadro.includes("ETAPAS[etapa].rotulo")) {
  falhas.push("a coluna perdeu o rotulo em texto: sobraria a cor sozinha carregando o significado");
}

// 8. Contra o banco: a OP que aponta para referencia que nao existe nao entra.
// Card orfao no quadro e lote que a fabrica nao acha.
async function main() {
  const inventada = await criarOrdem({ ...base, referencia: "0009999" });
  if (inventada.ok) {
    falhas.push("criarOrdem aceitou referencia que nao existe");
    await prisma.ordemProducao.delete({ where: { numero: inventada.numero } });
  }

  const criada = await criarOrdem(base);
  if (!criada.ok) falhas.push(`criarOrdem recusou ordem valida: ${criada.erros.join("; ")}`);
  else {
    const gravada = await prisma.ordemProducao.findUnique({ where: { numero: criada.numero } });
    if (gravada === null) falhas.push("a ordem criada nao esta no banco");
    else {
      if (gravada.etapa !== "modelagem") falhas.push(`a ordem nasceu em ${gravada.etapa}`);
      // entrouNaEtapaEm e o que o tempo na coluna le: nascer sem ela deixaria
      // todo card novo dizendo que esta parado desde 1970.
      const nascimento = Math.abs(gravada.entrouNaEtapaEm.getTime() - gravada.criadaEm.getTime());
      if (nascimento > 5000) falhas.push("a ordem nasceu com entrouNaEtapaEm longe da criacao");
    }
    await prisma.ordemProducao.delete({ where: { numero: criada.numero } });
  }

  if (await prisma.ordemProducao.findFirst({ where: { oficina: "", pecas: 10, referencia: null } })) {
    // So falha se o portao tiver deixado a sua propria ordem para tras: a
    // busca e exatamente a forma da ordem de teste.
    falhas.push("o portao deixou ordem de teste no banco");
  }

  if (falhas.length) {
    console.error(`ordens: ${falhas.length} falha(s)`);
    for (const f of falhas) console.error(`  - ${f}`);
    process.exit(1);
  }
  console.log(
    `ordens: ${ETAPAS_ORDEM.length} colunas vindas de ETAPAS e atrasado fora delas, numero OP de quatro digitos com buraco reaproveitado e pool cheio recusado, tempo na coluna derivado da data gravada, atraso so em lote em producao, schema recusa ${recusadas} invalidas e referencia inventada — conferido contra o banco.`,
  );
  process.exit(0);
}

main().catch((erro) => {
  console.error("ordens: erro inesperado", erro);
  process.exit(1);
});
