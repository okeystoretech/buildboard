// O registro de compra de tecido, como a planilha "Controle de Compras" o
// escreve: uma folha por pedido, com o artigo em cima, as cores no meio e a
// negociacao embaixo.
//
// Este arquivo e a regra pura: o que e um pedido valido e o que se deriva
// dele. Quem fala com o banco e compras-db.ts; quem fala com o Next e
// acoes-compras.ts. A divisao e a mesma de ordens/ordens-db/acoes-ordens.
import { z } from "zod";
import { CAMINHO_CROQUI, CAMINHO_NOTA } from "@/lib/croqui-caminho";
import { numeroDoTexto } from "@/lib/catalogo";
import { formatarData, formatarMetros, formatarQuantidade, formatarReais, textoOuTraco } from "@/lib/format";

/**
 * Como o frete foi fechado. Lista fechada e nao texto livre porque na planilha
 * sao duas caixas ao lado de "Frete" — marcar as duas nao quer dizer nada, e
 * em texto livre "cif", "CIF" e "C.I.F." seriam tres fretes diferentes.
 */
export const FRETES = [
  { id: "CIF", nome: "CIF", ajuda: "O fornecedor entrega: o frete esta no preco." },
  { id: "FOB", nome: "FOB", ajuda: "A casa retira: o frete e pago a parte." },
] as const;

export type Frete = (typeof FRETES)[number]["id"];

export function ehFrete(v: unknown): v is Frete {
  return typeof v === "string" && FRETES.some((f) => f.id === v);
}

/**
 * O que se esta comprando.
 *
 * Nao e enfeite de relatorio: muda o que a folha pergunta e em que unidade a
 * quantidade e lida. Tecido se compra por metro e tem fio e gramatura para
 * descrever; aviamento se compra por peca, e perguntar a composicao de um
 * ziper e pedir que alguem invente resposta.
 */
export const TIPOS = [
  { id: "tecido", nome: "Tecido", unidade: "m" },
  { id: "aviamento", nome: "Aviamento", unidade: "pç" },
] as const;

export type TipoDeCompra = (typeof TIPOS)[number]["id"];

export function ehTipoDeCompra(v: unknown): v is TipoDeCompra {
  return typeof v === "string" && TIPOS.some((t) => t.id === v);
}

/**
 * O status da compra, na ordem em que a negociacao anda. E gravado (coluna
 * `situacao`), e nao derivado como os estados do Controle de Entrada: nada no
 * pedido diz se o fornecedor ja aprovou. So o Aprovado vai a doca.
 *
 * As tintas sao da paleta que ja passa no portao de contraste. O Cancelado
 * veste a mesma do Cancelado do Controle de Entrada.
 */
export const SITUACOES = [
  { id: "espera", nome: "Em espera", pilula: "bg-ambar-container text-on-ambar-container" },
  { id: "negociacao", nome: "Em negociação", pilula: "bg-indigo-container text-on-indigo-container" },
  { id: "aprovado", nome: "Aprovado", pilula: "bg-verde-container text-on-verde-container" },
  { id: "cancelado", nome: "Cancelado", pilula: "bg-error-container text-on-error-container" },
] as const;

export type Situacao = (typeof SITUACOES)[number]["id"];

export function ehSituacao(v: unknown): v is Situacao {
  return typeof v === "string" && SITUACOES.some((s) => s.id === v);
}

/** Em que unidade o tipo se compra: metro no tecido, peca no aviamento. */
export function unidadeDoTipo(tipo: TipoDeCompra): string {
  return TIPOS.find((t) => t.id === tipo)?.unidade ?? "m";
}

/** A quantidade na unidade do tipo: metro no tecido, peca no aviamento. */
export function formatarQuantidadeDoPedido(tipo: TipoDeCompra, n: number | null): string {
  return tipo === "aviamento" ? formatarQuantidade(n) : formatarMetros(n);
}

