import type { FichaTecnica } from "@/lib/ficha";
import type { Prisma } from "@/generated/prisma/client";

// A ficha em zod e a linha no banco nao tem a mesma forma: o croqui e um par
// de colunas, as alteracoes sao texto puro e os tecidos sao linhas com ordem
// explicita. A conversao mora aqui para o seed, a leitura e a gravacao usarem
// a mesma, e nao tres parecidas.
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
