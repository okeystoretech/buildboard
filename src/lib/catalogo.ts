// O catalogo da casa: as sete tabelas da planilha "BANCO DE DADOS", que toda
// ficha consulta e nenhuma possui. O que esta aqui e puro de proposito — a
// lista de vistas e a validacao de uma linha — para o portao
// scripts/checks/catalogo.ts exercitar sem banco nem navegador.

/** Qual tabela do banco guarda a vista. */
export type TabelaCatalogo =
  | "operacao"
  | "codigoMedida"
  | "aviamento"
  | "tecido"
  | "precoCostura"
  | "precoVenda"
  | "medidaBase";

export type ColunaCatalogo = {
  readonly campo: string;
  readonly rotulo: string;
  // Quanto espaco a coluna pede na tabela. "g" e para texto corrido, que sem
  // isso espreme as outras colunas ate o codigo quebrar em duas linhas.
  readonly largura: "p" | "m" | "g";
};

export type VistaCatalogo = {
  readonly id: string;
  readonly nome: string;
  readonly descricao: string;
  readonly tabela: TabelaCatalogo;
  readonly colunas: readonly ColunaCatalogo[];
  // O campo que nao pode ficar em branco: linha sem ele e ruido na lista que
  // todo mundo consulta.
  readonly obrigatorio: string;
  // Valor preso da vista. Preco Okey e Preco Lov sao a mesma tabela com a
  // marca diferente: filtra ao ler e entra sozinho ao criar, e por isso marca
  // nao e coluna editavel nessas duas.
  readonly fixo?: Readonly<Record<string, string>>;
};

const col = (campo: string, rotulo: string, largura: ColunaCatalogo["largura"] = "m"): ColunaCatalogo => ({
  campo,
  rotulo,
  largura,
});

// A ordem e a dos botoes na gaveta: primeiro o que se consulta enquanto se
// preenche uma ficha (operacoes, codigos, aviamentos, tecidos), depois o que
// se consulta para precificar.
export const VISTAS_CATALOGO = [
  {
    id: "operacional",
    nome: "Operacional",
    descricao: "As sequências operacionais da casa, com máquina e instrução de cada operação.",
    tabela: "operacao",
    obrigatorio: "grupo",
    colunas: [
      col("grupo", "Sequência", "g"),
      col("operacao", "Operação", "g"),
      col("maquina", "Máq.", "p"),
      col("informacao", "Informações adicionais", "g"),
      col("observacao", "Observação", "g"),
    ],
  },
  {
    id: "codigos-de-medidas",
    nome: "Códigos de medidas",
    descricao: "O código de cada medida e em que peças ela se usa.",
    tabela: "codigoMedida",
    obrigatorio: "nome",
    colunas: [col("codigo", "Cód.", "p"), col("nome", "Medida", "g"), col("mix", "Mix", "g")],
  },
  {
    id: "aviamentos",
    nome: "Aviamentos",
    descricao: "Botões, zíperes, fechamentos, cordas e etiquetas, com código e custo.",
    tabela: "aviamento",
    obrigatorio: "nome",
    colunas: [
      col("grupo", "Grupo"),
      col("nome", "Aviamento", "g"),
      col("fornecedor", "Fornecedor"),
      col("codigo", "Código", "p"),
      col("unidade", "Unidade", "p"),
      col("precoUnitario", "Preço unit.", "p"),
      col("imposto", "Imposto", "p"),
      col("custo", "Custo", "p"),
    ],
  },
  {
    id: "tecidos",
    nome: "Preço tecidos",
    descricao: "O valor e a composição de cada tecido.",
    tabela: "tecido",
    obrigatorio: "nome",
    colunas: [col("nome", "Produto", "g"), col("valor", "Valor", "p"), col("composicao", "Composição", "g")],
  },
  {
    id: "costura",
    nome: "Costura",
    descricao: "Preço de costura por peça e nível, nas duas marcas.",
    tabela: "precoCostura",
    obrigatorio: "peca",
    colunas: [
      col("marca", "Marca"),
      col("peca", "Peça"),
      col("nivel", "Nível", "p"),
      col("valor", "Valor", "p"),
      col("valorAte", "Valor 2", "p"),
      col("observacao", "Observação", "g"),
    ],
  },
  {
    id: "preco-okey",
    nome: "Preço Okey",
    descricao: "Preço de venda por categoria e porte.",
    tabela: "precoVenda",
    obrigatorio: "categoria",
    fixo: { marca: "Okey" },
    colunas: [
      col("categoria", "Categoria"),
      col("porte", "Porte", "p"),
      col("maximo", "Máximo", "p"),
      col("atacado", "Atacado", "p"),
      col("varejo", "Varejo", "p"),
      col("especialAtacado", "Esp. atacado", "p"),
      col("especialVarejo", "Esp. varejo", "p"),
    ],
  },
  {
    id: "preco-lov",
    nome: "Preço Lov Club",
    descricao: "Preço de venda por categoria e porte.",
    tabela: "precoVenda",
    obrigatorio: "categoria",
    fixo: { marca: "Lov Club" },
    colunas: [
      col("categoria", "Categoria"),
      col("porte", "Porte", "p"),
      col("maximo", "Máximo", "p"),
      col("atacado", "Atacado", "p"),
      col("varejo", "Varejo", "p"),
    ],
  },
  {
    id: "medidas",
    nome: "Tabela de medidas",
    descricao: "Busto, cintura e quadril de cada tamanho da grade.",
    tabela: "medidaBase",
    obrigatorio: "tamanho",
    colunas: [
      col("tamanho", "Tamanho", "p"),
      col("busto", "Busto", "p"),
      col("cintura", "Cintura", "p"),
      col("quadril", "Quadril", "p"),
    ],
  },
] as const satisfies readonly VistaCatalogo[];

