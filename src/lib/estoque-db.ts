// O banco do estoque e da revisao de tecido. Quem decide o que e um estado e
// uma coluna validos e estoque.ts; quem fala com o Next e acoes-estoque.ts.
// A mesma divisao de compras/compras-db/acoes-compras.
//
// O pedido em si nao se le daqui: quem o traz do banco e compras-db.ts, num
// lugar so. Uma segunda leitura de Compra aqui acabaria discordando dela sobre
// o que a casa comprou.
import { prisma } from "@/lib/db";
import {
  EntradaContadaSchema,
  ETAPA_DEVOLUCAO,
  ETAPAS_PADRAO_REVISAO,
  EtapaRevisaoSchema,
  ehEtapaFinalDaRevisao,
  fluxoDaRevisao,
  MAXIMO_MOTIVO_REPROVACAO,
  MotivoReprovacaoSchema,
  type EtapaRevisaoNaTela,
  type EventoRevisaoNaTela,
} from "@/lib/estoque";
import { ehSituacao } from "@/lib/compras";
import { registrarRolosDaConferenciaConcluida } from "@/lib/rolos-db";

export type Resultado = { ok: true; id: string } | { ok: false; erros: string[] };

/** O texto que o banco entende como id. Barra lixo antes de ir ao Postgres. */
function id(valor: unknown): string | null {
  return typeof valor === "string" && valor.trim() !== "" ? valor.trim() : null;
}

/**
 * As colunas do fluxo, na ordem em que o rolo passa por elas.
 *
 * Pelo rotulo no empate, como as colunas do quadro de producao: posicao
 * repetida (carga a mao, corrida entre duas gravacoes) deixaria a lista
 * trocando de ordem sozinha entre uma leitura e outra, e o kanban mudaria de
 * forma sem ninguem ter mexido nele.
 */
export async function listarEtapasRevisao(): Promise<EtapaRevisaoNaTela[]> {
  // Fluxo da casa num banco que ainda nao tem coluna nenhuma. Na leitura, e
  // nao no seed: a Conferencia do pedido abre direto deste `listar`, e banco
  // novo (ou zerado) chegava nela com o kanban vazio. `skipDuplicates` com o
  // `rotulo` unico segura duas abas carregando a pagina ao mesmo tempo.
  // Mesma forma de `garantirSetoresPadrao` no Kanban de Estoque.
  if ((await prisma.etapaRevisao.count()) === 0) {
    await prisma.etapaRevisao.createMany({
      data: ETAPAS_PADRAO_REVISAO.map((e, i) => ({ rotulo: e.rotulo, setor: e.setor, posicao: i })),
      skipDuplicates: true,
    });
  }
  // Todo fluxo tem a sua Devolucao, depois da ultima coluna: e para la que a
  // reprovacao leva o pedido. Banco que nunca a teve ganha aqui, como o fluxo.
  if ((await prisma.etapaRevisao.count({ where: { devolucao: true } })) === 0) {
    const ultima = await prisma.etapaRevisao.aggregate({ _max: { posicao: true } });
    await prisma.etapaRevisao.createMany({
      data: [{ ...ETAPA_DEVOLUCAO, devolucao: true, posicao: (ultima._max.posicao ?? -1) + 1 }],
      skipDuplicates: true,
    });
  }
  const etapas = await prisma.etapaRevisao.findMany({
    orderBy: [{ devolucao: "asc" }, { posicao: "asc" }, { rotulo: "asc" }],
  });
  return etapas.map((e) => ({ id: e.id, rotulo: e.rotulo, setor: e.setor, posicao: e.posicao, devolucao: e.devolucao }));
}

/**
 * Move o pedido para uma coluna do fluxo, ou o tira dele.
 *
 * Destino "" tira o pedido do fluxo — desfaz um registro de entrada feito por
 * engano, que sem isto so se corrigiria no banco. A coluna e conferida contra
 * o banco e nao contra a lista que a tela mandou: entre desenhar o kanban e
 * clicar cabe outra pessoa apagando a coluna.
 *
 * Nao toca em mais nada do pedido. Em particular nao marca cor como chegada ao
 * alcancar a ultima coluna: quem confere a chegada e o Registro de Compras,
 * cor por cor, e um atalho aqui faria o sistema afirmar uma conferencia que
 * ninguem fez.
 */
