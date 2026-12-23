// O banco do estoque de tecidos (P12). Valida pelos schemas de rolos.ts e
// grava via Prisma; quem fala com o Next e acoes-rolos.ts.
import {
  AtualizarRomaneioEnderecoSchema,
  BaixaRoloSchema,
  ContagemBalancoSchema,
  DadosRoloSchema,
  DesmembrarRoloSchema,
  EntradaRolosLoteSchema,
  MoverSetorRoloSchema,
  RevisaoRoloSchema,
  SETORES_PADRAO_ESTOQUE,
  SetorEstoqueSchema,
  StatusRoloSchema,
  ehDisponibilidade,
  ehLocalizacao,
  ehQualidade,
  ehTipoMovimentacao,
  estadoDoBalanco,
  gerarRolosDaCompra,
  proximoCpfFilho,
  saldoDoRolo,
  totalBaixas,
  type ResumoCompraParaEntrada,
  type ResumoOrdemParaBaixa,
  type RoloNaTela,
  type SetorEstoqueNaTela,
} from "@/lib/rolos";
import { ehEtapaFinalDaRevisao } from "@/lib/estoque";
import { prisma } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";

type Transacao = Prisma.TransactionClient;

export type Resultado = { ok: true; id: string } | { ok: false; erros: string[] };
export type ResultadoLote = { ok: true; ids: string[]; cpfs: string[] } | { ok: false; erros: string[] };

const ANO_ATUAL = () => new Date().getFullYear();

const INCLUIR_ROLO = {
  fornecedor: true,
  compra: { select: { id: true, numero: true } },
  roloPai: { select: { id: true, cpf: true } },
  setor: { select: { id: true, rotulo: true } },
  movimentacoes: {
    orderBy: { criadaEm: "desc" as const },
    include: { usuario: { select: { nome: true, sobrenome: true } } },
  },
  contagens: {
    orderBy: { referenciaAno: "desc" as const },
  },
} as const;

type LinhaRolo = Awaited<
  ReturnType<typeof prisma.roloTecido.findFirstOrThrow<{ include: typeof INCLUIR_ROLO }>>
>;

function daBase(l: LinhaRolo, anoBalanco: number): RoloNaTela {
  const contagem = l.contagens.find((c) => c.referenciaAno === anoBalanco) ?? null;
  return {
    id: l.id,
    cpf: l.cpf,
    numeroBase: l.numeroBase,
    roloPaiId: l.roloPaiId,
    roloPaiCpf: l.roloPai?.cpf ?? null,
    compraId: l.compraId,
    compraNumero: l.compra?.numero ?? null,
    fornecedorId: l.fornecedorId,
    fornecedorNome: l.fornecedor?.nome ?? "",
    dataEntrada: l.dataEntrada,
    notaFiscal: l.notaFiscal,
    notaFiscalUrl: l.notaFiscalUrl,
    romaneio: l.romaneio,
    setorId: l.setorId,
    setorRotulo: l.setor?.rotulo ?? "",
    artigo: l.artigo,
    descricao: l.descricao,
    colecao: l.colecao,
    composicao: l.composicao,
    lote: l.lote,
    numeroRoloFornecedor: l.numeroRoloFornecedor,
    corFornecedor: l.corFornecedor,
    corAlpha: l.corAlpha,
    codigoTecidoAlpha: l.codigoTecidoAlpha,
    larguraPadraoM: l.larguraPadraoM?.toNumber() ?? null,
    larguraRevisaoM: l.larguraRevisaoM?.toNumber() ?? null,
    metragemFornecedorM: l.metragemFornecedorM.toNumber(),
    metragemRevisaoM: l.metragemRevisaoM?.toNumber() ?? null,
    precoUnitario: l.precoUnitario?.toNumber() ?? null,
    pesoKg: l.pesoKg?.toNumber() ?? null,
    disponibilidade: ehDisponibilidade(l.disponibilidade) ? l.disponibilidade : "disponivel",
    qualidade: ehQualidade(l.qualidade) ? l.qualidade : "analise",
    localizacao: ehLocalizacao(l.localizacao) ? l.localizacao : "area_espera",
    endereco: l.endereco,
    revisor: l.revisor,
    codigoAvaria: l.codigoAvaria,
    descricaoAvaria: l.descricaoAvaria,
    evidenciaUrl: l.evidenciaUrl,
    revisadoEm: l.revisadoEm,
    movimentacoes: l.movimentacoes.map((m) => ({
      id: m.id,
      tipo: ehTipoMovimentacao(m.tipo) ? m.tipo : "producao",
      quantidadeM: m.quantidadeM.toNumber(),
      ordemNumero: m.ordemNumero,
      referenciaOc: m.referenciaOc,
      observacao: m.observacao,
      autorNome: m.usuario ? `${m.usuario.nome} ${m.usuario.sobrenome}`.trim() : "Sistema",
      criadaEm: m.criadaEm,
    })),
    contagemAtual: contagem
      ? {
          id: contagem.id,
          referenciaAno: contagem.referenciaAno,
          contagem1M: contagem.contagem1M?.toNumber() ?? null,
          responsavel1: contagem.responsavel1,
          contagem2M: contagem.contagem2M?.toNumber() ?? null,
          responsavel2: contagem.responsavel2,
          ajustadoEm: contagem.ajustadoEm,
        }
      : null,
  };
}

function errosDoZod(err: { issues: readonly { message: string }[] }): string[] {
  return err.issues.map((i) => i.message);
}

