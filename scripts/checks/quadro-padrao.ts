// O quadro que o banco vazio precisa ter.
//
// A migracao `20261214210000_quadros` SEMEIA o quadro "Produção" com um
// INSERT. Semente nao e garantia: um TRUNCATE apaga a linha e a migracao nao
// roda de novo, porque `_prisma_migrations` continua dizendo que ela ja
// passou. Foi o que aconteceu com producao em 21/12/2026.
//
// Sem quadro, `/ordens` cai no estado vazio "Nenhum quadro" — e de la nao se
// cria um, porque a pagina devolve o aviso antes de desenhar a barra de
// acoes. O sistema fica sem saida pela tela.
//
// Por isso a garantia mudou de lugar: saiu da migracao, que roda uma vez, e
// virou `garantirQuadroPadrao`, que se conserta sozinha a cada leitura — a
// mesma forma de `garantirSetoresPadrao` no Kanban de estoque, que ja nascia
// assim e por isso nao quebrou com o TRUNCATE.
//
// A conferencia roda dentro de uma transacao que SEMPRE reverte: ela precisa
// de um banco sem quadro nenhum para provar o que diz, e nenhum banco de
// verdade pode ficar assim depois.
import { prisma } from "@/lib/db";
import { COLUNAS_DO_QUADRO_NOVO } from "@/lib/ordens";
import { colunasDoQuadroNovo, garantirQuadroPadrao } from "@/lib/ordens-db";

const falhas: string[] = [];
// A transacao reverte por excecao: e o jeito do Prisma de desfazer tudo sem
// deixar o portao a dever um rollback se morrer no meio.
const REVERTER = "__portao_quadro_padrao__";

async function conferir() {
  try {
    await prisma.$transaction(async (tx) => {
      // Lotes, depois etapas, depois quadros: `OrdemProducao.etapa` e
      // `EtapaProducao.quadroId` sao Restrict desde 22/12/2026.
      await tx.ordemProducao.deleteMany({});
      await tx.etapaProducao.deleteMany({});
      await tx.quadro.deleteMany({});

      if ((await tx.quadro.count()) !== 0) {
        falhas.push("o portao nao conseguiu zerar os quadros: o resto nao prova nada");
        throw new Error(REVERTER);
      }

      await garantirQuadroPadrao(tx);

      const quadros = await tx.quadro.findMany({
        include: { etapas: { orderBy: { posicao: "asc" } } },
      });

      if (quadros.length !== 1) {
        falhas.push(`banco vazio devia nascer com 1 quadro, nasceu com ${quadros.length}`);
        throw new Error(REVERTER);
      }

      const etapas = quadros[0].etapas;
      if (etapas.length !== COLUNAS_DO_QUADRO_NOVO.length) {
        falhas.push(
          `o quadro padrao devia nascer com ${COLUNAS_DO_QUADRO_NOVO.length} colunas, nasceu com ${etapas.length}`,
        );
      } else {
        // Rotulo, cor e posicao conferidos um a um contra a constante: um
        // quadro que nasce com outras colunas e um fluxo que ninguem pediu.
        COLUNAS_DO_QUADRO_NOVO.forEach((esperada, i) => {
          const viva = etapas[i];
          if (viva.rotulo !== esperada.rotulo) {
            falhas.push(`coluna ${i}: rotulo "${viva.rotulo}", esperado "${esperada.rotulo}"`);
          }
          if (viva.cor !== esperada.cor) {
            falhas.push(`coluna ${i} ("${esperada.rotulo}"): cor "${viva.cor}", esperada "${esperada.cor}"`);
          }
          if (viva.posicao !== i) {
            falhas.push(`coluna "${esperada.rotulo}": posicao ${viva.posicao}, esperada ${i}`);
          }
        });
      }

      // Uma e so uma encerra: sem ela todo lote que saiu da fabrica volta a
      // poder atrasar; com duas, o fim do fluxo fica ambiguo.
      const encerram = etapas.filter((e) => e.encerra);
      if (encerram.length !== 1) {
        falhas.push(`o quadro padrao devia ter 1 coluna que encerra, tem ${encerram.length}`);
      } else if (encerram[0].posicao !== COLUNAS_DO_QUADRO_NOVO.length - 1) {
        falhas.push(`quem encerra devia ser a ultima coluna, e a de posicao ${encerram[0].posicao}`);
      }

      // Banco zerado sem porta de entrada e ficha nova sem lote: o quadro que
      // nasce num sistema sem porta traz a dele, na primeira coluna.
      const portas = etapas.filter((e) => e.recebeFicha);
      if (portas.length !== 1 || portas[0].posicao !== 0) {
        falhas.push(
          `o quadro padrao devia nascer com a porta de entrada na 1a coluna, nasceu com ${portas.length} em ${portas.map((p) => p.posicao).join(",") || "nenhuma"}`,
        );
      }
      // Ja havendo porta, o quadro seguinte nao a rouba: a marca e uma so.
      if ((await colunasDoQuadroNovo(tx)).some((c) => c.recebeFicha)) {
        falhas.push("um quadro novo levaria a porta de entrada, com outra ja marcada no sistema");
      }

      // Chamada a cada leitura da pagina: se nao for idempotente, um refresh
      // enche o banco de quadros iguais.
      await garantirQuadroPadrao(tx);
      const depois = await tx.quadro.count();
      if (depois !== 1) {
        falhas.push(`chamada duas vezes devia deixar 1 quadro, deixou ${depois}`);
      }

      // Com quadro na mesa ela nao se mete: o nome e as colunas sao da casa
      // desde que alguem os renomeou pela tela.
      await tx.quadro.update({ where: { id: quadros[0].id }, data: { nome: "Renomeado pela casa" } });
      await garantirQuadroPadrao(tx);
      const renomeado = await tx.quadro.findUnique({ where: { id: quadros[0].id } });
      if (renomeado?.nome !== "Renomeado pela casa") {
        falhas.push("garantirQuadroPadrao mexeu num quadro que ja existia");
      }
      if ((await tx.quadro.count()) !== 1) {
        falhas.push("garantirQuadroPadrao criou um segundo quadro em banco que ja tinha um");
      }

      throw new Error(REVERTER);
    });
  } catch (erro) {
    if (!(erro instanceof Error) || erro.message !== REVERTER) throw erro;
  }
}

// Funcao em vez de await no topo: o tsx compila para CJS, que nao o aceita.
conferir()
  .then(async () => {
    await prisma.$disconnect();
    if (falhas.length > 0) {
      console.error(`quadro-padrao:\n  ${falhas.join("\n  ")}`);
      process.exit(1);
    }
    console.log(
      `quadro-padrao: banco sem quadro nenhum nasce com 1 quadro e as ${COLUNAS_DO_QUADRO_NOVO.length} colunas da casa, uma so encerrando e na ultima posicao, a porta de entrada na primeira (sem roubar a de outro quadro); chamar de novo nao duplica nem renomeia o que a casa ja mudou. Conferido contra o banco, numa transacao que reverte.`,
    );
  })
  .catch(async (erro) => {
    await prisma.$disconnect();
    console.error("quadro-padrao:", erro instanceof Error ? erro.message : erro);
    process.exit(1);
  });
