// As OPs no banco. Mesma fronteira de pasta-db: a validacao e a gravacao
// moram aqui, onde o portao consegue chamar direto, sem passar pelo Next.
import { prisma } from "@/lib/db";
import {
  EtapaSchema,
  OrdemSchema,
  RotuloEtapaSchema,
  ehEtapa,
  formatarNumero,
  nomeDaEtapa,
  proximaSequencia,
  SEQUENCIA_MAXIMA_OP,
  type EtapaOrdem,
} from "@/lib/ordens";

export type ResumoOrdem = {
  readonly numero: string;
  readonly referencia: string | null;
  readonly etapa: string;
  readonly dificuldade: string;
  readonly pecas: number;
  readonly oficina: string;
  readonly descricao: string;
  readonly entregaEm: Date | null;
  readonly entrouNaEtapaEm: Date;
  readonly atualizadaEm: Date;
  // Da ficha apontada, quando ha uma: e o que o card mostra sem copiar dado
  // nenhum para dentro da OP.
  readonly peca: string | null;
  readonly marca: string | null;
  readonly grade: readonly string[];
};

// Teto de colunas. Era 8, com a desculpa de que o quadro nao devia rolar na
// horizontal; o fluxo real da casa tem 16 etapas, entao a desculpa caiu e o
// quadro rola mesmo. O teto fica so para o quadro nao virar fita: 24 da
// folga sobre as 16 que nascem com o sistema sem abrir a porteira.
const LIMITE_ETAPAS = 24;

// marca mora na pasta, nao na ficha: e a pasta que e a colecao de uma marca.
const DA_FICHA = { select: { descricao: true, grade: true, pasta: { select: { marca: true } } } } as const;

/** Entrega mais proxima primeiro: dentro da coluna, o que aperta fica em cima. */
export async function listarOrdens(): Promise<ResumoOrdem[]> {
  const ordens = await prisma.ordemProducao.findMany({
    orderBy: [{ entregaEm: { sort: "asc", nulls: "last" } }, { numero: "asc" }],
    include: { ficha: DA_FICHA },
  });
  return ordens.map((o) => ({
    numero: o.numero,
    referencia: o.referencia,
    etapa: o.etapa,
    dificuldade: o.dificuldade,
    pecas: o.pecas,
    oficina: o.oficina,
    descricao: o.descricao,
    entregaEm: o.entregaEm,
    entrouNaEtapaEm: o.entrouNaEtapaEm,
    atualizadaEm: o.atualizadaEm,
    peca: o.ficha?.descricao ?? null,
    marca: o.ficha?.pasta.marca ?? null,
    grade: o.ficha?.grade ?? [],
  }));
}

/**
 * As colunas do quadro, na ordem do fluxo. Uma leitura so, partilhada pela
 * pagina inteira: a cor do cabecalho, o rotulo do card e o menu de mover sao
 * a mesma lista, senao voltam a divergir.
 */
export async function listarEtapas(): Promise<EtapaOrdem[]> {
  const etapas = await prisma.etapaProducao.findMany({ orderBy: [{ posicao: "asc" }, { rotulo: "asc" }] });
  return etapas.map((e) => ({ id: e.id, rotulo: e.rotulo, cor: e.cor, posicao: e.posicao }));
}

/**
 * Cria a coluna sempre antes da ultima: a ultima e a que encerra o lote, e
 * uma coluna depois dela faria o que ja saiu da fabrica voltar a poder
 * atrasar. Renumera o quadro inteiro na mesma transacao — sao poucas linhas,
 * e posicao com buraco acaba em duas colunas disputando o mesmo lugar.
 */
export async function criarEtapa(entrada: unknown): Promise<{ ok: true; id: string } | { ok: false; erros: string[] }> {
  const r = EtapaSchema.safeParse(entrada);
  if (!r.success) return { ok: false, erros: r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) };

  const etapas = await listarEtapas();
  if (etapas.some((e) => e.rotulo.toLocaleLowerCase("pt-BR") === r.data.rotulo.toLocaleLowerCase("pt-BR"))) {
    return { ok: false, erros: [`Já existe uma coluna chamada "${r.data.rotulo}".`] };
  }
  if (etapas.length >= LIMITE_ETAPAS) {
    return { ok: false, erros: [`O quadro comporta ${LIMITE_ETAPAS} colunas, e já tem ${etapas.length}.`] };
  }

  const posicao = Math.max(etapas.length - 1, 0);
  const antes = etapas.slice(0, posicao);
  const depois = etapas.slice(posicao);
  try {
    const criada = await prisma.$transaction(async (tx) => {
      const nova = await tx.etapaProducao.create({ data: { rotulo: r.data.rotulo, cor: r.data.cor, posicao } });
      for (const [i, e] of [...antes, nova, ...depois].entries()) {
        if (e.posicao !== i) await tx.etapaProducao.update({ where: { id: e.id }, data: { posicao: i } });
      }
      return nova;
    });
    return { ok: true, id: criada.id };
  } catch (erro) {
    if (typeof erro === "object" && erro !== null && "code" in erro && erro.code === "P2002") {
      return { ok: false, erros: [`Já existe uma coluna chamada "${r.data.rotulo}".`] };
    }
    throw erro;
  }
}

