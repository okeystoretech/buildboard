// As OPs no banco. Mesma fronteira de pasta-db: a validacao e a gravacao
// moram aqui, onde o portao consegue chamar direto, sem passar pelo Next.
import type { Prisma } from "@/generated/prisma/client";
import { conteudoSemCroqui, limparConteudo, primeiraLinhaDoConteudo, textoDoConteudo, type Conteudo } from "@/lib/conteudo";
import { CAMINHO_CROQUI } from "@/lib/croqui-caminho";
import { prisma } from "@/lib/db";
import { MarcacaoSchema, type Marcacao } from "@/lib/ficha";

type Transacao = Prisma.TransactionClient;
import {
  COLUNAS_DO_QUADRO_NOVO,
  NOME_DO_QUADRO_PADRAO,
  ComentarioSchema,
  EdicaoOrdemSchema,
  EtapaSchema,
  NomeQuadroSchema,
  NomeTagSchema,
  OrdemSchema,
  TagSchema,
  diaDaEntrega,
  ehEtapa,
  formatarNumero,
  nomeDaEtapa,
  proximaSequencia,
  SEQUENCIA_MAXIMA_OP,
  MAXIMO_ANEXOS,
  MAXIMO_SUBTAREFAS,
  SubtarefaSchema,
  type AnexoNaTela,
  type SubtarefaNaTela,
  type EtapaOrdem,
  type QuadroNaTela,
  type ComentarioNaTela,
  type TagNaTela,
} from "@/lib/ordens";

/** O codigo do erro do Prisma: P2002 e chave unica, P2003 e chave estrangeira. */
const codigoPrisma = (erro: unknown) =>
  typeof erro === "object" && erro !== null && "code" in erro ? erro.code : undefined;

export type ResumoOrdem = {
  readonly numero: string;
  readonly referencia: string | null;
  readonly etapa: string;
  readonly pecas: number;
  readonly oficina: string;
  // So a primeira linha da descricao, nao o documento: o card mostra uma
  // linha e o quadro desce com todas as ordens de uma vez. O documento
  // inteiro e de conteudoDaOrdem, buscado quando o card abre.
  readonly primeiraLinha: string;
  readonly entregaEm: Date | null;
  readonly entrouNaEtapaEm: Date;
  readonly criadaEm: Date;
  readonly atualizadaEm: Date;
  // Da ficha apontada, quando ha uma: e o que o card mostra sem copiar dado
  // nenhum para dentro da OP.
  readonly peca: string | null;
  readonly marca: string | null;
  readonly grade: readonly string[];
  // O croqui da ficha apontada, para a miniatura do card: caminho, nunca
  // imagem, como em toda a casa. Nulo quando o lote nao tem ficha ou a ficha
  // ainda nao tem desenho — e ai o card simplesmente nao mostra miniatura.
  readonly croquiUrl: string | null;
  readonly croquiAlt: string | null;
  // As costas e as notas dos dois lados, para a Descricao do card aberto mostrar
  // o croqui completo. A miniatura segue so a Frente.
  readonly croquiCostasUrl: string | null;
  readonly croquiCostasAlt: string | null;
  readonly marcacoes: readonly Marcacao[];
  readonly marcacoesCostas: readonly Marcacao[];
  // As etiquetas do lote, na ordem do nome: o card desenha e o dialogo marca.
  readonly tags: readonly TagNaTela[];
  // Quantos recados, nao os recados: mesma razao da primeiraLinha — o card
  // mostra um numero, e o texto e de comentariosDaOrdem, no card aberto.
  readonly recados: number;
  // Idem para as imagens presas ao lote.
  readonly anexos: number;
  // Quantas subtarefas o lote tem e quantas estao feitas: o "2/5" do card.
  readonly subtarefas: { readonly feitas: number; readonly total: number };
};

// Teto de colunas. Era 8, com a desculpa de que o quadro nao devia rolar na
// horizontal; o fluxo real da casa tem 16 etapas, entao a desculpa caiu e o
// quadro rola mesmo. O teto fica so para o quadro nao virar fita: 24 da
// folga sobre as 16 que nascem com o sistema sem abrir a porteira.
const LIMITE_ETAPAS = 24;

// Teto de tags do sistema inteiro. A lista aparece por extenso no dialogo do
// card, para marcar e desmarcar: passando de algumas dezenas ela deixa de ser
// escolha e vira busca, que e outra tela.
const LIMITE_TAGS = 40;

// Teto de quadros. O seletor os mostra por extenso, como as tags: passando de
// algumas dezenas ele deixa de ser escolha e vira busca, que e outra tela.
const LIMITE_QUADROS = 20;

// marca mora na pasta, nao na ficha: e a pasta que e a colecao de uma marca.
// O Prisma quer assinatura de indice numa coluna Json; o nosso documento e
// tipado de proposito, com os nos que conteudo.ts aceita. A conversao e so
// para o cliente aceitar o valor — o que vai gravado ja saiu da limpeza.
const comoJson = (c: Conteudo) => c as unknown as Prisma.InputJsonObject;

const DA_FICHA = {
  select: {
    descricao: true,
    grade: true,
    croquiUrl: true,
    croquiAlt: true,
    croquiCostasUrl: true,
    croquiCostasAlt: true,
    marcacoes: true,
    marcacoesCostas: true,
    pasta: { select: { marca: true } },
  },
} as const;

/**
 * Entrega mais proxima primeiro: dentro da coluna, o que aperta fica em cima.
 *
 * Por quadro, e pelas colunas dele: a OP nao guarda o quadro — ela guarda a
 * coluna, e a coluna e que pertence ao quadro. Guardado nas duas pontas, um
 * lote poderia dizer quadro A com coluna do quadro B.
 */
/**
 * Quantos lotes estao atrasados na casa inteira, todos os quadros juntos.
 *
 * A mesma regra de `atrasada` (ordens.ts), escrita como consulta: entrega
 * vencida e coluna que nao encerra o lote. Sem data nao atrasa — o `lt` do
 * banco ja deixa o nulo de fora. Contada no banco, e nao somando
 * `listarOrdens` de cada quadro: e o selo da barra lateral, e roda a cada
 * pagina que a pessoa abre.
 */
export function contarAtrasadas(agora: Date): Promise<number> {
  return prisma.ordemProducao.count({ where: { entregaEm: { lt: agora }, coluna: { encerra: false } } });
}

export async function listarOrdens(quadroId: string): Promise<ResumoOrdem[]> {
  const colunas = await prisma.etapaProducao.findMany({ where: { quadroId }, select: { id: true } });
  const ordens = await prisma.ordemProducao.findMany({
    where: { etapa: { in: colunas.map((c) => c.id) } },
    orderBy: [{ entregaEm: { sort: "asc", nulls: "last" } }, { numero: "asc" }],
    include: {
      ficha: DA_FICHA,
      tags: { include: { tag: true }, orderBy: { tag: { nome: "asc" } } },
      subtarefas: { select: { feita: true } },
      _count: { select: { comentarios: true, anexos: true } },
    },
  });
  return ordens.map((o) => ({
    numero: o.numero,
    referencia: o.referencia,
    etapa: o.etapa,
    pecas: o.pecas,
    oficina: o.oficina,
    primeiraLinha: primeiraLinhaDoConteudo(o.conteudo),
    entregaEm: o.entregaEm,
    entrouNaEtapaEm: o.entrouNaEtapaEm,
    criadaEm: o.criadaEm,
    atualizadaEm: o.atualizadaEm,
    peca: o.ficha?.descricao ?? null,
    marca: o.ficha?.pasta.marca ?? null,
    grade: o.ficha?.grade ?? [],
    croquiUrl: o.ficha?.croquiUrl ?? null,
    croquiAlt: o.ficha?.croquiAlt ?? null,
    croquiCostasUrl: o.ficha?.croquiCostasUrl ?? null,
    croquiCostasAlt: o.ficha?.croquiCostasAlt ?? null,
    // JSONB sem tipo em runtime: marcacao corrompida perde a anotacao, nao o card.
    marcacoes: MarcacaoSchema.array().safeParse(o.ficha?.marcacoes ?? []).data ?? [],
    marcacoesCostas: MarcacaoSchema.array().safeParse(o.ficha?.marcacoesCostas ?? []).data ?? [],
    tags: o.tags.map((t) => ({ id: t.tag.id, nome: t.tag.nome, cor: t.tag.cor })),
    recados: o._count.comentarios,
    anexos: o._count.anexos,
    subtarefas: { feitas: o.subtarefas.filter((s) => s.feita).length, total: o.subtarefas.length },
  }));
}