/**
 * Teto de cores por pedido.
 *
 * A planilha tem seis vagas porque e papel; na tela nao ha vaga, so teto. 40 e
 * alto de proposito: quem decide o tamanho do pedido e a casa. O teto existe
 * para o formulario nao virar porta de carga.
 */
export const MAXIMO_CORES = 40;

/**
 * Teto de linhas de composicao e de gramatura por pedido.
 *
 * Uma peca mistura dois ou tres fios; dez ja e lista de laboratorio. O teto
 * existe pelo mesmo motivo do de cores: o formulario nao e porta de carga.
 */
export const MAXIMO_LINHAS = 20;

/**
 * Teto do numero do pedido.
 *
 * Nao e capacidade e sim sanidade: o numero se digita, e dedo escorregado em
 * "180" vira "1800000" sem isto. Seis digitos cobrem a casa por decadas.
 */
export const MAXIMO_NUMERO = 999_999;

/**
 * Quanto texto cabe num campo de uma linha. Igual ao rotulo de coluna.
 *
 * Exportado porque o BANCO tambem cobra este numero desde a migration
 * `teto_no_texto_do_pedido`: `artigo`, `corFornecedor` e `corAlpha` sao
 * `VARCHAR(120)`. Dois numeros escritos em dois arquivos divergem no dia em
 * que alguem mexe num so — e aqui divergir significa o Zod aceitar o que o
 * Postgres recusa, derrubando a gravacao em vez de explicar o erro. O portao
 * `devolucao.ts` confere que os dois continuam dizendo o mesmo.
 */
export const MAXIMO_TEXTO_DE_UMA_LINHA = 120;

const LINHA = z.string().trim().max(MAXIMO_TEXTO_DE_UMA_LINHA);

/**
 * O numero que esta escrito, em pt-BR, ou null.
 *
 * Reusa o parser do catalogo em vez de um proprio: e o mesmo problema — texto
 * digitado por gente virando dinheiro — e ele ja aprendeu que virgula em
 * pt-BR nunca separa milhar. Um segundo parser aqui discordaria dele no dia
 * em que um dos dois fosse corrigido.
 */
const numeroOuNulo = z
  .string()
  .trim()
  .transform((t) => (t === "" ? null : numeroDoTexto(t)));

const dinheiro = numeroOuNulo.refine((n) => n === null || (n >= 0 && n <= 99_999_999), "Valor fora da faixa.");

const ARQUIVO_DA_NOTA = z
  .string()
  .trim()
  .refine((t) => t === "" || CAMINHO_NOTA.test(t), "Este arquivo não veio do cofre do sistema.")
  .default("");

export const CorSchema = z.object({
  // A cor do fornecedor e o unico campo que nao pode faltar: sem ela a linha
  // nao identifica nada, e um pedido de cores em branco nao se confere na
  // chegada.
  corFornecedor: z.string().trim().min(1, "A cor do fornecedor não pode ficar em branco.").max(MAXIMO_TEXTO_DE_UMA_LINHA),
  corAlpha: LINHA,
  quantidade: dinheiro,
  // O `chegou` NAO esta aqui, de proposito: a folha nao pergunta mais, quem
  // marca a chegada e a nota fiscal. Fora do schema, o estado da cor nao pode
  // ser afirmado por quem envia o formulario — so pela conferencia.
  // Em 18/12/2026 saiu a caixa "Chegou" da folha.
  // So o formato do cofre do sistema. E o mesmo cuidado do anexo do lote: o
  // valor vem do cliente e vai direto para o src de uma <img>.
  amostraUrl: z
    .string()
    .trim()
    .regex(CAMINHO_CROQUI, "Esta imagem não veio do cofre do sistema.")
    .nullable()
    .default(null),
  amostraAlt: LINHA.default(""),
});

/**
 * O numero do pedido como ele chega do formulario: texto, porque e o que o
 * <input> devolve. Vazio nao vira 1 em silencio — pedido sem numero nao se
 * acha, e um numero que ninguem escolheu e pior que uma recusa.
 */
