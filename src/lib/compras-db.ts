// O banco das compras. Valida pelo CompraSchema e grava; quem decide o que e
// um pedido valido e compras.ts, e quem fala com o Next e acoes-compras.ts.
import {
  CompraSchema,
  FornecedorSchema,
  NotaFiscalSchema,
  ehFrete,
  ehSituacao,
  ehTipoDeCompra,
  formatarNumeroCompra,
  type CompraNaTela,
  type DadosCompra,
  type FornecedorNaTela,
} from "@/lib/compras";
import { prisma } from "@/lib/db";
import { normalizar } from "@/lib/busca";
import {
  MAXIMO_BYTES_CSV,
  lerPlanilhaDeFornecedores,
  textoDaPlanilha,
} from "@/lib/fornecedores-csv";
import type { Prisma } from "@/generated/prisma/client";

/** O cliente de dentro de uma transacao: o mesmo prisma, sem abrir outra. */
type Transacao = Prisma.TransactionClient;

export type Resultado = { ok: true; id: string } | { ok: false; erros: string[] };

const COM_CORES = { cores: { orderBy: { posicao: "asc" } }, fornecedor: true } as const;

type LinhaCompra = Awaited<ReturnType<typeof prisma.compra.findFirstOrThrow<{ include: typeof COM_CORES }>>>;

/**
 * Do banco para o dominio.
 *
 * toNumber porque as colunas sao Decimal: exatas no banco, number na tela —
 * o mesmo caminho que a materia-prima da ficha ja faz.
 */
function daBase(l: LinhaCompra): CompraNaTela {
  return {
    id: l.id,
    numero: l.numero,
    criadaEm: l.criadaEm,
    // Mesma leitura do freteModo: a coluna e String livre e o dominio promete
    // tecido ou aviamento. Linha mais velha que a pergunta volta como tecido,
    // que e o que a casa comprava antes de ela existir.
    tipo: ehTipoDeCompra(l.tipo) ? l.tipo : "tecido",
    artigo: l.artigo,
    codigoSistema: l.codigoSistema,
    colecao: l.colecao,
    // O nome e nao o id: a tela e o formulario falam de fornecedor pelo nome,
    // e quem o resolve para cadastro e este arquivo.
    fornecedor: l.fornecedor.nome,
    fornecedorCodigo: l.fornecedor.codigo,
    valor: l.valor?.toNumber() ?? null,
    composicoes: l.composicoes,
    gramaturas: l.gramaturas,
    // A coluna e String livre, o dominio promete CIF ou FOB. Um valor que nao
    // seja nenhum dos dois (linha mais velha que a regra, carga a mao) vira
    // "a negociar" em vez de chegar a tela como frete que nao existe.
    freteModo: ehFrete(l.freteModo) ? l.freteModo : null,
    freteValor: l.freteValor?.toNumber() ?? null,
    formaPagamento: l.formaPagamento,
    condicoesPagamento: l.condicoesPagamento,
    prazo: l.prazo,
    chegadaEm: l.chegadaEm,
    pedidoAlpha: l.pedidoAlpha,
    notaFiscal: l.notaFiscal,
    notaFiscalUrl: l.notaFiscalUrl,
    // Lidos aqui mas ausentes do paraBanco: criar e editar pedido nao tocam
    // nos campos do estoque, entao gravar pelo lapis nao desfaz a revisao nem
    // ressuscita pedido cancelado.
    etapaRevisao: l.etapaRevisao,
    // O CHECK do banco ja garante um dos quatro; o estreitamento e para o tipo.
    situacao: ehSituacao(l.situacao) ? l.situacao : "espera",
    canceladaEm: l.canceladaEm,
    revisaoConcluidaEm: l.revisaoConcluidaEm,
    metrosRecebidos: l.metrosRecebidos?.toNumber() ?? null,
    volumesRecebidos: l.volumesRecebidos,
    rolosRecebidos: l.rolosRecebidos,
    cores: l.cores.map((c) => ({
      posicao: c.posicao,
      corFornecedor: c.corFornecedor,
      corAlpha: c.corAlpha,
      quantidade: c.quantidade?.toNumber() ?? null,
      chegou: c.chegou,
      amostraUrl: c.amostraUrl,
      amostraAlt: c.amostraAlt ?? "",
      reprovadaEm: c.reprovadaEm,
      reprovadaNaEtapa: c.reprovadaNaEtapa,
      reprovadaMotivo: c.reprovadaMotivo,
      quantidadeRecebida: c.quantidadeRecebida?.toNumber() ?? null,
    })),
  };
}