/**
 * O quadro com que um banco sem quadro nenhum nasce.
 *
 * A migracao `20261214210000_quadros` semeia "Produção" com um INSERT, e por
 * um tempo isso bastou. Semente nao e garantia: um TRUNCATE apaga a linha e a
 * migracao nao roda de novo, porque `_prisma_migrations` continua dizendo que
 * ela ja passou. Producao ficou assim em 21/12/2026 — e sem quadro `/ordens`
 * cai no "Nenhum quadro", que nao oferece criar um. Sem saida pela tela.
 *
 * Daí a garantia ter saido da migracao, que roda uma vez, para ca, que roda a
 * cada leitura: a mesma forma de `garantirSetoresPadrao` no Kanban de
 * estoque, que ja nascia assim e por isso atravessou o TRUNCATE inteira.
 *
 * Nao toca em banco que ja tem quadro: o nome e as colunas passam a ser da
 * casa no instante em que alguem os renomeia pela tela.
 */
export async function garantirQuadroPadrao(tx: Transacao | typeof prisma = prisma): Promise<void> {
  if ((await tx.quadro.count()) > 0) return;
  try {
    await tx.quadro.create({
      data: { nome: NOME_DO_QUADRO_PADRAO, etapas: { create: await colunasDoQuadroNovo(tx) } },
    });
  } catch (erro) {
    // Duas abas abrindo o banco vazio juntas: a outra criou primeiro (nome ou
    // porta repetidos), e o quadro que se queria ja existe. Dentro de transacao
    // nao: la o Postgres ja abortou tudo, e engolir o erro esconderia isso.
    if (codigoPrisma(erro) === "P2002" && tx === prisma) return;
    throw erro;
  }
}

/**
 * As colunas de partida de um quadro que vai nascer.
 *
 * A primeira ja vem como porta de entrada quando o sistema nao tem nenhuma:
 * sem porta a ficha nova e gravada sem lote e some do quadro, e era isso que
 * obrigava, depois de zerar o banco, a marcar a coluna a mao. Havendo porta
 * noutro quadro, ela fica onde esta — a marca e uma so no sistema inteiro.
 *
 * Dois quadros criados no mesmo instante num sistema sem porta contam zero os
 * dois; o indice `uma_porta_de_entrada` recusa o segundo, e `criarQuadro` o
 * refaz ja sem a marca.
 */
export async function colunasDoQuadroNovo(tx: Transacao | typeof prisma = prisma) {
  const semPorta = (await tx.etapaProducao.count({ where: { recebeFicha: true } })) === 0;
  return COLUNAS_DO_QUADRO_NOVO.map((c, i) => ({
    rotulo: c.rotulo,
    cor: c.cor,
    posicao: i,
    encerra: c.encerra,
    recebeFicha: semPorta && i === 0,
  }));
}

/** Os quadros do sistema, em ordem de nome: a lista do seletor. */
export async function listarQuadros(): Promise<QuadroNaTela[]> {
  const quadros = await prisma.quadro.findMany({ orderBy: { nome: "asc" } });
  return quadros.map((q) => ({ id: q.id, nome: q.nome }));
}

/**
 * O quadro que a pagina abre quando o endereco nao diz qual.
 *
 * O mais antigo, e nao o primeiro da lista por nome: o da casa estava aqui
 * antes de existir seletor, e um quadro novo chamado "Acabamento" nao pode
 * passar a ser o que todo mundo ve ao clicar em "Quadro de Produção".
 */
export async function quadroPadrao(): Promise<QuadroNaTela | null> {
  const q = await prisma.quadro.findFirst({ orderBy: { criadoEm: "asc" } });
  return q === null ? null : { id: q.id, nome: q.nome };
}

/**
 * Cria um quadro com as colunas de partida.
 *
 * As colunas nascem junto, na mesma transacao: um quadro sem coluna nao
 * aceita OP nenhuma e nao tem fim de fluxo, entao ele so existe inteiro ou
 * nao existe.
 */
export async function criarQuadro(nome: unknown): Promise<{ ok: true; id: string } | { ok: false; erros: string[] }> {
  const r = NomeQuadroSchema.safeParse(nome);
  if (!r.success) return { ok: false, erros: ["O nome do quadro não pode ficar em branco."] };

  // Pela caixa tambem: "Produção" e "PRODUÇÃO" seriam dois quadros que
  // ninguem distingue no seletor.
  const quadros = await listarQuadros();
  if (quadros.some((q) => q.nome.toLocaleLowerCase("pt-BR") === r.data.toLocaleLowerCase("pt-BR"))) {
    return { ok: false, erros: [`Já existe um quadro chamado "${r.data}".`] };
  }
  if (quadros.length >= LIMITE_QUADROS) {
    return { ok: false, erros: [`O sistema comporta ${LIMITE_QUADROS} quadros, e já tem ${quadros.length}.`] };
  }

  // Duas voltas no maximo: a primeira pode perder a porta de entrada para um
  // quadro criado no mesmo instante, e a segunda ja nasce sem ela.
  for (let volta = 0; ; volta++) {
    try {
      const criado = await prisma.quadro.create({
        data: { nome: r.data, etapas: { create: await colunasDoQuadroNovo() } },
      });
      return { ok: true, id: criado.id };
    } catch (erro) {
      if (codigoPrisma(erro) !== "P2002") throw erro;
      // P2002 e o nome levado por outra pessoa entre a leitura e o insert, ou
      // a porta levada por outro quadro. So o nome volta como recusa.
      if (volta > 0 || (await prisma.quadro.count({ where: { nome: r.data } })) > 0) {
        return { ok: false, erros: [`Já existe um quadro chamado "${r.data}".`] };
      }
    }
  }
}

/**
 * Renomeia o quadro, pelo mesmo schema com que ele nasce.
 *
 * Nao toca em coluna nem em lote: o lote guarda o id da coluna, e a coluna
 * guarda o id do quadro — o nome e so o que a tela le.
 */
export async function renomearQuadro(id: unknown, nome: unknown): Promise<{ ok: true } | { ok: false; erros: string[] }> {
  if (typeof id !== "string" || id === "") return { ok: false, erros: ["Quadro não informado."] };
  const r = NomeQuadroSchema.safeParse(nome);
  if (!r.success) return { ok: false, erros: ["O nome do quadro não pode ficar em branco."] };

  const quadros = await listarQuadros();
  if (!quadros.some((q) => q.id === id)) return { ok: false, erros: ["Este quadro não existe mais."] };
  // `q.id !== id`: sem isto, regravar o proprio nome diria que ele ja existe.
  if (quadros.some((q) => q.id !== id && q.nome.toLocaleLowerCase("pt-BR") === r.data.toLocaleLowerCase("pt-BR"))) {
    return { ok: false, erros: [`Já existe um quadro chamado "${r.data}".`] };
  }

  try {
    await prisma.quadro.update({ where: { id }, data: { nome: r.data } });
    return { ok: true };
  } catch (erro) {
    if (typeof erro === "object" && erro !== null && "code" in erro && erro.code === "P2002") {
      return { ok: false, erros: [`Já existe um quadro chamado "${r.data}".`] };
    }
    throw erro;
  }
}

