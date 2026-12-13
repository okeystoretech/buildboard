// O quadro de Ordens de Producao. O risco aqui nao e a tela: e o numero da OP
// e a etapa. Numero repetido e dois lotes com a mesma identidade no chao de
// fabrica; etapa que a tela conhece e o banco nao e card que some do quadro
// sem avisar ninguem.
import { prisma } from "@/lib/db";
import {
  CORES_ETAPA,
  DIFICULDADES,
  EtapaSchema,
  OrdemSchema,
  PRIMEIRA_SEQUENCIA_OP,
  SEQUENCIA_MAXIMA_OP,
  atrasada,
  corDaEtapa,
  diasNaEtapa,
  ehEtapa,
  ehEtapaFinal,
  formatarNumero,
  proximaSequencia,
  sequenciaDoNumero,
} from "@/lib/ordens";
import {
  apagarEtapa,
  criarEtapa,
  criarOrdem,
  historicoDaOrdem,
  listarEtapas,
  moverOrdem,
  renomearEtapa,
} from "@/lib/ordens-db";
import { ler } from "../ler";

const falhas: string[] = [];

// 1. A paleta das colunas e fechada e escrita por extenso. A cor e a unica
// parte da coluna que nao pode virar dado: o Tailwind so gera o que ve escrito
// no codigo, e uma cor inventada na tela sairia sem cor nenhuma.
if (CORES_ETAPA.length < 2) falhas.push("a paleta de coluna tem menos de duas cores: nao da para distinguir coluna");
for (const c of CORES_ETAPA) {
  if (c.nome.trim() === "") falhas.push(`a cor ${c.id} nao tem nome em texto para quem escolhe`);
  if (!c.pilula.includes(`-${c.id}-container`) || !c.ponto.endsWith(`-${c.id}`)) {
    falhas.push(`a cor ${c.id} nao aponta para os proprios tokens`);
  }
}
if (new Set(CORES_ETAPA.map((c) => c.id)).size !== CORES_ETAPA.length) {
  falhas.push("a paleta tem cor repetida: duas colunas sairiam indistinguiveis");
}
// `atrasado` e pilula de atraso, nao cor de coluna: vestida numa coluna, a
// casa leria a coluna inteira como atrasada.
if ((CORES_ETAPA as readonly { id: string }[]).some((c) => c.id === "atrasado")) {
  falhas.push("atrasado entrou na paleta de coluna: a cor do atraso deixaria de significar atraso");
}
// Cor que sumiu da paleta nao pode derrubar a tela: o banco guarda o id.
if (corDaEtapa("uma-cor-que-nao-existe") !== CORES_ETAPA[0]) {
  falhas.push("corDaEtapa nao tem queda para cor que saiu da paleta");
}

// 1b. O fim do fluxo e a ultima coluna, e nao uma chave fixa: "Concluido" se
// renomeia. Coluna nova entra antes dela — por isso o fim continua no fim.
{
  const q = [
    { id: "a", rotulo: "A", cor: "roxo", posicao: 0 },
    { id: "z", rotulo: "Z", cor: "coral", posicao: 1 },
  ];
  if (!ehEtapaFinal(q, "z") || ehEtapaFinal(q, "a")) falhas.push("ehEtapaFinal nao achou a ultima coluna");
  if (ehEtapaFinal([], "z")) falhas.push("quadro sem coluna devolveu etapa final");
  if (!ehEtapa(q, "a") || ehEtapa(q, "atrasado") || ehEtapa(q, "")) {
    falhas.push("ehEtapa deixou passar etapa que nao existe no quadro");
  }
}