async function resolverFornecedorId(tx: Transacao, nomeBruto: string): Promise<string | null> {
  const nome = nomeBruto.trim();
  if (nome === "") return null;
  const existente = await tx.fornecedor.findFirst({
    where: { nome: { equals: nome, mode: "insensitive" } },
    select: { id: true },
  });
  if (existente) return existente.id;
  const criado = await tx.fornecedor.create({ data: { nome }, select: { id: true } });
  return criado.id;
}

/** O proximo numero de CPF sugerido (maior numeroBase + 1, ou 1 se o banco estiver vazio). */
export async function proximoNumeroCpf(tx: Transacao | typeof prisma = prisma): Promise<number> {
  const agg = await tx.roloTecido.aggregate({ _max: { numeroBase: true } });
  return (agg._max.numeroBase ?? 0) + 1;
}

export async function listarRolos(anoBalanco = ANO_ATUAL()): Promise<RoloNaTela[]> {
  const linhas = await prisma.roloTecido.findMany({
    include: INCLUIR_ROLO,
    orderBy: [{ numeroBase: "desc" }, { criadoEm: "desc" }],
  });
  return linhas.map((l) => daBase(l, anoBalanco));
}

export async function acharRolo(id: string, anoBalanco = ANO_ATUAL()): Promise<RoloNaTela | null> {
  if (typeof id !== "string" || id.trim() === "") return null;
  const linha = await prisma.roloTecido.findUnique({ where: { id }, include: INCLUIR_ROLO });
  return linha ? daBase(linha, anoBalanco) : null;
}

/** Pedidos de tecido de /compras disponiveis para puxar dados na entrada de rolos. */
export async function listarComprasParaEntrada(): Promise<ResumoCompraParaEntrada[]> {
  const compras = await prisma.compra.findMany({
    where: { tipo: "tecido", canceladaEm: null },
    include: {
      fornecedor: true,
      cores: { where: { reprovadaEm: null }, orderBy: { posicao: "asc" } },
    },
    orderBy: { numero: "desc" },
    take: 60,
  });
  return compras.map((c) => ({
    id: c.id,
    numero: c.numero,
    artigo: c.artigo,
    colecao: c.colecao,
    codigoSistema: c.codigoSistema,
    fornecedor: c.fornecedor.nome,
    composicoes: c.composicoes,
    valor: c.valor?.toNumber() ?? null,
    notaFiscal: c.notaFiscal,
    notaFiscalUrl: c.notaFiscalUrl,
    metrosRecebidos: c.metrosRecebidos?.toNumber() ?? null,
    rolosRecebidos: c.rolosRecebidos ?? null,
    volumesRecebidos: c.volumesRecebidos ?? null,
    cores: c.cores.map((cor) => ({
      corFornecedor: cor.corFornecedor,
      corAlpha: cor.corAlpha,
      quantidade: cor.quantidade?.toNumber() ?? null,
    })),
  }));
}

/** Ordens de producao recentes para autocomplete no dialogo de baixa. */
export async function listarOrdensParaBaixa(): Promise<ResumoOrdemParaBaixa[]> {
  const ordens = await prisma.ordemProducao.findMany({
    include: { ficha: { select: { descricao: true } } },
    orderBy: { criadaEm: "desc" },
    take: 80,
  });
  return ordens.map((o) => ({
    numero: o.numero,
    referencia: o.referencia,
    descricao: o.ficha?.descricao ?? "",
  }));
}

/**
 * Entrada de rolos em lote: cria N rolos numa unica transacao com CPFs
 * sequenciais unicos. Quando `compraId` e informado, herda fornecedor,
 * composicao, NF e preco unitario se nao sobrescritos.
 */
export async function criarRolosEmLote(entrada: unknown): Promise<ResultadoLote> {
  const parsed = EntradaRolosLoteSchema.safeParse(entrada);
  if (!parsed.success) return { ok: false, erros: errosDoZod(parsed.error) };
  const d = parsed.data;

  try {
    const criados = await prisma.$transaction(async (tx) => {
      let fornecedorId: string | null = null;
      let artigo = d.artigo;
      let colecao = d.colecao;
      let composicao = d.composicao;
      let notaFiscal = d.notaFiscal;
      let notaFiscalUrl = d.notaFiscalUrl;
      let codigoTecidoAlpha = d.codigoTecidoAlpha;
      let precoUnitario = d.precoUnitario;

      if (d.compraId) {
        const compra = await tx.compra.findUnique({
          where: { id: d.compraId },
          include: { fornecedor: true },
        });
        if (!compra) {
          throw new Error("Pedido de compra não encontrado.");
        }
        fornecedorId = compra.fornecedorId;
        if (!artigo) artigo = compra.artigo;
        if (!colecao && compra.colecao) colecao = compra.colecao;
        if (!composicao && compra.composicoes.length > 0) composicao = compra.composicoes.join(" / ");
        if (!notaFiscal) notaFiscal = compra.notaFiscal;
        if (!notaFiscalUrl) notaFiscalUrl = compra.notaFiscalUrl;
        if (!codigoTecidoAlpha) codigoTecidoAlpha = compra.codigoSistema;
        if (precoUnitario === null && compra.valor !== null) precoUnitario = compra.valor.toNumber();
      } else if (d.fornecedorNome) {
        fornecedorId = await resolverFornecedorId(tx, d.fornecedorNome);
      }

      const setores = await garantirSetoresPadrao(tx);
      const setorPrincipal = setores.find((s) => s.estoquePrincipal) ?? setores[0] ?? null;
      const inicio = d.primeiroCpf ?? (await proximoNumeroCpf(tx));
      const ids: string[] = [];
      const cpfs: string[] = [];

      for (let i = 0; i < d.rolos.length; i += 1) {
        const item = d.rolos[i];
        const numeroBase = inicio + i;
        const cpf = String(numeroBase);
        const jaExiste = await tx.roloTecido.findUnique({ where: { cpf }, select: { id: true } });
        if (jaExiste) {
          throw new Error(`O CPF ${cpf} já está em uso no estoque.`);
        }

        const criado = await tx.roloTecido.create({
          data: {
            cpf,
            numeroBase,
            compraId: d.compraId,
            fornecedorId,
            setorId: setorPrincipal?.id ?? null,
            dataEntrada: d.dataEntrada ?? new Date(),
            notaFiscal,
            notaFiscalUrl,
            romaneio: "",
            artigo,
            descricao: d.descricao,
            colecao,
            composicao,
            lote: item.lote,
            numeroRoloFornecedor: item.numeroRoloFornecedor,
            corFornecedor: item.corFornecedor,
            corAlpha: item.corAlpha,
            codigoTecidoAlpha,
            larguraPadraoM: item.larguraPadraoM,
            pesoKg: item.pesoKg,
            metragemFornecedorM: item.metragemFornecedorM,
            precoUnitario,
            endereco: item.endereco,
            disponibilidade: "disponivel",
            qualidade: "analise",
            localizacao: item.endereco ? "almoxarifado" : "area_espera",
          },
          select: { id: true, cpf: true },
        });
        ids.push(criado.id);
        cpfs.push(criado.cpf);
      }

      return { ids, cpfs };
    });

    return { ok: true, ids: criados.ids, cpfs: criados.cpfs };
  } catch (e) {
    return { ok: false, erros: [e instanceof Error ? e.message : "Não foi possível gravar os rolos."] };
  }
}

