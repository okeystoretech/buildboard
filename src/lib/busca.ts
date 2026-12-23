// Busca e paginacao da lista de fichas. Puro de proposito: a tela so liga os
// fios, e estas contas ficam testaveis sem navegador (scripts/checks/busca.ts).

export const CARDS_POR_PAGINA = 15;

// A tabela cabe menos que a grade de cards: 6 linhas e o que se le sem rolar
// a pagina, e rolar uma tabela esconde o cabecalho junto.
export const LINHAS_POR_PAGINA = 6;

// No maximo tres sugestoes, como pedido: a lista existe para poupar
// digitacao, e mais que isso custa mais leitura do que digitar o nome.
export const SUGESTOES = 3;

/**
 * Os itens cujo texto combina com o que ja foi digitado, no maximo tres.
 *
 * Sem acento e sem caixa, como o resto da busca. Campo em branco nao sugere
 * nada: com 1472 fornecedores no cadastro, a lista inteira aberta ao focar o
 * campo so atrapalha quem ja sabe o nome.
 *
 * Valor repetido entra uma vez so: duas sugestoes identicas nao dao escolha
 * nenhuma a quem digita.
 */
export function sugestoes<T>(itens: readonly T[], termo: string, ler: (item: T) => string): readonly T[] {
  const alvo = normalizar(termo);
  if (alvo === "") return [];
  const vistos = new Set<string>();
  const achados: T[] = [];
  for (const item of itens) {
    const valor = normalizar(ler(item));
    if (valor === "" || !valor.includes(alvo) || vistos.has(valor)) continue;
    vistos.add(valor);
    achados.push(item);
    if (achados.length === SUGESTOES) break;
  }
  return achados;
}

// Quem procura "flacon" tem de achar "Vestido Flacon", e quem digita "colecao"
// tem de achar "Coleção": sem tirar o acento a busca falha justamente no
// portugues. NFD separa a letra do acento, e a faixa combinante some.
export function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

/** Fichas cuja referencia ou nome contem o termo. Termo vazio nao filtra. */
export function filtrarFichas<T extends { readonly referencia: string; readonly descricao: string }>(
  fichas: readonly T[],
  termo: string,
): readonly T[] {
  const alvo = normalizar(termo);
  if (alvo === "") return fichas;
  return fichas.filter((f) => normalizar(f.referencia).includes(alvo) || normalizar(f.descricao).includes(alvo));
}

/**
 * Pastas cujo nome, marca ou ano contem o termo. Termo vazio nao filtra.
 *
 * A busca da topbar e a mesma em toda a aplicacao: na pagina inicial ela
 * encontra pastas, e dentro da pasta encontra fichas. Sem isto a caixa de
 * busca ficaria na tela sem fazer nada na primeira pagina.
 */
export function filtrarPastas<T extends { readonly nome: string; readonly marca: string; readonly ano: number }>(
  pastas: readonly T[],
  termo: string,
): readonly T[] {
  const alvo = normalizar(termo);
  if (alvo === "") return pastas;
  return pastas.filter(
    (p) =>
      normalizar(p.nome).includes(alvo) ||
      normalizar(p.marca).includes(alvo) ||
      String(p.ano).includes(alvo),
  );
}

/**
 * Fornecedores cujo nome, codigo ou telefone contem o termo. Termo vazio nao
 * filtra.
 *
 * Mesma normalizacao das fichas: quem digita "dohler" tem de achar "Döhler",
 * que e justamente como o cadastro escreve o nome. O codigo entra porque e
 * por ele que a casa chama o fornecedor no outro sistema — procurar por
 * "F-102" e tao natural quanto pelo nome, e o telefone entra porque quem
 * recebe uma ligacao quer saber de quem e.
 */
export function filtrarFornecedores<
  T extends {
    readonly nome: string;
    readonly codigo: string;
    readonly telefone1: string;
    readonly telefone2: string;
  },
>(fornecedores: readonly T[], termo: string): readonly T[] {
  const alvo = normalizar(termo);
  if (alvo === "") return fornecedores;
  return fornecedores.filter((f) =>
    [f.nome, f.codigo, f.telefone1, f.telefone2].some((campo) => normalizar(campo).includes(alvo)),
  );
}

/**
 * Pedidos que contem o termo em qualquer informacao pela qual a casa os
 * procura: artigo, fornecedor (nome ou codigo), numero, colecao, os dois
 * codigos do outro sistema, a nota fiscal e o nome das cores.
 *
 * O numero entra nas duas formas: quem le "0010" na tela digita "0010", e
 * quem fala do pedido ao telefone diz "dez". O padStart repete o que
 * formatarNumeroCompra faz — este arquivo e puro e nao importa compras.ts —
 * e o portao confere que os dois continuam de acordo.
 *
 * O codigo do fornecedor entra junto do nome porque a tabela mostra os dois
 * na mesma celula: quem digita o que esta vendo tem de achar.
 *
 * As cores entram porque e por elas que o almoxarifado fala do rolo na doca
 * ("chegou o cru?"), e a nota porque quem confere pagamento procura pelo
 * numero dela. Uma peneira so para as duas telas — Registro de Compras e
 * Estoque: duas buscas quase iguais acabam discordando sobre o que acham.
 */