/**
 * Reprova cores do pedido, na coluna em que ele esta.
 *
 * Por COR e nao por pedido: decisao da casa em 18/12/2026 — um rolo com
 * defeito nao condena os outros dois do mesmo pedido. Com todas as cores
 * reprovadas o pedido inteiro cai, e isso e DERIVADO (`pedidoReprovado`), nao
 * um campo a parte que discordaria das cores no primeiro desfazer.
 *
 * A linha nao e apagada. "Removido do pedido" e o que a tela faz: a cor
 * reprovada sai da conta da chegada e do fluxo da conferencia. Apagar
 * perderia quanto foi reprovado, de qual cor e em que etapa — que e
 * exatamente o que a ficha da Devolucao le, cor por cor. A linha
 * reprovada E a linha da devolucao: apaga-la apagaria a devolucao junto.
 *
 * `reprovar: false` desfaz, porque o conferente marca a cor errada: a tela
 * nao tem outra porta para voltar atras, e sem ela a correcao so sairia no
 * banco.
 *
 * O MOTIVO vem junto e tem teto de 250 (MotivoReprovacaoSchema). Nao e
 * exigido: quem marcou a cor errada precisa poder desfazer sem escrever
 * redacao. Desfazer limpa as TRES pontas — data, etapa e motivo —, senao
 * sobraria a justificativa de uma reprovacao que nao existe mais.
 */
export async function reprovarCores(
  compraId: unknown,
  posicoes: unknown,
  reprovar: unknown,
  motivo: unknown = "",
  usuarioId: string | null = null,
): Promise<Resultado> {
  const compra = id(compraId);
  if (compra === null) return { ok: false, erros: ["Pedido não informado."] };
  if (typeof reprovar !== "boolean") return { ok: false, erros: ["Diga se é para reprovar ou desfazer."] };
  if (!Array.isArray(posicoes) || posicoes.some((p) => !Number.isInteger(p) || p < 0)) {
    return { ok: false, erros: ["Cores não informadas."] };
  }
  if (posicoes.length === 0) return { ok: false, erros: ["Escolha ao menos uma cor."] };
  const texto = MotivoReprovacaoSchema.safeParse(motivo ?? "");
  if (!texto.success) {
    return { ok: false, erros: [`A justificativa passa de ${MAXIMO_MOTIVO_REPROVACAO} caracteres.`] };
  }

  const atual = await prisma.compra.findUnique({
    where: { id: compra },
    select: {
      etapaRevisao: true,
      revisaoConcluidaEm: true,
      cores: { select: { posicao: true, reprovadaEm: true, reprovadaNaEtapa: true } },
    },
  });
  if (atual === null) return { ok: false, erros: ["Este pedido não existe mais. Recarregue a página."] };
  if (atual.revisaoConcluidaEm !== null) {
    return { ok: false, erros: ["A conferência deste pedido já foi concluída e o tecido entrou no estoque."] };
  }

  // A reprovacao leva o pedido para a Devolucao, de qualquer coluna em que ele
  // esteja (23/12/2026). A coluna em que a cor caiu continua sendo a de antes
  // da Devolucao: e para ela que o Voltar devolve as cores boas ao fluxo.
  const devolucao = await prisma.etapaRevisao.findFirst({ where: { devolucao: true }, select: { id: true } });
  const naDevolucao = devolucao !== null && atual.etapaRevisao === devolucao.id;
  const ondeCaiu = naDevolucao
    ? (atual.cores.find((c) => c.reprovadaEm !== null)?.reprovadaNaEtapa ?? "")
    : atual.etapaRevisao;
  const escolhidas = posicoes as number[];

  // Para onde o card vai: reprovou, para a Devolucao; desfez a ultima cor
  // reprovada com o card na Devolucao, de volta a coluna em que ela caiu.
  let destino: string | null = null;
  if (reprovar && devolucao !== null) destino = devolucao.id;
  if (!reprovar && naDevolucao) {
    const sobram = atual.cores.some((c) => c.reprovadaEm !== null && !escolhidas.includes(c.posicao));
    if (!sobram) destino = ondeCaiu;
  }
  const anda = destino !== null && destino !== atual.etapaRevisao;

  const [feito] = await prisma.$transaction([
    prisma.corDaCompra.updateMany({
      where: { compraId: compra, posicao: { in: escolhidas } },
      // A etapa so e gravada ao reprovar: desfazer apaga as duas pontas, senao
      // sobra em qual coluna o rolo caiu de uma reprovacao que nao existe mais.
      data: reprovar
        ? { reprovadaEm: new Date(), reprovadaNaEtapa: ondeCaiu, reprovadaMotivo: texto.data }
        : { reprovadaEm: null, reprovadaNaEtapa: "", reprovadaMotivo: "" },
    }),
    ...(anda
      ? [
          prisma.compra.update({ where: { id: compra }, data: { etapaRevisao: destino as string } }),
          prisma.eventoRevisao.create({
            data: { compraId: compra, usuarioId, de: atual.etapaRevisao, para: destino as string },
          }),
        ]
      : []),
  ]);
  if (feito.count === 0) return { ok: false, erros: ["Estas cores não existem mais. Recarregue a página."] };
  return { ok: true, id: compra };
}