const numeroPedido = z
  .union([z.string(), z.number()])
  .transform((v) => (typeof v === "number" ? v : Number(v.trim())))
  .refine(
    (n) => Number.isInteger(n) && n >= 1 && n <= MAXIMO_NUMERO,
    `O número do pedido é um inteiro de 1 a ${MAXIMO_NUMERO}.`,
  );

/**
 * Uma lista de linhas curtas (composicoes, gramaturas).
 *
 * Linha em branco sai aqui: o formulario cria a linha vazia no clique do
 * botao, e gravar "" seria guardar o clique, nao a informacao.
 */
const linhas = z
  .array(z.string().trim().max(120))
  .default([])
  .transform((a) => a.filter((t) => t !== ""))
  .refine((a) => a.length <= MAXIMO_LINHAS, `São no máximo ${MAXIMO_LINHAS} linhas.`);

/** O fornecedor do cadastro. Nasce sozinho quando um pedido cita nome novo. */
export const FornecedorSchema = z.object({
  nome: z.string().trim().min(1, "O nome do fornecedor não pode ficar em branco.").max(120),
  // O codigo de outro sistema, nao chave daqui: por isso livre, sem exigir e
  // sem ser unico — fornecedor que nasce de um pedido entra sem ele.
  codigo: LINHA,
  // Dois, como a planilha da casa: o segundo quase sempre fica vazio.
  telefone1: LINHA,
  telefone2: LINHA,
});

export type DadosFornecedor = z.infer<typeof FornecedorSchema>;

/** Um fornecedor como a aba o lista, com quantos pedidos ja respondeu. */
export type FornecedorNaTela = DadosFornecedor & {
  id: string;
  pedidos: number;
};

export const CompraSchema = z.object({
  numero: numeroPedido,
  // Tecido por omissao: e o que a planilha da casa registra, e pedido antigo
  // nao tinha a pergunta para responder.
  tipo: z
    .string()
    .trim()
    .default("tecido")
    .refine(ehTipoDeCompra, "O artigo é tecido ou aviamento.")
    .transform((t) => t as TipoDeCompra),
  artigo: z.string().trim().min(1, "O artigo não pode ficar em branco.").max(MAXIMO_TEXTO_DE_UMA_LINHA),
  codigoSistema: LINHA,
  colecao: LINHA,
  fornecedor: z.string().trim().min(1, "O fornecedor não pode ficar em branco.").max(120),
  valor: dinheiro,
  composicoes: linhas,
  gramaturas: linhas,

  // A negociacao. Nulo e "ainda nao negociado", que e o estado de todo pedido
  // no minuto em que nasce — exigir frete na criacao faria quem registra
  // inventar um.
  freteModo: z
    .string()
    .trim()
    .transform((t) => (t === "" ? null : t))
    .refine((t) => t === null || ehFrete(t), "Frete é CIF ou FOB.")
    .nullable()
    .default(null),
  freteValor: dinheiro,
  formaPagamento: LINHA,
  condicoesPagamento: z.string().trim().max(240),
  prazo: LINHA,
  chegadaEm: z.date().nullable().default(null),
  pedidoAlpha: LINHA,
  notaFiscal: LINHA,
  // Vazio e "sem anexo"; o resto so do cofre do sistema. Mesmo cuidado do
  // amostraUrl: o valor vem do cliente e vira o href de um link na tela.
  // Com default: a folha de edicao nao pergunta a nota, e sem ele cada
  // gravacao pelo lapis apagaria o anexo que o modal da nota guardou.
  notaFiscalUrl: ARQUIVO_DA_NOTA,

  cores: z
    .array(CorSchema)
    .min(1, "Um pedido sem cor nenhuma não é um pedido.")
    .max(MAXIMO_CORES, `O pedido comporta ${MAXIMO_CORES} cores.`),
  })
  // Aviamento nao guarda fio nem gramatura. A tela ja esconde os dois campos
  // ao trocar o tipo, mas o que estava digitado antes continua no formulario
  // — e gravado ele reapareceria na proxima abertura, descrevendo um zipper
  // como se fosse malha.
  .transform((c) => (c.tipo === "aviamento" ? { ...c, composicoes: [], gramaturas: [] } : c));

