// Busca e paginacao da lista de fichas. Puro de proposito: a tela so liga os
// fios, e estas contas ficam testaveis sem navegador (scripts/checks/busca.ts).

export const CARDS_POR_PAGINA = 15;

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