// 1c. O nome da coluna e fronteira como qualquer outro campo.
for (const [caso, entrada] of [
  ["em branco", { rotulo: "   ", cor: "roxo" }],
  ["cor fora da paleta", { rotulo: "Piloto", cor: "#ff0000" }],
  ["cor que nao existe", { rotulo: "Piloto", cor: "arco-iris" }],
] as const) {
  if (EtapaSchema.safeParse(entrada).success) falhas.push(`EtapaSchema aceitou coluna ${caso}`);
}
if (!EtapaSchema.safeParse({ rotulo: "Piloto", cor: "indigo" }).success) {
  falhas.push("EtapaSchema recusou uma coluna valida");
}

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
if (!atrasada(new Date("2027-01-09T00:00:00Z"), false, agora)) falhas.push("entrega de ontem nao marcou atraso");
if (atrasada(new Date("2027-01-20T00:00:00Z"), false, agora)) falhas.push("entrega futura marcou atraso");
if (atrasada(new Date("2027-01-09T00:00:00Z"), true, agora)) falhas.push("lote na coluna final marcou atraso: ja saiu");
if (atrasada(null, false, agora)) falhas.push("ordem sem data de entrega marcou atraso");

// 5. O schema e fronteira: Server Action e endpoint publico, e o que chega
// dela nao e de confianca.
const base = {
  referencia: null,
  etapa: "uma-coluna-qualquer",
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
  ["etapa em branco", { ...base, etapa: "   " }],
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
if (!quadro.includes("etapa.rotulo")) {
  falhas.push("a coluna perdeu o rotulo em texto: sobraria a cor sozinha carregando o significado");
}
// A tela de colunas pinta a mesma amostra, e cai no mesmo buraco se montar a
// classe na hora.
const telaColunas = ler("src/components/ordens/botao-colunas.tsx").replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, "");
if (/`[^`]*bg-\$\{/.test(telaColunas)) {
  falhas.push("botao-colunas monta classe de cor em tempo de execucao: a amostra sairia sem cor");
}
// Quem nao exclui nao pode ver o caminho de apagar coluna: ele move lote dos
// outros, e termina em recusa do servidor.
if (!telaColunas.includes("podeExcluir")) {
  falhas.push("a tela de colunas oferece apagar sem perguntar podeExcluir");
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

  // A coluna existe? Quem responde e o banco: o zod so confere a forma do id.
  // Card apontando para coluna que nao existe some do quadro sem avisar.
  for (const [caso, etapa] of [
    ["etapa que nao existe", "enfesto"],
    ["atrasado como etapa", "atrasado"],
  ] as const) {
    const r = await criarOrdem({ ...base, etapa });
    if (r.ok) {
      falhas.push(`criarOrdem aceitou ${caso}`);
      await prisma.ordemProducao.delete({ where: { numero: r.numero } });
    }
  }

  // As colunas sao dado. O portao usa as que o quadro tem hoje, nunca chave
  // fixa: um rename ou um reseed nao pode quebrar o teste.
  const vivas = await listarEtapas();
  if (vivas.length < 3) falhas.push(`o quadro tem ${vivas.length} coluna(s); o portao precisa de 3`);
  const partida = vivas[0];
  const destino = vivas[2];
  const baseDb = { ...base, etapa: partida.id };

  const criada = await criarOrdem(baseDb);
  if (!criada.ok) falhas.push(`criarOrdem recusou ordem valida: ${criada.erros.join("; ")}`);
  else {
    const gravada = await prisma.ordemProducao.findUnique({ where: { numero: criada.numero } });
    if (gravada === null) falhas.push("a ordem criada nao esta no banco");
    else {
      if (gravada.etapa !== partida.id) falhas.push(`a ordem nasceu em ${gravada.etapa}, nao em ${partida.id}`);
      // entrouNaEtapaEm e o que o tempo na coluna le: nascer sem ela deixaria
      // todo card novo dizendo que esta parado desde 1970.
      const nascimento = Math.abs(gravada.entrouNaEtapaEm.getTime() - gravada.criadaEm.getTime());
      if (nascimento > 5000) falhas.push("a ordem nasceu com entrouNaEtapaEm longe da criacao");
    }
    // Mover: etapa, data de entrada e evento mudam juntos. Gravados em
    // passos separados, uma falha no meio deixaria o card numa coluna e o
    // historico dizendo outra.
    const antes = await prisma.ordemProducao.findUniqueOrThrow({ where: { numero: criada.numero } });
    const movida = await moverOrdem(criada.numero, destino.id);
    if (!movida.ok) falhas.push(`moverOrdem recusou destino valido: ${movida.erros.join("; ")}`);
    const depois = await prisma.ordemProducao.findUniqueOrThrow({ where: { numero: criada.numero } });
    if (depois.etapa !== destino.id) falhas.push(`mover nao trocou a etapa: ${depois.etapa}`);
    if (depois.entrouNaEtapaEm.getTime() <= antes.entrouNaEtapaEm.getTime()) {
      falhas.push("mover nao reiniciou entrouNaEtapaEm: o card diria que esta parado desde a etapa anterior");
    }

    const historico = await historicoDaOrdem(criada.numero);
    if (historico.length !== 2) falhas.push(`o historico tem ${historico.length} evento(s), esperados 2 (criou + moveu)`);
    const [ultimo] = historico;
    if (ultimo?.tipo !== "moveu") falhas.push(`o evento mais novo e "${ultimo?.tipo}", esperado "moveu"`);
    if (ultimo?.de !== partida.rotulo || ultimo?.para !== destino.rotulo) {
      falhas.push(`o evento nao guardou de->para: "${ultimo?.de}" -> "${ultimo?.para}"`);
    }

    // Soltar o card onde ele ja estava nao e movimentacao: gravar isso
    // encheria o historico de linhas que nao contam nada.
    await moverOrdem(criada.numero, destino.id);
    if ((await historicoDaOrdem(criada.numero)).length !== 2) {
      falhas.push("mover para a mesma coluna gravou evento: o historico enche de linha vazia");
    }

    const inexistente = await moverOrdem(criada.numero, "enfesto");
    if (inexistente.ok) falhas.push("moverOrdem aceitou etapa que nao existe no quadro");
    const some = await moverOrdem("OP-9998", destino.id);
    if (some.ok) falhas.push("moverOrdem disse ok para ordem que nao existe");

    await prisma.ordemProducao.delete({ where: { numero: criada.numero } });
    // O cascade e a unica saida do evento: historico de ordem que nao existe
    // mais nao responde pergunta nenhuma.
    if ((await prisma.eventoOrdem.count({ where: { numero: criada.numero } })) !== 0) {
      falhas.push("apagar a ordem deixou o historico orfao no banco");
    }
  }

  // 9. As colunas, contra o banco. Criar, renomear e apagar sao o que a casa
  // faz na tela, e cada um tem um jeito proprio de estragar o quadro.
  const originais = await listarEtapas();
  const fim = originais[originais.length - 1];

  const nova = await criarEtapa({ rotulo: "Enfesto (portao)", cor: "indigo" });
  if (!nova.ok) falhas.push(`criarEtapa recusou coluna valida: ${nova.erros.join("; ")}`);
  else {
    const comNova = await listarEtapas();
    // Entra antes da ultima: depois dela, o lote ja entregue voltaria a poder
    // atrasar, e o fim do fluxo deixaria de ser o fim.
    if (comNova[comNova.length - 1]?.id !== fim.id) {
      falhas.push("a coluna nova foi parar depois da ultima: o fim do fluxo mudou de lugar");
    }
    if (comNova[comNova.length - 2]?.id !== nova.id) falhas.push("a coluna nova nao entrou logo antes da ultima");
    // Posicao sem buraco e sem empate: duas colunas no mesmo lugar sairiam
    // em ordem que o Postgres escolhe, e o quadro mudaria de forma sozinho.
    if (comNova.some((e, i) => e.posicao !== i)) falhas.push("as posicoes das colunas sairam com buraco ou empate");

    // Nome repetido: duas colunas que ninguem distingue ao mover um lote.
    const repetida = await criarEtapa({ rotulo: "enfesto (PORTAO)", cor: "ameixa" });
    if (repetida.ok) {
      falhas.push("criarEtapa aceitou nome repetido (so a caixa alta mudou)");
      await prisma.etapaProducao.delete({ where: { id: repetida.id } });
    }

    // Renomear nao pode encostar em lote nenhum: a OP guarda o id.
    const lote = await criarOrdem({ ...base, etapa: nova.id });
    if (!lote.ok) falhas.push(`criarOrdem recusou a coluna recem-criada: ${lote.erros.join("; ")}`);
    else {
      const renomeada = await renomearEtapa(nova.id, "Enfesto e risco (portao)");
      if (!renomeada.ok) falhas.push(`renomearEtapa recusou nome valido: ${renomeada.erros.join("; ")}`);
      const depois = await prisma.ordemProducao.findUniqueOrThrow({ where: { numero: lote.numero } });
      if (depois.etapa !== nova.id) falhas.push("renomear a coluna mexeu na etapa do lote: a OP guarda o id, nao o rotulo");
      // O historico guarda o rotulo do dia do movimento. Reescrito para casar
      // com o nome de hoje, deixaria de ser historico.
      const h = await historicoDaOrdem(lote.numero);
      if (h.at(-1)?.para !== "Enfesto (portao)") {
        falhas.push(`renomear reescreveu o historico: o evento de criacao diz "${h.at(-1)?.para}"`);
      }
      if ((await renomearEtapa(nova.id, "   ")).ok) falhas.push("renomearEtapa aceitou nome em branco");
      if ((await renomearEtapa(nova.id, fim.rotulo)).ok) falhas.push("renomearEtapa aceitou o nome de outra coluna");

      // Apagar move os lotes e deixa rastro: lote que troca de coluna sem
      // evento e lote que alguem procura na coluna errada amanha.
      const antesDoApagar = (await historicoDaOrdem(lote.numero)).length;
      const apagada = await apagarEtapa(nova.id, fim.id);
      if (!apagada.ok) falhas.push(`apagarEtapa recusou um caso valido: ${apagada.erros.join("; ")}`);
      else if (apagada.movidos !== 1) falhas.push(`apagarEtapa disse ter movido ${apagada.movidos} lote(s), e era 1`);
      const mudado = await prisma.ordemProducao.findUniqueOrThrow({ where: { numero: lote.numero } });
      if (mudado.etapa !== fim.id) falhas.push("apagar a coluna deixou o lote apontando para coluna que nao existe");
      if ((await historicoDaOrdem(lote.numero)).length !== antesDoApagar + 1) {
        falhas.push("apagar a coluna moveu o lote sem gravar evento: o historico perde o pulo");
      }
      if ((await listarEtapas()).some((e) => e.id === nova.id)) falhas.push("apagarEtapa nao apagou a coluna");
      await prisma.ordemProducao.delete({ where: { numero: lote.numero } });
    }
    await prisma.etapaProducao.deleteMany({ where: { id: nova.id } });
  }

  // A ultima coluna nao se apaga: sem ela, a anterior herdaria em silencio o
  // papel de encerrar o lote.
  if ((await apagarEtapa(fim.id, originais[0].id)).ok) {
    falhas.push("apagarEtapa apagou a coluna que encerra o lote");
    // Repoe o que a falha derrubou. Este portao mexe no quadro de verdade, e
    // coluna estrutural apagada por uma regressao deixaria a casa sem fim de
    // fluxo depois de um `npm run check` que so devia acusar o problema.
    await prisma.etapaProducao.create({ data: fim });
  }
  if ((await apagarEtapa(originais[0].id, originais[0].id)).ok) {
    falhas.push("apagarEtapa aceitou mandar os lotes para a propria coluna apagada");
  }
  if ((await apagarEtapa("coluna-que-nao-existe", fim.id)).ok) falhas.push("apagarEtapa aceitou coluna inventada");
  if ((await apagarEtapa(originais[0].id, "coluna-que-nao-existe")).ok) {
    falhas.push("apagarEtapa aceitou destino inventado");
  }
  if ((await listarEtapas()).length !== originais.length) {
    falhas.push("o portao deixou coluna de teste no banco");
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
    `ordens: colunas vindas do banco com ${CORES_ETAPA.length} cores compiladas e atrasado fora delas, coluna nova entra antes da que encerra o lote e essa nao se apaga, renomear nao toca em lote nem reescreve historico, apagar move os lotes com evento, numero OP comecando na 2055 com buraco reaproveitado e pool cheio recusado, tempo na coluna derivado da data gravada, atraso so em lote em producao, schema recusa ${recusadas} invalidas e referencia inventada, mover grava etapa/data/evento na mesma transacao e o historico nao se apaga — conferido contra o banco.`,
  );
  process.exit(0);
}

main().catch((erro) => {
  console.error("ordens: erro inesperado", erro);
  process.exit(1);
});
