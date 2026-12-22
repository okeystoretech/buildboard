// A pasta e a colecao de uma marca num ano. Ela existe por dois motivos: e o
// unico lugar onde ficha nasce, e e ela que da a marca e o ano da referencia.
// Estas contas sao puras de proposito, como as da busca: o portao
// scripts/checks/pastas.ts as exercita sem banco nem navegador.
import { z } from "zod";
import { marcaPorNome } from "@/lib/marcas";

// A pasta de papel kraft da tela de Ficha Tecnica. E objeto, nao tema: o mesmo
// tom no claro e no noturno, como a faixa da marca. A tinta e conferida contra
// a etiqueta e contra o kraft no portao de contraste.
export const PAPEL_KRAFT = {
  corpo: "#C9A26B",
  dobra: "#9C7444",
  etiqueta: "#F3EBD9",
  tinta: "#2B1D10",
} as const;

/** O ultimo numero do pool de uma pasta. A planilha nunca passou de 500. */
export const SEQUENCIA_MAXIMA = 500;

const DIGITOS_DO_ANO = 4;

export const PastaSchema = z.object({
  nome: z.string().trim().min(1, "A pasta precisa de um nome"),
  // Server Action e endpoint publico: marca fora da lista nao abre pasta, pela
  // mesma razao que nao abria ficha — marca errada no cabecalho e ficha errada
  // na faccao. E a grafia e a do cliente, entao vem o nome e nao o slug.
  marca: z.string().refine((n) => marcaPorNome(n) !== null, "Marca desconhecida"),
  // Limites largos de proposito: a faixa serve para recusar 20 e 202600, nao
  // para adivinhar de que ano o usuario precisa.
  ano: z.int().min(2000, "Ano fora da faixa").max(2100, "Ano fora da faixa"),
});

/** Tres digitos mais o ano, como a planilha escreve: (1, 2027) -> "0012027". */
export function formatarReferencia(sequencia: number, ano: number): string {
  return `${String(sequencia).padStart(3, "0")}${ano}`;
}

/** A sequencia de uma referencia: o que vem antes dos quatro digitos do ano. */
export function sequenciaDaReferencia(referencia: string): number {
  return Number(referencia.slice(0, -DIGITOS_DO_ANO));
}

/**
 * A menor sequencia de 1 a 500 ainda livre, ou null se o ano encheu.
 *
 * A menor livre e nao o maximo mais um: excluida a referencia 003, o numero
 * volta para o pool em vez de ficar um buraco permanente. As referencias sao
 * as do ano inteiro e nao as da pasta — o pool e do ano, porque a referencia
 * e unica no sistema e duas pastas de 2027 repetiriam 001.
 */
export function proximaSequencia(referenciasDoAno: readonly string[]): number | null {
  const usadas = new Set(referenciasDoAno.map(sequenciaDaReferencia));
  for (let s = 1; s <= SEQUENCIA_MAXIMA; s++) {
    if (!usadas.has(s)) return s;
  }
  return null;
}