export async function moverPedido(
  compraId: unknown,
  destino: unknown,
  usuarioId: string | null = null,
): Promise<Resultado> {
  const compra = id(compraId);
  if (compra === null) return { ok: false, erros: ["Pedido não informado."] };
  // Null nao serve como "tirar do fluxo": o valor vem da tela e `undefined`
  // chegaria aqui por campo esquecido, nao por escolha de alguem.
  if (typeof destino !== "string") return { ok: false, erros: ["Coluna não informada."] };
  const etapa = destino.trim();

  const coluna = etapa === "" ? null : await prisma.etapaRevisao.findUnique({ where: { id: etapa } });
  if (etapa !== "" && coluna === null) {
    return { ok: false, erros: ["Esta coluna não existe mais. Recarregue a página."] };
  }
  // A Devolucao recebe o pedido so pela reprovacao (reprovarCores), nunca pela seta.
  if (coluna?.devolucao === true) {
    return { ok: false, erros: ["O pedido vai para a Devolução só quando uma cor é reprovada."] };
  }
  const antes = await prisma.compra.findUnique({
    where: { id: compra },
    select: { etapaRevisao: true, revisaoConcluidaEm: true },
  });
  if (antes === null) return { ok: false, erros: ["Este pedido não existe mais. Recarregue a página."] };
  if (antes.revisaoConcluidaEm !== null) {
    return { ok: false, erros: ["A conferência deste pedido já foi concluída e o tecido entrou no estoque."] };
  }
  // Mover para onde ja esta nao e movimento: gravaria um evento de 0 minuto e
  // partiria a estadia em duas, fazendo o card parecer recem-chegado.
  if (antes.etapaRevisao === etapa) return { ok: true, id: compra };

  // Numa transacao so: o evento E de onde sai o tempo na coluna, entao um
  // movimento gravado sem o seu evento deixaria a estadia anterior correndo
  // para sempre.
  await prisma.$transaction([
    prisma.compra.update({ where: { id: compra }, data: { etapaRevisao: etapa } }),
    prisma.eventoRevisao.create({
      data: { compraId: compra, usuarioId, de: antes.etapaRevisao, para: etapa },
    }),
  ]);
  return { ok: true, id: compra };
}

/**
 * Registra a entrada do pedido no fluxo: move o card para a coluna de entrada e
 * guarda o que o almoxarifado contou, numa transacao so.
 *
 * Move E conta junto, e nao conta depois de mover: perguntado depois, quem
 * fechasse o dialogo deixaria o card na coluna afirmando uma entrada que
 * ninguem contou. Desistindo, o card nao anda.
 *
 * A coluna e conferida contra o banco, como em moverPedido: entre desenhar o
 * kanban e clicar cabe outra pessoa apagando a coluna.
 */