export function filtrarCompras<
  T extends {
    readonly numero: number;
    readonly artigo: string;
    readonly fornecedor: string;
    readonly fornecedorCodigo: string;
    readonly colecao: string;
    readonly codigoSistema: string;
    readonly pedidoAlpha: string;
    readonly notaFiscal: string;
    readonly cores: readonly { readonly corFornecedor: string; readonly corAlpha: string }[];
  },
>(compras: readonly T[], termo: string): readonly T[] {
  const alvo = normalizar(termo);
  if (alvo === "") return compras;
  return compras.filter((c) =>
    [
      c.artigo,
      c.fornecedor,
      c.fornecedorCodigo,
      c.colecao,
      c.codigoSistema,
      c.pedidoAlpha,
      c.notaFiscal,
      String(c.numero),
      String(c.numero).padStart(4, "0"),
      ...c.cores.flatMap((cor) => [cor.corFornecedor, cor.corAlpha]),
    ].some((campo) => normalizar(campo).includes(alvo)),
  );
}

/**
 * Rolos de tecido cuja identificacao (CPF, NF, fornecedor, artigo, descricao,
 * cor, lote ou endereco) contem o termo. Termo vazio nao filtra.
 */
export function filtrarRolos<
  T extends {
    readonly cpf: string;
    readonly notaFiscal: string;
    readonly fornecedorNome: string;
    readonly artigo: string;
    readonly descricao: string;
    readonly corFornecedor: string;
    readonly corAlpha: string;
    readonly lote: string;
    readonly endereco: string;
  },
>(rolos: readonly T[], termo: string): readonly T[] {
  const alvo = normalizar(termo);
  if (alvo === "") return rolos;
  return rolos.filter((r) =>
    [
      r.cpf,
      r.notaFiscal,
      r.fornecedorNome,
      r.artigo,
      r.descricao,
      r.corFornecedor,
      r.corAlpha,
      r.lote,
      r.endereco,
    ].some((campo) => normalizar(campo).includes(alvo)),
  );
}

/** Quantas paginas os itens ocupam. Lista vazia continua sendo uma pagina. */
export function totalDePaginas(total: number, porPagina = CARDS_POR_PAGINA): number {
  return Math.max(1, Math.ceil(total / porPagina));
}

// A pagina e presa ao intervalo em vez de confiar em quem chama: filtrar
// encurta a lista, e uma pagina que sobrou de antes mostraria tela vazia com
// cards existindo.
export function paginar<T>(itens: readonly T[], pagina: number, porPagina = CARDS_POR_PAGINA): readonly T[] {
  const ultima = totalDePaginas(itens.length, porPagina);
  const atual = Math.min(Math.max(1, Math.trunc(pagina) || 1), ultima);
  const inicio = (atual - 1) * porPagina;
  return itens.slice(inicio, inicio + porPagina);
}

/** Quantas posicoes a barra ocupa: 1 + corte + 3 + corte + ultima. */
const JANELA = 7;

/**
 * As paginas que cabem na barra: sempre a primeira e a ultima, a atual com uma
 * vizinha de cada lado, e `null` onde o caminho foi cortado.
 *
 * Existe porque so havia as duas setas, e o cadastro tem 1472 fornecedores —
 * 246 paginas a 6 por pagina. Chegar a pagina 200 eram 199 cliques, e uma
 * lista que so se percorre clicando 199 vezes nao se percorre.
 *
 * A janela nao encolhe perto das pontas de proposito: uma barra que muda de
 * largura a cada clique faz o botao sair de baixo do dedo que ia clicar nele.
 */
export function paginasVisiveis(atual: number, total: number): (number | null)[] {
  if (total <= JANELA) return Array.from({ length: Math.max(total, 1) }, (_, i) => i + 1);
  const presa = Math.min(Math.max(Math.trunc(atual) || 1, 1), total);
  // Perto das pontas o corte daquele lado vira pagina de verdade: uma
  // reticencia que esconde UMA pagina so ocupa o mesmo lugar e esconde mais do
  // que mostra. Nos tres casos saem JANELA posicoes, nem uma a mais.
  if (presa <= 4) return [1, 2, 3, 4, 5, null, total];
  if (presa >= total - 3) return [1, null, total - 4, total - 3, total - 2, total - 1, total];
  return [1, null, presa - 1, presa, presa + 1, null, total];
}
