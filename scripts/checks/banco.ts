// O risco do banco nao e o SQL, e o mapeamento: paraBanco() converte a ficha
// em zod para linha, e um campo esquecido ali nao da erro nenhum — a coluna
// fica nula e a faccao recebe a ficha incompleta.
//
// Por isso o portao GRAVA uma ficha pelo proprio mapeador e le de volta, em
// vez de conferir a que ja esta na tabela: o seed usa upsert, e no update o
// Prisma so toca nos campos que recebe, entao um campo esquecido deixaria o
// valor antigo e correto na coluna e este portao passaria verificando nada.
// A transacao sempre reverte, entao o portao nao deixa residuo nem se morrer.
import { FICHA_EXEMPLO, type FichaTecnica } from "@/lib/ficha";
import { acharFicha, paraBanco } from "@/lib/ficha-db";
import { prisma } from "@/lib/db";

const SENTINELA = "__portao_banco__";
const MODELO: FichaTecnica = { ...FICHA_EXEMPLO, referencia: SENTINELA };

const falhas: string[] = [];
// Toda chave da ficha tem que ser conferida por alguem aqui. Campo novo no
// schema sem linha neste portao derruba o portao, em vez de passar batido.
const porConferir = new Set(Object.keys(MODELO));

function conferir<K extends keyof FichaTecnica>(chave: K, lido: unknown) {
  porConferir.delete(chave as string);
  const a = JSON.stringify(lido);
  const b = JSON.stringify(MODELO[chave]);
  if (a !== b) falhas.push(`${String(chave)}: banco devolveu ${a}, a ficha tem ${b}`);
}

// Reverter so acontece por excecao; esta e a que nao e erro de verdade.
class Reverter extends Error {}

async function main() {
  if ((await prisma.ficha.count()) === 0) {
    console.error("banco: tabela vazia — rode npm run db:seed.");
    process.exit(1);
  }

  let lido: Awaited<ReturnType<typeof prisma.ficha.findUniqueOrThrow>> & { tecidos: { nome: string; composicao: string; larguraM: number; consumoM: number }[] };
  try {
    await prisma.$transaction(async (tx) => {
      const { tecidos, ...campos } = paraBanco(MODELO);
      await tx.ficha.create({ data: { ...campos, tecidos } });
      lido = await tx.ficha.findUniqueOrThrow({
        where: { referencia: SENTINELA },
        include: { tecidos: { orderBy: { ordem: "asc" } } },
      });
      throw new Reverter();
    });
  } catch (e) {
    if (!(e instanceof Reverter)) throw e;
  }

  for (const k of ["referencia", "marca", "descricao", "colecao", "estilista", "pilotista",
                   "time", "categoria", "ticketProducao", "grade", "tamanhoPiloto"] as const) {
    conferir(k, lido![k]);
  }
  conferir("dataPilotagem", lido!.dataPilotagem);
  conferir("dataProva", lido!.dataProva);
  conferir("marcacoes", lido!.marcacoes);
  // Colunas separadas de um lado, objeto do outro.
  conferir("croqui", lido!.croquiUrl === null ? null : { url: lido!.croquiUrl, alt: lido!.croquiAlt });
  conferir("alteracoes", lido!.alteracoes.map((texto) => ({ texto })));
  // A ordem e coluna, nao sorte: sem ela os tecidos trocariam de folha.
  conferir("tecidos", lido!.tecidos.map(({ nome, composicao, larguraM, consumoM }) =>
    ({ nome, composicao, larguraM, consumoM })));

  if (porConferir.size > 0) falhas.push(`campo(s) sem conferencia neste portao: ${[...porConferir].join(", ")}`);

  // A referencia vem da URL e acharFicha tem que tolerar o que o antigo
  // buscarFicha tolerava: espaco na borda e caixa diferente nao sao 404.
  const exata = await acharFicha(FICHA_EXEMPLO.referencia);
  if (exata?.referencia !== FICHA_EXEMPLO.referencia) falhas.push("acharFicha nao achou a ficha pela referencia exata");
  if ((await acharFicha(` ${FICHA_EXEMPLO.referencia} `)) === null) falhas.push("acharFicha nao tolera espaco na borda");
  if ((await acharFicha(FICHA_EXEMPLO.referencia.toUpperCase())) === null) falhas.push("acharFicha nao tolera caixa diferente");
  if ((await acharFicha("nao-existe")) !== null) falhas.push("acharFicha devia devolver null para referencia desconhecida");

  // Ida e volta pelo par paraBanco/daBase: o que entra tem que voltar igual.
  // Chaves ordenadas: daBase monta na ordem do schema e FICHA_EXEMPLO na
  // ordem da planilha, e so a ordem nunca foi diferenca de dado.
  const estavel = (o: unknown) => JSON.stringify(o, (_k, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v as object).sort(([a], [b]) => a.localeCompare(b)))
      : v);
  if (exata !== null && estavel(exata) !== estavel(FICHA_EXEMPLO)) {
    falhas.push("daBase nao reconstroi a ficha de exemplo como ela foi semeada");
  }

  // A transacao reverteu mesmo?
  if (await prisma.ficha.findUnique({ where: { referencia: SENTINELA } })) {
    falhas.push(`a ficha ${SENTINELA} sobrou na tabela: a transacao nao reverteu`);
  }

  if (falhas.length) {
    console.error(`banco: ${falhas.length} falha(s)`);
    for (const x of falhas) console.error(`  - ${x}`);
    process.exit(1);
  }
  console.log(`banco: paraBanco grava e le de volta os ${Object.keys(MODELO).length} campos e ${lido!.tecidos.length} tecidos em ordem, sem residuo.`);
}

main()
  .catch((erro) => {
    console.error("banco: nao consegui falar com o Postgres —", erro instanceof Error ? erro.message : erro);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
