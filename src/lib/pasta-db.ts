// A pasta no banco. Fica fora de ficha-db.ts porque nada aqui converte ficha:
// e a leitura da lista inicial, a criacao da pasta e a conta da proxima
// referencia livre.
import { PastaSchema, formatarReferencia, proximaSequencia } from "@/lib/pastas";
import { prisma } from "@/lib/db";
import type { Resultado } from "@/lib/ficha-db";

export type ResumoPasta = {
  readonly id: string;
  readonly nome: string;
  readonly marca: string;
  readonly ano: number;
  readonly fichas: number;
};

// Ano desc e depois nome: a colecao em que se trabalha hoje fica em cima.
export async function listarPastas(): Promise<ResumoPasta[]> {
  const pastas = await prisma.pasta.findMany({
    orderBy: [{ ano: "desc" }, { nome: "asc" }],
    include: { _count: { select: { fichas: true } } },
  });
  return pastas.map((p) => ({ id: p.id, nome: p.nome, marca: p.marca, ano: p.ano, fichas: p._count.fichas }));
}

export function pastaPorId(id: string) {
  return prisma.pasta.findUnique({ where: { id } });
}

export async function criarPasta(entrada: unknown): Promise<{ ok: true; id: string } | { ok: false; erros: string[] }> {
  // Server Action e endpoint publico: nada aqui confia no cliente.
  const r = PastaSchema.safeParse(entrada);
  if (!r.success) return { ok: false, erros: r.error.issues.map((i) => i.message) };

  try {
    const p = await prisma.pasta.create({ data: r.data });
    return { ok: true, id: p.id };
  } catch (erro) {
    if (typeof erro === "object" && erro !== null && "code" in erro && erro.code === "P2002") {
      return { ok: false, erros: [`Já existe uma pasta "${r.data.nome}" de ${r.data.marca} em ${r.data.ano}.`] };
    }
    throw erro;
  }
}

/**
 * Edita nome, marca e ano da pasta.
 *
 * O ano muda so as proximas referencias: as que ja existem guardam o numero
 * com que nasceram, porque e por ele que a faccao acha a peca numa ficha ja
 * impressa. A marca, essa muda de verdade para toda ficha da pasta — e o que
 * significa a marca ser da pasta.
 */
export async function editarPasta(
  id: string,
  entrada: unknown,
): Promise<{ ok: true; id: string } | { ok: false; erros: string[] }> {
  const r = PastaSchema.safeParse(entrada);
  if (!r.success) return { ok: false, erros: r.error.issues.map((i) => i.message) };

  try {
    const p = await prisma.pasta.update({ where: { id }, data: r.data });
    return { ok: true, id: p.id };
  } catch (erro) {
    const codigo = typeof erro === "object" && erro !== null && "code" in erro ? erro.code : null;
    if (codigo === "P2002") {
      return { ok: false, erros: [`Já existe uma pasta "${r.data.nome}" de ${r.data.marca} em ${r.data.ano}.`] };
    }
    if (codigo === "P2025") return { ok: false, erros: ["Esta pasta não existe mais."] };
    throw erro;
  }
}

/**
 * Apaga a pasta e tudo que esta dentro dela.
 *
 * O schema poe Restrict entre ficha e pasta de proposito: ninguem perde uma
 * colecao inteira por clicar errado. Aqui o apagar e explicito, pedido e
 * confirmado por senha na acao, entao as fichas saem antes da pasta, na mesma
 * transacao — pela metade sobraria pasta sem ficha ou ficha orfa, e ficha sem
 * pasta nao tem nem marca nem referencia.
 *
 * O que esta pendurado na ficha (tecidos, medidas, passos, aviamentos) cai com
 * ela pelo Cascade do schema. Os arquivos de croqui ficam em disco: o nome
 * deles e o sha256 do conteudo, entao a mesma imagem pode estar numa ficha que
 * ninguem mandou apagar.
 */
export async function excluirPasta(
  id: string,
): Promise<{ ok: true; fichas: number } | { ok: false; erros: string[] }> {
  const pasta = await prisma.pasta.findUnique({
    where: { id },
    select: { _count: { select: { fichas: true } } },
  });
  if (pasta === null) return { ok: false, erros: ["Esta pasta não existe mais."] };

  await prisma.$transaction([
    prisma.ficha.deleteMany({ where: { pastaId: id } }),
    prisma.pasta.delete({ where: { id } }),
  ]);
  return { ok: true, fichas: pasta._count.fichas };
}

/**
 * A proxima referencia livre do ano, ou null se as 500 acabaram.
 *
 * O pool e do ano e nao da pasta: a referencia e chave no sistema inteiro, e
 * duas pastas de 2027 repetiriam 001 — a segunda ficha sobrescreveria a
 * primeira. Uma pasta nova do mesmo ano continua de onde a outra parou.
 *
 * shortcut: duas abas abertas na mesma hora recebem a mesma referencia, e a
 * segunda a salvar leva o erro de referencia em uso; reservar numero pediria
 * uma linha por slot. Trocar quando houver mais de uma pessoa digitando ficha.
 */
export async function proximaReferencia(ano: number): Promise<string | null> {
  const fichas = await prisma.ficha.findMany({ where: { pasta: { ano } }, select: { referencia: true } });
  const sequencia = proximaSequencia(fichas.map((f) => f.referencia));
  return sequencia === null ? null : formatarReferencia(sequencia, ano);
}

// Reexportado para a pagina da pasta nao importar de dois lugares.
export type { Resultado };
