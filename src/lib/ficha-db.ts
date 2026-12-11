import { FichaTecnicaSchema, MarcacaoSchema, MedidaPecaSchema, ROTULOS, type FichaTecnica } from "@/lib/ficha";
import { prisma } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";

// A ficha em zod e a linha no banco nao tem a mesma forma: o croqui e um par
// de colunas, as alteracoes sao texto puro e os tecidos sao linhas com ordem
// explicita. A conversao mora aqui nos dois sentidos, para o seed, a leitura
// e a gravacao usarem a mesma, e nao tres parecidas.

const COM_FILHOS = { tecidos: true, partesMolde: true, materiasPrimas: true, medidas: true, passos: true, imagens: true } as const;
export type LinhaCompleta = Prisma.FichaGetPayload<{ include: typeof COM_FILHOS }>;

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
    moldeUrl: f.molde?.url ?? null,
    moldeAlt: f.molde?.alt ?? null,
    marcacoes: f.marcacoes,
    alteracoes: f.alteracoes.map((a) => a.texto),
    tecidos: { create: f.tecidos.map((t, ordem) => ({ ordem, ...t })) },
    // numero vem da parte, nao do indice: e a chamada do desenho, e uma
    // lista sem a parte 7 continua tendo a parte 8.
    partesMolde: {
      create: f.partesMolde.map((pm) => ({
        numero: pm.numero,
        nome: pm.nome,
        circuloX: pm.circulo?.x ?? null,
        circuloY: pm.circulo?.y ?? null,
        setaX: pm.seta?.x ?? null,
        setaY: pm.seta?.y ?? null,
      })),
    },
    materiasPrimas: { create: f.materiasPrimas.map((m, ordem) => ({ ordem, ...m })) },
    medidas: { create: f.medidas.map((m, ordem) => ({ ordem, ...m })) },
    margemCostura: f.margemCostura,
    observacaoCostura: f.observacaoCostura,
    // ordem vem do indice: a posicao na lista e a sequencia em que a peca e
    // costurada, e e isso que a aba existe para dizer.
    passos: { create: f.passos.map((p, ordem) => ({ ordem, ...p })) },
    // Imagem vira duas colunas e a marcacao vira JSONB, como no croqui: a
    // folha so precisa do caminho, e o arquivo mora em disco.
    imagens: {
      create: f.imagens.map((i, ordem) => ({
        ordem,
        titulo: i.titulo,
        url: i.imagem?.url ?? null,
        alt: i.imagem?.alt ?? null,
        marcacoes: i.marcacoes,
      })),
    },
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
    molde: l.moldeUrl === null ? null : { url: l.moldeUrl, alt: l.moldeAlt ?? "" },
    marcacoes: marcacoes.success ? marcacoes.data : [],
    alteracoes: l.alteracoes.map((texto) => ({ texto })),
    tecidos: [...l.tecidos]
      .sort((a, b) => a.ordem - b.ordem)
      .map(({ nome, composicao, larguraM, consumoM }) => ({ nome, composicao, larguraM, consumoM })),
    partesMolde: [...l.partesMolde]
      .sort((a, b) => a.numero - b.numero)
      .map((pm) => ({
        numero: pm.numero,
        nome: pm.nome,
        circulo: pm.circuloX === null || pm.circuloY === null ? null : { x: pm.circuloX, y: pm.circuloY },
        seta: pm.setaX === null || pm.setaY === null ? null : { x: pm.setaX, y: pm.setaY },
      })),
    // toNumber porque a coluna e Decimal: exata no banco, number no dominio,
    // onde a conta e multiplicar e somar dez linhas.
    materiasPrimas: [...l.materiasPrimas]
      .sort((a, b) => a.ordem - b.ordem)
      .map(({ nome, quantidade, valor }) => ({ nome, quantidade: quantidade.toNumber(), valor: valor.toNumber() })),
    medidas: [...l.medidas]
      .sort((a, b) => a.ordem - b.ordem)
      .map((m) => {
        // Duas colunas sem tipo em runtime: grupo e texto livre e valores e
        // JSONB. Aqui a conferencia e por linha, nao pela lista toda como nas
        // marcacoes: uma linha estranha nao pode levar as outras catorze
        // medidas embora, que e a prova da peca inteira.
        const grupo = MedidaPecaSchema.shape.grupo.safeParse(m.grupo);
        const valores = MedidaPecaSchema.shape.valores.safeParse(m.valores);
        if (!grupo.success) {
          console.error(`ficha ${l.referencia}: medida ${m.ordem} com grupo "${m.grupo}" desconhecido, lida como peca pronta.`);
        }
        if (!valores.success) {
          console.error(`ficha ${l.referencia}: medida ${m.ordem} com valores invalidos no banco, lida sem medida.`);
        }
        return {
          grupo: grupo.success ? grupo.data : "pronta",
          codigo: m.codigo,
          nome: m.nome,
          toleranciaCm: m.toleranciaCm,
          valores: valores.success ? valores.data : {},
          moldeCm: m.moldeCm,
        };
      }),
    margemCostura: l.margemCostura,
    observacaoCostura: l.observacaoCostura,
    passos: [...l.passos]
      .sort((a, b) => a.ordem - b.ordem)
      .map(({ operacao, maquina, informacao }) => ({ operacao, maquina, informacao })),
    imagens: [...l.imagens]
      .sort((a, b) => a.ordem - b.ordem)
      .map((i) => {
        // JSONB sem tipo em runtime, como as marcacoes do croqui. Aqui a
        // conferencia e por imagem: marcacao estranha numa foto nao pode
        // levar as outras fotos embora.
        const marcacoes = MarcacaoSchema.array().safeParse(i.marcacoes);
        if (!marcacoes.success) {
          console.error(`ficha ${l.referencia}: marcacoes invalidas na imagem ${i.ordem}, ignoradas.`);
        }
        return {
          titulo: i.titulo,
          imagem: i.url === null ? null : { url: i.url, alt: i.alt ?? "" },
          marcacoes: marcacoes.success ? marcacoes.data : [],
        };
      }),
  };
}

