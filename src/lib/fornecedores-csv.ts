// A planilha de fornecedores da casa, lida como CSV.
//
// Puro de proposito: le texto e devolve linhas, sem tocar no banco nem no
// Next. Quem grava e compras-db.ts, e quem confere isto aqui e
// scripts/checks/compras.ts, sem navegador.
//
// CSV e nao xlsx porque o Excel e o Sheets salvam em CSV num clique, e ler
// xlsx no servidor pediria uma biblioteca nova para arquivo que vem de fora.
import { normalizar } from "@/lib/busca";

/** Teto de linhas por importacao. Nao e capacidade: e porta de carga. */
export const MAXIMO_LINHAS_CSV = 2000;

/** Teto do arquivo, em bytes. 2000 linhas de quatro colunas cabem folgadas. */
export const MAXIMO_BYTES_CSV = 1_000_000;

/** Um fornecedor como a planilha o escreve. */
export type LinhaDePlanilha = {
  /** A linha no arquivo, contando o cabecalho: e por ela que a casa acha o erro. */
  linha: number;
  codigo: string;
  nome: string;
  telefone1: string;
  telefone2: string;
};

export type LeituraDaPlanilha =
  | { ok: false; erro: string }
  | { ok: true; linhas: LinhaDePlanilha[]; ignoradas: number };

/**
 * O texto do arquivo, decodificado.
 *
 * O Excel no Windows salva "CSV" em windows-1252 por padrao, e so o "CSV
 * UTF-8" sai em UTF-8. Lido como UTF-8, o primeiro vira "Dhler" com losango:
 * entao tenta UTF-8 estrito e, se ele recusar, le como windows-1252.
 */
export function textoDaPlanilha(bytes: Uint8Array): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

/**
 * Qual caractere separa as colunas.
 *
 * O Excel em portugues escreve ponto-e-virgula, porque a virgula ja e o
 * decimal; o Sheets e o Excel em ingles escrevem virgula. Decide pelo que
 * aparece mais na primeira linha em vez de exigir um dos dois.
 */
function separadorDe(primeiraLinha: string): string {
  const ponto = primeiraLinha.split(";").length;
  const virgula = primeiraLinha.split(",").length;
  return ponto >= virgula ? ";" : ",";
}

/**
 * As celulas de um texto CSV, linha a linha.
 *
 * Campo entre aspas guarda separador e quebra de linha dentro, e duas aspas
 * seguidas sao uma aspa — e o que o Excel escreve quando o telefone vem como
 * "11 9000-0000, falar com a Rita".
 */
export function celulasDoCsv(texto: string, separador: string): string[][] {
  const linhas: string[][] = [];
  let celulas: string[] = [];
  let atual = "";
  let dentroDeAspas = false;

  // Sem o BOM: o Excel o escreve no comeco do "CSV UTF-8", e ele grudaria no
  // nome da primeira coluna do cabecalho.
  const limpo = texto.replace(/^\uFEFF/, "");

  for (let i = 0; i < limpo.length; i++) {
    const c = limpo[i];
    if (dentroDeAspas) {
      if (c === '"' && limpo[i + 1] === '"') {
        atual += '"';
        i++;
      } else if (c === '"') dentroDeAspas = false;
      else atual += c;
      continue;
    }
    if (c === '"') dentroDeAspas = true;
    else if (c === separador) {
      celulas.push(atual);
      atual = "";
    } else if (c === "\n") {
      celulas.push(atual.replace(/\r$/, ""));
      linhas.push(celulas);
      celulas = [];
      atual = "";
    } else atual += c;
  }
  celulas.push(atual.replace(/\r$/, ""));
  linhas.push(celulas);
  return linhas;
}

// Os nomes que a coluna pode ter no cabecalho. Comparados sem acento e sem
// caixa: a planilha da casa escreve "Código" e a exportada escreve "codigo",
// e exigir uma grafia so faria a importacao recusar o arquivo certo.
const COLUNAS = {
  codigo: ["codigo", "cod", "cod."],
  nome: ["nome", "fornecedor", "razao social"],
  telefone1: ["telefone 1", "telefone1", "telefone", "tel 1", "tel1", "fone 1", "fone1", "tel"],
  telefone2: ["telefone 2", "telefone2", "tel 2", "tel2", "fone 2", "fone2"],
} as const;

function acharColuna(cabecalho: string[], nomes: readonly string[]): number {
  return cabecalho.findIndex((c) => nomes.includes(normalizar(c)));
}

/**
 * A planilha inteira, ja em linhas de fornecedor.
 *
 * Exige cabecalho: sem ele, ninguem sabe qual coluna e o codigo e qual e o
 * telefone, e importar na ordem errada escreveria telefone no lugar do nome
 * em todo o cadastro de uma vez.
 */
export function lerPlanilhaDeFornecedores(texto: string): LeituraDaPlanilha {
  const bruto = celulasDoCsv(texto, separadorDe(texto.split("\n")[0] ?? ""));
  const cabecalho = bruto[0] ?? [];
  const onde = {
    codigo: acharColuna(cabecalho, COLUNAS.codigo),
    nome: acharColuna(cabecalho, COLUNAS.nome),
    telefone1: acharColuna(cabecalho, COLUNAS.telefone1),
    telefone2: acharColuna(cabecalho, COLUNAS.telefone2),
  };
  if (onde.nome === -1) {
    return {
      ok: false,
      erro: 'A planilha precisa de uma primeira linha com os nomes das colunas, e uma delas tem de ser "Nome".',
    };
  }

  const celula = (linha: string[], i: number) => (i === -1 ? "" : (linha[i] ?? "").trim());
  const linhas: LinhaDePlanilha[] = [];
  let ignoradas = 0;

  for (let i = 1; i < bruto.length; i++) {
    const nome = celula(bruto[i], onde.nome);
    // Linha sem nome nao e fornecedor: e a linha em branco do fim do arquivo,
    // ou a linha de total que a casa deixa embaixo da tabela.
    if (nome === "") {
      ignoradas++;
      continue;
    }
    if (linhas.length >= MAXIMO_LINHAS_CSV) {
      return { ok: false, erro: `A planilha passa de ${MAXIMO_LINHAS_CSV} fornecedores. Divida em partes.` };
    }
    linhas.push({
      linha: i + 1,
      nome: nome.slice(0, 120),
      codigo: celula(bruto[i], onde.codigo).slice(0, 120),
      telefone1: celula(bruto[i], onde.telefone1).slice(0, 120),
      telefone2: celula(bruto[i], onde.telefone2).slice(0, 120),
    });
  }

  if (linhas.length === 0) return { ok: false, erro: "A planilha não tem nenhum fornecedor abaixo do cabeçalho." };
  return { ok: true, linhas, ignoradas };
}