export async function registrarEntrada(
  compraId: unknown,
  destino: unknown,
  contagem: unknown,
  usuarioId: string | null = null,
): Promise<Resultado> {
  const compra = id(compraId);
  if (compra === null) return { ok: false, erros: ["Pedido não informado."] };
  const etapa = id(destino);
  if (etapa === null) return { ok: false, erros: ["Coluna não informada."] };
  const r = EntradaContadaSchema.safeParse(contagem);
  if (!r.success) return { ok: false, erros: r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) };

  if ((await prisma.etapaRevisao.count({ where: { id: etapa, devolucao: false } })) === 0) {
    return { ok: false, erros: ["Esta coluna não existe mais. Recarregue a página."] };
  }
  const antes = await prisma.compra.findUnique({
    where: { id: compra },
    select: {
      etapaRevisao: true,
      revisaoConcluidaEm: true,
      tipo: true,
      cores: { where: { reprovadaEm: null }, select: { posicao: true } },
    },
  });
  if (antes === null) return { ok: false, erros: ["Este pedido não existe mais. Recarregue a página."] };
  if (antes.revisaoConcluidaEm !== null) {
    return { ok: false, erros: ["A conferência deste pedido já foi concluída e o tecido entrou no estoque."] };
  }

  // Contada por cor, o total do pedido e a soma das cores, feita aqui e nao no
  // navegador: os dois numeros nao podem discordar. Todas em branco, nulo.
  // So cor de pe e que existe: a reprovada nao recebe contagem nem entra na soma.
  const porCor = r.data.cores.filter((c) => antes.cores.some((x) => x.posicao === c.posicao));
  const contadas = porCor.filter((c) => c.quantidade !== null);
  const soma = contadas.length === 0 ? null : contadas.reduce((s, c) => s + (c.quantidade ?? 0), 0);
  const aviamento = antes.tipo === "aviamento";
  const metros = porCor.length === 0 ? r.data.metros : aviamento ? null : soma;
  const rolos = porCor.length === 0 || !aviamento ? r.data.rolos : soma === null ? null : Math.round(soma);

  await prisma.$transaction([
    ...porCor.map((c) =>
      prisma.corDaCompra.updateMany({
        where: { compraId: compra, posicao: c.posicao },
        data: { quantidadeRecebida: c.quantidade },
      }),
    ),
    prisma.compra.update({
      where: { id: compra },
      data: {
        etapaRevisao: etapa,
        metrosRecebidos: metros,
        volumesRecebidos: r.data.volumes,
        rolosRecebidos: rolos,
      },
    }),
    prisma.eventoRevisao.create({
      data: { compraId: compra, usuarioId, de: antes.etapaRevisao, para: etapa },
    }),
  ]);
  return { ok: true, id: compra };
}

/**
 * O log de movimentacao do pedido, do mais antigo para o mais novo.
 *
 * Crescente de proposito: `passagensDaRevisao` le o proximo evento para saber
 * quando a estadia acabou, e de tras para a frente ela contaria ao contrario.
 */
export async function eventosDaRevisao(compraId: unknown): Promise<EventoRevisaoNaTela[]> {
  const compra = id(compraId);
  if (compra === null) return [];
  const eventos = await prisma.eventoRevisao.findMany({
    where: { compraId: compra },
    orderBy: { quando: "asc" },
    include: { usuario: { select: { nome: true } } },
  });
  return eventos.map((e) => ({
    id: e.id,
    de: e.de,
    para: e.para,
    quando: e.quando,
    porQuem: e.usuario?.nome ?? null,
  }));
}

/**
 * Troca o status da compra: em espera, em negociacao, aprovado ou cancelado.
 *
 * Cancelar continua guardando a data em canceladaEm: pedido de compra e papel
 * que a casa confere meses depois, e "quando foi cancelado" e a primeira
 * pergunta de quem acha o pedido parado na lista. O banco trava os dois juntos.
 *
 * Sair do cancelado (reativar) existe porque engano acontece. Nao e exclusao:
 * o pedido fica na lista, e e o `excluirCompra` que o apaga de vez.
 */