/** Os campos do pedido, sem as cores: e o que create e update compartilham. */
function paraBanco(d: DadosCompra, fornecedorId: string) {
  return {
    numero: d.numero,
    tipo: d.tipo,
    artigo: d.artigo,
    codigoSistema: d.codigoSistema,
    colecao: d.colecao,
    fornecedorId,
    valor: d.valor,
    composicoes: d.composicoes,
    gramaturas: d.gramaturas,
    freteModo: d.freteModo,
    freteValor: d.freteValor,
    formaPagamento: d.formaPagamento,
    condicoesPagamento: d.condicoesPagamento,
    prazo: d.prazo,
    chegadaEm: d.chegadaEm,
    pedidoAlpha: d.pedidoAlpha,
    notaFiscal: d.notaFiscal,
    notaFiscalUrl: d.notaFiscalUrl,
  };
}

/** A posicao sai do indice da lista: e a ordem em que a tela as desenha. */
const cores = (d: DadosCompra) =>
  d.cores.map((c, i) => ({
    posicao: i,
    corFornecedor: c.corFornecedor,
    corAlpha: c.corAlpha,
    quantidade: c.quantidade,
    amostraUrl: c.amostraUrl,
    amostraAlt: c.amostraAlt,
  }));

/**
 * O id do fornecedor desse nome, criando o cadastro se ele ainda nao existe.
 *
 * Sem caixa alta ou baixa: "dohler" digitado as pressas e o mesmo fornecedor
 * que "Dohler", e dois cadastros partiriam ao meio o que a casa comprou dele.
 * O nome do PRIMEIRO cadastro fica — quem o quiser com outra grafia muda na
 * aba de fornecedores, num lugar so.
 */
async function garantirFornecedor(nome: string, tx: Transacao): Promise<string> {
  const achado = await tx.fornecedor.findFirst({ where: { nome: { equals: nome, mode: "insensitive" } } });
  if (achado !== null) return achado.id;
  return (await tx.fornecedor.create({ data: { nome } })).id;
}

/**
 * A recusa em frase, para o que o banco barra e a tela precisa explicar.
 *
 * P2002 e a chave unica: o numero do pedido ja esta em uso. Vem do banco e
 * nao de uma leitura anterior porque entre ler e gravar cabe outra pessoa
 * gravando o mesmo numero.
 */
function recusaDeGravacao(erro: unknown, numero: number): string[] {
  if (typeof erro === "object" && erro !== null && "code" in erro && erro.code === "P2002") {
    return [`Já existe o pedido ${formatarNumeroCompra(numero)}. Troque o número no alto da folha.`];
  }
  // A chave (compraId, posicao) tambem cai aqui quando as cores colidem.
  return ["Não foi possível gravar este pedido. Recarregue e tente de novo."];
}

/**
 * O numero que o formulario propoe para o pedido novo: o maior ja usado mais
 * um. Nao e sequencia do banco porque o numero se digita — quem lancar o 312
 * do caderno do fornecedor faria a sequencia mentir a partir dali.
 */
export async function proximoNumero(): Promise<number> {
  const maior = (await prisma.compra.aggregate({ _max: { numero: true } }))._max.numero;
  return (maior ?? 0) + 1;
}

/** Os pedidos, do mais novo para o mais velho: compra recente e a que se confere. */
export async function listarCompras(): Promise<CompraNaTela[]> {
  // Pelo numero e nao pela data: dois pedidos registrados no mesmo instante
  // empatam em criadaEm, e empate deixa a lista trocando de ordem sozinha
  // entre uma carga e outra. O numero e sequencia, entao nao empata.
  const linhas = await prisma.compra.findMany({ include: COM_CORES, orderBy: { numero: "desc" } });
  return linhas.map(daBase);
}

export async function acharCompra(id: string): Promise<CompraNaTela | null> {
  const l = await prisma.compra.findUnique({ where: { id }, include: COM_CORES });
  return l === null ? null : daBase(l);
}