export type DadosCompra = z.infer<typeof CompraSchema>;
export type DadosCor = z.infer<typeof CorSchema>;

/** Uma cor como a tela a le, ja com a posicao que o banco guardou. */
export type CorNaTela = DadosCor & {
  posicao: number;
  /**
   * A cor ja chegou? Fica aqui e fora do CompraSchema pelo mesmo motivo que a
   * reprovacao: a folha nao pergunta, quem marca e a nota fiscal. Le-se, nao
   * se escreve pelo formulario.
   */
  chegou: boolean;
  /** Quando a conferencia reprovou esta cor; nulo e "em uso". */
  reprovadaEm: Date | null;
  /** Em que coluna da revisao ela caiu, para a aba de devolucao saber. */
  reprovadaNaEtapa: string;
  /** Por que foi reprovada, ate 250 caracteres. Vazio e "sem justificativa". */
  reprovadaMotivo: string;
  /** O que a doca contou desta cor (metros ou pecas); nulo e "ainda nao contaram". */
  quantidadeRecebida: number | null;
};

/** Um pedido como a lista e o formulario o leem. */
export type CompraNaTela = Omit<DadosCompra, "cores"> & {
  id: string;
  criadaEm: Date;
  // O codigo vem junto do nome porque o pedido mostra os dois, mas quem
  // digita so escreve o nome: o codigo e do cadastro, e nao se edita daqui.
  fornecedorCodigo: string;
  cores: CorNaTela[];
  // Os dois campos do estoque. Ficam FORA do CompraSchema de proposito: a
  // folha de compra nao pergunta nenhum dos dois, e dentro do schema cada
  // gravacao pelo lapis os devolveria ao default — que foi exatamente o
  // defeito que o notaFiscalUrl teve de contornar carregando o valor no
  // estado da folha. Quem os escreve sao as acoes proprias do estoque
  // (mover e cancelar), como anexarNota faz com a nota.
  //
  // O id da coluna da revisao, "" enquanto o almoxarifado nao registrou a
  // entrada. Quem o le e src/lib/estoque.ts.
  etapaRevisao: string;
  /** O status da compra, escolhido na coluna Status do Registro de Compras. */
  situacao: Situacao;
  /** Quando o pedido foi cancelado; nulo e "ativo". */
  canceladaEm: Date | null;
  /** Quando o Concluir da etapa final encerrou a conferencia; nulo e "em conferencia". */
  revisaoConcluidaEm: Date | null;
  // O que o almoxarifado contou ao registrar a entrada. Nulo e "ainda nao
  // contaram"; zero e uma contagem que diz que chegou vazio.
  metrosRecebidos: number | null;
  volumesRecebidos: number | null;
  rolosRecebidos: number | null;
};

/**
 * Um campo do pedido: o rotulo e como se le o valor.
 *
 * A folha pergunta e o visor mostra os mesmos campos. Escritos nos dois
 * arquivos, renomear um na folha deixava o visor dizendo o nome velho, e
 * acrescentar outro deixava o visor sem ele — e nada acusava nenhum dos dois.
 * Aqui esta o que os dois compartilham; o tipo de controle (texto, data,
 * lista) fica na folha, que e quem digita.
 */
export type CampoDoPedido = {
  chave: string;
  // Funcao onde o rotulo muda com a unidade: "Quantidade (m)" e
  // "Quantidade (pç)" sao o mesmo campo, e a folha e o visor tem de dizer o
  // mesmo.
  rotulo: string | ((tipo: TipoDeCompra) => string);
  ler: (compra: CompraNaTela) => string;
  /** Campo que so existe no tecido: aviamento nao tem fio para descrever. */
  soTecido?: true;
  /** Campo de texto corrido, que ocupa duas colunas na folha e no visor. */
  largo?: true;
};