export async function revisarRolo(id: unknown, entrada: unknown): Promise<Resultado> {
  if (typeof id !== "string" || id.trim() === "") return { ok: false, erros: ["Rolo inválido."] };
  const parsed = RevisaoRoloSchema.safeParse(entrada);
  if (!parsed.success) return { ok: false, erros: errosDoZod(parsed.error) };
  const d = parsed.data;

  try {
    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT 1 FROM "RoloTecido" WHERE id = ${id} FOR UPDATE`;
      const rolo = await tx.roloTecido.findUnique({
        where: { id },
        select: { localizacao: true, movimentacoes: { select: { quantidadeM: true } } },
      });
      if (!rolo) throw new Error("Rolo não encontrado.");

      // A metragem revisada vira a base do saldo. Aceita-la abaixo do que ja
      // saiu do rolo deixaria saldo negativo — o mesmo divorcio entre saldo e
      // baixas que a planilha P12 tinha.
      const jaBaixado = totalBaixas(
        rolo.movimentacoes.map((m) => ({ quantidadeM: m.quantidadeM.toNumber() })),
      );
      if (d.metragemRevisaoM < jaBaixado - 0.0001) {
        throw new Error(
          `A metragem revisada (${d.metragemRevisaoM} m) é menor que os ${jaBaixado} m já baixados deste rolo.`,
        );
      }

      await tx.roloTecido.update({
        where: { id },
        data: {
          metragemRevisaoM: d.metragemRevisaoM,
          larguraRevisaoM: d.larguraRevisaoM,
          qualidade: d.qualidade,
          codigoAvaria: d.codigoAvaria,
          descricaoAvaria: d.descricaoAvaria,
          revisor: d.revisor,
          evidenciaUrl: d.evidenciaUrl,
          revisadoEm: new Date(),
          ...(d.qualidade === "devolvido" ? { disponibilidade: "devolvido" } : {}),
          ...(rolo.localizacao === "area_espera" && d.qualidade === "aprovado"
            ? { localizacao: "almoxarifado" }
            : {}),
        },
      });
    });
    return { ok: true, id };
  } catch (e) {
    return { ok: false, erros: [e instanceof Error ? e.message : "Não foi possível salvar a revisão."] };
  }
}

export async function atualizarDadosRolo(id: unknown, entrada: unknown): Promise<Resultado> {
  if (typeof id !== "string" || id.trim() === "") return { ok: false, erros: ["Rolo inválido."] };
  const parsed = DadosRoloSchema.safeParse(entrada);
  if (!parsed.success) return { ok: false, erros: errosDoZod(parsed.error) };
  const { fornecedorNome, ...d } = parsed.data;

  try {
    await prisma.$transaction(async (tx) => {
      const existe = await tx.roloTecido.findUnique({ where: { id }, select: { id: true } });
      if (!existe) throw new Error("Rolo não encontrado.");
      await tx.roloTecido.update({
        where: { id },
        data: { ...d, fornecedorId: await resolverFornecedorId(tx, fornecedorNome) },
      });
    });
    return { ok: true, id };
  } catch (e) {
    return { ok: false, erros: [e instanceof Error ? e.message : "Não foi possível salvar os dados do rolo."] };
  }
}

export async function atualizarStatusRolo(id: unknown, entrada: unknown): Promise<Resultado> {
  if (typeof id !== "string" || id.trim() === "") return { ok: false, erros: ["Rolo inválido."] };
  const parsed = StatusRoloSchema.safeParse(entrada);
  if (!parsed.success) return { ok: false, erros: errosDoZod(parsed.error) };
  const d = parsed.data;

  try {
    const existe = await prisma.roloTecido.findUnique({ where: { id }, select: { id: true } });
    if (!existe) return { ok: false, erros: ["Rolo não encontrado."] };

    await prisma.roloTecido.update({
      where: { id },
      data: {
        disponibilidade: d.disponibilidade,
        localizacao: d.localizacao,
        endereco: d.endereco,
      },
    });
    return { ok: true, id };
  } catch (e) {
    return { ok: false, erros: [e instanceof Error ? e.message : "Não foi possível atualizar o status."] };
  }
}

/**
 * Registra uma movimentacao no ledger do rolo. Nenhuma saida passa do saldo,
 * "ajuste" inclusive — o que o ajuste tem de diferente e poder ser negativo,
 * para estornar. Finaliza o rolo automaticamente quando o saldo chega a zero.
 */
export async function registrarBaixa(
  roloId: unknown,
  entrada: unknown,
  usuarioId: string | null = null,
): Promise<Resultado> {
  if (typeof roloId !== "string" || roloId.trim() === "") return { ok: false, erros: ["Rolo inválido."] };
  const parsed = BaixaRoloSchema.safeParse(entrada);
  if (!parsed.success) return { ok: false, erros: errosDoZod(parsed.error) };
  const d = parsed.data;

  try {
    const movId = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT 1 FROM "RoloTecido" WHERE id = ${roloId} FOR UPDATE`;
      const rolo = await tx.roloTecido.findUnique({
        where: { id: roloId },
        include: { movimentacoes: { select: { quantidadeM: true } } },
      });
      if (!rolo) throw new Error("Rolo não encontrado.");

      const saldoAtual = saldoDoRolo({
        metragemFornecedorM: rolo.metragemFornecedorM.toNumber(),
        metragemRevisaoM: rolo.metragemRevisaoM?.toNumber() ?? null,
        movimentacoes: rolo.movimentacoes.map((m) => ({ quantidadeM: m.quantidadeM.toNumber() })),
      });

      if (d.quantidadeM > saldoAtual + 0.0001) {
        throw new Error(`Baixa de ${d.quantidadeM} m excede o saldo disponível (${saldoAtual} m).`);
      }

      let ordemNumero: string | null = null;
      if (d.ordemNumero) {
        const op = await tx.ordemProducao.findUnique({
          where: { numero: d.ordemNumero },
          select: { numero: true },
        });
        if (!op) throw new Error(`Ordem de produção ${d.ordemNumero} não encontrada.`);
        ordemNumero = op.numero;
      }

      const mov = await tx.movimentacaoRolo.create({
        data: {
          roloId,
          tipo: d.tipo,
          quantidadeM: d.quantidadeM,
          ordemNumero,
          referenciaOc: d.referenciaOc,
          observacao: d.observacao,
          usuarioId,
        },
        select: { id: true },
      });

      const novoSaldo = Math.round((saldoAtual - d.quantidadeM) * 10_000) / 10_000;
      if (novoSaldo <= 0.0001) {
        await tx.roloTecido.update({
          where: { id: roloId },
          data: {
            disponibilidade: d.tipo === "devolucao" ? "devolvido" : "finalizado",
            localizacao: "finalizado",
          },
        });
      }

      return mov.id;
    });

    return { ok: true, id: movId };
  } catch (e) {
    return { ok: false, erros: [e instanceof Error ? e.message : "Não foi possível registrar a baixa."] };
  }
}

