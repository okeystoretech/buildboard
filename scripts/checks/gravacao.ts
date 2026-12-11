// gravarFicha decide entre criar e atualizar, recusa ficha incompleta e tem
// que recusar referencia ja usada SEM encostar na ficha de quem a usou. Esse
// ultimo caso e o perigoso: um upsert ingenuo sobrescreveria em silencio o
// contrato de outra pessoa. Tudo aqui roda contra o Postgres de verdade.
import { FICHA_EXEMPLO, type FichaTecnica } from "@/lib/ficha";
import { acharFicha, gravarFicha } from "@/lib/ficha-db";
import { prisma } from "@/lib/db";

const A = "__portao_grav_a__";
const B = "__portao_grav_b__";
const falhas: string[] = [];
const ficha = (ref: string, extra: Partial<FichaTecnica> = {}): FichaTecnica =>
  ({ ...FICHA_EXEMPLO, referencia: ref, ...extra });

// Sobra de uma execucao que morreu no meio nao pode contaminar a proxima.
const limpar = () => prisma.ficha.deleteMany({ where: { referencia: { startsWith: "__portao_grav_" } } });

async function main() {
  await limpar();

  // 1. Ficha incompleta nao vira contrato, e nao deixa linha para tras.
  const vazia = await gravarFicha(ficha(A, { descricao: "", tecidos: [] }), null);
  if (vazia.ok) falhas.push("gravarFicha aceitou ficha sem descricao e sem tecido");
  if (await acharFicha(A)) falhas.push("ficha recusada mesmo assim foi gravada");

  // 2. Ficha nova e criada com os tecidos.
  const nova = await gravarFicha(ficha(A), null);
  if (!nova.ok) falhas.push(`gravarFicha recusou ficha valida: ${nova.erros.join("; ")}`);
  const criada = await acharFicha(A);
  if (criada === null) falhas.push("ficha nova nao apareceu no banco");
  else if (criada.tecidos.length !== FICHA_EXEMPLO.tecidos.length) {
    falhas.push(`ficha nova ficou com ${criada.tecidos.length} tecido(s)`);
  }

  // 3. Referencia ja usada e recusada, e a ficha de quem a usou fica intacta.
  const repetida = await gravarFicha(ficha(A, { descricao: "Invasora" }), null);
  if (repetida.ok) falhas.push("gravarFicha criou segunda ficha com a mesma referencia");
  if ((await acharFicha(A))?.descricao !== FICHA_EXEMPLO.descricao) {
    falhas.push("a ficha existente foi sobrescrita por uma criacao com referencia repetida");
  }

  // 4. Edicao atualiza em vez de duplicar.
  const editada = await gravarFicha(ficha(A, { descricao: "Vestido Editado" }), A);
  if (!editada.ok) falhas.push(`edicao recusada: ${editada.erros.join("; ")}`);
  if ((await acharFicha(A))?.descricao !== "Vestido Editado") falhas.push("a edicao nao chegou ao banco");

  // 5. Tecido removido some: o update troca a lista inteira, nao mescla.
  const umSo = [FICHA_EXEMPLO.tecidos[0]];
  await gravarFicha(ficha(A, { descricao: "Vestido Editado", tecidos: umSo }), A);
  const encolhida = await acharFicha(A);
  if (encolhida?.tecidos.length !== 1) falhas.push(`apos encolher, ficaram ${encolhida?.tecidos.length} tecido(s)`);

  // 6. Corrigir a referencia move a ficha e leva os tecidos pelo cascade.
  const renomeada = await gravarFicha(ficha(B, { descricao: "Vestido Editado", tecidos: umSo }), A);
  if (!renomeada.ok) falhas.push(`renomear recusado: ${renomeada.erros.join("; ")}`);
  if (await acharFicha(A)) falhas.push("a referencia antiga continuou no banco depois do rename");
  const movida = await acharFicha(B);
  if (movida === null) falhas.push("a ficha nao apareceu na referencia nova");
  else if (movida.tecidos.length !== 1) falhas.push("o cascade perdeu os tecidos no rename");

  // 7. O croqui nao vai para o banco enquanto nao tem lugar em disco.
  await gravarFicha(ficha(B, { descricao: "Vestido Editado", tecidos: umSo, croqui: { url: "data:image/png;base64,AAA", alt: "x" } }), B);
  if ((await acharFicha(B))?.croqui !== null) {
    falhas.push("o croqui foi gravado no banco: imagem nao pode virar blob em coluna");
  }

  await limpar();
  if (await prisma.ficha.findFirst({ where: { referencia: { startsWith: "__portao_grav_" } } })) {
    falhas.push("o portao deixou ficha de teste no banco");
  }

  if (falhas.length) {
    console.error(`gravacao: ${falhas.length} falha(s)`);
    for (const x of falhas) console.error(`  - ${x}`);
    process.exit(1);
  }
  console.log("gravacao: recusa ficha incompleta e referencia repetida sem tocar na existente, cria, edita, encolhe tecido, renomeia com cascade, e nao grava croqui.");
}

main()
  .catch(async (erro) => {
    await limpar().catch(() => {});
    console.error("gravacao: erro —", erro instanceof Error ? erro.message : erro);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