/**
 * O fornecedor como o pedido o mostra: o codigo na frente quando o cadastro
 * tem um, porque e por ele que a casa o acha no outro sistema.
 *
 * Aqui e nao em cada tela: a lista e o visor dizem o mesmo fornecedor.
 */
export function textoDoFornecedor(c: Pick<CompraNaTela, "fornecedor" | "fornecedorCodigo">): string {
  return c.fornecedorCodigo === "" ? textoOuTraco(c.fornecedor) : `${c.fornecedorCodigo} · ${c.fornecedor}`;
}

/**
 * O que o modal da nota fiscal grava: o numero, o arquivo e quais cores
 * chegaram.
 *
 * Fatia propria do CompraSchema e nao o schema inteiro: o modal nao pergunta
 * artigo nem preco, e mandar o pedido inteiro de volta so para anexar um papel
 * poria tudo em risco de uma gravacao parcial.
 *
 * `chegaram` sao as POSICOES das cores que a doca conferiu, e nao um diff: a
 * lista e a verdade inteira, entao desmarcar uma cor que tinha chegado volta
 * atras. Sem `default`: um envio que a esquecesse apagaria a chegada de todas
 * as cores em silencio, e aqui e melhor recusar do que adivinhar.
 */
export const NotaFiscalSchema = z.object({
  notaFiscal: LINHA,
  notaFiscalUrl: ARQUIVO_DA_NOTA,
  chegaram: z
    .array(z.number().int().min(0).max(MAXIMO_CORES))
    .max(MAXIMO_CORES, `O pedido comporta ${MAXIMO_CORES} cores.`),
});

/** Os campos de cima da folha, na ordem em que ela os pergunta. */
export const CAMPOS_DO_ARTIGO = [
  { chave: "tipo", rotulo: "Tipo de material", ler: (c) => TIPOS.find((t) => t.id === c.tipo)?.nome ?? c.tipo },
  { chave: "artigo", rotulo: "Artigo", ler: (c) => textoOuTraco(c.artigo) },
  // Sem soTecido: o rotulo diz "tecido" porque e o que a casa compra quase
  // sempre, mas aviamento tambem tem codigo la, e escondido o campo nao
  // haveria onde guardar o dele.
  { chave: "codigoSistema", rotulo: "Código do tecido no sistema", ler: (c) => textoOuTraco(c.codigoSistema) },
  { chave: "colecao", rotulo: "Coleção", ler: (c) => textoOuTraco(c.colecao) },
  { chave: "fornecedor", rotulo: "Fornecedor", ler: (c) => textoDoFornecedor(c) },
  { chave: "valor", rotulo: "Valor", ler: (c) => formatarReais(c.valor) },
  {
    chave: "composicoes",
    rotulo: "Composições",
    soTecido: true,
    // Juntas numa linha: a composicao se le como frase ("67% poliéster,
    // 33% viscose"), e nao como lista de coisas separadas.
    ler: (c) => textoOuTraco(c.composicoes.join(" · ")),
  },
  { chave: "gramaturas", rotulo: "Gramaturas", soTecido: true, ler: (c) => textoOuTraco(c.gramaturas.join(" · ")) },
] as const satisfies readonly CampoDoPedido[];