/**
 * Desmembra um rolo em um filho vinculado ("<numeroBase>-R", "-R2"...),
 * debitando a metragem do pai na mesma transacao.
 */
export async function desmembrarRolo(
  roloId: unknown,
  entrada: unknown,
  usuarioId: string | null = null,
): Promise<Resultado> {
  if (typeof roloId !== "string" || roloId.trim() === "") return { ok: false, erros: ["Rolo inválido."] };
  const parsed = DesmembrarRoloSchema.safeParse(entrada);
  if (!parsed.success) return { ok: false, erros: errosDoZod(parsed.error) };
  const d = parsed.data;

  try {
    const filhoId = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT 1 FROM "RoloTecido" WHERE id = ${roloId} FOR UPDATE`;
      const pai = await tx.roloTecido.findUnique({
        where: { id: roloId },
        include: { movimentacoes: { select: { quantidadeM: true } } },
      });
      if (!pai) throw new Error("Rolo original não encontrado.");

      const saldoAtual = saldoDoRolo({
        metragemFornecedorM: pai.metragemFornecedorM.toNumber(),
        metragemRevisaoM: pai.metragemRevisaoM?.toNumber() ?? null,
        movimentacoes: pai.movimentacoes.map((m) => ({ quantidadeM: m.quantidadeM.toNumber() })),
      });

      if (d.quantidadeM >= saldoAtual - 0.0001) {
        throw new Error(`Informe uma metragem menor que o saldo atual (${saldoAtual} m) para desmembrar.`);
      }

      const mesmaBase = await tx.roloTecido.findMany({
        where: { numeroBase: pai.numeroBase },
        select: { cpf: true },
      });
      const cpfFilho = proximoCpfFilho(
        pai.numeroBase,
        mesmaBase.map((r) => r.cpf),
      );

      const filho = await tx.roloTecido.create({
        data: {
          cpf: cpfFilho,
          numeroBase: pai.numeroBase,
          roloPaiId: pai.id,
          compraId: pai.compraId,
          fornecedorId: pai.fornecedorId,
          setorId: pai.setorId,
          dataEntrada: pai.dataEntrada,
          notaFiscal: pai.notaFiscal,
          notaFiscalUrl: pai.notaFiscalUrl,
          romaneio: pai.romaneio,
          artigo: pai.artigo,
          descricao: pai.descricao,
          colecao: pai.colecao,
          composicao: pai.composicao,
          lote: pai.lote,
          numeroRoloFornecedor: pai.numeroRoloFornecedor,
          corFornecedor: pai.corFornecedor,
          corAlpha: pai.corAlpha,
          codigoTecidoAlpha: pai.codigoTecidoAlpha,
          larguraPadraoM: pai.larguraPadraoM,
          larguraRevisaoM: pai.larguraRevisaoM,
          metragemFornecedorM: d.quantidadeM,
          metragemRevisaoM: d.quantidadeM,
          precoUnitario: pai.precoUnitario,
          disponibilidade: d.disponibilidade,
          qualidade: d.qualidade,
          localizacao: d.localizacao,
          endereco: d.endereco || pai.endereco,
          revisor: pai.revisor,
          codigoAvaria: pai.codigoAvaria,
          descricaoAvaria: d.observacao || pai.descricaoAvaria,
          evidenciaUrl: pai.evidenciaUrl,
          revisadoEm: pai.revisadoEm,
        },
        select: { id: true },
      });

      await tx.movimentacaoRolo.create({
        data: {
          roloId: pai.id,
          tipo: "desmembramento",
          quantidadeM: d.quantidadeM,
          referenciaOc: cpfFilho,
          observacao: d.observacao || `Desmembrado para o rolo ${cpfFilho}`,
          usuarioId,
        },
      });

      return filho.id;
    });

    return { ok: true, id: filhoId };
  } catch (e) {
    return { ok: false, erros: [e instanceof Error ? e.message : "Não foi possível desmembrar o rolo."] };
  }
}

export async function registrarContagemBalanco(roloId: unknown, entrada: unknown): Promise<Resultado> {
  if (typeof roloId !== "string" || roloId.trim() === "") return { ok: false, erros: ["Rolo inválido."] };
  const parsed = ContagemBalancoSchema.safeParse(entrada);
  if (!parsed.success) return { ok: false, erros: errosDoZod(parsed.error) };
  const d = parsed.data;

  try {
    const existe = await prisma.roloTecido.findUnique({ where: { id: roloId }, select: { id: true } });
    if (!existe) return { ok: false, erros: ["Rolo não encontrado."] };

    const contagem = await prisma.contagemBalanco.upsert({
      where: { roloId_referenciaAno: { roloId, referenciaAno: d.referenciaAno } },
      create: {
        roloId,
        referenciaAno: d.referenciaAno,
        contagem1M: d.contagem1M,
        responsavel1: d.responsavel1,
        contagem2M: d.contagem2M,
        responsavel2: d.responsavel2,
      },
      update: {
        contagem1M: d.contagem1M,
        responsavel1: d.responsavel1,
        contagem2M: d.contagem2M,
        responsavel2: d.responsavel2,
      },
      select: { id: true },
    });

    return { ok: true, id: contagem.id };
  } catch (e) {
    return { ok: false, erros: [e instanceof Error ? e.message : "Não foi possível salvar a contagem."] };
  }
}

/**
 * Aplica o ajuste de balanco quando 1a e 2a contagens coincidem mas divergem
 * do saldo atual, gravando uma movimentacao auditada do tipo "ajuste".
 */
export async function aplicarAjusteBalanco(
  roloId: unknown,
  referenciaAno: unknown,
  usuarioId: string | null = null,
): Promise<Resultado> {
  if (typeof roloId !== "string" || roloId.trim() === "") return { ok: false, erros: ["Rolo inválido."] };
  const anoParsed = ContagemBalancoSchema.shape.referenciaAno.safeParse(referenciaAno);
  if (!anoParsed.success) return { ok: false, erros: ["Ano de referência do balanço inválido."] };
  const ano = anoParsed.data;

  try {
    const movId = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT 1 FROM "RoloTecido" WHERE id = ${roloId} FOR UPDATE`;
      const rolo = await tx.roloTecido.findUnique({
        where: { id: roloId },
        include: {
          movimentacoes: { select: { quantidadeM: true } },
          contagens: { where: { referenciaAno: ano } },
        },
      });
      if (!rolo) throw new Error("Rolo não encontrado.");
      const contagem = rolo.contagens[0];
      if (!contagem) throw new Error("Nenhuma contagem encontrada para este ano.");

      const saldoAtual = saldoDoRolo({
        metragemFornecedorM: rolo.metragemFornecedorM.toNumber(),
        metragemRevisaoM: rolo.metragemRevisaoM?.toNumber() ?? null,
        movimentacoes: rolo.movimentacoes.map((m) => ({ quantidadeM: m.quantidadeM.toNumber() })),
      });
      const c1 = contagem.contagem1M?.toNumber() ?? null;
      const c2 = contagem.contagem2M?.toNumber() ?? null;
      const estado = estadoDoBalanco(saldoAtual, c1, c2);

      if (estado !== "ajustar" || c1 === null) {
        throw new Error("A contagem precisa estar confirmada (1ª igual à 2ª) e diferente do saldo para ajustar.");
      }

      // Diferenca positiva baixa estoque; negativa repoe estoque.
      const diferenca = Math.round((saldoAtual - c1) * 10_000) / 10_000;
      const mov = await tx.movimentacaoRolo.create({
        data: {
          roloId,
          tipo: "ajuste",
          quantidadeM: diferenca,
          referenciaOc: `BALANCO-${ano}`,
          observacao: `Ajuste de balanço ${ano}: saldo ${saldoAtual} m → contado ${c1} m`,
          usuarioId,
        },
        select: { id: true },
      });

      await tx.contagemBalanco.update({
        where: { id: contagem.id },
        data: { ajustadoEm: new Date() },
      });

      if (c1 <= 0.0001) {
        await tx.roloTecido.update({
          where: { id: roloId },
          data: { disponibilidade: "finalizado", localizacao: "finalizado" },
        });
      }

      return mov.id;
    });

    return { ok: true, id: movId };
  } catch (e) {
    return { ok: false, erros: [e instanceof Error ? e.message : "Não foi possível aplicar o ajuste."] };
  }
}