export async function alterarSituacao(compraId: unknown, situacao: unknown): Promise<Resultado> {
  const compra = id(compraId);
  if (compra === null) return { ok: false, erros: ["Pedido não informado."] };
  if (!ehSituacao(situacao)) {
    return { ok: false, erros: ["Escolha um status da lista: em espera, em negociação, aprovado ou cancelado."] };
  }

  const atual = await prisma.compra.findUnique({
    where: { id: compra },
    select: { canceladaEm: true, etapaRevisao: true, revisaoConcluidaEm: true, cores: { select: { chegou: true } } },
  });
  if (!atual) return { ok: false, erros: ["Este pedido não existe mais. Recarregue a página."] };
  // Pedido que ja chegou a doca nao volta a negociar: sumiria do Controle de
  // Entrada no meio da conferencia. Ficar aprovado ou cancelar, sim.
  const naDoca = atual.etapaRevisao !== "" || atual.revisaoConcluidaEm !== null || atual.cores.some((c) => c.chegou);
  if (naDoca && (situacao === "espera" || situacao === "negociacao")) {
    return {
      ok: false,
      erros: ["Este pedido já chegou à doca: ele pode ficar aprovado ou ser cancelado, mas não volta à negociação."],
    };
  }

  const feito = await prisma.compra.updateMany({
    where: { id: compra },
    // Cancelar de novo nao troca a data: o "quando" e o do primeiro cancelamento.
    data: { situacao, canceladaEm: situacao === "cancelado" ? (atual.canceladaEm ?? new Date()) : null },
  });
  if (feito.count === 0) return { ok: false, erros: ["Este pedido não existe mais. Recarregue a página."] };
  return { ok: true, id: compra };
}

/**
 * Cria uma coluna no fluxo, sempre ANTES da ultima. A Devolucao fica fora do
 * fluxo e sempre depois dele, entao conta como "dali para a frente".
 *
 * A ultima encerra a revisao — a mesma regra do quadro de producao —, entao
 * coluna nova entrando no fim mudaria o fim do fluxo sem ninguem pedir. As
 * posicoes sao renumeradas de uma vez: posicao com buraco acaba em duas
 * colunas disputando o mesmo lugar.
 */
export async function criarEtapaRevisao(entrada: unknown): Promise<Resultado> {
  const r = EtapaRevisaoSchema.safeParse(entrada);
  if (!r.success) return { ok: false, erros: r.error.issues.map((i) => i.message) };

  try {
    return await prisma.$transaction(async (tx) => {
      const etapas = await tx.etapaRevisao.findMany({
        orderBy: [{ devolucao: "asc" }, { posicao: "asc" }, { rotulo: "asc" }],
      });
      // Fluxo vazio: a coluna nova e a primeira e tambem a ultima. Math.max
      // porque `length - 1` daria -1 e o Postgres aceitaria a posicao negativa.
      const posicao = Math.max(fluxoDaRevisao(etapas).length - 1, 0);
      const criada = await tx.etapaRevisao.create({
        data: { rotulo: r.data.rotulo, setor: r.data.setor, posicao },
      });
      // Empurra a ultima (e qualquer uma dali para a frente) um lugar adiante.
      const depois = etapas.slice(posicao);
      for (const [i, e] of depois.entries()) {
        const nova = posicao + 1 + i;
        if (e.posicao !== nova) await tx.etapaRevisao.update({ where: { id: e.id }, data: { posicao: nova } });
      }
      return { ok: true as const, id: criada.id };
    });
  } catch (erro) {
    // P2002 e o rotulo repetido: duas colunas de mesmo nome sao duas colunas
    // que ninguem distingue na hora de mover o pedido.
    if (typeof erro === "object" && erro !== null && "code" in erro && erro.code === "P2002") {
      return { ok: false, erros: ["Já existe uma coluna com este nome no fluxo."] };
    }
    return { ok: false, erros: ["Não foi possível criar a coluna. Recarregue e tente de novo."] };
  }
}

