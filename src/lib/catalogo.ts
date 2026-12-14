// O catalogo da casa: as sete tabelas da planilha "BANCO DE DADOS", que toda
// ficha consulta e nenhuma possui. O que esta aqui e puro de proposito — a
// lista de vistas e a validacao de uma linha — para o portao
// scripts/checks/catalogo.ts exercitar sem banco nem navegador.

import { normalizar } from "@/lib/busca";

/** Qual tabela do banco guarda a vista. */
export type TabelaCatalogo =
  | "operacao"
  | "codigoMedida"
  | "aviamento"
  | "tecido"
  | "precoCostura"
  | "precoVenda"
  | "medidaBase";

/** O que a coluna guarda, para a casa escrever sempre do mesmo jeito. */
export type TipoColuna = "dinheiro" | "porcentagem";

export type ColunaCatalogo = {
  readonly campo: string;
  readonly rotulo: string;
  readonly tipo?: TipoColuna;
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

const col = (
  campo: string,
  rotulo: string,
  largura: ColunaCatalogo["largura"] = "m",
  tipo?: TipoColuna,
): ColunaCatalogo => ({
  campo,
  rotulo,
  largura,
  ...(tipo ? { tipo } : {}),
});

const dinheiro = (
  campo: string,
  rotulo: string,
  largura: ColunaCatalogo["largura"] = "p",
) => col(campo, rotulo, largura, "dinheiro");

// A ordem e a dos botoes na gaveta: primeiro o que se consulta enquanto se
// preenche uma ficha (operacoes, codigos, aviamentos, tecidos), depois o que
// se consulta para precificar.
export const VISTAS_CATALOGO = [
  {
    id: "operacional",
    nome: "Operacional",
    descricao:
      "As sequências operacionais da casa, com máquina e instrução de cada operação.",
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
    colunas: [
      col("codigo", "Cód.", "p"),
      col("nome", "Medida", "g"),
      col("mix", "Mix", "g"),
    ],
  },
  {
    id: "aviamentos",
    nome: "Aviamentos",
    descricao:
      "Botões, zíperes, fechamentos, cordas e etiquetas, com código e custo.",
    tabela: "aviamento",
    obrigatorio: "nome",
    colunas: [
      col("grupo", "Grupo"),
      col("nome", "Aviamento", "g"),
      col("fornecedor", "Fornecedor"),
      col("codigo", "Código", "p"),
      col("unidade", "Unidade", "p"),
      dinheiro("precoUnitario", "Preço unit."),
      col("imposto", "Imposto", "p", "porcentagem"),
      dinheiro("custo", "Custo"),
    ],
  },
  {
    id: "tecidos",
    nome: "Preço tecidos",
    descricao: "O valor e a composição de cada tecido.",
    tabela: "tecido",
    obrigatorio: "nome",
    colunas: [
      col("nome", "Produto", "g"),
      dinheiro("valor", "Valor"),
      col("composicao", "Composição", "g"),
    ],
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
      dinheiro("valor", "Valor"),
      dinheiro("valorAte", "Valor 2"),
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
      dinheiro("maximo", "Máximo"),
      dinheiro("atacado", "Atacado"),
      dinheiro("varejo", "Varejo"),
      dinheiro("especialAtacado", "Esp. atacado"),
      dinheiro("especialVarejo", "Esp. varejo"),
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
      dinheiro("maximo", "Máximo"),
      dinheiro("atacado", "Atacado"),
      dinheiro("varejo", "Varejo"),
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
export function colunasDaTabela(tabela: TabelaCatalogo): ColunaCatalogo[] {
  const saida: ColunaCatalogo[] = [];
  for (const vista of VISTAS_CATALOGO as readonly VistaCatalogo[]) {
    if (vista.tabela !== tabela) continue;
    for (const coluna of vista.colunas) {
      if (!saida.some((c) => c.campo === coluna.campo)) saida.push(coluna);
    }
  }
  return saida;
}

/** Os nomes das colunas, com os campos presos da vista. */
export function camposDaTabela(tabela: TabelaCatalogo): string[] {
  const campos = new Set(colunasDaTabela(tabela).map((c) => c.campo));
  for (const vista of VISTAS_CATALOGO as readonly VistaCatalogo[]) {
    if (vista.tabela !== tabela) continue;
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

export type LinhaCatalogo = {
  readonly id: string;
  readonly valores: Readonly<Record<string, string>>;
};

// No maximo tres sugestoes, como pedido: a lista existe para poupar
// digitacao, e mais que isso custa mais leitura do que digitar o nome.
export const SUGESTOES = 3;

/**
 * As linhas do catalogo cujo campo combina com o que ja foi digitado.
 *
 * Sem acento e sem caixa, como a busca da casa. Valor repetido entra uma vez
 * so: o catalogo traz a mesma operacao em sequencias diferentes, e duas
 * sugestoes identicas na lista nao dao escolha nenhuma a quem digita.
 *
 * O campo e argumento porque as duas folhas que sugerem procuram por coisas
 * diferentes: a Operacional pelo nome da operacao, a Tecnica pelo nome do
 * aviamento ou pelo codigo do fornecedor — quem tem a etiqueta na mao digita
 * o numero, nao o nome.
 */
export function sugerir(
  linhas: readonly LinhaCatalogo[],
  termo: string,
  campo: string,
): readonly LinhaCatalogo[] {
  const t = normalizar(termo);
  if (t === "") return [];
  const vistas = new Set<string>();
  const achadas: LinhaCatalogo[] = [];
  for (const l of linhas) {
    const valor = normalizar(l.valores[campo] ?? "");
    if (valor === "" || !valor.includes(t) || vistas.has(valor)) continue;
    vistas.add(valor);
    achadas.push(l);
    if (achadas.length === SUGESTOES) break;
  }
  return achadas;
}

/**
 * A linha do catalogo cujo campo e exatamente o que foi escolhido.
 *
 * Com <datalist> escolher e digitar chegam pelo mesmo evento, entao digitar o
 * valor exato preenche igual: e o mesmo atalho, pelo teclado. Devolve
 * undefined quando nao e do catalogo, e ai o campo segue texto livre.
 */
export function acharLinha(
  linhas: readonly LinhaCatalogo[],
  valor: string,
  campo: string,
): LinhaCatalogo | undefined {
  const v = normalizar(valor);
  if (v === "") return undefined;
  return linhas.find((l) => normalizar(l.valores[campo] ?? "") === v);
}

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
):
  | { ok: true; valores: Record<string, string> }
  | { ok: false; erros: string[] } {
  if (
    typeof valores !== "object" ||
    valores === null ||
    Array.isArray(valores)
  ) {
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

  // Coluna numerica recusa texto que nao e numero. Enquanto a coluna era
  // texto, "abc" num preco entrava e so aparecia como "abc" na tela; agora
  // viraria ausencia, e preco que some em silencio e pior do que o erro.
  for (const coluna of vista.colunas) {
    const texto = limpos[coluna.campo] ?? "";
    if (!coluna.tipo || texto === "" || texto.toUpperCase() === SEM_NUMERO) continue;
    if (numeroDoTexto(texto) === null) {
      erros.push(`${coluna.rotulo}: escreva um número (ou "${SEM_NUMERO}" para a combinar)`);
    }
  }

  const obrigatoria = vista.colunas.find((c) => c.campo === vista.obrigatorio);
  if (erros.length === 0 && (limpos[vista.obrigatorio] ?? "") === "") {
    erros.push(
      `${obrigatoria?.rotulo ?? vista.obrigatorio} não pode ficar em branco`,
    );
  }

  return erros.length > 0
    ? { ok: false, erros }
    : { ok: true, valores: limpos };
}

/**
 * O numero que esta escrito, seja como for que a planilha o escreveu.
 *
 * Ela mistura "0.056", "2,71", "1,079,90", "20 %" e "5,OO" (letra O no lugar
 * do zero) nas mesmas colunas. Devolve null para o que nao e numero — "X", na
 * costura, quer dizer "a combinar", e virar "R$ X" seria mentira.
 */
export function numeroDoTexto(bruto: string): number | null {
  const semUnidade = bruto
    .replace(/R\$/gi, "")
    .replace(/%/g, "")
    .replace(/\s/g, "");
  // A planilha tem "5,OO" e "6,OO": o O so vira zero quando o resto ja e numero.
  const t = /^[\d.,Oo]+$/.test(semUnidade)
    ? semUnidade.replace(/[Oo]/g, "0")
    : semUnidade;
  if (!/^-?[\d.,]+$/.test(t) || !/\d/.test(t)) return null;

  const corte = Math.max(t.lastIndexOf(","), t.lastIndexOf("."));
  if (corte === -1) return Number(t);
  const inteiro = t.slice(0, corte).replace(/[.,]/g, "");
  const decimais = t.slice(corte + 1);
  // "1.079" e mil e setenta e nove, nao um virgula zero setenta e nove: tres
  // casas sem outro separador e milhar. "0.056" escapa porque comeca em zero.
  //
  // So com ponto. Em pt-BR a virgula nunca separa milhar, entao "13,505" e
  // treze reais e meio — e, lido como milhar, abrir a linha e salvar sem
  // mexer multiplicaria o preco por mil em silencio. A planilha escreve
  // "1,079,90" com virgula de milhar, mas ali ha duas: o corte cai na
  // segunda e esta regra nem e consultada.
  const milhar =
    t[corte] === "." &&
    decimais.length === 3 &&
    !/[.,]/.test(t.slice(0, corte)) &&
    Number(inteiro) !== 0;
  if (milhar) return Number(inteiro + decimais);
  return Number(`${inteiro || "0"}.${decimais}`);
}

const comCasas = (n: number, minimo: number, maximo: number) =>
  n.toLocaleString("pt-BR", {
    minimumFractionDigits: minimo,
    maximumFractionDigits: maximo,
  });

/**
 * Escreve o numero do jeito da casa: dinheiro em reais, imposto em porcento.
 *
 * Dinheiro guarda ate quatro casas porque o aviamento tem preco unitario de
 * fracao de centavo (R$ 0,056 o grafite), e arredondar para dois perderia
 * dinheiro de verdade quando a peca leva duzias deles.
 *
 * Ausencia vira texto vazio e nao "—": a mesma string serve a celula e ao
 * campo de edicao, e um travessao dentro do input seria lixo para quem for
 * digitar por cima. O travessao e de quem desenha a celula.
 *
 * Parte do numero e nao do texto porque o texto passa pelo `numeroDoTexto`,
 * que tem as regras da planilha — entre elas a do milhar, onde "13.505" e
 * treze mil e quinhentos e cinco. Vindo do banco, 13.505 sao treze reais e
 * meio: a mesma string com dois significados, e so a origem os separa.
 */
export function formatarNumero(
  tipo: TipoColuna | undefined,
  n: number | null,
): string {
  if (n === null) return "";
  // A coluna guarda o porcento como ele e dito e escrito na planilha: 20 e
  // vinte por cento. Enquanto era texto, o codigo adivinhava a escala (acima
  // de 1 e porcento, abaixo e fracao) e erraria no primeiro imposto de 0,5%.
  if (tipo === "porcentagem") return `${comCasas(n, 0, 2)}%`;
  if (tipo === "dinheiro") return `R$ ${comCasas(n, 2, 4)}`;
  return String(n);
}

/**
 * O mesmo, partindo do que esta escrito. Texto que nao e numero volta como
 * veio: quem digitou "a combinar" nao recebe "R$ NaN" de volta.
 */
export function formatarValor(
  tipo: TipoColuna | undefined,
  texto: string,
): string {
  const bruto = texto.trim();
  if (!tipo || bruto === "") return bruto;
  const n = numeroDoTexto(bruto);
  return n === null ? bruto : formatarNumero(tipo, n);
}

/**
 * O "X" da planilha de costura, que quer dizer "a combinar".
 *
 * Fica aqui e nao espalhado: a coluna passou a guardar numero, e numero nao
 * escreve "a combinar". Entra como ausencia, e a tela escreve "—".
 */
export const SEM_NUMERO = "X";

/**
 * O que vai para o banco: coluna com tipo guarda numero, o resto guarda texto.
 *
 * A fronteira e esta funcao, e so ela. Dinheiro e porcento sao colunas
 * numericas desde a migracao do D3; se a conversao estivesse espalhada pelas
 * chamadas, bastaria uma esquecer para a tabela voltar a guardar "R$ 7,00"
 * como texto num lugar e 7 em outro.
 *
 * Quem decide se o texto e aceitavel e `validarLinha`, antes daqui: o que
 * chega aqui ou e numero, ou e vazio, ou e o "X".
 */
export function valoresParaBanco(
  colunas: readonly ColunaCatalogo[],
  valores: Readonly<Record<string, string>>,
): Record<string, string | number | null> {
  const saida: Record<string, string | number | null> = {};
  for (const [campo, texto] of Object.entries(valores)) {
    const tipo = colunas.find((c) => c.campo === campo)?.tipo;
    saida[campo] = tipo ? numeroDoTexto(texto) : texto;
  }
  return saida;
}

/** Aplica formatarValor em cada coluna que tem tipo. */
export function formatarLinha(
  colunas: readonly ColunaCatalogo[],
  valores: Record<string, string>,
): Record<string, string> {
  const saida: Record<string, string> = { ...valores };
  for (const coluna of colunas) {
    if (coluna.tipo && saida[coluna.campo] !== undefined) {
      saida[coluna.campo] = formatarValor(coluna.tipo, saida[coluna.campo]);
    }
  }
  return saida;
}