/**
 * Exclui fisicamente apenas rolos sem movimentacoes (erros recem-lancados).
 * Rolos com historico devem ser desabilitados para preservar rastreabilidade.
 */
export async function excluirRolo(id: unknown): Promise<Resultado> {
  if (typeof id !== "string" || id.trim() === "") return { ok: false, erros: ["Rolo inválido."] };
  try {
    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT 1 FROM "RoloTecido" WHERE id = ${id} FOR UPDATE`;
      const rolo = await tx.roloTecido.findUnique({
        where: { id },
        include: { _count: { select: { movimentacoes: true, filhos: true } } },
      });
      if (!rolo) throw new Error("Rolo não encontrado.");
      if (rolo._count.movimentacoes > 0 || rolo._count.filhos > 0) {
        throw new Error(
          "Este rolo já possui baixas ou desmembramentos. Altere o status para Desabilitado em vez de excluir.",
        );
      }
      await tx.roloTecido.delete({ where: { id } });
    });
    return { ok: true, id };
  } catch (e) {
    return { ok: false, erros: [e instanceof Error ? e.message : "Não foi possível excluir o rolo."] };
  }
}

// ---------------------------------------------------------------------------
// Setores do Kanban de Estoque de Tecidos (Ponto 11)
// ---------------------------------------------------------------------------

export async function garantirSetoresPadrao(
  tx: Transacao | typeof prisma = prisma,
): Promise<SetorEstoqueNaTela[]> {
  const qtd = await tx.setorEstoque.count();
  if (qtd === 0) {
    await tx.setorEstoque.createMany({
      data: SETORES_PADRAO_ESTOQUE.map((s) => ({
        rotulo: s.rotulo,
        cor: s.cor,
        posicao: s.posicao,
        estoquePrincipal: s.estoquePrincipal,
      })),
      skipDuplicates: true,
    });
  }
  const linhas = await tx.setorEstoque.findMany({
    orderBy: [{ posicao: "asc" }, { rotulo: "asc" }],
  });
  return linhas.map((s) => ({
    id: s.id,
    rotulo: s.rotulo,
    cor: s.cor,
    posicao: s.posicao,
    estoquePrincipal: s.estoquePrincipal,
  }));
}

export async function listarSetoresEstoque(): Promise<SetorEstoqueNaTela[]> {
  return garantirSetoresPadrao(prisma);
}

export async function criarSetorEstoque(entrada: unknown): Promise<Resultado> {
  const parsed = SetorEstoqueSchema.safeParse(entrada);
  if (!parsed.success) return { ok: false, erros: errosDoZod(parsed.error) };
  const d = parsed.data;

  try {
    const setores = await garantirSetoresPadrao(prisma);
    if (
      setores.some(
        (s) => s.rotulo.toLocaleLowerCase("pt-BR") === d.rotulo.toLocaleLowerCase("pt-BR"),
      )
    ) {
      return { ok: false, erros: [`Já existe um setor chamado "${d.rotulo}".`] };
    }
    const criado = await prisma.setorEstoque.create({
      data: {
        rotulo: d.rotulo,
        cor: d.cor,
        posicao: setores.length,
        estoquePrincipal: false,
      },
      select: { id: true },
    });
    return { ok: true, id: criado.id };
  } catch (e) {
    if (typeof e === "object" && e !== null && "code" in e && e.code === "P2002") {
      return { ok: false, erros: [`Já existe um setor chamado "${d.rotulo}".`] };
    }
    return { ok: false, erros: [e instanceof Error ? e.message : "Não foi possível criar o setor."] };
  }
}

export async function renomearSetorEstoque(id: unknown, entrada: unknown): Promise<Resultado> {
  if (typeof id !== "string" || id.trim() === "") return { ok: false, erros: ["Setor inválido."] };
  const parsed = SetorEstoqueSchema.safeParse(entrada);
  if (!parsed.success) return { ok: false, erros: errosDoZod(parsed.error) };
  const d = parsed.data;

  try {
    const setores = await garantirSetoresPadrao(prisma);
    if (!setores.some((s) => s.id === id)) {
      return { ok: false, erros: ["Este setor não existe mais."] };
    }
    if (
      setores.some(
        (s) => s.id !== id && s.rotulo.toLocaleLowerCase("pt-BR") === d.rotulo.toLocaleLowerCase("pt-BR"),
      )
    ) {
      return { ok: false, erros: [`Já existe um setor chamado "${d.rotulo}".`] };
    }
    await prisma.setorEstoque.update({
      where: { id },
      data: { rotulo: d.rotulo, cor: d.cor },
    });
    return { ok: true, id };
  } catch (e) {
    if (typeof e === "object" && e !== null && "code" in e && e.code === "P2002") {
      return { ok: false, erros: [`Já existe um setor chamado "${d.rotulo}".`] };
    }
    return { ok: false, erros: [e instanceof Error ? e.message : "Não foi possível renomear o setor."] };
  }
}

export async function excluirSetorEstoque(id: unknown): Promise<Resultado> {
  if (typeof id !== "string" || id.trim() === "") return { ok: false, erros: ["Setor inválido."] };

  try {
    await prisma.$transaction(async (tx) => {
      const setores = await garantirSetoresPadrao(tx);
      const alvo = setores.find((s) => s.id === id);
      if (!alvo) throw new Error("Este setor não existe mais.");
      if (alvo.estoquePrincipal) {
        throw new Error(`${alvo.rotulo} é o estoque principal e não pode ser excluído.`);
      }
      const principal = setores.find((s) => s.estoquePrincipal) ?? setores.find((s) => s.id !== id);
      if (!principal) throw new Error("Não há setor principal para receber os rolos.");

      await tx.roloTecido.updateMany({
        where: { setorId: id },
        data: { setorId: principal.id },
      });
      await tx.setorEstoque.delete({ where: { id } });

      const restantes = setores.filter((s) => s.id !== id);
      for (const [i, s] of restantes.entries()) {
        if (s.posicao !== i) {
          await tx.setorEstoque.update({ where: { id: s.id }, data: { posicao: i } });
        }
      }
    });
    return { ok: true, id };
  } catch (e) {
    return { ok: false, erros: [e instanceof Error ? e.message : "Não foi possível excluir o setor."] };
  }
}

/**
 * Reordena colunas do Kanban de estoque. Aceita tanto o indice numerico de
 * destino (0..N-1) quanto o id da coluna de destino (como moverEtapa).
 */
export async function moverPosicaoSetorEstoque(
  id: unknown,
  novaPosicao: unknown,
): Promise<{ ok: true } | { ok: false; erros: string[] }> {
  if (typeof id !== "string" || id.trim() === "") {
    return { ok: false, erros: ["Setor não informado."] };
  }

  const setores = await garantirSetoresPadrao(prisma);
  const de = setores.findIndex((s) => s.id === id);
  if (de === -1) return { ok: false, erros: ["Este setor não existe mais."] };

  const movido = setores[de];
  const sem = setores.filter((s) => s.id !== id);
  let indice: number;

  if (typeof novaPosicao === "number" && Number.isInteger(novaPosicao)) {
    indice = Math.max(0, Math.min(sem.length, novaPosicao));
  } else if (typeof novaPosicao === "string" && novaPosicao.trim() !== "") {
    if (novaPosicao === id) return { ok: true };
    const para = setores.findIndex((s) => s.id === novaPosicao);
    if (para === -1) return { ok: false, erros: ["Setor de destino não encontrado."] };
    const alvo = sem.findIndex((s) => s.id === novaPosicao);
    indice = de < para ? alvo + 1 : alvo;
  } else {
    return { ok: false, erros: ["Posição de destino inválida."] };
  }

  const nova = [...sem.slice(0, indice), movido, ...sem.slice(indice)];
  await prisma.$transaction(async (tx) => {
    for (const [i, s] of nova.entries()) {
      if (s.posicao !== i) {
        await tx.setorEstoque.update({ where: { id: s.id }, data: { posicao: i } });
      }
    }
  });
  return { ok: true };
}

export async function moverRoloDeSetor(
  roloId: unknown,
  entrada: unknown,
  usuarioId: string | null = null,
): Promise<Resultado> {
  if (typeof roloId !== "string" || roloId.trim() === "") return { ok: false, erros: ["Rolo inválido."] };
  const parsed = MoverSetorRoloSchema.safeParse(entrada);
  if (!parsed.success) return { ok: false, erros: errosDoZod(parsed.error) };
  const d = parsed.data;

  try {
    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT 1 FROM "RoloTecido" WHERE id = ${roloId} FOR UPDATE`;
      const [rolo, setor] = await Promise.all([
        tx.roloTecido.findUnique({
          where: { id: roloId },
          include: { movimentacoes: { select: { quantidadeM: true } } },
        }),
        tx.setorEstoque.findUnique({
          where: { id: d.setorId },
          select: { id: true, rotulo: true, estoquePrincipal: true },
        }),
      ]);
      if (!rolo) throw new Error("Rolo não encontrado.");
      if (!setor) throw new Error("Setor de destino não encontrado.");

      const saldoAtual = saldoDoRolo({
        metragemFornecedorM: rolo.metragemFornecedorM.toNumber(),
        metragemRevisaoM: rolo.metragemRevisaoM?.toNumber() ?? null,
        movimentacoes: rolo.movimentacoes.map((m) => ({ quantidadeM: m.quantidadeM.toNumber() })),
      });

      const zerou = d.metragemAtualM !== undefined && d.metragemAtualM <= 0.0001;
      const novaLocalizacao = zerou
        ? "finalizado"
        : setor.estoquePrincipal
          ? "almoxarifado"
          : rolo.localizacao === "area_espera"
            ? "almoxarifado"
            : rolo.localizacao;

      await tx.roloTecido.update({
        where: { id: roloId },
        data: {
          setorId: setor.id,
          localizacao: novaLocalizacao,
          ...(zerou ? { disponibilidade: "finalizado" } : {}),
          ...(d.endereco !== undefined ? { endereco: d.endereco } : {}),
        },
      });

      if (d.metragemAtualM !== undefined) {
        const diferenca = Math.round((saldoAtual - d.metragemAtualM) * 10_000) / 10_000;
        if (Math.abs(diferenca) > 0.001) {
          await tx.movimentacaoRolo.create({
            data: {
              roloId,
              tipo: "ajuste",
              quantidadeM: diferenca,
              observacao: `Atualização de metragem ao mover para ${setor.rotulo}`,
              usuarioId,
            },
          });
        }
      }
    });
    return { ok: true, id: roloId };
  } catch (e) {
    return { ok: false, erros: [e instanceof Error ? e.message : "Não foi possível mover o rolo."] };
  }
}