export type IdVista = (typeof VISTAS_CATALOGO)[number]["id"];

/**
 * Todas as colunas que a tabela guarda, somando as vistas que a dividem.
 *
 * Preco Lov Club nao mostra as duas colunas de preco especial, mas a coluna
 * existe no banco e nao aceita nulo: sem isto, criar linha pela Lov falha.
 */
export function camposDaTabela(tabela: TabelaCatalogo): string[] {
  const campos = new Set<string>();
  for (const vista of VISTAS_CATALOGO as readonly VistaCatalogo[]) {
    if (vista.tabela !== tabela) continue;
    for (const coluna of vista.colunas) campos.add(coluna.campo);
    for (const campo of Object.keys(vista.fixo ?? {})) campos.add(campo);
  }
  return [...campos];
}

export function vistaPorId(id: string): VistaCatalogo | null {
  return VISTAS_CATALOGO.find((v) => v.id === id) ?? null;
}

// O maior texto da planilha tem 261 caracteres (uma observacao da aba
// operacional). O limite e folgado sobre isso: ele existe para barrar colagem
// de pagina inteira num campo de tabela, nao para apertar o que ja existe.
export const LIMITE_TEXTO = 1000;

export type LinhaCatalogo = { readonly id: string; readonly valores: Readonly<Record<string, string>> };

/**
 * Confere e apara uma linha que chegou do navegador.
 *
 * A gravacao e Server Action, que e endpoint publico: campo que a vista nao
 * tem nao passa (senao daria para escrever em coluna de outra tabela), valor
 * que nao e texto nao passa, e o campo obrigatorio nao pode ficar em branco.
 */
export function validarLinha(
  vista: VistaCatalogo,
  valores: unknown,
): { ok: true; valores: Record<string, string> } | { ok: false; erros: string[] } {
  if (typeof valores !== "object" || valores === null || Array.isArray(valores)) {
    return { ok: false, erros: ["Linha inválida."] };
  }

  const erros: string[] = [];
  const bruto = valores as Record<string, unknown>;
  const campos = vista.colunas.map((c) => c.campo);

  for (const campo of Object.keys(bruto)) {
    if (!campos.includes(campo)) erros.push(`Campo desconhecido: ${campo}`);
  }

  const limpos: Record<string, string> = {};
  for (const coluna of vista.colunas) {
    const valor = bruto[coluna.campo] ?? "";
    if (typeof valor !== "string") {
      erros.push(`${coluna.rotulo}: valor inválido`);
      continue;
    }
    const aparado = valor.trim();
    if (aparado.length > LIMITE_TEXTO) {
      erros.push(`${coluna.rotulo}: passa de ${LIMITE_TEXTO} caracteres`);
      continue;
    }
    limpos[coluna.campo] = aparado;
  }

  const obrigatoria = vista.colunas.find((c) => c.campo === vista.obrigatorio);
  if (erros.length === 0 && (limpos[vista.obrigatorio] ?? "") === "") {
    erros.push(`${obrigatoria?.rotulo ?? vista.obrigatorio} não pode ficar em branco`);
  }

  return erros.length > 0 ? { ok: false, erros } : { ok: true, valores: limpos };
}
