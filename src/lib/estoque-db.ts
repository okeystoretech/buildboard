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
  ETAPAS_PADRAO_REVISAO,
  EtapaRevisaoSchema,
  MAXIMO_MOTIVO_REPROVACAO,
  MotivoReprovacaoSchema,
  type EtapaRevisaoNaTela,
  type EventoRevisaoNaTela,
} from "@/lib/estoque";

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
  const etapas = await prisma.etapaRevisao.findMany({
    orderBy: [{ posicao: "asc" }, { rotulo: "asc" }],
  });
  return etapas.map((e) => ({ id: e.id, rotulo: e.rotulo, setor: e.setor, posicao: e.posicao }));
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
 * alcancar a ultima coluna: quem confere a chegada e o Registro de compras,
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
 * exatamente o que a aba Devolucao de pedidos le, cor por cor. A linha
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

  const atual = await prisma.compra.findUnique({ where: { id: compra }, select: { etapaRevisao: true } });
  if (atual === null) return { ok: false, erros: ["Este pedido não existe mais. Recarregue a página."] };

  const feito = await prisma.corDaCompra.updateMany({
    where: { compraId: compra, posicao: { in: posicoes as number[] } },
    // A etapa so e gravada ao reprovar: desfazer apaga as duas pontas, senao
    // sobra em qual coluna o rolo caiu de uma reprovacao que nao existe mais.
    data: reprovar
      ? { reprovadaEm: new Date(), reprovadaNaEtapa: atual.etapaRevisao, reprovadaMotivo: texto.data }
      : { reprovadaEm: null, reprovadaNaEtapa: "", reprovadaMotivo: "" },
  });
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

  if (etapa !== "" && (await prisma.etapaRevisao.count({ where: { id: etapa } })) === 0) {
    return { ok: false, erros: ["Esta coluna não existe mais. Recarregue a página."] };
  }
  const antes = await prisma.compra.findUnique({ where: { id: compra }, select: { etapaRevisao: true } });
  if (antes === null) return { ok: false, erros: ["Este pedido não existe mais. Recarregue a página."] };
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

  if ((await prisma.etapaRevisao.count({ where: { id: etapa } })) === 0) {
    return { ok: false, erros: ["Esta coluna não existe mais. Recarregue a página."] };
  }
  const antes = await prisma.compra.findUnique({ where: { id: compra }, select: { etapaRevisao: true } });
  if (antes === null) return { ok: false, erros: ["Este pedido não existe mais. Recarregue a página."] };

  await prisma.$transaction([
    prisma.compra.update({
      where: { id: compra },
      data: {
        etapaRevisao: etapa,
        metrosRecebidos: r.data.metros,
        volumesRecebidos: r.data.volumes,
        rolosRecebidos: r.data.rolos,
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
 * Cancela o pedido, ou o reativa.
 *
 * Guardado como data e nao como booleano: pedido de compra e papel que a casa
 * confere meses depois, e "quando foi cancelado" e a primeira pergunta de quem
 * acha o pedido parado na lista.
 *
 * Reativar existe porque cancelar e um clique e engano acontece — sem isto, o
 * conserto seria no banco. Nao e exclusao: o pedido fica na lista, e e o
 * `excluirCompra` do Registro de compras que o apaga de vez.
 */
export async function cancelarPedido(compraId: unknown, cancelar: unknown): Promise<Resultado> {
  const compra = id(compraId);
  if (compra === null) return { ok: false, erros: ["Pedido não informado."] };
  if (typeof cancelar !== "boolean") return { ok: false, erros: ["Diga se é para cancelar ou reativar."] };

  const feito = await prisma.compra.updateMany({
    where: { id: compra },
    data: { canceladaEm: cancelar ? new Date() : null },
  });
  if (feito.count === 0) return { ok: false, erros: ["Este pedido não existe mais. Recarregue a página."] };
  return { ok: true, id: compra };
}

/**
 * Cria uma coluna no fluxo, sempre ANTES da ultima.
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
      const etapas = await tx.etapaRevisao.findMany({ orderBy: [{ posicao: "asc" }, { rotulo: "asc" }] });
      // Fluxo vazio: a coluna nova e a primeira e tambem a ultima. Math.max
      // porque `length - 1` daria -1 e o Postgres aceitaria a posicao negativa.
      const posicao = Math.max(etapas.length - 1, 0);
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
    const etapas = await tx.etapaRevisao.findMany({ orderBy: [{ posicao: "asc" }, { rotulo: "asc" }] });
    if (!etapas.some((e) => e.id === alvo)) {
      return { ok: false as const, erros: ["Esta coluna não existe mais. Recarregue a página."] };
    }
    // A ordem nova: todas menos a escolhida, e ela no fim. Renumerado de uma
    // vez, pelo mesmo motivo da criacao.
    const ordenadas = [...etapas.filter((e) => e.id !== alvo), ...etapas.filter((e) => e.id === alvo)];
    for (const [i, e] of ordenadas.entries()) {
      if (e.posicao !== i) await tx.etapaRevisao.update({ where: { id: e.id }, data: { posicao: i } });
    }
    return { ok: true as const, id: alvo };
  });
}