/** Os campos da faixa de baixo da folha, na ordem em que ela os pergunta. */
export const CAMPOS_DA_NEGOCIACAO = [
  { chave: "freteModo", rotulo: "Frete", ler: (c) => FRETES.find((f) => f.id === c.freteModo)?.nome ?? "A negociar" },
  { chave: "freteValor", rotulo: "Valor do frete", ler: (c) => formatarReais(c.freteValor) },
  { chave: "prazo", rotulo: "Prazo", ler: (c) => textoOuTraco(c.prazo) },
  { chave: "formaPagamento", rotulo: "Forma de pagamento", ler: (c) => textoOuTraco(c.formaPagamento) },
  {
    chave: "condicoesPagamento",
    rotulo: "Condições de pagamento",
    // Duas colunas: "30/60/90 dias com 2% de desconto a vista" numa coluna de
    // um terco vira quatro linhas e descasa a faixa inteira.
    largo: true,
    ler: (c) => textoOuTraco(c.condicoesPagamento),
  },
  // "Data de chegada" dizia o dia em que chegou; o campo e preenchido na
  // negociacao, antes de sair da fabrica do fornecedor. E previsao.
  { chave: "chegadaEm", rotulo: "Previsão de chegada", ler: (c) => formatarData(c.chegadaEm) },
  { chave: "pedidoAlpha", rotulo: "Nº do pedido no sistema", ler: (c) => textoOuTraco(c.pedidoAlpha) },
  { chave: "notaFiscal", rotulo: "Nota fiscal", ler: (c) => textoOuTraco(c.notaFiscal) },
  // O arquivo e o numero sao a mesma nota: lidos juntos, quem confere ve num
  // lugar so se ela ja veio e com que numero.
  { chave: "notaFiscalUrl", rotulo: "Arquivo da nota", ler: (c) => textoOuTraco(c.notaFiscalUrl === "" ? "" : "Anexado") },
] as const satisfies readonly CampoDoPedido[];

/**
 * Os campos de uma cor, na ordem da linha.
 *
 * O "chegou" fica de fora: a folha nao o pergunta (quem marca a chegada e a
 * nota fiscal) e no visor ele e o estado da cor ("Chegada: a caminho").
 */
export const CAMPOS_DA_COR = [
  { chave: "corFornecedor", rotulo: "Cor do fornecedor", ler: (c) => textoOuTraco(c.corFornecedor) },
  { chave: "corAlpha", rotulo: "Cor no sistema", ler: (c) => textoOuTraco(c.corAlpha) },
  {
    chave: "quantidade",
    rotulo: (t) => `Quantidade (${unidadeDoTipo(t)})`,
    ler: (c, tipo) => formatarQuantidadeDoPedido(tipo, c.quantidade),
  },
] as const satisfies readonly {
  chave: string;
  rotulo: string | ((tipo: TipoDeCompra) => string);
  ler: (cor: CorNaTela, tipo: TipoDeCompra) => string;
}[];

const TODOS_OS_CAMPOS = [...CAMPOS_DO_ARTIGO, ...CAMPOS_DA_NEGOCIACAO, ...CAMPOS_DA_COR];

/** A chave de um campo do pedido. Fechada: nome errado nao compila. */
export type ChaveDeCampo = (typeof TODOS_OS_CAMPOS)[number]["chave"];

/** Se o campo ocupa duas colunas. A folha e o visor leem a mesma resposta. */
export function campoEhLargo(chave: ChaveDeCampo): boolean {
  return TODOS_OS_CAMPOS.some((c) => c.chave === chave && "largo" in c);
}

/**
 * O rotulo de um campo, na unidade do tipo.
 *
 * E por aqui que a folha pega os rotulos: ela monta cada campo a mao, porque
 * cada um e um controle diferente, e o visor percorre as listas em ordem.
 */
export function rotuloDoCampo(chave: ChaveDeCampo, tipo: TipoDeCompra): string {
  const campo = TODOS_OS_CAMPOS.find((c) => c.chave === chave);
  // Nao acontece: ChaveDeCampo so admite chave que esta nas listas. O vazio
  // existe porque o find nao sabe disso.
  if (campo === undefined) return "";
  return typeof campo.rotulo === "string" ? campo.rotulo : campo.rotulo(tipo);
}

/**
 * "0053": o numero do pedido com quatro digitos.
 *
 * Os quatro digitos ficam: e por este numero que a casa e o fornecedor falam
 * do mesmo pedido, e "53" e "0053" circulando em e-mail seriam duas grafias
 * do mesmo. O prefixo "PC-" saiu a pedido da casa.
 */
export function formatarNumeroCompra(numero: number): string {
  return String(numero).padStart(4, "0");
}