/**
 * Apaga o quadro e as colunas vazias dele.
 *
 * Quatro recusas, todas antes de apagar qualquer coisa:
 *  - quadro com lote dentro nao se apaga, como pasta com ficha. O lote e
 *    trabalho da fabrica, e apagar o quadro o levaria junto sem aviso;
 *  - o ultimo quadro nao se apaga: sem nenhum, a pagina de ordens nao tem o
 *    que desenhar e nao ha por onde criar o proximo;
 *  - o quadro que tem a coluna de entrada nao se apaga: a ficha seguinte
 *    nasceria sem lote e ninguem veria por que. Mova a marca primeiro.
 */
export async function apagarQuadro(id: unknown): Promise<{ ok: true } | { ok: false; erros: string[] }> {
  if (typeof id !== "string" || id === "") return { ok: false, erros: ["Quadro não informado."] };

  const quadro = await prisma.quadro.findUnique({
    where: { id },
    select: { nome: true, etapas: { select: { id: true, recebeFicha: true } } },
  });
  if (quadro === null) return { ok: false, erros: ["Este quadro não existe mais."] };

  if ((await prisma.quadro.count()) <= 1) {
    return { ok: false, erros: ["Este é o único quadro do sistema, e sem nenhum não há onde acompanhar lote."] };
  }
  if (quadro.etapas.some((e) => e.recebeFicha)) {
    return {
      ok: false,
      erros: ["A coluna por onde a ficha nova entra está neste quadro. Ligue a marca noutra coluna antes de apagá-lo."],
    };
  }
  const lotes = await prisma.ordemProducao.count({ where: { etapa: { in: quadro.etapas.map((e) => e.id) } } });
  if (lotes > 0) {
    return { ok: false, erros: [`"${quadro.nome}" tem ${lotes} lote(s) dentro. Mova-os para outro quadro antes de apagá-lo.`] };
  }

  // As colunas saem antes do quadro, na mesma transacao: a chave e Restrict,
  // e apagar so o quadro morreria no banco em vez de avisar na tela.
  try {
    await prisma.$transaction([
      prisma.etapaProducao.deleteMany({ where: { quadroId: id } }),
      prisma.quadro.delete({ where: { id } }),
    ]);
  } catch (erro) {
    // P2003: um lote entrou numa coluna deste quadro depois da contagem acima.
    if (codigoPrisma(erro) === "P2003") {
      return { ok: false, erros: [`Um lote acabou de entrar em "${quadro.nome}". Mova-o para outro quadro antes de apagá-lo.`] };
    }
    throw erro;
  }
  return { ok: true };
}

/**
 * De que quadro e esta coluna.
 *
 * As tres funcoes que mexem em coluna ja recebem o id dela, e o quadro sai
 * dai: pedir o quadro junto seria um segundo parametro que o cliente poderia
 * mandar discordando do primeiro.
 *
 * Exportada tambem para o aviso ao vivo: quem grava avisa so as abas que
 * estao vendo o quadro que mudou. `null` quando a coluna ja nao existe — e
 * ai quem chama avisa todo mundo, que e o lado seguro: aba a mais recarrega
 * e custa uma consulta, aba a menos fica com o quadro velho sem saber.
 */
export async function quadroDaEtapa(id: string): Promise<string | null> {
  const e = await prisma.etapaProducao.findUnique({ where: { id }, select: { quadroId: true } });
  return e?.quadroId ?? null;
}

/**
 * As colunas de um quadro qualquer, para o seletor do card: ele alcanca os
 * outros quadros, e so o atual desce junto com a pagina.
 */
export async function colunasDoQuadro(quadroId: unknown): Promise<EtapaOrdem[]> {
  if (typeof quadroId !== "string" || quadroId === "") return [];
  return listarEtapas(quadroId);
}

/**
 * As colunas do quadro, na ordem do fluxo. Uma leitura so, partilhada pela
 * pagina inteira: a cor do cabecalho, o rotulo do card e o menu de mover sao
 * a mesma lista, senao voltam a divergir.
 */
export async function listarEtapas(quadroId: string): Promise<EtapaOrdem[]> {
  const etapas = await prisma.etapaProducao.findMany({
    where: { quadroId },
    orderBy: [{ posicao: "asc" }, { rotulo: "asc" }],
  });
  return etapas.map((e) => ({
    id: e.id,
    rotulo: e.rotulo,
    cor: e.cor,
    posicao: e.posicao,
    recebeFicha: e.recebeFicha,
    encerra: e.encerra,
  }));
}

/**
 * Cria a coluna no fim do fluxo. Entrava antes da ultima, e tinha de entrar
 * enquanto a ultima era quem encerrava o lote; hoje quem encerra e a coluna
 * marcada, entao nascer no fim nao tira o fim de ninguem.
 *
 * Renumera o quadro inteiro na mesma transacao — sao poucas linhas, e posicao
 * com buraco acaba em duas colunas disputando o mesmo lugar.
 */
export async function criarEtapa(
  quadroId: unknown,
  entrada: unknown,
): Promise<{ ok: true; id: string } | { ok: false; erros: string[] }> {
  const r = EtapaSchema.safeParse(entrada);
  if (!r.success) return { ok: false, erros: r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) };
  if (typeof quadroId !== "string" || (await prisma.quadro.count({ where: { id: quadroId } })) === 0) {
    return { ok: false, erros: ["Este quadro não existe mais."] };
  }

  const etapas = await listarEtapas(quadroId);
  if (etapas.some((e) => e.rotulo.toLocaleLowerCase("pt-BR") === r.data.rotulo.toLocaleLowerCase("pt-BR"))) {
    return { ok: false, erros: [`Já existe uma coluna chamada "${r.data.rotulo}".`] };
  }
  if (etapas.length >= LIMITE_ETAPAS) {
    return { ok: false, erros: [`O quadro comporta ${LIMITE_ETAPAS} colunas, e já tem ${etapas.length}.`] };
  }

  const posicao = etapas.length;
  try {
    const criada = await prisma.$transaction(async (tx) => {
      if (r.data.recebeFicha) await tx.etapaProducao.updateMany({ where: { recebeFicha: true }, data: { recebeFicha: false } });
      // So as do mesmo quadro: encerrar e por fluxo, e apagar a marca das
      // outras tiraria o fim dos outros 19 quadros de uma vez.
      if (r.data.encerra) {
        await tx.etapaProducao.updateMany({ where: { quadroId, encerra: true }, data: { encerra: false } });
      }
      const nova = await tx.etapaProducao.create({
        data: {
          quadroId,
          rotulo: r.data.rotulo,
          cor: r.data.cor,
          posicao,
          recebeFicha: r.data.recebeFicha,
          encerra: r.data.encerra,
        },
      });
      for (const [i, e] of [...etapas, nova].entries()) {
        if (e.posicao !== i) await tx.etapaProducao.update({ where: { id: e.id }, data: { posicao: i } });
      }
      return nova;
    });
    return { ok: true, id: criada.id };
  } catch (erro) {
    if (codigoPrisma(erro) === "P2002") return recusaDeChaveUnica(quadroId, r.data.rotulo);
    throw erro;
  }
}

/**
 * O P2002 de criar ou editar coluna tem duas causas: o nome levado por outra
 * coluna do quadro, ou a porta de entrada marcada noutra coluna no mesmo
 * instante (indice `uma_porta_de_entrada`). A frase tem de dizer qual.
 */