// A referencia vem da URL, e espaco na borda ou caixa diferente nao podem
// virar 404 — era o que o antigo buscarFicha garantia com trim e toLowerCase,
// e um findUnique exato perderia isso em silencio.
export async function acharFicha(referencia: string): Promise<FichaTecnica | null> {
  const l = await prisma.ficha.findFirst({
    where: { referencia: { equals: referencia.trim(), mode: "insensitive" } },
    include: COM_FILHOS,
  });
  return l === null ? null : daBase(l);
}

// O card mostra referencia, descricao e o croqui — que agora vem do banco
// como caminho, e nao mais do localStorage de cada navegador.
export function listarResumos(): Promise<
  { referencia: string; descricao: string; croquiUrl: string | null; croquiAlt: string | null }[]
> {
  return prisma.ficha.findMany({
    select: { referencia: true, descricao: true, croquiUrl: true, croquiAlt: true },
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

  // O croqui entra como caminho. O schema so aceita o formato da rota
  // propria, entao nao ha data URL nem endereco de terceiro para filtrar aqui.
  const { tecidos, partesMolde, materiasPrimas, medidas, passos, imagens, ...campos } = paraBanco(r.data);

  try {
    if (referenciaOriginal === null) {
      await prisma.ficha.create({ data: { ...campos, tecidos, partesMolde, materiasPrimas, medidas, passos, imagens } });
    } else {
      await prisma.ficha.update({
        where: { referencia: referenciaOriginal },
        // Os tecidos saem e voltam: sao identificados por (ficha, ordem), e um
        // update parcial deixaria sobra se a ficha encolher de tres para dois.
        data: {
          ...campos,
          tecidos: { deleteMany: {}, ...tecidos },
          partesMolde: { deleteMany: {}, ...partesMolde },
          materiasPrimas: { deleteMany: {}, ...materiasPrimas },
          medidas: { deleteMany: {}, ...medidas },
          passos: { deleteMany: {}, ...passos },
          imagens: { deleteMany: {}, ...imagens },
        },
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