export async function criarCompra(entrada: unknown): Promise<Resultado> {
  const r = CompraSchema.safeParse(entrada);
  if (!r.success) return { ok: false, erros: r.error.issues.map((i) => i.message) };

  try {
    // Numa transacao so com o cadastro do fornecedor: se a gravacao do pedido
    // for recusada pelo numero repetido, o fornecedor que ela inventou no
    // caminho nao pode ficar no cadastro.
    const criada = await prisma.$transaction(async (tx) => {
      const fornecedorId = await garantirFornecedor(r.data.fornecedor, tx);
      return tx.compra.create({
        data: { ...paraBanco(r.data, fornecedorId), cores: { create: cores(r.data) } },
      });
    });
    return { ok: true, id: criada.id };
  } catch (erro) {
    return { ok: false, erros: recusaDeGravacao(erro, r.data.numero) };
  }
}

/**
 * Edita o pedido inteiro, cores incluidas.
 *
 * As cores saem e entram de novo na mesma transacao, em vez de um diff linha
 * a linha: a posicao e o indice na lista, entao tirar a cor 2 de cinco
 * renumera tres linhas de qualquer jeito. Diff daria o mesmo resultado por um
 * caminho mais dificil de conferir.
 */
export async function editarCompra(id: unknown, entrada: unknown): Promise<Resultado> {
  if (typeof id !== "string" || id.trim() === "") return { ok: false, erros: ["Este pedido não existe mais."] };
  const r = CompraSchema.safeParse(entrada);
  if (!r.success) return { ok: false, erros: r.error.issues.map((i) => i.message) };

  if ((await prisma.compra.count({ where: { id } })) === 0) {
    return { ok: false, erros: ["Este pedido não existe mais."] };
  }

  try {
    await prisma.$transaction(async (tx) => {
      const fornecedorId = await garantirFornecedor(r.data.fornecedor, tx);
      // Nem a reprovacao nem a chegada passam pela folha — ela nao pergunta,
      // e o cliente nao deveria poder afirmar nenhuma das duas. Entao sao
      // lidas antes do apaga-e-recria e repostas por posicao. Tirar uma cor do
      // meio renumera as de baixo e as duas andam junto: o lapis mexe na
      // negociacao, e a conferencia da doca fica onde estava.
      const conferidas = await tx.corDaCompra.findMany({
        where: {
          compraId: id,
          OR: [{ reprovadaEm: { not: null } }, { chegou: true }, { quantidadeRecebida: { not: null } }],
        },
        select: {
          posicao: true,
          chegou: true,
          reprovadaEm: true,
          reprovadaNaEtapa: true,
          reprovadaMotivo: true,
          quantidadeRecebida: true,
        },
      });
      await tx.corDaCompra.deleteMany({ where: { compraId: id } });
      await tx.compra.update({
        where: { id },
        data: { ...paraBanco(r.data, fornecedorId), cores: { create: cores(r.data) } },
      });
      for (const v of conferidas) {
        await tx.corDaCompra.updateMany({
          where: { compraId: id, posicao: v.posicao },
          data: {
            chegou: v.chegou,
            reprovadaEm: v.reprovadaEm,
            reprovadaNaEtapa: v.reprovadaNaEtapa,
            reprovadaMotivo: v.reprovadaMotivo,
            quantidadeRecebida: v.quantidadeRecebida,
          },
        });
      }
    });
  } catch (erro) {
    // O erro cru do driver nao ajuda quem esta na tela, e a Server Action o
    // entregaria como falha generica.
    return { ok: false, erros: recusaDeGravacao(erro, r.data.numero) };
  }
  return { ok: true, id };
}

/**
 * O numero e o arquivo da nota, e so eles.
 *
 * Funcao propria em vez de passar pelo editarCompra: aquele apaga e recria as
 * cores do pedido em transacao, e anexar uma nota nao tem por que tocar na
 * conferencia da chegada. Quem so quer grampear o papel nao deve arriscar o
 * resto do pedido.
 */