export async function atualizarRomaneioEndereco(
  roloId: unknown,
  entrada: unknown,
): Promise<Resultado> {
  if (typeof roloId !== "string" || roloId.trim() === "") return { ok: false, erros: ["Rolo inválido."] };
  const parsed = AtualizarRomaneioEnderecoSchema.safeParse(entrada);
  if (!parsed.success) return { ok: false, erros: errosDoZod(parsed.error) };
  const d = parsed.data;

  try {
    const existe = await prisma.roloTecido.findUnique({ where: { id: roloId }, select: { id: true } });
    if (!existe) return { ok: false, erros: ["Rolo não encontrado."] };

    await prisma.roloTecido.update({
      where: { id: roloId },
      data: {
        ...(d.romaneio !== undefined ? { romaneio: d.romaneio } : {}),
        ...(d.endereco !== undefined ? { endereco: d.endereco } : {}),
      },
    });
    return { ok: true, id: roloId };
  } catch (e) {
    return {
      ok: false,
      erros: [e instanceof Error ? e.message : "Não foi possível atualizar romaneio/endereço."],
    };
  }
}

/**
 * Entrada automatica de rolos ao concluir a conferencia de um pedido (Pontos 4, 6, 7 e 8).
 * Idempotente por `compraId`: se a compra ja gerou rolos, nao duplica.
 */