/**
 * Faz desta a etapa final: move a coluna para o fim do fluxo.
 *
 * Nao e uma marca propria num campo a parte, de proposito. Quem encerra o
 * fluxo e a ultima coluna — e so isso que `ehEtapaFinalDaRevisao` le, aqui
 * como no quadro de producao. Uma marca separada poderia discordar da posicao,
 * e ai a tela mostraria "etapa final" no meio do caminho.
 *
 * Os pedidos nao se movem junto: a coluna muda de lugar no fluxo, e quem
 * estava nela continua nela.
 */
export async function definirEtapaFinal(etapaId: unknown): Promise<Resultado> {
  const alvo = id(etapaId);
  if (alvo === null) return { ok: false, erros: ["Coluna não informada."] };

  return prisma.$transaction(async (tx) => {
    const etapas = await tx.etapaRevisao.findMany({
      orderBy: [{ devolucao: "asc" }, { posicao: "asc" }, { rotulo: "asc" }],
    });
    const escolhida = etapas.find((e) => e.id === alvo);
    if (escolhida === undefined) {
      return { ok: false as const, erros: ["Esta coluna não existe mais. Recarregue a página."] };
    }
    if (escolhida.devolucao) {
      return { ok: false as const, erros: ["A Devolução fica fora do fluxo e não pode ser a etapa final."] };
    }
    // A ordem nova: o fluxo menos a escolhida, ela no fim do fluxo, e a
    // Devolucao depois. Renumerado de uma vez, pelo mesmo motivo da criacao.
    const fluxo = fluxoDaRevisao(etapas);
    const ordenadas = [
      ...fluxo.filter((e) => e.id !== alvo),
      escolhida,
      ...etapas.filter((e) => e.devolucao),
    ];
    for (const [i, e] of ordenadas.entries()) {
      if (e.posicao !== i) await tx.etapaRevisao.update({ where: { id: e.id }, data: { posicao: i } });
    }
    return { ok: true as const, id: alvo };
  });
}

/**
 * Conclui a conferencia: o pedido esta na etapa final do fluxo (Revisar
 * tecido) e o botao Concluir da entrada no estoque, um rolo por cor boa.
 * Depois disso o card nao anda mais e o pedido vai para o Historico.
 */
export async function concluirRevisao(compraId: unknown): Promise<Resultado> {
  const compra = id(compraId);
  if (compra === null) return { ok: false, erros: ["Pedido não informado."] };

  const atual = await prisma.compra.findUnique({
    where: { id: compra },
    select: {
      etapaRevisao: true,
      revisaoConcluidaEm: true,
      canceladaEm: true,
      cores: { select: { reprovadaEm: true } },
    },
  });
  if (atual === null) return { ok: false, erros: ["Este pedido não existe mais. Recarregue a página."] };
  if (atual.revisaoConcluidaEm !== null) return { ok: false, erros: ["A conferência deste pedido já foi concluída."] };
  if (atual.canceladaEm !== null) return { ok: false, erros: ["Pedido cancelado não entra no estoque."] };
  if (atual.cores.length > 0 && atual.cores.every((c) => c.reprovadaEm !== null)) {
    return { ok: false, erros: ["Todas as cores foram reprovadas: não há o que dar entrada no estoque."] };
  }
  const etapas = await prisma.etapaRevisao.findMany({
    orderBy: [{ devolucao: "asc" }, { posicao: "asc" }, { rotulo: "asc" }],
    select: { id: true, devolucao: true },
  });
  if (!ehEtapaFinalDaRevisao(etapas, atual.etapaRevisao)) {
    return { ok: false, erros: ["Só dá para concluir com o pedido na etapa final do fluxo."] };
  }

  const r = await registrarRolosDaConferenciaConcluida(compra, atual.etapaRevisao);
  if (!r.ok) return r;
  await prisma.compra.update({ where: { id: compra }, data: { revisaoConcluidaEm: new Date() } });
  return { ok: true, id: compra };
}
