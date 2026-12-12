// gravarFicha decide entre criar e atualizar, recusa ficha incompleta e tem
// que recusar referencia ja usada SEM encostar na ficha de quem a usou. Esse
// ultimo caso e o perigoso: um upsert ingenuo sobrescreveria em silencio o
// contrato de outra pessoa. Tudo aqui roda contra o Postgres de verdade.
import { FICHA_EXEMPLO, type FichaTecnica } from "@/lib/ficha";
import { acharFicha, excluirFicha, gravarFicha, moverFicha, pastaDaFicha } from "@/lib/ficha-db";
import { editarPasta } from "@/lib/pasta-db";
import { prisma } from "@/lib/db";

const A = "__portao_grav_a__";
const B = "__portao_grav_b__";
const PASTA = "__portao_grav_pasta__";
const PASTA_2 = "__portao_grav_pasta_2__";
const falhas: string[] = [];
const ficha = (ref: string, extra: Partial<FichaTecnica> = {}): FichaTecnica =>
  ({ ...FICHA_EXEMPLO, referencia: ref, ...extra });

// Sobra de uma execucao que morreu no meio nao pode contaminar a proxima. A
// ficha sai antes da pasta: a chave estrangeira e Restrict de proposito.
const limpar = async () => {
  await prisma.ficha.deleteMany({ where: { referencia: { startsWith: "__portao_grav_" } } });
  await prisma.pasta.deleteMany({ where: { nome: { startsWith: "__portao_grav_" } } });
};