/**
 * Quanto foi pedido ao todo, somando as cores.
 *
 * Derivado e nao guardado, como o total do pre-custo: guardado nas duas
 * pontas, editar uma cor e esquecer o total deixaria a folha somando errado
 * sem nada na tela dizendo por que.
 */
export function quantidadeTotal(cores: readonly { quantidade: number | null }[]): number {
  return cores.reduce((s, c) => s + (c.quantidade ?? 0), 0);
}

/**
 * Quanto o pedido custa: a quantidade total pelo valor do artigo, mais o
 * frete quando ele e pago a parte.
 *
 * No CIF o frete ja esta no preco do fornecedor — soma-lo de novo cobraria
 * duas vezes pela mesma entrega. Por isso o modo entra na conta, e nao so o
 * valor. Sem valor de artigo nao ha total: devolve null em vez de zero,
 * porque zero e um preco e "ninguem digitou" nao e.
 */
export function totalDoPedido(compra: {
  valor: number | null;
  freteModo: string | null;
  freteValor: number | null;
  cores: readonly { quantidade: number | null }[];
}): number | null {
  if (compra.valor === null) return null;
  const frete = compra.freteModo === "FOB" ? (compra.freteValor ?? 0) : 0;
  return quantidadeTotal(compra.cores) * compra.valor + frete;
}

/**
 * Quantas cores ja chegaram, para a lista dizer em que pe esta o pedido sem
 * abrir o card.
 */
/**
 * O pedido ja chegou inteiro?
 *
 * Uma definicao so para as duas telas que separam por isto: a aba Historico do
 * Registro de Compras e o estado "Recebido" do Controle de Entrada.
 * Duas contas iguais em dois arquivos acabam discordando, e ai um pedido sai
 * da lista de andamento sem aparecer no historico.
 *
 * Cancelado nao e recebido, mesmo com todas as cores marcadas: ninguem o
 * espera mais, e ele fica na lista de andamento, onde se reativa.
 */
export function pedidoRecebido(pedido: {
  readonly canceladaEm: Date | null;
  readonly cores: readonly { readonly chegou: boolean; readonly reprovadaEm: Date | null }[];
}): boolean {
  return pedido.canceladaEm === null && chegadaDoPedido(pedido.cores).completo;
}

export function chegadaDoPedido(cores: readonly { chegou: boolean; reprovadaEm: Date | null }[]): {
  chegaram: number;
  total: number;
  completo: boolean;
} {
  // A cor reprovada sai da conta inteira, e nao entra como "nao chegou": ela
  // nao se espera mais. Sem isto um pedido de tres cores com uma reprovada
  // ficaria 2 de 3 para sempre, e nunca viraria recebido.
  const ativas = cores.filter((c) => c.reprovadaEm === null);
  const chegaram = ativas.filter((c) => c.chegou).length;
  // Pedido sem cor nenhuma nao esta "completo": o schema ja o recusa, mas a
  // lista le dado do banco, que pode ser mais velho que o schema. Vale
  // tambem para o pedido com todas as cores reprovadas, que e reprovado e
  // nao recebido.
  return { chegaram, total: ativas.length, completo: ativas.length > 0 && chegaram === ativas.length };
}

/** Quantas cores a conferencia reprovou. */
export function coresReprovadas(cores: readonly { reprovadaEm: Date | null }[]): number {
  return cores.filter((c) => c.reprovadaEm !== null).length;
}

/**
 * O pedido inteiro caiu?
 *
 * Decisao da casa em 18/12/2026: reprova-se COR, e o pedido so e reprovado
 * quando nao sobra nenhuma. Derivado e nao gravado — um campo proprio no
 * pedido discordaria das cores no primeiro desfazer.
 */
export function pedidoReprovado(pedido: {
  readonly cores: readonly { readonly reprovadaEm: Date | null }[];
}): boolean {
  return pedido.cores.length > 0 && pedido.cores.every((c) => c.reprovadaEm !== null);
}