async function recusaDeChaveUnica(quadroId: string, rotulo: string): Promise<{ ok: false; erros: string[] }> {
  const nomeLevado = (await listarEtapas(quadroId)).some(
    (e) => e.rotulo.toLocaleLowerCase("pt-BR") === rotulo.toLocaleLowerCase("pt-BR"),
  );
  return {
    ok: false,
    erros: [
      nomeLevado
        ? `Já existe uma coluna chamada "${rotulo}".`
        : "Outra coluna acabou de virar a porta de entrada. Confira o quadro e tente de novo.",
    ],
  };
}

/**
 * Muda o nome e a cor da coluna, pelo mesmo `EtapaSchema` com que ela nasce:
 * uma entrada so, e nao um jeito de criar e outro de editar que podem passar
 * a discordar sobre o que e um rotulo valido.
 *
 * Nao toca em lote nenhum de proposito: a OP guarda o id, e o historico ja
 * escrito guarda o rotulo do dia do movimento — reescrever o passado para
 * casar com o nome de hoje seria editar log. A cor, pela mesma razao, nao
 * gera evento: o lote nao mudou de lugar porque a coluna mudou de tom.
 */
export async function editarEtapa(id: unknown, entrada: unknown): Promise<{ ok: true } | { ok: false; erros: string[] }> {
  if (typeof id !== "string" || id === "") return { ok: false, erros: ["Coluna não informada."] };
  const r = EtapaSchema.safeParse(entrada);
  if (!r.success) return { ok: false, erros: r.error.issues.map((i) => i.message) };

  const quadroId = await quadroDaEtapa(id);
  if (quadroId === null) return { ok: false, erros: ["Esta coluna não existe mais."] };
  // So as do mesmo quadro disputam o nome: "Concluído" em dois quadros sao
  // dois fins de fluxo, nao um nome repetido.
  const etapas = await listarEtapas(quadroId);
  if (!etapas.some((e) => e.id === id)) return { ok: false, erros: ["Esta coluna não existe mais."] };
  // Com `e.id !== id`: trocar so a cor manda o nome que a coluna ja tem, e sem
  // isto o sistema diria que ela ja existe — ela mesma.
  if (
    etapas.some(
      (e) => e.id !== id && e.rotulo.toLocaleLowerCase("pt-BR") === r.data.rotulo.toLocaleLowerCase("pt-BR"),
    )
  ) {
    return { ok: false, erros: [`Já existe uma coluna chamada "${r.data.rotulo}".`] };
  }
  // Desmarcar a unica que encerra deixaria o quadro sem fim de fluxo, e tudo
  // que ja saiu da fabrica voltaria a poder atrasar sem nada na tela dizendo
  // por que. O fim se MUDA DE LUGAR marcando outra coluna, nunca se desliga.
  if (!r.data.encerra && etapas.find((e) => e.id === id)?.encerra === true) {
    return {
      ok: false,
      erros: ["É esta coluna que encerra o lote. Marque outra como final — o fim do fluxo não se desliga."],
    };
  }

  try {
    // Numa transacao so: a marca tirada das outras sem a desta coluna entrar
    // deixaria o sistema sem porta de entrada, e a ficha nasceria sem lote.
    await prisma.$transaction(async (tx) => {
      if (r.data.recebeFicha) await tx.etapaProducao.updateMany({ where: { recebeFicha: true }, data: { recebeFicha: false } });
      // So as do mesmo quadro, como em criarEtapa.
      if (r.data.encerra) {
        await tx.etapaProducao.updateMany({ where: { quadroId, encerra: true }, data: { encerra: false } });
      }
      await tx.etapaProducao.update({
        where: { id },
        data: { rotulo: r.data.rotulo, cor: r.data.cor, recebeFicha: r.data.recebeFicha, encerra: r.data.encerra },
      });
    });
    return { ok: true };
  } catch (erro) {
    if (codigoPrisma(erro) === "P2002") return recusaDeChaveUnica(quadroId, r.data.rotulo);
    throw erro;
  }
}

/**
 * Poe a coluna `id` no lugar da coluna `destino`, empurrando as outras.
 *
 * Toma o id da coluna de destino e nao um numero de posicao: a tela arrasta
 * uma coluna para cima de outra, e um indice obrigaria as duas pontas a
 * concordar sobre a numeracao — que e exatamente o que renumerar quebra.
 *
 * Nao toca em lote nenhum, nem escreve evento: o lote continua na mesma
 * coluna, que so mudou de lugar na fila. Mover a coluna nao e mover o lote.
 *
 * Renumera o quadro inteiro na mesma transacao, como criar e apagar ja fazem:
 * as colunas antigas da casa nasceram com posicao numerada globalmente, e
 * deixar buraco aqui poria duas colunas disputando o mesmo lugar.
 */
export async function moverEtapa(
  id: unknown,
  destino: unknown,
): Promise<{ ok: true } | { ok: false; erros: string[] }> {
  if (typeof id !== "string" || typeof destino !== "string") {
    return { ok: false, erros: ["Coluna não informada."] };
  }
  if (id === destino) return { ok: true };

  const quadroId = await quadroDaEtapa(id);
  if (quadroId === null) return { ok: false, erros: ["Esta coluna não existe mais."] };
  const etapas = await listarEtapas(quadroId);
  // As duas do mesmo quadro, e so: arrastar uma coluna para dentro de outro
  // quadro levaria os lotes dela junto, sem nada na tela dizendo isso.
  if (!ehEtapa(etapas, id) || !ehEtapa(etapas, destino)) {
    return { ok: false, erros: ["Esta coluna não existe mais."] };
  }

  // Pelo lugar na lista ja ordenada, e nao pelo campo `posicao`: as colunas
  // antigas da casa nasceram numeradas de 0 a 65 no sistema inteiro, e nao de
  // 0 a n dentro do quadro.
  const de = etapas.findIndex((e) => e.id === id);
  const para = etapas.findIndex((e) => e.id === destino);
  const movida = etapas[de];
  const sem = etapas.filter((e) => e.id !== id);
  const alvo = sem.findIndex((e) => e.id === destino);
  // Arrastando para a direita, a coluna pousa DEPOIS do destino; para a
  // esquerda, antes. Nos dois casos ela termina no lugar que o destino
  // ocupava. Sem isto, mover para a direita a devolve ao mesmo lugar: tirada
  // da lista, o destino ja escorregou uma casa para tras.
  const indice = de < para ? alvo + 1 : alvo;
  const nova = [...sem.slice(0, indice), movida, ...sem.slice(indice)];

  await prisma.$transaction(async (tx) => {
    for (const [i, e] of nova.entries()) {
      if (e.posicao !== i) await tx.etapaProducao.update({ where: { id: e.id }, data: { posicao: i } });
    }
  });
  return { ok: true };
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
  if (typeof id !== "string") return { ok: false, erros: ["Esta coluna não existe mais."] };
  const quadroId = await quadroDaEtapa(id);
  if (quadroId === null) return { ok: false, erros: ["Esta coluna não existe mais."] };
  // As colunas do quadro dela, e so: mandar os lotes para a coluna de outro
  // quadro os tiraria deste sem que nada na tela dissesse para onde foram.
  const etapas = await listarEtapas(quadroId);
  if (!ehEtapa(etapas, id)) return { ok: false, erros: ["Esta coluna não existe mais."] };
  if (typeof destino !== "string" || !ehEtapa(etapas, destino)) {
    return { ok: false, erros: ["Escolha para qual coluna vão os lotes."] };
  }
  if (id === destino) return { ok: false, erros: ["Os lotes precisam ir para outra coluna."] };
  // Apagada a coluna que encerra, o quadro ficaria sem fim de fluxo e tudo
  // que ja saiu da fabrica voltaria a poder atrasar — mudanca que ninguem
  // pediu e que nao aparece na tela. Marcar outra e um clique; descobrir
  // isto, nao.
  if (etapas.find((e) => e.id === id)?.encerra === true) {
    return {
      ok: false,
      erros: ["É esta coluna que encerra o lote. Marque outra como final antes de apagá-la."],
    };
  }
  if (etapas.length <= 2) {
    return { ok: false, erros: ["O quadro precisa de pelo menos duas colunas: uma de trabalho e a que encerra."] };
  }
  // Apagada a porta de entrada, a ficha seguinte nasceria sem lote e nada na
  // tela diria por que. Mover a marca e um clique; descobrir isto, nao.
  if (etapas.find((e) => e.id === id)?.recebeFicha === true) {
    return {
      ok: false,
      erros: ["É por esta coluna que a ficha nova entra. Ligue a marca noutra coluna antes de apagá-la."],
    };
  }

  const nome = nomeDaEtapa(etapas, id);
  const nomeDestino = nomeDaEtapa(etapas, destino);
  const lotes = await prisma.ordemProducao.findMany({ where: { etapa: id }, select: { numero: true } });

  const restantes = etapas.filter((e) => e.id !== id);
  try {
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
  } catch (erro) {
    // P2003: um lote entrou na coluna depois que os dela foram movidos. Nada
    // foi apagado; na segunda tentativa ele vai junto com os outros.
    if (codigoPrisma(erro) === "P2003") {
      return { ok: false, erros: [`Um lote acabou de entrar em "${nome}". Tente apagar a coluna de novo.`] };
    }
    throw erro;
  }
  return { ok: true, movidos: lotes.length };
}