async function main() {
  await limpar();

  // Duas pastas de marcas diferentes: uma onde a ficha nasce e outra para onde
  // ela e movida, que e como a marca de uma referencia muda.
  const pasta = await prisma.pasta.create({ data: { nome: PASTA, marca: "Okey", ano: 2026 } });
  const outra = await prisma.pasta.create({ data: { nome: PASTA_2, marca: "Lov Club", ano: 2026 } });

  // 0. Ficha nova sem pasta e recusada: ficha fora de pasta nao existe, e um
  // create sem pastaId morreria na chave estrangeira em vez de avisar.
  const semPasta = await gravarFicha(ficha(A), null, null);
  if (semPasta.ok) falhas.push("gravarFicha criou ficha nova sem pasta");

  // 1. Ficha incompleta nao vira contrato, e nao deixa linha para tras.
  const vazia = await gravarFicha(ficha(A, { descricao: "", tecidos: [] }), null, pasta.id);
  if (vazia.ok) falhas.push("gravarFicha aceitou ficha sem descricao e sem tecido");
  if (await acharFicha(A)) falhas.push("ficha recusada mesmo assim foi gravada");

  // 2. Ficha nova e criada com os tecidos.
  const nova = await gravarFicha(ficha(A), null, pasta.id);
  if (!nova.ok) falhas.push(`gravarFicha recusou ficha valida: ${nova.erros.join("; ")}`);
  const criada = await acharFicha(A);
  if (criada === null) falhas.push("ficha nova nao apareceu no banco");
  else if (criada.tecidos.length !== FICHA_EXEMPLO.tecidos.length) {
    falhas.push(`ficha nova ficou com ${criada.tecidos.length} tecido(s)`);
  }

  // 3. Referencia ja usada e recusada, e a ficha de quem a usou fica intacta.
  const repetida = await gravarFicha(ficha(A, { descricao: "Invasora" }), null, pasta.id);
  if (repetida.ok) falhas.push("gravarFicha criou segunda ficha com a mesma referencia");
  if ((await acharFicha(A))?.descricao !== FICHA_EXEMPLO.descricao) {
    falhas.push("a ficha existente foi sobrescrita por uma criacao com referencia repetida");
  }

  // 4. Edicao atualiza em vez de duplicar.
  const editada = await gravarFicha(ficha(A, { descricao: "Vestido Editado" }), A, null);
  if (!editada.ok) falhas.push(`edicao recusada: ${editada.erros.join("; ")}`);
  if ((await acharFicha(A))?.descricao !== "Vestido Editado") falhas.push("a edicao nao chegou ao banco");

  // 5. Tecido removido some: o update troca a lista inteira, nao mescla.
  const umSo = [FICHA_EXEMPLO.tecidos[0]];
  await gravarFicha(ficha(A, { descricao: "Vestido Editado", tecidos: umSo }), A, null);
  const encolhida = await acharFicha(A);
  if (encolhida?.tecidos.length !== 1) falhas.push(`apos encolher, ficaram ${encolhida?.tecidos.length} tecido(s)`);

  // 6. Corrigir a referencia move a ficha e leva os tecidos pelo cascade.
  const renomeada = await gravarFicha(ficha(B, { descricao: "Vestido Editado", tecidos: umSo }), A, null);
  if (!renomeada.ok) falhas.push(`renomear recusado: ${renomeada.erros.join("; ")}`);
  if (await acharFicha(A)) falhas.push("a referencia antiga continuou no banco depois do rename");
  const movida = await acharFicha(B);
  if (movida === null) falhas.push("a ficha nao apareceu na referencia nova");
  else if (movida.tecidos.length !== 1) falhas.push("o cascade perdeu os tecidos no rename");

  // 7. O croqui nao vai para o banco enquanto nao tem lugar em disco.
  await gravarFicha(ficha(B, { descricao: "Vestido Editado", tecidos: umSo, croqui: { url: "data:image/png;base64,AAA", alt: "x" } }), B, null);
  if ((await acharFicha(B))?.croqui !== null) {
    falhas.push("o croqui foi gravado no banco: imagem nao pode virar blob em coluna");
  }

  // 8. A edicao nao muda a pasta: salvar campos nao pode mover a ficha de
  //    marca por efeito colateral.
  if ((await prisma.ficha.findUnique({ where: { referencia: B } }))?.pastaId !== pasta.id) {
    falhas.push("a edicao trocou a pasta da ficha");
  }

  // 8-bis. A ficha sabe dizer de que pasta veio: e o que faz o "Voltar" cair
  //        na pasta em vez da lista inteira.
  if ((await pastaDaFicha(B)) !== pasta.id) falhas.push("pastaDaFicha nao achou a pasta da ficha");
  if ((await pastaDaFicha("__nao_existe__")) !== null) falhas.push("pastaDaFicha inventou pasta para ficha que nao existe");

  // 9. Mover troca a pasta — e com ela a marca que a folha imprime — sem
  //    mexer na referencia: o numero ja foi impresso e a faccao acha a peca
  //    por ele.
  const movidaDePasta = await moverFicha(B, outra.id);
  if (!movidaDePasta.ok) falhas.push(`mover recusado: ${movidaDePasta.erros.join("; ")}`);
  const depois = await acharFicha(B);
  if (depois?.marca !== "Lov Club") falhas.push(`apos mover, a marca ficou ${depois?.marca}`);
  if (depois?.referencia !== B) falhas.push("mover trocou a referencia da ficha");

  // 10. Excluir leva a ficha e os filhos, e nao derruba a pasta.
  const apagada = await excluirFicha(B);
  if (!apagada.ok) falhas.push(`exclusao recusada: ${apagada.erros.join("; ")}`);
  if (await acharFicha(B)) falhas.push("a ficha excluida continuou no banco");
  if (await prisma.tecido.findFirst({ where: { fichaReferencia: B } })) {
    falhas.push("o cascade deixou tecido orfao depois da exclusao");
  }
  if ((await prisma.pasta.findUnique({ where: { id: outra.id } })) === null) {
    falhas.push("excluir a ficha levou a pasta junto");
  }
  // Excluir o que nao existe e erro tratado, nao excecao solta.
  if ((await excluirFicha(B)).ok) falhas.push("excluirFicha disse ok para ficha que nao existe");

  // 11. Editar a pasta: o nome muda, e trocar a marca da pasta troca a marca
  //     de toda ficha dentro dela — e isso que significa a marca ser da pasta.
  const novaRef = `${A}2`;
  await gravarFicha(ficha(novaRef, { tecidos: umSo }), null, pasta.id);
  const renomear = await editarPasta(pasta.id, { nome: `${PASTA}_r`, marca: "Lov Club", ano: 2026 });
  if (!renomear.ok) falhas.push(`editarPasta recusou edicao valida: ${renomear.erros.join("; ")}`);
  const depoisDaEdicao = await acharFicha(novaRef);
  if (depoisDaEdicao?.marca !== "Lov Club") falhas.push(`editar a pasta nao mudou a marca da ficha: ${depoisDaEdicao?.marca}`);

  // 12. O ano da pasta vale para as proximas referencias: a que ja existe
  //     guarda o numero com que nasceu, que e por onde a faccao acha a peca.
  await editarPasta(pasta.id, { nome: `${PASTA}_r`, marca: "Lov Club", ano: 2027 });
  if ((await acharFicha(novaRef))?.referencia !== novaRef) falhas.push("mudar o ano da pasta renumerou ficha que ja existia");

  // 13. Pasta e endpoint publico tambem: marca fora da lista nao entra, e
  //     nome repetido na mesma marca e ano e recusado sem apagar nada.
  if ((await editarPasta(pasta.id, { nome: "x", marca: "Pirata", ano: 2026 })).ok) {
    falhas.push("editarPasta aceitou marca fora da lista");
  }
  if ((await editarPasta(outra.id, { nome: `${PASTA}_r`, marca: "Lov Club", ano: 2027 })).ok) {
    falhas.push("editarPasta aceitou duas pastas iguais de mesma marca e ano");
  }
  if ((await editarPasta("00000000-0000-0000-0000-000000000000", { nome: "x", marca: "Okey", ano: 2026 })).ok) {
    falhas.push("editarPasta disse ok para pasta que nao existe");
  }

  await limpar();
  if (await prisma.ficha.findFirst({ where: { referencia: { startsWith: "__portao_grav_" } } })) {
    falhas.push("o portao deixou ficha de teste no banco");
  }
  if (await prisma.pasta.findFirst({ where: { nome: { startsWith: "__portao_grav_" } } })) {
    falhas.push("o portao deixou pasta de teste no banco");
  }

  if (falhas.length) {
    console.error(`gravacao: ${falhas.length} falha(s)`);
    for (const x of falhas) console.error(`  - ${x}`);
    process.exit(1);
  }
  console.log("gravacao: recusa ficha sem pasta, incompleta e referencia repetida sem tocar na existente, cria, edita sem mudar de pasta, encolhe tecido, renomeia com cascade, move de pasta, exclui com cascade, edita a pasta mudando a marca das fichas sem renumerar, e nao grava croqui.");
}

main()
  .catch(async (erro) => {
    await limpar().catch(() => {});
    console.error("gravacao: erro —", erro instanceof Error ? erro.message : erro);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
