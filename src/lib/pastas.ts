// A pasta e a colecao de uma marca num ano. Ela existe por dois motivos: e o
// unico lugar onde ficha nasce, e e ela que da a marca e o ano da referencia.
// Estas contas sao puras de proposito, como as da busca: o portao
// scripts/checks/pastas.ts as exercita sem banco nem navegador.
import { z } from "zod";
import { normalizar } from "@/lib/busca";
import { ehHex, razao } from "@/lib/cor-livre";
import { corDaMarca, marcaPorNome, type Marca } from "@/lib/marcas";
import { ehCorDeEtapa, ehCorValida } from "@/lib/ordens";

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
  // A cor das faixas da ficha no papel (23/12/2026): um tom da paleta das
  // colunas e tags, ou um hex de seis digitos. Vazio e "a cor da marca". O
  // valor termina num style inline, entao so passa o que ehCorValida aceita.
  cor: z
    .string()
    .default("")
    .refine((c) => c === "" || ehCorValida(c), "Escolha uma cor da paleta ou um hex de seis dígitos, como #2E7D32."),
});

// As duas tintas que um hex digitado pode levar: o on-surface do tema claro e
// o branco. Fica a que mais contrasta com o fundo.
const TINTA_ESCURA = "#1A0F0A";
const TINTA_CLARA = "#FFFFFF";

/**
 * A faixa e a tinta das secoes da ficha: a cor da pasta, ou a da marca se a
 * pasta nao escolheu uma. Null deixa a faixa no token do tema.
 *
 * O tom da paleta vai pelos tokens, e nao por um hex copiado: no papel eles
 * sempre resolvem no tema claro, e o par -container/on-container ja passou no
 * portao de contraste. O hex digitado sai como veio — e a cor que a casa quer
 * ver impressa —, e so a tinta e escolhida aqui.
 */
export function coresDaFaixa(cor: string, marca: Marca | null): { faixa: string; tinta: string } | null {
  if (ehCorDeEtapa(cor)) return { faixa: `hsl(var(--${cor}-container))`, tinta: `hsl(var(--on-${cor}-container))` };
  if (ehHex(cor)) {
    const faixa = cor.toUpperCase();
    return { faixa, tinta: razao(faixa, TINTA_ESCURA) >= razao(faixa, TINTA_CLARA) ? TINTA_ESCURA : TINTA_CLARA };
  }
  return marca === null ? null : corDaMarca(marca);
}

/**
 * As variaveis de cor de cada marca, para o <style> do layout: a cor gravada
 * vira faixa e tinta pela mesma conta da pasta. Marca fora de MARCAS e cor
 * que o schema recusaria ficam de fora — o texto vai dentro de um <style>, e
 * uma cor do banco sem conferir poderia fechar a tag.
 */
export function cssDasMarcas(cores: ReadonlyMap<string, string>): string {
  const linhas: string[] = [];
  for (const [nome, cor] of cores) {
    const marca = marcaPorNome(nome);
    const par = marca !== null && ehCorValida(cor) ? coresDaFaixa(cor, null) : null;
    if (marca === null || par === null) continue;
    linhas.push(`--marca-${marca.slug}-faixa:${par.faixa}`, `--marca-${marca.slug}-tinta:${par.tinta}`);
  }
  return linhas.length === 0 ? "" : `:root{${linhas.join(";")}}`;
}

/**
 * O que faz duas colecoes serem a mesma pasta: sem acento, caixa ou espaco
 * sobrando, e com "1º", "1°" e "1o" iguais — os tres saem do teclado. A
 * migration pastas_por_colecao repete esta conta em SQL.
 */
export function chaveDaColecao(nome: string): string {
  return normalizar(nome).replace(/[º°]/g, "o").replace(/\s+/g, " ").trim();
}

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