export async function anexarNota(id: unknown, entrada: unknown): Promise<Resultado> {
  if (typeof id !== "string" || id.trim() === "") return { ok: false, erros: ["Este pedido não existe mais."] };
  const r = NotaFiscalSchema.safeParse(entrada);
  if (!r.success) return { ok: false, erros: r.error.issues.map((i) => i.message) };
  const { chegaram, ...papel } = r.data;
  try {
    // Numa transacao so: o papel e a chegada das cores sao o mesmo gesto da
    // doca, e gravar um sem o outro deixa pedido com nota e sem chegada (ou o
    // contrario), que e o estado que as duas telas leem para decidir se o
    // pedido ja pode ser conferido.
    await prisma.$transaction(async (tx) => {
      await tx.compra.update({ where: { id }, data: papel });
      await tx.corDaCompra.updateMany({
        where: { compraId: id, posicao: { in: chegaram } },
        data: { chegou: true },
      });
      // `notIn: []` casa todas as linhas no Prisma, que e justamente o que se
      // quer quando a doca desmarcou tudo.
      await tx.corDaCompra.updateMany({
        where: { compraId: id, posicao: { notIn: chegaram } },
        data: { chegou: false },
      });
    });
    return { ok: true, id };
  } catch {
    return { ok: false, erros: ["Não foi possível anexar: o pedido não existe mais."] };
  }
}

/** Apaga o pedido; as cores saem por cascade. */
export async function excluirCompra(id: unknown): Promise<Resultado> {
  if (typeof id !== "string" || id.trim() === "") return { ok: false, erros: ["Este pedido não existe mais."] };
  try {
    const c = await prisma.compra.delete({ where: { id } });
    return { ok: true, id: c.id };
  } catch {
    return { ok: false, erros: ["Não foi possível excluir: o pedido não existe mais."] };
  }
}

// --- O cadastro de fornecedores -------------------------------------------
// Mora aqui e nao em arquivo proprio porque e a mesma ferramenta: quem abre o
// Registro de Compras e quem cadastra de quem a casa compra.

/** Os fornecedores em ordem alfabetica, com quantos pedidos cada um responde. */
export async function listarFornecedores(): Promise<FornecedorNaTela[]> {
  const linhas = await prisma.fornecedor.findMany({
    orderBy: { nome: "asc" },
    include: { _count: { select: { compras: true } } },
  });
  return linhas.map((f) => ({
    id: f.id,
    nome: f.nome,
    codigo: f.codigo,
    telefone1: f.telefone1,
    telefone2: f.telefone2,
    pedidos: f._count.compras,
  }));
}

export async function criarFornecedor(entrada: unknown): Promise<Resultado> {
  const r = FornecedorSchema.safeParse(entrada);
  if (!r.success) return { ok: false, erros: r.error.issues.map((i) => i.message) };

  // Pelo nome sem caixa, como o garantirFornecedor: cadastrar "DOHLER" ao
  // lado de "Dohler" partiria ao meio o historico de compras dele.
  const repetido = await prisma.fornecedor.findFirst({
    where: { nome: { equals: r.data.nome, mode: "insensitive" } },
  });
  if (repetido !== null) return { ok: false, erros: [`Já existe o fornecedor "${repetido.nome}".`] };

  try {
    const criado = await prisma.fornecedor.create({ data: r.data });
    return { ok: true, id: criado.id };
  } catch (erro) {
    // Entre a leitura acima e este insert cabe outra pessoa gravando o mesmo
    // nome; quem barra de verdade e a chave unica.
    if (typeof erro === "object" && erro !== null && "code" in erro && erro.code === "P2002") {
      return { ok: false, erros: [`Já existe o fornecedor "${r.data.nome}".`] };
    }
    throw erro;
  }
}

export async function editarFornecedor(id: unknown, entrada: unknown): Promise<Resultado> {
  if (typeof id !== "string" || id.trim() === "") return { ok: false, erros: ["Este fornecedor não existe mais."] };
  const r = FornecedorSchema.safeParse(entrada);
  if (!r.success) return { ok: false, erros: r.error.issues.map((i) => i.message) };

  const repetido = await prisma.fornecedor.findFirst({
    where: { nome: { equals: r.data.nome, mode: "insensitive" }, id: { not: id } },
  });
  if (repetido !== null) return { ok: false, erros: [`Já existe o fornecedor "${repetido.nome}".`] };

  try {
    await prisma.fornecedor.update({ where: { id }, data: r.data });
    return { ok: true, id };
  } catch (erro) {
    if (typeof erro === "object" && erro !== null && "code" in erro && erro.code === "P2002") {
      return { ok: false, erros: [`Já existe o fornecedor "${r.data.nome}".`] };
    }
    return { ok: false, erros: ["Este fornecedor não existe mais."] };
  }
}