export async function registrarRolosDaConferenciaConcluida(
  compraId: string,
  etapaDestinoId: string,
): Promise<{ ok: true; criados: number; cpfs?: string[] } | { ok: false; erros: string[] }> {
  if (typeof compraId !== "string" || compraId.trim() === "") {
    return { ok: true, criados: 0 };
  }
  if (typeof etapaDestinoId !== "string" || etapaDestinoId.trim() === "") {
    return { ok: true, criados: 0 };
  }

  try {
    const etapas = await prisma.etapaRevisao.findMany({
      orderBy: [{ devolucao: "asc" }, { posicao: "asc" }, { rotulo: "asc" }],
      select: { id: true, devolucao: true },
    });
    if (!ehEtapaFinalDaRevisao(etapas, etapaDestinoId)) {
      return { ok: true, criados: 0 };
    }

    const resultado = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT 1 FROM "Compra" WHERE id = ${compraId} FOR UPDATE`;
      const jaCriados = await tx.roloTecido.count({ where: { compraId } });
      if (jaCriados > 0) return { criados: 0, cpfs: [] as string[] };

      const compra = await tx.compra.findUnique({
        where: { id: compraId },
        include: {
          fornecedor: true,
          cores: { orderBy: { posicao: "asc" } },
        },
      });
      if (!compra || compra.canceladaEm !== null || compra.tipo !== "tecido") {
        return { criados: 0, cpfs: [] as string[] };
      }

      const setores = await garantirSetoresPadrao(tx);
      const principal = setores.find((s) => s.estoquePrincipal) ?? setores[0] ?? null;
      const primeiroCpf = await proximoNumeroCpf(tx);

      const gerados = gerarRolosDaCompra(
        {
          id: compra.id,
          fornecedorId: compra.fornecedorId,
          chegadaEm: compra.chegadaEm,
          notaFiscal: compra.notaFiscal,
          notaFiscalUrl: compra.notaFiscalUrl,
          valor: compra.valor?.toNumber() ?? null,
          artigo: compra.artigo,
          colecao: compra.colecao,
          codigoSistema: compra.codigoSistema,
          composicoes: compra.composicoes,
          metrosRecebidos: compra.metrosRecebidos?.toNumber() ?? null,
          rolosRecebidos: compra.rolosRecebidos,
          cores: compra.cores.map((c) => ({
            corFornecedor: c.corFornecedor,
            corAlpha: c.corAlpha,
            quantidade: c.quantidade?.toNumber() ?? null,
            chegou: c.chegou,
            reprovadaEm: c.reprovadaEm,
            quantidadeRecebida: c.quantidadeRecebida?.toNumber() ?? null,
          })),
        },
        primeiroCpf,
      );

      const cpfs: string[] = [];
      for (const rolo of gerados) {
        await tx.roloTecido.create({
          data: {
            cpf: rolo.cpf,
            numeroBase: rolo.numeroBase,
            compraId: rolo.compraId,
            fornecedorId: rolo.fornecedorId,
            setorId: principal?.id ?? null,
            dataEntrada: rolo.dataEntrada,
            notaFiscal: rolo.notaFiscal,
            notaFiscalUrl: rolo.notaFiscalUrl,
            romaneio: "",
            endereco: "",
            artigo: rolo.artigo,
            descricao: rolo.descricao,
            colecao: rolo.colecao,
            composicao: rolo.composicao,
            codigoTecidoAlpha: rolo.codigoTecidoAlpha,
            precoUnitario: rolo.precoUnitario,
            corFornecedor: rolo.corFornecedor,
            corAlpha: rolo.corAlpha,
            metragemFornecedorM: rolo.metragemFornecedorM,
            disponibilidade: "disponivel",
            qualidade: "aprovado",
            localizacao: "almoxarifado",
          },
        });
        cpfs.push(rolo.cpf);
      }

      return { criados: cpfs.length, cpfs };
    });

    return { ok: true, criados: resultado.criados, cpfs: resultado.cpfs };
  } catch (e) {
    return {
      ok: false,
      erros: [
        e instanceof Error
          ? e.message
          : "Não foi possível gerar os rolos da conferência concluída.",
      ],
    };
  }
}
