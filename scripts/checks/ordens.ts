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
  PRIMEIRA_SEQUENCIA_OP,
  SEQUENCIA_MAXIMA_OP,
  atrasada,
  diasNaEtapa,
  ehEtapa,
  formatarNumero,
  proximaSequencia,
  sequenciaDoNumero,
} from "@/lib/ordens";
import { criarOrdem, historicoDaOrdem, moverOrdem } from "@/lib/ordens-db";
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
if (formatarNumero(2055) !== "OP-2055") falhas.push(`formatarNumero(2055) = ${formatarNumero(2055)}`);
if (formatarNumero(53) !== "OP-0053") falhas.push("formatarNumero perdeu os zeros a esquerda");
if (sequenciaDoNumero("OP-2055") !== 2055) falhas.push("sequenciaDoNumero nao leu o numero de volta");
// O caderno da casa parou na OP-2054, e o sistema continua de la: comecar em
// 1 repetiria numero que ja existe no papel.
const P = PRIMEIRA_SEQUENCIA_OP;
if (P !== 2055) falhas.push(`a primeira OP do sistema e ${formatarNumero(P)}, e foi acordada a OP-2055`);
if (proximaSequencia([]) !== P) falhas.push(`quadro vazio devia comecar em ${formatarNumero(P)}`);
if (proximaSequencia([formatarNumero(P), formatarNumero(P + 2)]) !== P + 1) {
  falhas.push("a proxima devia ser a menor livre, reaproveitando o buraco");
}
if (proximaSequencia([formatarNumero(P), formatarNumero(P + 1)]) !== P + 2) {
  falhas.push("sem buraco, devia seguir no numero seguinte");
}
if (proximaSequencia([formatarNumero(1), formatarNumero(2)]) !== P) {
  falhas.push("numero abaixo da primeira OP mexeu na conta: o pool do sistema comeca em 2055");
}
{
  const cheio = Array.from({ length: SEQUENCIA_MAXIMA_OP - P + 1 }, (_, i) => formatarNumero(P + i));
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
// 7b. Arrastar e o caminho do mouse. Quadro que so anda no arraste exclui
// quem navega por teclado, e o drag-and-drop do HTML nao tem equivalente de
// teclado nenhum — o caminho alternativo e codigo nosso ou nao existe.
const cartao = ler("src/components/ordens/cartao-ordem.tsx");
if (quadro.includes("draggable") && !cartao.includes("aria-label={`Mover ")) {
  falhas.push("o card arrasta e nao tem caminho por teclado: o quadro so anda com mouse");
}

// 7c. O historico nao se apaga, nem por quem administra: log que se edita nao
// responde pergunta nenhuma. A unica saida e o cascade da ordem.
for (const arquivo of ["src/lib/ordens-db.ts", "src/lib/acoes-ordens.ts"]) {
  if (/eventoOrdem\.(delete|deleteMany|update|updateMany)/.test(ler(arquivo))) {
    falhas.push(`${arquivo} apaga ou edita evento: o historico deixa de ser historico`);
  }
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
    // Mover: etapa, data de entrada e evento mudam juntos. Gravados em
    // passos separados, uma falha no meio deixaria o card numa coluna e o
    // historico dizendo outra.
    const antes = await prisma.ordemProducao.findUniqueOrThrow({ where: { numero: criada.numero } });
    const movida = await moverOrdem(criada.numero, "em-costura");
    if (!movida.ok) falhas.push(`moverOrdem recusou destino valido: ${movida.erros.join("; ")}`);
    const depois = await prisma.ordemProducao.findUniqueOrThrow({ where: { numero: criada.numero } });
    if (depois.etapa !== "em-costura") falhas.push(`mover nao trocou a etapa: ${depois.etapa}`);
    if (depois.entrouNaEtapaEm.getTime() <= antes.entrouNaEtapaEm.getTime()) {
      falhas.push("mover nao reiniciou entrouNaEtapaEm: o card diria que esta parado desde a etapa anterior");
    }

    const historico = await historicoDaOrdem(criada.numero);
    if (historico.length !== 2) falhas.push(`o historico tem ${historico.length} evento(s), esperados 2 (criou + moveu)`);
    const [ultimo] = historico;
    if (ultimo?.tipo !== "moveu") falhas.push(`o evento mais novo e "${ultimo?.tipo}", esperado "moveu"`);
    if (ultimo?.de !== "Modelagem" || ultimo?.para !== "Costura") {
      falhas.push(`o evento nao guardou de->para: "${ultimo?.de}" -> "${ultimo?.para}"`);
    }

    // Soltar o card onde ele ja estava nao e movimentacao: gravar isso
    // encheria o historico de linhas que nao contam nada.
    await moverOrdem(criada.numero, "em-costura");
    if ((await historicoDaOrdem(criada.numero)).length !== 2) {
      falhas.push("mover para a mesma coluna gravou evento: o historico enche de linha vazia");
    }

    const inexistente = await moverOrdem(criada.numero, "enfesto");
    if (inexistente.ok) falhas.push("moverOrdem aceitou etapa que nao existe no quadro");
    const some = await moverOrdem("OP-9998", "em-corte");
    if (some.ok) falhas.push("moverOrdem disse ok para ordem que nao existe");

    await prisma.ordemProducao.delete({ where: { numero: criada.numero } });
    // O cascade e a unica saida do evento: historico de ordem que nao existe
    // mais nao responde pergunta nenhuma.
    if ((await prisma.eventoOrdem.count({ where: { numero: criada.numero } })) !== 0) {
      falhas.push("apagar a ordem deixou o historico orfao no banco");
    }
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
    `ordens: ${ETAPAS_ORDEM.length} colunas vindas de ETAPAS e atrasado fora delas, numero OP comecando na 2055 com buraco reaproveitado e pool cheio recusado, tempo na coluna derivado da data gravada, atraso so em lote em producao, schema recusa ${recusadas} invalidas e referencia inventada, mover grava etapa/data/evento na mesma transacao e o historico nao se apaga — conferido contra o banco.`,
  );
  process.exit(0);
}

main().catch((erro) => {
  console.error("ordens: erro inesperado", erro);
  process.exit(1);
});
