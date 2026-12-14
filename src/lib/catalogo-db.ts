import { prisma } from "@/lib/db";
import {
  camposDaTabela,
  colunasDaTabela,
  formatarNumero,
  valoresParaBanco,
  validarLinha,
  vistaPorId,
  type LinhaCatalogo,
  type TabelaCatalogo,
  type VistaCatalogo,
} from "@/lib/catalogo";

export type ResultadoCatalogo =
  { ok: true; id: string } | { ok: false; erros: string[] };

// O Prisma gera um tipo diferente por model e nada em comum entre eles, e as
// sete tabelas do catalogo fazem exatamente as mesmas quatro operacoes sobre
// colunas de texto. Em vez de sete copias de ler/criar/editar/excluir, o
// acesso passa por este minimo — a conversao fica numa funcao so, comentada,
// e nao espalhada por sete.
type Delegado = {
  findMany(args: unknown): Promise<Record<string, unknown>[]>;
  create(args: unknown): Promise<{ id: string }>;
  update(args: unknown): Promise<{ id: string }>;
  delete(args: unknown): Promise<{ id: string }>;
  aggregate(args: unknown): Promise<{ _max: { ordem: number | null } }>;
  count(args: unknown): Promise<number>;
  createMany(args: unknown): Promise<{ count: number }>;
};

function delegado(tabela: TabelaCatalogo): Delegado {
  const mapa = {
    operacao: prisma.operacaoCatalogo,
    codigoMedida: prisma.codigoMedida,
    aviamento: prisma.aviamentoCatalogo,
    tecido: prisma.tecidoCatalogo,
    precoCostura: prisma.precoCostura,
    precoVenda: prisma.precoVenda,
    medidaBase: prisma.medidaBase,
  };
  return mapa[tabela] as unknown as Delegado;
}

// So as colunas da vista descem para o navegador: a de Preco Lov nao carrega
// os dois campos de "especial" que so a Okey usa.
function paraLinha(
  vista: VistaCatalogo,
  bruto: Record<string, unknown>,
): LinhaCatalogo {
  const valores: Record<string, string> = {};
  for (const coluna of vista.colunas) {
    const valor = bruto[coluna.campo];
    if (!coluna.tipo) {
      valores[coluna.campo] = typeof valor === "string" ? valor : "";
      continue;
    }
    // Coluna numerica desce escrita do jeito da casa, e e aqui que isso
    // acontece — a formatacao saiu da gravacao quando a coluna deixou de ser
    // texto. Nulo e a ausencia das duas: o vazio da planilha e o "X" da
    // costura, que viraram a mesma coisa na migracao do D3.
    valores[coluna.campo] = formatarNumero(
      coluna.tipo,
      valor === null || valor === undefined ? null : Number(String(valor)),
    );
  }
  return { id: String(bruto.id), valores };
}

export async function lerCatalogo(vistaId: string): Promise<LinhaCatalogo[]> {
  const vista = vistaPorId(vistaId);
  if (!vista) return [];
  const linhas = await delegado(vista.tabela).findMany({
    where: vista.fixo ?? {},
    orderBy: { ordem: "asc" },
  });
  return linhas.map((l) => paraLinha(vista, l));
}

/** id null cria no fim da lista; preenchido edita a linha. */
export async function gravarLinhaCatalogo(
  vistaId: string,
  id: string | null,
  valores: unknown,
): Promise<ResultadoCatalogo> {
  const vista = vistaPorId(vistaId);
  if (!vista) return { ok: false, erros: ["Esta tabela não existe."] };

  const conferida = validarLinha(vista, valores);
  if (!conferida.ok) return conferida;
  // Dinheiro e imposto entram como numero, venham do seed ou de quem digitou
  // "R$ 12,00" na tela. `validarLinha` ja recusou o que nao e numero, entao o
  // que vira nulo aqui e so o vazio e o "X".
  const r = {
    ok: true as const,
    valores: valoresParaBanco(vista.colunas, conferida.valores),
  };

  const tabela = delegado(vista.tabela);
  try {
    if (id === null) {
      // No fim da lista: a ordem e a posicao na planilha, e linha nova nao
      // pode se enfiar no meio de uma sequencia que a equipe sabe de cor.
      const { _max } = await tabela.aggregate({
        _max: { ordem: true },
        where: vista.fixo ?? {},
      });
      const criada = await tabela.create({
        data: {
          // As colunas que esta vista nao mostra entram vazias: quem cria
          // pela Lov Club nao tem onde digitar as duas da Okey. Pela mesma
          // porta de conversao, para que a numerica nasca nula e nao "".
          ...valoresParaBanco(
            colunasDaTabela(vista.tabela),
            Object.fromEntries(camposDaTabela(vista.tabela).map((c) => [c, ""])),
          ),
          ...r.valores,
          ...(vista.fixo ?? {}),
          ordem: (_max.ordem ?? 0) + 1,
        },
      });
      return { ok: true, id: criada.id };
    }
    // ordem e o fixo ficam de fora do update: a vista nao os edita, e deixar
    // passar permitiria mover a linha da Okey para a Lov por um campo oculto.
    const editada = await tabela.update({ where: { id }, data: r.valores });
    return { ok: true, id: editada.id };
  } catch (erro) {
    if (
      typeof erro === "object" &&
      erro !== null &&
      "code" in erro &&
      erro.code === "P2025"
    ) {
      return { ok: false, erros: ["Esta linha não existe mais."] };
    }
    throw erro;
  }
}

export async function excluirLinhaCatalogo(
  vistaId: string,
  id: string,
): Promise<ResultadoCatalogo> {
  const vista = vistaPorId(vistaId);
  if (!vista) return { ok: false, erros: ["Esta tabela não existe."] };
  try {
    const apagada = await delegado(vista.tabela).delete({ where: { id } });
    return { ok: true, id: apagada.id };
  } catch {
    return { ok: false, erros: ["Esta linha não existe mais."] };
  }
}

/** Quantas linhas a tabela tem, para o seed saber se ela ja foi carregada. */
export function contarCatalogo(tabela: TabelaCatalogo): Promise<number> {
  return delegado(tabela).count({});
}

/**
 * Carrega a tabela a partir da planilha convertida, e so se ela estiver vazia.
 *
 * Sobrescrever seria pior do que nao semear: a partir da primeira carga o
 * catalogo e dado vivo — alguem corrigiu um preco pela tela — e um seed que
 * reimporta a planilha apagaria essa correcao sem avisar.
 */
export async function semearCatalogo(
  tabela: TabelaCatalogo,
  linhas: readonly Record<string, string>[],
): Promise<number> {
  if ((await contarCatalogo(tabela)) > 0) return 0;
  const colunas = colunasDaTabela(tabela);
  const { count } = await delegado(tabela).createMany({
    data: linhas.map((valores, ordem) => ({
      ...valoresParaBanco(colunas, valores),
      ordem,
    })),
  });
  return count;
}