/**
 * Renomeia a coluna. Nao toca em lote nenhum de proposito: a OP guarda o id,
 * e o historico ja escrito guarda o rotulo do dia do movimento — reescrever
 * o passado para casar com o nome de hoje seria editar log.
 */
export async function renomearEtapa(id: unknown, rotulo: unknown): Promise<{ ok: true } | { ok: false; erros: string[] }> {
  if (typeof id !== "string" || id === "") return { ok: false, erros: ["Coluna não informada."] };
  const r = RotuloEtapaSchema.safeParse(rotulo);
  if (!r.success) return { ok: false, erros: ["O nome da coluna não pode ficar em branco."] };

  const etapas = await listarEtapas();
  if (!etapas.some((e) => e.id === id)) return { ok: false, erros: ["Esta coluna não existe mais."] };
  if (etapas.some((e) => e.id !== id && e.rotulo.toLocaleLowerCase("pt-BR") === r.data.toLocaleLowerCase("pt-BR"))) {
    return { ok: false, erros: [`Já existe uma coluna chamada "${r.data}".`] };
  }

  try {
    await prisma.etapaProducao.update({ where: { id }, data: { rotulo: r.data } });
    return { ok: true };
  } catch (erro) {
    if (typeof erro === "object" && erro !== null && "code" in erro && erro.code === "P2002") {
      return { ok: false, erros: [`Já existe uma coluna chamada "${r.data}".`] };
    }
    throw erro;
  }
}

/**
 * Apaga a coluna e leva os lotes dela para `destino`, cada um com o seu
 * evento no historico: lote que muda de coluna sem deixar rastro e lote que
 * alguem vai procurar na coluna errada amanha.
 *
 * Tudo numa transacao — apagada a coluna com os lotes ainda apontando para
 * ela, o quadro perderia os cards de vista sem nada na tela dizendo por que.
 */
export async function apagarEtapa(
  id: unknown,
  destino: unknown,
  usuarioId: string | null = null,
): Promise<{ ok: true; movidos: number } | { ok: false; erros: string[] }> {
  const etapas = await listarEtapas();
  if (typeof id !== "string" || !ehEtapa(etapas, id)) return { ok: false, erros: ["Esta coluna não existe mais."] };
  if (typeof destino !== "string" || !ehEtapa(etapas, destino)) {
    return { ok: false, erros: ["Escolha para qual coluna vão os lotes."] };
  }
  if (id === destino) return { ok: false, erros: ["Os lotes precisam ir para outra coluna."] };
  // A ultima coluna e a que encerra o lote. Apagada, a coluna anterior
  // herdaria esse papel em silencio e tudo que estava nela deixaria de poder
  // atrasar — mudanca que ninguem pediu e que nao aparece na tela. Renomear
  // resolve o caso real, que e o nome estar errado.
  if (etapas[etapas.length - 1]?.id === id) {
    return { ok: false, erros: ["A última coluna encerra o lote e não se apaga. Renomeie-a, ou apague outra."] };
  }
  if (etapas.length <= 2) {
    return { ok: false, erros: ["O quadro precisa de pelo menos duas colunas: uma de trabalho e a que encerra."] };
  }

  const nome = nomeDaEtapa(etapas, id);
  const nomeDestino = nomeDaEtapa(etapas, destino);
  const lotes = await prisma.ordemProducao.findMany({ where: { etapa: id }, select: { numero: true } });

  const restantes = etapas.filter((e) => e.id !== id);
  await prisma.$transaction(async (tx) => {
    if (lotes.length > 0) {
      await tx.ordemProducao.updateMany({
        where: { etapa: id },
        data: { etapa: destino, entrouNaEtapaEm: new Date() },
      });
      await tx.eventoOrdem.createMany({
        data: lotes.map((l) => ({
          numero: l.numero,
          usuarioId,
          tipo: "moveu",
          campo: "etapa",
          de: nome,
          para: nomeDestino,
        })),
      });
    }
    await tx.etapaProducao.delete({ where: { id } });
    for (const [i, e] of restantes.entries()) {
      if (e.posicao !== i) await tx.etapaProducao.update({ where: { id: e.id }, data: { posicao: i } });
    }
  });
  return { ok: true, movidos: lotes.length };
}

/** As referencias que podem virar OP, para o campo de escolha. */
export async function referenciasParaOrdem(): Promise<{ referencia: string; descricao: string; marca: string }[]> {
  const fichas = await prisma.ficha.findMany({
    orderBy: { referencia: "asc" },
    select: { referencia: true, descricao: true, pasta: { select: { marca: true } } },
  });
  return fichas.map((f) => ({ referencia: f.referencia, descricao: f.descricao, marca: f.pasta.marca }));
}