/**
 * Apaga o fornecedor, e so o que nao responde por pedido nenhum.
 *
 * O banco ja barra pela chave estrangeira; aqui a recusa vira frase e diz
 * quantos pedidos seguram o cadastro, que e o que a pessoa precisa saber para
 * decidir o que fazer.
 */
/** O que a importacao fez, para a tela contar a quem clicou. */
export type ResultadoDaImportacao =
  | { ok: false; erros: string[] }
  | { ok: true; criados: number; atualizados: number; ignoradas: number };

/**
 * A planilha de fornecedores, gravada.
 *
 * Casa pelo nome sem caixa, como o garantirFornecedor: a planilha da casa e o
 * nome que alguem digitou num pedido sao o mesmo fornecedor, e criar um
 * segundo cadastro partiria o historico de compras ao meio.
 *
 * Numa transacao so: meia planilha gravada e pior que nenhuma — ninguem sabe
 * onde parou, e rodar de novo viraria metade atualizada duas vezes.
 */
export async function importarFornecedores(bytes: Uint8Array): Promise<ResultadoDaImportacao> {
  if (bytes.byteLength === 0) return { ok: false, erros: ["O arquivo está vazio."] };
  if (bytes.byteLength > MAXIMO_BYTES_CSV) {
    return { ok: false, erros: [`O arquivo passa de ${Math.round(MAXIMO_BYTES_CSV / 1000)} KB.`] };
  }

  const leitura = lerPlanilhaDeFornecedores(textoDaPlanilha(bytes));
  if (!leitura.ok) return { ok: false, erros: [leitura.erro] };

  // O nome repetido dentro do proprio arquivo e recusado antes de gravar: com
  // ele, a segunda linha sobrescreveria a primeira e a casa veria "atualizado"
  // sem saber qual das duas ficou.
  const vistos = new Map<string, number>();
  for (const l of leitura.linhas) {
    const chave = normalizar(l.nome);
    const antes = vistos.get(chave);
    if (antes !== undefined) {
      return { ok: false, erros: [`"${l.nome}" aparece nas linhas ${antes} e ${l.linha} da planilha.`] };
    }
    vistos.set(chave, l.linha);
  }

  let criados = 0;
  let atualizados = 0;
  await prisma.$transaction(async (tx) => {
    for (const l of leitura.linhas) {
      const dados = { codigo: l.codigo, telefone1: l.telefone1, telefone2: l.telefone2 };
      const existente = await tx.fornecedor.findFirst({ where: { nome: { equals: l.nome, mode: "insensitive" } } });
      if (existente === null) {
        await tx.fornecedor.create({ data: { nome: l.nome, ...dados } });
        criados++;
      } else {
        // O nome fica como esta no cadastro: a planilha pode escrever
        // "DOHLER" e quem renomeou para "Döhler" na tela fez de proposito.
        await tx.fornecedor.update({ where: { id: existente.id }, data: dados });
        atualizados++;
      }
    }
  },
  {
    // MEDIDO EM 18/12/2026, nesta maquina: 2000 linhas (o teto do arquivo)
    // levam 4,78s para criar e 3,87s para atualizar. O padrao do Prisma para
    // transacao interativa e 5s — ou seja, o import estourava no PROPRIO TETO
    // que a casa documenta, e numa maquina mais lenta ou com o banco ocupado
    // ele estoura sempre. Rolava tudo para tras, entao nada se corrompia; o
    // usuario e que subia a planilha certa e via um erro sem explicacao.
    //
    // 30s da folga de 6x sobre o medido e ainda falha em vez de pendurar.
    timeout: 30_000,
    maxWait: 10_000,
  });

  return { ok: true, criados, atualizados, ignoradas: leitura.ignoradas };
}

export async function excluirFornecedor(id: unknown): Promise<Resultado> {
  if (typeof id !== "string" || id.trim() === "") return { ok: false, erros: ["Este fornecedor não existe mais."] };

  const pedidos = await prisma.compra.count({ where: { fornecedorId: id } });
  if (pedidos > 0) {
    return {
      ok: false,
      erros: [`Este fornecedor responde por ${pedidos === 1 ? "1 pedido" : `${pedidos} pedidos`} e não pode ser apagado.`],
    };
  }

  try {
    const f = await prisma.fornecedor.delete({ where: { id } });
    return { ok: true, id: f.id };
  } catch {
    return { ok: false, erros: ["Não foi possível excluir: o fornecedor não existe mais."] };
  }
}