/** As tags do sistema, em ordem de nome: a mesma lista no dialogo e no card. */
export async function listarTags(): Promise<TagNaTela[]> {
  const tags = await prisma.tag.findMany({ orderBy: { nome: "asc" } });
  return tags.map((t) => ({ id: t.id, nome: t.nome, cor: t.cor }));
}

export async function criarTag(entrada: unknown): Promise<{ ok: true; id: string } | { ok: false; erros: string[] }> {
  const r = TagSchema.safeParse(entrada);
  if (!r.success) return { ok: false, erros: ["O nome da tag não pode ficar em branco, e a cor sai da paleta."] };

  // Repetida pela caixa tambem: "urgente" e "URGENTE" no mesmo quadro seriam
  // duas etiquetas que ninguem distingue ao olhar o card.
  const tags = await listarTags();
  if (tags.some((t) => t.nome.toLocaleLowerCase("pt-BR") === r.data.nome.toLocaleLowerCase("pt-BR"))) {
    return { ok: false, erros: [`Já existe uma tag chamada "${r.data.nome}".`] };
  }
  if (tags.length >= LIMITE_TAGS) {
    return { ok: false, erros: [`O sistema comporta ${LIMITE_TAGS} tags, e já tem ${tags.length}.`] };
  }

  try {
    const criada = await prisma.tag.create({ data: r.data });
    return { ok: true, id: criada.id };
  } catch (erro) {
    // P2002: outra pessoa criou o mesmo nome entre a leitura e o insert.
    if (typeof erro === "object" && erro !== null && "code" in erro && erro.code === "P2002") {
      return { ok: false, erros: [`Já existe uma tag chamada "${r.data.nome}".`] };
    }
    throw erro;
  }
}

/**
 * Arruma o nome de uma etiqueta, sem tocar em lote nenhum.
 *
 * O mesmo caminho de `editarEtapa`, e pela mesma razao: a OP guarda o id da
 * tag, nunca o nome, entao trocar o rotulo nao mexe em quem esta etiquetado.
 * Antes disto, tag escrita errada se apagava e se criava de novo — o que
 * custava recolar a etiqueta em cada lote, e apagar e exclusao, que nem todo
 * mundo tem.
 *
 * Nao grava evento no historico das OPs, ao contrario de apagar: o lote nao
 * mudou. "Urgente" virar "Urgentissimo" e a mesma etiqueta com outro nome, e
 * um evento por lote encheria o historico de linhas que nao contam nada.
 */
export async function renomearTag(id: unknown, nome: unknown): Promise<{ ok: true } | { ok: false; erros: string[] }> {
  if (typeof id !== "string" || id === "") return { ok: false, erros: ["Tag não informada."] };
  const r = NomeTagSchema.safeParse(nome);
  if (!r.success) return { ok: false, erros: ["O nome da tag não pode ficar em branco."] };

  const tags = await listarTags();
  if (!tags.some((t) => t.id === id)) return { ok: false, erros: ["Esta tag não existe mais."] };
  // Com `t.id !== id`: arrumar a propria caixa — "URGENTE" para "Urgente" — e
  // o caso que mais importa, e sem isto o sistema diria que ja existe.
  if (tags.some((t) => t.id !== id && t.nome.toLocaleLowerCase("pt-BR") === r.data.toLocaleLowerCase("pt-BR"))) {
    return { ok: false, erros: [`Já existe uma tag chamada "${r.data}".`] };
  }

  try {
    await prisma.tag.update({ where: { id }, data: { nome: r.data } });
    return { ok: true };
  } catch (erro) {
    // P2002: outra pessoa pegou o mesmo nome entre a leitura e a gravacao.
    if (typeof erro === "object" && erro !== null && "code" in erro && erro.code === "P2002") {
      return { ok: false, erros: [`Já existe uma tag chamada "${r.data}".`] };
    }
    throw erro;
  }
}

/**
 * Apaga a tag do sistema inteiro.
 *
 * Nao apaga lote nenhum: o Cascade cai sobre a ligacao, nao sobre a OP. Cada
 * lote que perde a etiqueta deixa o seu evento, pela mesma razao de apagar
 * coluna — etiqueta que some de vinte cards sem rastro e alguem amanha
 * procurando o lote "urgente" que ninguem lembra ter destagueado.
 */
export async function apagarTag(
  id: unknown,
  usuarioId: string | null = null,
): Promise<{ ok: true; lotes: number } | { ok: false; erros: string[] }> {
  if (typeof id !== "string" || id === "") return { ok: false, erros: ["Tag não informada."] };
  const tag = await prisma.tag.findUnique({ where: { id } });
  if (tag === null) return { ok: false, erros: ["Esta tag não existe mais."] };

  const coladas = await prisma.tagNaOrdem.findMany({ where: { tagId: id }, select: { numero: true } });
  await prisma.$transaction(async (tx) => {
    if (coladas.length > 0) {
      await tx.eventoOrdem.createMany({
        data: coladas.map((c) => ({ numero: c.numero, usuarioId, tipo: "tagueou", campo: "Tag", de: tag.nome })),
      });
    }
    await tx.tag.delete({ where: { id } });
  });
  return { ok: true, lotes: coladas.length };
}
export async function proximoNumero(): Promise<string> {
  const usados = await prisma.ordemProducao.findMany({ select: { numero: true } });
  return formatarNumero(proximaSequencia(usados.map((o) => o.numero)));
}

/**
 * A coluna que recebe ficha nova e o numero do lote que vai nascer nela, lidos
 * antes da transacao que grava a ficha.
 *
 * Fora da transacao de proposito: a ficha e contrato da casa e nao pode se
 * perder porque ninguem marcou a coluna de entrada. Sem coluna marcada isto
 * devolve null, a ficha e gravada do mesmo jeito e nenhum lote nasce.
 *
 * shortcut: com as 500 OPs em uso tambem devolve null — a ficha salva e o lote
 * nao nasce, sem nada na tela dizendo por que. Dar mensagem a isto quando a
 * casa chegar perto do limite (hoje tem 1 ordem).
 */
export async function ordemParaFichaNova(): Promise<{ numero: string; etapa: string; rotulo: string } | null> {
  // Banco recem-zerado so ganha quadro quando alguem abre /ordens; a ficha
  // gravada antes disso nao pode ficar sem lote por causa da ordem dos cliques.
  await garantirQuadroPadrao();
  const porta = await prisma.etapaProducao.findFirst({
    where: { recebeFicha: true },
    select: { id: true, rotulo: true },
  });
  if (porta === null) return null;

  const numero = await proximoNumero();
  if (numero === formatarNumero(0)) return null;
  return { numero, etapa: porta.id, rotulo: porta.rotulo };
}

