import { FichaTecnicaSchema, MarcacaoSchema, ROTULOS, type FichaTecnica } from "@/lib/ficha";
import { prisma } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";

// A ficha em zod e a linha no banco nao tem a mesma forma: o croqui e um par
// de colunas, as alteracoes sao texto puro e os tecidos sao linhas com ordem
// explicita. A conversao mora aqui nos dois sentidos, para o seed, a leitura
// e a gravacao usarem a mesma, e nao tres parecidas.

type LinhaCompleta = Prisma.FichaGetPayload<{ include: { tecidos: true } }>;

export function paraBanco(f: FichaTecnica): Prisma.FichaCreateInput {
  return {
    referencia: f.referencia,
    marca: f.marca,
    descricao: f.descricao,
    colecao: f.colecao,
    estilista: f.estilista,
    pilotista: f.pilotista,
    time: f.time,
    categoria: f.categoria,
    ticketProducao: f.ticketProducao,
    grade: f.grade,
    tamanhoPiloto: f.tamanhoPiloto,
    dataPilotagem: f.dataPilotagem,
    dataProva: f.dataProva,
    croquiUrl: f.croqui?.url ?? null,
    croquiAlt: f.croqui?.alt ?? null,
    marcacoes: f.marcacoes,
    alteracoes: f.alteracoes.map((a) => a.texto),
    tecidos: { create: f.tecidos.map((t, ordem) => ({ ordem, ...t })) },
  };
}

export function daBase(l: LinhaCompleta): FichaTecnica {
  // JSONB nao tem tipo em runtime. Marcacao corrompida — migration malfeita,
  // edicao na mao no banco — nao pode derrubar a ficha: perde-se a anotacao,
  // nao o acesso a peca. E a mesma regra do rascunho corrompido.
  const marcacoes = MarcacaoSchema.array().safeParse(l.marcacoes);
  if (!marcacoes.success) {
    console.error(`ficha ${l.referencia}: marcacoes invalidas no banco, ignoradas.`);
  }

  return {
    referencia: l.referencia,
    marca: l.marca,
    descricao: l.descricao,
    colecao: l.colecao,
    estilista: l.estilista,
    pilotista: l.pilotista,
    time: l.time,
    categoria: l.categoria,
    ticketProducao: l.ticketProducao,
    grade: l.grade,
    tamanhoPiloto: l.tamanhoPiloto,
    dataPilotagem: l.dataPilotagem,
    dataProva: l.dataProva,
    croqui: l.croquiUrl === null ? null : { url: l.croquiUrl, alt: l.croquiAlt ?? "" },
    marcacoes: marcacoes.success ? marcacoes.data : [],
    alteracoes: l.alteracoes.map((texto) => ({ texto })),
    tecidos: [...l.tecidos]
      .sort((a, b) => a.ordem - b.ordem)
      .map(({ nome, composicao, larguraM, consumoM }) => ({ nome, composicao, larguraM, consumoM })),
  };
}

// A referencia vem da URL, e espaco na borda ou caixa diferente nao podem
// virar 404 — era o que o antigo buscarFicha garantia com trim e toLowerCase,
// e um findUnique exato perderia isso em silencio.
export async function acharFicha(referencia: string): Promise<FichaTecnica | null> {
  const l = await prisma.ficha.findFirst({
    where: { referencia: { equals: referencia.trim(), mode: "insensitive" } },
    include: { tecidos: true },
  });
  return l === null ? null : daBase(l);
}

// So referencia e descricao: o card nao mostra mais nada, e a imagem continua
// vindo do rascunho no navegador ate o croqui ter lugar em disco.
export function listarResumos(): Promise<{ referencia: string; descricao: string }[]> {
  return prisma.ficha.findMany({
    select: { referencia: true, descricao: true },
    orderBy: { atualizadaEm: "desc" },
  });
}

export type Resultado = { ok: true; referencia: string } | { ok: false; erros: string[] };

// referenciaOriginal null significa ficha nova. A distincao nao e detalhe: um
// upsert pela referencia sobrescreveria em silencio a ficha de outra pessoa se
// quem digita repetisse um numero ja usado, e a ficha e contrato.
// Preenchida, ela tambem permite corrigir a propria referencia — o update
// renomeia a chave e o cascade leva os tecidos junto.
export async function gravarFicha(entrada: unknown, referenciaOriginal: string | null): Promise<Resultado> {
  // A entrada chega de uma Server Action, que e endpoint publico: nada aqui
  // confia no cliente. O mesmo schema da tela recusa a ficha incompleta.
  const r = FichaTecnicaSchema.safeParse(entrada);
  if (!r.success) {
    return {
      ok: false,
      erros: r.error.issues.map((i) => {
        const raiz = String(i.path[0] ?? "");
        return `${ROTULOS[raiz] ?? raiz}: ${i.message}`;
      }),
    };
  }

  const { tecidos, ...campos } = paraBanco(r.data);
  // shortcut: o croqui fica de fora da gravacao e continua no localStorage, a
  // trocar quando o item 9 lhe der lugar em disco. Gravar o data URL aqui
  // poria a imagem como blob no banco, que e justamente o proibido.
  // undefined e nao null de proposito: no create o Postgres aplica o default,
  // e no update o Prisma nao encosta na coluna.
  campos.croquiUrl = undefined;
  campos.croquiAlt = undefined;

  try {
    if (referenciaOriginal === null) {
      await prisma.ficha.create({ data: { ...campos, tecidos } });
    } else {
      await prisma.ficha.update({
        where: { referencia: referenciaOriginal },
        // Os tecidos saem e voltam: sao identificados por (ficha, ordem), e um
        // update parcial deixaria sobra se a ficha encolher de tres para dois.
        data: { ...campos, tecidos: { deleteMany: {}, ...tecidos } },
      });
    }
  } catch (erro) {
    // P2002 e a violacao de chave unica: a referencia ja esta em uso.
    if (typeof erro === "object" && erro !== null && "code" in erro && erro.code === "P2002") {
      return { ok: false, erros: [`Já existe uma ficha com a referência ${r.data.referencia}.`] };
    }
    throw erro;
  }

  return { ok: true, referencia: r.data.referencia };
}
