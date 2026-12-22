/**
 * Abre o lote das fichas que ficaram sem nenhum.
 *
 * O lote de uma ficha nasce UMA vez, no instante em que a ficha e gravada
 * (`gravarFicha`, no ramo da ficha nova), e so se houver coluna marcada como
 * porta de entrada naquele momento. Quem marcou a porta depois — ou trocou a
 * marca de coluna — ficou com as fichas anteriores fora do quadro, e nada no
 * sistema volta atras para abri-las: nem editar a ficha, nem marcar a coluna.
 *
 * Isto e a volta atras, a mao:
 *
 *   npm run db:lotes            so relata, nao grava nada
 *   npm run db:lotes -- criar   abre o lote das fichas sem lote
 *
 * Idempotente: roda duas vezes e a segunda nao cria nada, porque o filtro e
 * "ficha que nao aparece em ordem nenhuma".
 *
 * Repete o bloco do `gravarFicha`, e NAO o `criarOrdem` publico, de proposito.
 * Os dois montam lote, mas nao o mesmo objeto: o lote que nasce de ficha tem
 * `pecas: 0` — so a producao sabe quantas, e numero chutado aqui vira meta que
 * ninguem combinou —, e o schema do `criarOrdem` exige `pecas >= 1` porque ali
 * quem preenche e uma pessoa que ja sabe o tamanho do lote. Passar por ele
 * obrigaria a inventar a peca, que e exatamente o que o `pecas: 0` evita.
 *
 * O numero da OP, a coluna e o evento "criou" continuam saindo da casa, pelo
 * mesmo `ordemParaFichaNova` que a gravacao da ficha usa.
 */
import { CONTEUDO_VAZIO, conteudoComCroqui } from "@/lib/conteudo";
import { prisma } from "@/lib/db";
import { ordemParaFichaNova } from "@/lib/ordens-db";
import type { Prisma } from "@/generated/prisma/client";

async function abrir() {
  const criar = process.argv.includes("criar");

  const porta = await prisma.etapaProducao.findFirst({
    where: { recebeFicha: true },
    select: { id: true, rotulo: true, quadro: { select: { nome: true } } },
  });
  if (porta === null) {
    console.log(
      "Nenhuma coluna esta marcada como porta de entrada, entao nao ha onde abrir lote.\n" +
        "Marque uma em Ordens > a coluna > Editar > \"recebe ficha nova\" e rode de novo.",
    );
    await prisma.$disconnect();
    return;
  }

  // "Sem lote" e nao aparecer em ordem nenhuma: a mesma ficha pode ter varios
  // lotes de proposito (duas producoes da mesma peca), entao o filtro olha a
  // ausencia total, nunca a contagem.
  const comLote = new Set(
    (
      await prisma.ordemProducao.findMany({
        where: { referencia: { not: null } },
        select: { referencia: true },
        distinct: ["referencia"],
      })
    ).map((o) => o.referencia as string),
  );
  const fichas = await prisma.ficha.findMany({
    select: { referencia: true, descricao: true, croquiUrl: true, croquiAlt: true },
    orderBy: { referencia: "asc" },
  });
  const semLote = fichas.filter((f) => !comLote.has(f.referencia));

  console.log(`porta de entrada: "${porta.rotulo}" no quadro "${porta.quadro.nome}"`);
  console.log(`fichas: ${fichas.length}   com lote: ${comLote.size}   sem lote: ${semLote.length}\n`);

  if (semLote.length === 0) {
    console.log("Nada a fazer: toda ficha ja tem lote.");
    await prisma.$disconnect();
    return;
  }

  if (!criar) {
    for (const f of semLote) console.log(`   ${f.referencia}  ${f.descricao ?? ""}`);
    console.log(`\nRelatorio apenas. Para abrir estes ${semLote.length} lote(s): npm run db:lotes -- criar`);
    await prisma.$disconnect();
    return;
  }

  let abertos = 0;
  for (const f of semLote) {
    // Um por vez: cada lote tira o proprio numero, e a porta e relida a cada
    // volta — se alguem mudar a marca de coluna no meio, o resto segue a nova.
    const lote = await ordemParaFichaNova();
    if (lote === null) {
      console.log(`   ${f.referencia}: NAO aberto — sem porta de entrada ou sem numero de OP livre.`);
      continue;
    }
    // Ficha e lote nascem juntos no gravarFicha; aqui a ficha ja existe, entao
    // a transacao guarda o par lote + evento: lote sem evento e historico que
    // comeca no segundo movimento e nao diz de onde o lote veio.
    await prisma.$transaction([
      prisma.ordemProducao.create({
        data: {
          numero: lote.numero,
          referencia: f.referencia,
          etapa: lote.etapa,
          pecas: 0,
          conteudo: conteudoComCroqui(
            CONTEUDO_VAZIO,
            f.croquiUrl ?? null,
            f.croquiAlt ?? null,
          ) as unknown as Prisma.InputJsonObject,
        },
      }),
      prisma.eventoOrdem.create({
        data: { numero: lote.numero, usuarioId: null, tipo: "criou", campo: "etapa", para: lote.rotulo },
      }),
    ]);
    abertos += 1;
    console.log(`   ${f.referencia} -> lote ${lote.numero}`);
  }
  console.log(`\n${abertos} lote(s) aberto(s) em "${porta.rotulo}".`);
  await prisma.$disconnect();
}

void abrir();