export async function criarOrdem(
  entrada: unknown,
  usuarioId: string | null = null,
): Promise<{ ok: true; numero: string } | { ok: false; erros: string[] }> {
  // Server Action e endpoint publico: nada aqui confia no cliente.
  const r = OrdemSchema.safeParse(entrada);
  if (!r.success) return { ok: false, erros: r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) };

  if (r.data.referencia !== null) {
    const ficha = await prisma.ficha.findUnique({ where: { referencia: r.data.referencia }, select: { referencia: true } });
    if (ficha === null) return { ok: false, erros: [`A referência ${r.data.referencia} não existe.`] };
  }

  // A coluna existe? O zod so conferiu a forma do id. Server Action e
  // endpoint publico: o id pode vir de uma coluna apagada ha um segundo.
  // O quadro sai da propria coluna: e nela que o lote entra, e e dela que ele
  // herda o quadro.
  const quadroDoLote = await quadroDaEtapa(r.data.etapa);
  const etapas = quadroDoLote === null ? [] : await listarEtapas(quadroDoLote);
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
      prisma.ordemProducao.create({
        data: { ...r.data, conteudo: comoJson(r.data.conteudo), numero },
      }),
      prisma.eventoOrdem.create({
        data: { numero, usuarioId, tipo: "criou", campo: "etapa", para: nomeDaEtapa(etapas, r.data.etapa) },
      }),
    ]);
    return { ok: true, numero: o.numero };
  } catch (erro) {
    // P2002: outra pessoa levou este numero entre a conta e o insert.
    if (codigoPrisma(erro) === "P2002") {
      return { ok: false, erros: ["Outra ordem acabou de levar este número. Tente de novo."] };
    }
    // P2003: a coluna foi apagada entre a conferencia e o insert.
    if (codigoPrisma(erro) === "P2003") return { ok: false, erros: ["Esta coluna não existe mais."] };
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

  if (typeof destino !== "string" || destino === "") {
    return { ok: false, erros: ["Coluna de destino não informada."] };
  }
  const ordem = await prisma.ordemProducao.findUnique({ where: { numero } });
  if (ordem === null) return { ok: false, erros: ["Esta ordem não existe mais."] };
  // Soltar o card na coluna onde ele ja estava nao e movimentacao: gravar
  // isso encheria o historico de linhas que nao contam nada.
  if (ordem.etapa === destino) return { ok: true };

  // As duas pontas numa leitura so, cada uma com o quadro a que pertence. O
  // lote atravessa quadro desde que o card ganhou o seletor: o arraste segue
  // preso ao quadro na tela, mas a escolha dentro do card alcanca qualquer um.
  const pontas = await prisma.etapaProducao.findMany({
    where: { id: { in: [ordem.etapa, destino] } },
    select: { id: true, rotulo: true, quadroId: true, quadro: { select: { nome: true } } },
  });
  const ate = pontas.find((p) => p.id === destino);
  if (ate === undefined) return { ok: false, erros: ["Esta coluna não existe mais."] };
  const sai = pontas.find((p) => p.id === ordem.etapa);

  // Atravessando quadro, o nome da coluna sozinho nao diz nada: os quadros da
  // casa repetem "A fazer", "Em produção" e "Concluído", e o historico sairia
  // como "moveu de A fazer para A fazer". Dentro do mesmo quadro o nome do
  // quadro seria repeticao em toda linha.
  const atravessa = sai === undefined || sai.quadroId !== ate.quadroId;
  const lugar = (ponta: { rotulo: string; quadro: { nome: string } } | undefined, id: string) =>
    ponta === undefined ? id : atravessa ? `${ponta.quadro.nome} · ${ponta.rotulo}` : ponta.rotulo;

  try {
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
          de: lugar(sai, ordem.etapa),
          para: lugar(ate, destino),
        },
      }),
    ]);
  } catch (erro) {
    // P2003: a coluna de destino foi apagada entre a leitura acima e o update.
    if (codigoPrisma(erro) === "P2003") return { ok: false, erros: ["Esta coluna não existe mais."] };
    throw erro;
  }
  return { ok: true };
}

/**
 * Leva todos os lotes de uma coluna para outra, de qualquer quadro, de uma
 * vez (pedido de 22/12/2026), cada um com o seu evento no historico.
 *
 * Os lotes sao lidos e movidos na mesma transacao, e o update so pega os que
 * foram lidos: lote que entrasse na coluna no meio iria sem evento. Se um
 * deles saiu da coluna nesse meio tempo, a contagem nao bate e nada e gravado.
 */
export async function moverLotesDaColuna(
  origem: unknown,
  destino: unknown,
  usuarioId: string | null = null,
): Promise<{ ok: true; movidos: number } | { ok: false; erros: string[] }> {
  // Coluna vazia e recusa em frase: um ok fecharia o dialogo sem dizer nada.
  if (typeof origem !== "string" || origem === "") return { ok: false, erros: ["Esta coluna não existe mais."] };
  if (typeof destino !== "string" || destino === "") return { ok: false, erros: ["Escolha a coluna de destino."] };
  if (origem === destino) return { ok: false, erros: ["Os lotes precisam ir para outra coluna."] };

  const pontas = await prisma.etapaProducao.findMany({
    where: { id: { in: [origem, destino] } },
    select: { id: true, rotulo: true, quadroId: true, quadro: { select: { nome: true } } },
  });
  const sai = pontas.find((p) => p.id === origem);
  const ate = pontas.find((p) => p.id === destino);
  if (sai === undefined) return { ok: false, erros: ["Esta coluna não existe mais."] };
  if (ate === undefined) return { ok: false, erros: ["A coluna de destino não existe mais."] };
  // O mesmo texto de moverOrdem: atravessando quadro, so o nome da coluna nao
  // diz de onde o lote veio.
  const atravessa = sai.quadroId !== ate.quadroId;
  const lugar = (p: typeof sai) => (atravessa ? `${p.quadro.nome} · ${p.rotulo}` : p.rotulo);

  try {
    const movidos = await prisma.$transaction(async (tx) => {
      const lotes = await tx.ordemProducao.findMany({ where: { etapa: origem }, select: { numero: true } });
      if (lotes.length === 0) return 0;
      const numeros = lotes.map((l) => l.numero);
      const r = await tx.ordemProducao.updateMany({
        where: { numero: { in: numeros }, etapa: origem },
        data: { etapa: destino, entrouNaEtapaEm: new Date() },
      });
      if (r.count !== numeros.length) throw new LotesMudaram();
      await tx.eventoOrdem.createMany({
        data: numeros.map((numero) => ({
          numero,
          usuarioId,
          tipo: "moveu",
          campo: "etapa",
          de: lugar(sai),
          para: lugar(ate),
        })),
      });
      return numeros.length;
    });
    if (movidos === 0) return { ok: false, erros: [`"${sai.rotulo}" não tem lote para mover.`] };
    return { ok: true, movidos };
  } catch (erro) {
    if (erro instanceof LotesMudaram) {
      return { ok: false, erros: ["Um lote desta coluna acabou de ser mexido por outra pessoa. Tente de novo."] };
    }
    // P2003: a coluna de destino foi apagada entre a leitura e o update.
    if (codigoPrisma(erro) === "P2003") return { ok: false, erros: ["A coluna de destino não existe mais."] };
    throw erro;
  }
}

class LotesMudaram extends Error {}