export async function proximoNumero(): Promise<string> {
  const usados = await prisma.ordemProducao.findMany({ select: { numero: true } });
  return formatarNumero(proximaSequencia(usados.map((o) => o.numero)));
}

export async function criarOrdem(
  entrada: unknown,
  usuarioId: string | null = null,
): Promise<{ ok: true; numero: string } | { ok: false; erros: string[] }> {
  // Server Action e endpoint publico: nada aqui confia no cliente.
  const r = OrdemSchema.safeParse(entrada);
  if (!r.success) return { ok: false, erros: r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) };

  if (r.data.referencia !== null) {
    const ficha = await prisma.ficha.findUnique({ where: { referencia: r.data.referencia } });
    if (ficha === null) return { ok: false, erros: [`A referência ${r.data.referencia} não existe.`] };
  }

  // A coluna existe? O zod so conferiu a forma do id. Server Action e
  // endpoint publico: o id pode vir de uma coluna apagada ha um segundo.
  const etapas = await listarEtapas();
  if (!ehEtapa(etapas, r.data.etapa)) return { ok: false, erros: ["Esta coluna não existe no quadro."] };

  // O numero sai aqui e nao na tela: duas pessoas criando ao mesmo tempo
  // veriam a mesma sugestao, e a chave primaria recusaria a segunda.
  const numero = await proximoNumero();
  if (numero === formatarNumero(0)) {
    return { ok: false, erros: [`As ${SEQUENCIA_MAXIMA_OP} ordens do sistema estão todas em uso.`] };
  }

  try {
    // A ordem e o primeiro evento nascem juntos: historico que comeca no
    // segundo movimento nao diz de onde o lote veio.
    const [o] = await prisma.$transaction([
      prisma.ordemProducao.create({ data: { ...r.data, numero } }),
      prisma.eventoOrdem.create({
        data: { numero, usuarioId, tipo: "criou", campo: "etapa", para: nomeDaEtapa(etapas, r.data.etapa) },
      }),
    ]);
    return { ok: true, numero: o.numero };
  } catch (erro) {
    // P2002: outra pessoa levou este numero entre a conta e o insert.
    if (typeof erro === "object" && erro !== null && "code" in erro && erro.code === "P2002") {
      return { ok: false, erros: ["Outra ordem acabou de levar este número. Tente de novo."] };
    }
    throw erro;
  }
}

export type EventoNaTela = {
  readonly id: string;
  readonly quando: Date;
  readonly tipo: string;
  readonly campo: string;
  readonly de: string;
  readonly para: string;
  readonly quem: string | null;
};

/**
 * Move o lote de etapa.
 *
 * A etapa, a data de entrada e o evento mudam na mesma transacao: gravados
 * em passos separados, uma falha no meio deixaria o card numa coluna e o
 * historico dizendo outra — e o historico e o que a casa usa para achar onde
 * o lote parou.
 */
export async function moverOrdem(
  numero: unknown,
  destino: unknown,
  usuarioId: string | null = null,
): Promise<{ ok: true } | { ok: false; erros: string[] }> {
  if (typeof numero !== "string" || numero === "") return { ok: false, erros: ["Ordem não informada."] };
  const etapas = await listarEtapas();
  if (!ehEtapa(etapas, destino)) return { ok: false, erros: ["Esta etapa não existe no quadro."] };

  const ordem = await prisma.ordemProducao.findUnique({ where: { numero } });
  if (ordem === null) return { ok: false, erros: ["Esta ordem não existe mais."] };
  // Soltar o card na coluna onde ele ja estava nao e movimentacao: gravar
  // isso encheria o historico de linhas que nao contam nada.
  if (ordem.etapa === destino) return { ok: true };

  await prisma.$transaction([
    prisma.ordemProducao.update({
      where: { numero },
      data: { etapa: destino, entrouNaEtapaEm: new Date() },
    }),
    prisma.eventoOrdem.create({
      data: {
        numero,
        usuarioId,
        tipo: "moveu",
        campo: "etapa",
        de: nomeDaEtapa(etapas, ordem.etapa),
        para: nomeDaEtapa(etapas, destino),
      },
    }),
  ]);
  return { ok: true };
}

/** O historico de uma OP, do mais novo para o mais velho. */
export async function historicoDaOrdem(numero: string): Promise<EventoNaTela[]> {
  const eventos = await prisma.eventoOrdem.findMany({
    where: { numero },
    orderBy: { quando: "desc" },
    include: { usuario: { select: { nome: true, sobrenome: true } } },
  });
  return eventos.map((e) => ({
    id: e.id,
    quando: e.quando,
    tipo: e.tipo,
    campo: e.campo,
    de: e.de,
    para: e.para,
    quem: e.usuario === null ? null : `${e.usuario.nome} ${e.usuario.sobrenome}`.trim(),
  }));
}
