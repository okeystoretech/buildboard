// As OPs no banco. Mesma fronteira de pasta-db: a validacao e a gravacao
// moram aqui, onde o portao consegue chamar direto, sem passar pelo Next.
import { prisma } from "@/lib/db";
import { OrdemSchema, formatarNumero, proximaSequencia, SEQUENCIA_MAXIMA_OP, type EtapaOrdem } from "@/lib/ordens";

export type ResumoOrdem = {
  readonly numero: string;
  readonly referencia: string | null;
  readonly etapa: EtapaOrdem;
  readonly dificuldade: string;
  readonly pecas: number;
  readonly oficina: string;
  readonly descricao: string;
  readonly entregaEm: Date | null;
  readonly entrouNaEtapaEm: Date;
  readonly atualizadaEm: Date;
  // Da ficha apontada, quando ha uma: e o que o card mostra sem copiar dado
  // nenhum para dentro da OP.
  readonly peca: string | null;
  readonly marca: string | null;
  readonly grade: readonly string[];
};

// marca mora na pasta, nao na ficha: e a pasta que e a colecao de uma marca.
const DA_FICHA = { select: { descricao: true, grade: true, pasta: { select: { marca: true } } } } as const;

/** Entrega mais proxima primeiro: dentro da coluna, o que aperta fica em cima. */
export async function listarOrdens(): Promise<ResumoOrdem[]> {
  const ordens = await prisma.ordemProducao.findMany({
    orderBy: [{ entregaEm: { sort: "asc", nulls: "last" } }, { numero: "asc" }],
    include: { ficha: DA_FICHA },
  });
  return ordens.map((o) => ({
    numero: o.numero,
    referencia: o.referencia,
    etapa: o.etapa as EtapaOrdem,
    dificuldade: o.dificuldade,
    pecas: o.pecas,
    oficina: o.oficina,
    descricao: o.descricao,
    entregaEm: o.entregaEm,
    entrouNaEtapaEm: o.entrouNaEtapaEm,
    atualizadaEm: o.atualizadaEm,
    peca: o.ficha?.descricao ?? null,
    marca: o.ficha?.pasta.marca ?? null,
    grade: o.ficha?.grade ?? [],
  }));
}

/** As referencias que podem virar OP, para o campo de escolha. */
export async function referenciasParaOrdem(): Promise<{ referencia: string; descricao: string; marca: string }[]> {
  const fichas = await prisma.ficha.findMany({
    orderBy: { referencia: "asc" },
    select: { referencia: true, descricao: true, pasta: { select: { marca: true } } },
  });
  return fichas.map((f) => ({ referencia: f.referencia, descricao: f.descricao, marca: f.pasta.marca }));
}

export async function proximoNumero(): Promise<string> {
  const usados = await prisma.ordemProducao.findMany({ select: { numero: true } });
  return formatarNumero(proximaSequencia(usados.map((o) => o.numero)));
}

export async function criarOrdem(
  entrada: unknown,
): Promise<{ ok: true; numero: string } | { ok: false; erros: string[] }> {
  // Server Action e endpoint publico: nada aqui confia no cliente.
  const r = OrdemSchema.safeParse(entrada);
  if (!r.success) return { ok: false, erros: r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) };

  if (r.data.referencia !== null) {
    const ficha = await prisma.ficha.findUnique({ where: { referencia: r.data.referencia } });
    if (ficha === null) return { ok: false, erros: [`A referência ${r.data.referencia} não existe.`] };
  }

  // O numero sai aqui e nao na tela: duas pessoas criando ao mesmo tempo
  // veriam a mesma sugestao, e a chave primaria recusaria a segunda.
  const numero = await proximoNumero();
  if (numero === formatarNumero(0)) {
    return { ok: false, erros: [`As ${SEQUENCIA_MAXIMA_OP} ordens do sistema estão todas em uso.`] };
  }

  try {
    const o = await prisma.ordemProducao.create({ data: { ...r.data, numero } });
    return { ok: true, numero: o.numero };
  } catch (erro) {
    // P2002: outra pessoa levou este numero entre a conta e o insert.
    if (typeof erro === "object" && erro !== null && "code" in erro && erro.code === "P2002") {
      return { ok: false, erros: ["Outra ordem acabou de levar este número. Tente de novo."] };
    }
    throw erro;
  }
}