/**
 * Edita o lote: pecas, oficina, descricao e entrega.
 *
 * Cada campo que muda vira um evento proprio no historico, com o valor de
 * antes e o de depois. Um evento so dizendo "editou" nao responde a pergunta
 * que a casa faz ao abrir o card ("quem mudou a entrega, e de que dia para
 * que dia?"), e e para responder isso que o historico existe.
 *
 * A etapa nao se toca aqui: quem move e `moverOrdem`, que reinicia o relogio
 * da coluna junto. Gravado por este caminho, o lote mudaria de coluna com o
 * cronometro da anterior ainda correndo.
 */
export async function editarOrdem(
  numero: unknown,
  entrada: unknown,
  usuarioId: string | null = null,
): Promise<{ ok: true; mudancas: number } | { ok: false; erros: string[] }> {
  if (typeof numero !== "string" || numero === "") return { ok: false, erros: ["Ordem não informada."] };
  const r = EdicaoOrdemSchema.safeParse(entrada);
  if (!r.success) return { ok: false, erros: r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) };

  const ordem = await prisma.ordemProducao.findUnique({
    where: { numero },
    include: { tags: { include: { tag: true } }, ficha: { select: { croquiUrl: true } } },
  });
  if (ordem === null) return { ok: false, erros: ["Esta ordem não existe mais."] };

  // Rotulo em texto, nao chave: o historico e para ler.
  const mudancas: { campo: string; de: string; para: string }[] = [];
  if (r.data.pecas !== ordem.pecas) {
    mudancas.push({ campo: "Peças", de: String(ordem.pecas), para: String(r.data.pecas) });
  }
  if (r.data.oficina !== ordem.oficina) {
    mudancas.push({ campo: "Oficina", de: ordem.oficina, para: r.data.oficina });
  }
  // Documento comparado como texto gravado: dois JSON iguais campo a campo
  // tem a mesma serializacao, porque os dois sairam da mesma limpeza.
  // O de antes e o que a tela leu, ja sem a copia do croqui: senao salvar so a
  // oficina de um lote antigo registraria uma descricao que ninguem mudou.
  const antes = conteudoSemCroqui(limparConteudo(ordem.conteudo), ordem.ficha?.croquiUrl);
  const descricaoAntes = textoDoConteudo(antes);
  const descricaoDepois = textoDoConteudo(r.data.conteudo);
  if (JSON.stringify(antes) !== JSON.stringify(r.data.conteudo)) {
    // O texto inteiro, dos dois lados: quem apaga uma observacao de lote sem
    // querer precisa poder ler no historico o que estava escrito. A tela e
    // que corta na hora de desenhar. Imagem vira "[imagem]" — o historico e
    // linha de texto, nao galeria.
    mudancas.push({ campo: "Descrição", de: descricaoAntes, para: descricaoDepois });
  }
  if ((r.data.entregaEm?.getTime() ?? null) !== (ordem.entregaEm?.getTime() ?? null)) {
    mudancas.push({ campo: "Entrega", de: diaDaEntrega(ordem.entregaEm), para: diaDaEntrega(r.data.entregaEm) });
  }

  // As etiquetas. Evento proprio e nao "editou": a tag nao muda de valor, ela
  // entra ou sai, e uma linha "Tags: urgente -> urgente, refazer" nao diz
  // qual das duas acabou de ser colada.
  const { tags, ...campos } = r.data;
  const tinha = ordem.tags.map((t) => t.tag);
  let aplicar: string[] = [];
  let tirar: string[] = [];
  const etiquetas: { campo: string; de: string; para: string }[] = [];
  if (tags !== undefined) {
    // Server Action e endpoint publico: id de tag apagada ha um segundo, ou
    // inventado, chega aqui igual.
    const existentes = await prisma.tag.findMany({ where: { id: { in: tags } } });
    const desconhecida = tags.find((id) => !existentes.some((t) => t.id === id));
    if (desconhecida !== undefined) return { ok: false, erros: ["Uma das tags não existe mais."] };

    aplicar = existentes.filter((t) => !tinha.some((j) => j.id === t.id)).map((t) => t.id);
    tirar = tinha.filter((t) => !tags.includes(t.id)).map((t) => t.id);
    for (const id of aplicar) {
      etiquetas.push({ campo: "Tag", de: "", para: existentes.find((t) => t.id === id)?.nome ?? "" });
    }
    for (const id of tirar) {
      etiquetas.push({ campo: "Tag", de: tinha.find((t) => t.id === id)?.nome ?? "", para: "" });
    }
  }

  // Salvar sem ter mudado nada nao e alteracao: gravar isso encheria o
  // historico de linhas vazias e mexeria na "ultima atualizacao" do card.
  // Mesma regra de soltar o card na coluna onde ele ja estava.
  if (mudancas.length === 0 && etiquetas.length === 0) return { ok: true, mudancas: 0 };

  await prisma.$transaction([
    // So os cinco campos do schema: `etapa` e `entrouNaEtapaEm` ficam de fora
    // porque mover e outro caminho, com outro relogio. As tags saem do spread
    // porque sao outra tabela — e so se mexe nelas se o campo veio.
    prisma.ordemProducao.update({ where: { numero }, data: { ...campos, conteudo: comoJson(campos.conteudo) } }),
    prisma.tagNaOrdem.deleteMany({ where: { numero, tagId: { in: tirar } } }),
    prisma.tagNaOrdem.createMany({ data: aplicar.map((tagId) => ({ numero, tagId })) }),
    prisma.eventoOrdem.createMany({
      data: [
        ...mudancas.map((m) => ({ numero, usuarioId, tipo: "editou", ...m })),
        ...etiquetas.map((m) => ({ numero, usuarioId, tipo: "tagueou", ...m })),
      ],
    }),
  ]);
  return { ok: true, mudancas: mudancas.length + etiquetas.length };
}

/**
 * De que quadro e este lote.
 *
 * Duas consultas, pelo mesmo `quadroDaEtapa` das outras gravacoes. So na
 * gravacao, nunca na leitura do quadro.
 *
 * `null` quando o lote nao existe ou aponta para coluna apagada — mesmo lado
 * seguro de `quadroDaEtapa`.
 */
export async function quadroDaOrdem(numero: string): Promise<string | null> {
  const o = await prisma.ordemProducao.findUnique({ where: { numero }, select: { etapa: true } });
  return o === null ? null : quadroDaEtapa(o.etapa);
}

/** Os recados de uma OP, do mais velho para o mais novo: conversa se le na ordem. */
export async function comentariosDaOrdem(numero: string): Promise<ComentarioNaTela[]> {
  const linhas = await prisma.comentarioOrdem.findMany({
    where: { numero },
    orderBy: { criadaEm: "asc" },
    include: { usuario: { select: { nome: true, sobrenome: true } } },
  });
  return linhas.map((c) => ({
    id: c.id,
    texto: c.texto,
    quando: c.criadaEm,
    quem: c.usuario === null ? null : `${c.usuario.nome} ${c.usuario.sobrenome}`.trim(),
  }));
}

/**
 * Escreve um recado no lote.
 *
 * Nao grava evento no historico junto: o historico diz o que mudou no lote, e
 * um recado nao muda campo nenhum. Gravar os dois faria a mesma frase aparecer
 * em duas listas do mesmo dialogo.
 *
 * Por isso tambem nao mexe em `atualizadaEm`: comentar nao e editar o lote, e
 * a "ultima atualizacao" do card responde "quando mudou a peca", nao "quando
 * alguem falou dela".
 */
export async function gravarComentario(
  numero: unknown,
  texto: unknown,
  usuarioId: string | null,
): Promise<{ ok: true } | { ok: false; erros: string[] }> {
  if (typeof numero !== "string" || numero === "") return { ok: false, erros: ["Ordem não informada."] };
  const r = ComentarioSchema.safeParse(texto);
  if (!r.success) return { ok: false, erros: r.error.issues.map((i) => i.message) };
  // A ordem tem de existir: sem isto o insert falharia na chave estrangeira e
  // a tela receberia um erro do banco em vez de uma frase.
  const existe = await prisma.ordemProducao.findUnique({ where: { numero }, select: { numero: true } });
  if (existe === null) return { ok: false, erros: ["Ordem não encontrada."] };
  await prisma.comentarioOrdem.create({ data: { numero, texto: r.data, usuarioId } });
  return { ok: true };
}

/** As imagens presas a uma OP, da mais velha para a mais nova. */
export async function anexosDaOrdem(numero: string): Promise<AnexoNaTela[]> {
  const linhas = await prisma.anexoOrdem.findMany({
    where: { numero },
    orderBy: { criadaEm: "asc" },
    include: { usuario: { select: { nome: true, sobrenome: true } } },
  });
  return linhas.map((a) => ({
    id: a.id,
    url: a.url,
    quando: a.criadaEm,
    quem: a.usuario === null ? null : `${a.usuario.nome} ${a.usuario.sobrenome}`.trim(),
  }));
}

/**
 * Prende ao lote uma imagem que ja esta no cofre.
 *
 * O arquivo nao passa por aqui: quem o grava e `salvarCroqui`, o mesmo cofre
 * do croqui, e o que chega e so o endereco que ele devolveu. Por isso o
 * `CAMINHO_CROQUI` — endereco de qualquer outra forma (`data:`, site de
 * terceiro) viraria `src` de uma `<img>` na tela de todo mundo.
 *
 * Como o recado: sem evento no historico e sem mexer em `atualizadaEm`.
 * Anexar nao muda campo nenhum do lote.
 */
export async function gravarAnexo(
  numero: unknown,
  url: unknown,
  usuarioId: string | null,
): Promise<{ ok: true } | { ok: false; erros: string[] }> {
  if (typeof numero !== "string" || numero === "") return { ok: false, erros: ["Ordem não informada."] };
  if (typeof url !== "string" || !CAMINHO_CROQUI.test(url)) {
    return { ok: false, erros: ["Imagem fora do cofre do sistema."] };
  }
  const existe = await prisma.ordemProducao.findUnique({ where: { numero }, select: { numero: true } });
  if (existe === null) return { ok: false, erros: ["Ordem não encontrada."] };
  const quantos = await prisma.anexoOrdem.count({ where: { numero } });
  if (quantos >= MAXIMO_ANEXOS) return { ok: false, erros: [`O lote comporta ${MAXIMO_ANEXOS} imagens.`] };
  // O nome do arquivo e o sha256 do conteudo: endereco repetido no mesmo lote
  // e a mesma foto duas vezes na mesma tela. O banco recusa pelo @@unique, e
  // aqui a tela recebe uma frase em vez do erro do banco.
  const repetida = await prisma.anexoOrdem.findUnique({ where: { numero_url: { numero, url } } });
  if (repetida !== null) return { ok: false, erros: ["Essa imagem já está anexada neste lote."] };
  await prisma.anexoOrdem.create({ data: { numero, url, usuarioId } });
  return { ok: true };
}

/**
 * Tira uma imagem do lote.
 *
 * Diferente do recado, que nao se apaga: recado e a palavra de alguem, e anexo
 * e um documento — foto do lote errado ou print trocado tem de sair. So a
 * linha sai; o arquivo fica no cofre, porque o nome dele e o sha256 do
 * conteudo e outro lote pode estar apontando para a mesma foto.
 */
export async function apagarAnexo(
  id: unknown,
): Promise<{ ok: true; numero: string } | { ok: false; erros: string[] }> {
  if (typeof id !== "string" || id === "") return { ok: false, erros: ["Anexo não informado."] };
  // Le antes de apagar: o lote volta na resposta porque quem chama precisa
  // dele para avisar as abas que estao vendo aquele quadro, e depois do
  // delete nao ha mais onde perguntar.
  const anexo = await prisma.anexoOrdem.findUnique({ where: { id }, select: { numero: true } });
  if (anexo === null) return { ok: false, erros: ["Anexo não encontrado."] };
  await prisma.anexoOrdem.delete({ where: { id } });
  return { ok: true, numero: anexo.numero };
}

/** As subtarefas de um lote, na ordem em que foram escritas. */
export function subtarefasDaOrdem(numero: string): Promise<SubtarefaNaTela[]> {
  return prisma.subtarefa.findMany({
    where: { numero },
    orderBy: [{ criadaEm: "asc" }, { id: "asc" }],
    select: { id: true, texto: true, feita: true },
  });
}

export async function gravarSubtarefa(numero: unknown, texto: unknown): Promise<{ ok: true } | { ok: false; erros: string[] }> {
  if (typeof numero !== "string" || numero === "") return { ok: false, erros: ["Ordem não informada."] };
  const r = SubtarefaSchema.safeParse(texto);
  if (!r.success) return { ok: false, erros: r.error.issues.map((i) => i.message) };
  const existe = await prisma.ordemProducao.findUnique({ where: { numero }, select: { _count: { select: { subtarefas: true } } } });
  if (existe === null) return { ok: false, erros: ["Ordem não encontrada."] };
  if (existe._count.subtarefas >= MAXIMO_SUBTAREFAS) {
    return { ok: false, erros: [`O lote comporta ${MAXIMO_SUBTAREFAS} subtarefas.`] };
  }
  await prisma.subtarefa.create({ data: { numero, texto: r.data } });
  return { ok: true };
}

/** Marca, desmarca ou corrige o texto. O que nao veio fica como esta. */
export async function mudarSubtarefa(
  id: unknown,
  muda: { feita?: unknown; texto?: unknown },
): Promise<{ ok: true; numero: string } | { ok: false; erros: string[] }> {
  if (typeof id !== "string" || id === "") return { ok: false, erros: ["Subtarefa não informada."] };
  const texto = muda?.texto === undefined ? undefined : SubtarefaSchema.safeParse(muda.texto);
  if (texto?.success === false) return { ok: false, erros: texto.error.issues.map((i) => i.message) };
  const existe = await prisma.subtarefa.findUnique({ where: { id }, select: { numero: true } });
  if (existe === null) return { ok: false, erros: ["Subtarefa não encontrada."] };
  await prisma.subtarefa.update({
    where: { id },
    data: { texto: texto?.data, feita: typeof muda?.feita === "boolean" ? muda.feita : undefined },
  });
  return { ok: true, numero: existe.numero };
}

export async function apagarSubtarefa(id: unknown): Promise<{ ok: true; numero: string } | { ok: false; erros: string[] }> {
  if (typeof id !== "string" || id === "") return { ok: false, erros: ["Subtarefa não informada."] };
  const existe = await prisma.subtarefa.findUnique({ where: { id }, select: { numero: true } });
  if (existe === null) return { ok: false, erros: ["Subtarefa não encontrada."] };
  await prisma.subtarefa.delete({ where: { id } });
  return { ok: true, numero: existe.numero };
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

/**
 * A descricao de uma OP, lida quando o card abre.
 *
 * Fica fora da leitura do quadro pela mesma razao do historico: a pagina desce
 * com todas as ordens, e o documento de cada uma comporta ate 20 000
 * caracteres. O card mostra uma linha — `ResumoOrdem.primeiraLinha` — e o
 * documento so vem para quem abriu o lote.
 *
 * `null` e "nao achei a ordem", e nao documento vazio: o dialogo mantem o
 * Salvar travado enquanto nao chegou nada, senao gravar por cima apagaria a
 * descricao que esta no banco.
 */
export async function conteudoDaOrdem(numero: string): Promise<Conteudo | null> {
  const ordem = await prisma.ordemProducao.findUnique({
    where: { numero },
    select: { conteudo: true, ficha: { select: { croquiUrl: true } } },
  });
  if (ordem === null) return null;
  return conteudoSemCroqui(limparConteudo(ordem.conteudo), ordem.ficha?.croquiUrl);
}
