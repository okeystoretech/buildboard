// gravarFicha decide entre criar e atualizar, recusa ficha incompleta e tem
// que recusar referencia ja usada SEM encostar na ficha de quem a usou. Esse
// ultimo caso e o perigoso: um upsert ingenuo sobrescreveria em silencio o
// contrato de outra pessoa. Tudo aqui roda contra o Postgres de verdade.
import { FICHA_EXEMPLO, type FichaTecnica } from "@/lib/ficha";
import { acharFicha, excluirFicha, gravarFicha, moverFicha, pastaDaFicha } from "@/lib/ficha-db";
import { criarPasta, editarPasta } from "@/lib/pasta-db";
import { coresDasMarcas } from "@/lib/marca-db";
import { criarEtapa, criarQuadro, editarEtapa, listarEtapas } from "@/lib/ordens-db";
import { prisma } from "@/lib/db";

const A = "__portao_grav_a__";
const B = "__portao_grav_b__";
const PASTA = "__portao_grav_pasta__";
const PASTA_2 = "__portao_grav_pasta_2__";
const QUADRO = "__portao_grav_quadro__";
const falhas: string[] = [];
const ficha = (ref: string, extra: Partial<FichaTecnica> = {}): FichaTecnica =>
  // A colecao com o nome da pasta do portao: a ficha nova vai para a pasta da colecao.
  ({ ...FICHA_EXEMPLO, referencia: ref, colecao: PASTA, ...extra });

// Sobra de uma execucao que morreu no meio nao pode contaminar a proxima. A
// ficha sai antes da pasta: a chave estrangeira e Restrict de proposito.
let ordensDaCasa: string[] | null = null;
const limpar = async () => {
  // O lote sai antes da ficha: a referencia e SetNull, entao apagar so a ficha
  // deixaria no quadro da casa um card sem referencia nenhuma.
  //
  // Por diferenca e nao so por prefixo: a ficha que o portao apaga no meio do
  // caminho leva a referencia do lote junto (SetNull), e dali em diante o
  // prefixo nao acha mais esse lote. O que sobra e o que nao existia antes.
  if (ordensDaCasa !== null) {
    const agora = await prisma.ordemProducao.findMany({ select: { numero: true } });
    const nascidas = agora.filter((o) => !ordensDaCasa!.includes(o.numero)).map((o) => o.numero);
    await prisma.eventoOrdem.deleteMany({ where: { numero: { in: nascidas } } });
    await prisma.ordemProducao.deleteMany({ where: { numero: { in: nascidas } } });
  }
  await prisma.ordemProducao.deleteMany({ where: { referencia: { startsWith: "__portao_grav_" } } });
  await prisma.ficha.deleteMany({ where: { referencia: { startsWith: "__portao_grav_" } } });
  await prisma.pasta.deleteMany({ where: { nome: { startsWith: "__portao_grav_" } } });
  await prisma.etapaProducao.deleteMany({ where: { quadro: { nome: { startsWith: "__portao_grav_" } } } });
  await prisma.quadro.deleteMany({ where: { nome: { startsWith: "__portao_grav_" } } });
};

async function main() {
  await limpar();
  ordensDaCasa = (await prisma.ordemProducao.findMany({ select: { numero: true } })).map((o) => o.numero);

  // Duas pastas de marcas diferentes: uma onde a ficha nasce e outra para onde
  // ela e movida, que e como a marca de uma referencia muda.
  const pasta = await prisma.pasta.create({ data: { nome: PASTA, marca: "OKEY", ano: 2026 } });
  const outra = await prisma.pasta.create({ data: { nome: PASTA_2, marca: "LOV CLUB", ano: 2026 } });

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
  // O historico da liberacao: uma linha por campo que mudou, na mesma gravacao,
  // e regravar o mesmo valor nao repete a linha.
  {
    const antes = await prisma.eventoFicha.count({ where: { fichaReferencia: A } });
    const comProvas = ficha(A, { descricao: "Vestido Editado", tecidos: umSo, quantidadeProvas: 2 });
    await gravarFicha(comProvas, A, null);
    await gravarFicha(comProvas, A, null);
    const eventos = await prisma.eventoFicha.findMany({ where: { fichaReferencia: A, campo: "quantidadeProvas" } });
    if ((await prisma.eventoFicha.count({ where: { fichaReferencia: A } })) !== antes + 1 || eventos[0]?.para !== "2") {
      falhas.push(`historico da liberacao: esperava uma linha de provas 0 -> 2, veio ${JSON.stringify(eventos)}`);
    }
  }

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

  // 8. A edicao que nao toca na colecao nao muda a pasta: salvar campos nao pode mover a ficha de
  //    marca por efeito colateral.
  if ((await prisma.ficha.findUnique({ where: { referencia: B } }))?.pastaId !== pasta.id) {
    falhas.push("a edicao trocou a pasta da ficha");
  }

  // 8a. A colecao escolhe a pasta (29/12/2026): cria a que falta na marca, no ano
  //     e na cor da origem, reaproveita a que existe por mais que a grafia varie,
  //     e respeita quem moveu a mao enquanto a colecao nao muda.
  {
    const onde = async (ref: string) => (await prisma.ficha.findUnique({ where: { referencia: ref }, select: { pasta: true } }))?.pasta;
    const C = "__portao_grav_c__";
    const D = "__portao_grav_d__";
    await prisma.pasta.update({ where: { id: pasta.id }, data: { cor: "azul" } });
    await gravarFicha(ficha(C, { colecao: `${PASTA} 1º Março` }), null, pasta.id);
    const nova = await onde(C);
    if (nova?.nome !== `${PASTA} 1º Março` || nova.marca !== "OKEY" || nova.ano !== 2026 || nova.cor !== "azul") {
      falhas.push(`a colecao nova nao abriu a pasta dela: ${JSON.stringify(nova)}`);
    }
    await gravarFicha(ficha(D, { colecao: ` ${PASTA}  1° MARCO ` }), null, pasta.id);
    if ((await onde(D))?.id !== nova?.id) falhas.push("a mesma colecao escrita de outro jeito abriu uma segunda pasta");
    const repetidaEmPastaNova = await gravarFicha(ficha(C, { colecao: `${PASTA} fantasma` }), null, pasta.id);
    if (repetidaEmPastaNova.ok || (await prisma.pasta.findFirst({ where: { nome: `${PASTA} fantasma` } })) !== null) {
      falhas.push("a ficha recusada deixou a pasta da colecao para tras");
    }
    await moverFicha(D, pasta.id);
    await gravarFicha(ficha(D, { colecao: `${PASTA} 1º Março`, descricao: "So o nome" }), D, null);
    if ((await onde(D))?.id !== pasta.id) falhas.push("salvar sem trocar a colecao desfez a mudanca de pasta feita a mao");
    await gravarFicha(ficha(D, { colecao: `${PASTA} Abril` }), D, null);
    if ((await onde(D))?.nome !== `${PASTA} Abril`) falhas.push("trocar a colecao nao levou a ficha para a pasta nova");
    if ((await gravarFicha(ficha(`${D}2`), null, "nao-existe")).ok) falhas.push("gravarFicha aceitou pasta que nao existe");
    await prisma.pasta.update({ where: { id: pasta.id }, data: { cor: "" } });
  }

  // 8-bis. A ficha sabe dizer de que pasta veio: e o que faz o "Voltar" cair
  //        na pasta em vez da lista inteira.
  if ((await pastaDaFicha(B))?.id !== pasta.id) falhas.push("pastaDaFicha nao achou a pasta da ficha");
  if ((await pastaDaFicha("__nao_existe__")) !== null) falhas.push("pastaDaFicha inventou pasta para ficha que nao existe");

  // 9. Mover troca a pasta — e com ela a marca que a folha imprime — sem
  //    mexer na referencia: o numero ja foi impresso e a faccao acha a peca
  //    por ele.
  const movidaDePasta = await moverFicha(B, outra.id);
  if (!movidaDePasta.ok) falhas.push(`mover recusado: ${movidaDePasta.erros.join("; ")}`);
  const depois = await acharFicha(B);
  if (depois?.marca !== "LOV CLUB") falhas.push(`apos mover, a marca ficou ${depois?.marca}`);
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
  const renomear = await editarPasta(pasta.id, { nome: `${PASTA}_r`, marca: "LOV CLUB", ano: 2026 });
  if (!renomear.ok) falhas.push(`editarPasta recusou edicao valida: ${renomear.erros.join("; ")}`);
  const depoisDaEdicao = await acharFicha(novaRef);
  if (depoisDaEdicao?.marca !== "LOV CLUB") falhas.push(`editar a pasta nao mudou a marca da ficha: ${depoisDaEdicao?.marca}`);

  // 12. O ano da pasta vale para as proximas referencias: a que ja existe
  //     guarda o numero com que nasceu, que e por onde a faccao acha a peca.
  await editarPasta(pasta.id, { nome: `${PASTA}_r`, marca: "LOV CLUB", ano: 2027 });
  if ((await acharFicha(novaRef))?.referencia !== novaRef) falhas.push("mudar o ano da pasta renumerou ficha que ja existia");

  // 13. Pasta e endpoint publico tambem: marca fora da lista nao entra, e
  //     nome repetido na mesma marca e ano e recusado sem apagar nada.
  if ((await editarPasta(pasta.id, { nome: "x", marca: "Pirata", ano: 2026 })).ok) {
    falhas.push("editarPasta aceitou marca fora da lista");
  }
  if ((await editarPasta(outra.id, { nome: `${PASTA}_r`, marca: "LOV CLUB", ano: 2027 })).ok) {
    falhas.push("editarPasta aceitou duas pastas iguais de mesma marca e ano");
  }
  if ((await editarPasta("00000000-0000-0000-0000-000000000000", { nome: "x", marca: "OKEY", ano: 2026 })).ok) {
    falhas.push("editarPasta disse ok para pasta que nao existe");
  }

  // 13b. A cor da pasta vira a cor da marca (23/12/2026), e com ela tudo que
  //      se pinta na marca. So quando a cor da pasta MUDA: renomear a pasta
  //      nao pode desfazer a cor que outra pasta deu a marca depois. A cor que
  //      a casa tiver hoje e guardada e devolvida no fim.
  //      Pasta pintada antes de a marca guardar cor (a do LOV CLUB) deixava a
  //      marca na cor de fabrica: toda marca com pasta colorida tem a sua cor.
  const marcasComCor = await prisma.pasta.findMany({
    where: { cor: { not: "" }, NOT: { nome: { startsWith: PASTA } } },
    distinct: ["marca"],
    select: { marca: true },
  });
  const marcasGuardadas = new Set((await prisma.corDaMarca.findMany()).map((c) => c.marca));
  for (const { marca } of marcasComCor) {
    if (!marcasGuardadas.has(marca)) falhas.push(`a marca ${marca} tem pasta colorida e ficou sem cor da marca`);
  }
  const corDaCasa = await prisma.corDaMarca.findUnique({ where: { marca: "LOV CLUB" } });
  try {
    await editarPasta(pasta.id, { nome: `${PASTA}_r`, marca: "LOV CLUB", ano: 2027, cor: "#123456" });
    if ((await coresDasMarcas()).get("LOV CLUB") !== "#123456") falhas.push("trocar a cor da pasta nao trocou a cor da marca");
    await prisma.corDaMarca.update({ where: { marca: "LOV CLUB" }, data: { cor: "verde" } });
    await editarPasta(pasta.id, { nome: `${PASTA}_r2`, marca: "LOV CLUB", ano: 2027, cor: "#123456" });
    if ((await coresDasMarcas()).get("LOV CLUB") !== "verde") falhas.push("editar a pasta sem trocar a cor sobrescreveu a cor da marca");
    await editarPasta(pasta.id, { nome: `${PASTA}_r`, marca: "LOV CLUB", ano: 2027, cor: "" });
    if ((await coresDasMarcas()).get("LOV CLUB") !== "verde") falhas.push("voltar a pasta para a cor da marca apagou a cor da marca");
    const criada = await criarPasta({ nome: `${PASTA}_cor`, marca: "LOV CLUB", ano: 2027, cor: "rosa" });
    if (!criada.ok) falhas.push(`criarPasta recusou pasta com cor: ${criada.erros.join("; ")}`);
    if ((await coresDasMarcas()).get("LOV CLUB") !== "rosa") falhas.push("criar a pasta com cor nao deu a cor a marca");
  } finally {
    if (corDaCasa === null) await prisma.corDaMarca.deleteMany({ where: { marca: "LOV CLUB" } });
    else await prisma.corDaMarca.update({ where: { marca: "LOV CLUB" }, data: { cor: corDaCasa.cor } });
  }

  // 14. A ficha pare a ordem: ela nasce na coluna marcada como porta de
  //     entrada, com 0 pecas, e a marca e uma so em todo o sistema.
  //     A marca que a casa tiver hoje e guardada e devolvida no fim: portao
  //     que muda por onde a ficha de verdade entra e portao que quebra a casa.
  const portaDaCasa = await prisma.etapaProducao.findFirst({ where: { recebeFicha: true }, select: { id: true } });
  const quadroTeste = await criarQuadro(QUADRO);
  if (!quadroTeste.ok) falhas.push(`criarQuadro recusou o quadro do portao: ${quadroTeste.erros.join("; ")}`);
  else {
    const porta = await criarEtapa(quadroTeste.id, { rotulo: "Porta", cor: "verde", recebeFicha: true });
    if (!porta.ok) falhas.push(`criarEtapa recusou a coluna do portao: ${porta.erros.join("; ")}`);

    const comLote = `${A}3`;
    const r = await gravarFicha(ficha(comLote, { tecidos: umSo }), null, pasta.id);
    if (!r.ok) falhas.push(`gravarFicha recusou a ficha que abre lote: ${r.erros.join("; ")}`);
    const lote = await prisma.ordemProducao.findFirst({ where: { referencia: comLote } });
    if (lote === null) falhas.push("a ficha nova nao abriu lote na coluna que recebe");
    else {
      if (porta.ok && lote.etapa !== porta.id) falhas.push("o lote da ficha nova nasceu fora da coluna que recebe");
      if (lote.pecas !== 0) falhas.push(`o lote da ficha nova nasceu com ${lote.pecas} pecas`);
      if ((await prisma.eventoOrdem.count({ where: { numero: lote.numero, tipo: "criou" } })) !== 1) {
        falhas.push("o lote da ficha nova nasceu sem o evento de criacao no historico");
      }
    }

    // Duas portas de entrada fariam a ficha nascer em dois quadros: ligar uma
    // tem que desligar a outra, em qualquer quadro.
    const colunas = await listarEtapas(quadroTeste.id);
    const vizinha = colunas.find((c) => c.rotulo !== "Porta");
    if (vizinha === undefined) falhas.push("o quadro do portao nasceu sem coluna vizinha para disputar a porta");
    else {
      const troca = await editarEtapa(vizinha.id, { rotulo: vizinha.rotulo, cor: vizinha.cor, recebeFicha: true });
      if (!troca.ok) falhas.push(`editarEtapa recusou ligar o recebimento: ${troca.erros.join("; ")}`);
      const marcadas = await prisma.etapaProducao.count({ where: { recebeFicha: true } });
      if (marcadas !== 1) falhas.push(`${marcadas} colunas recebem ficha nova ao mesmo tempo`);
      if (porta.ok && (await prisma.etapaProducao.findUnique({ where: { id: porta.id } }))?.recebeFicha !== false) {
        falhas.push("ligar o recebimento numa coluna nao desligou a anterior");
      }
      // Mudar so o nome nao pode desligar a porta sem querer.
      await editarEtapa(vizinha.id, { rotulo: vizinha.rotulo, cor: vizinha.cor, recebeFicha: true });
      if ((await prisma.etapaProducao.findUnique({ where: { id: vizinha.id } }))?.recebeFicha !== true) {
        falhas.push("regravar a coluna que recebe desligou o recebimento");
      }
    }

    // Sem coluna marcada, a ficha e gravada do mesmo jeito e nenhum lote nasce.
    await prisma.etapaProducao.updateMany({ where: { recebeFicha: true }, data: { recebeFicha: false } });
    const semPorta = `${A}4`;
    const r2 = await gravarFicha(ficha(semPorta, { tecidos: umSo }), null, pasta.id);
    if (!r2.ok) falhas.push(`sem coluna de entrada, gravarFicha recusou a ficha: ${r2.erros.join("; ")}`);
    if (await prisma.ordemProducao.findFirst({ where: { referencia: semPorta } })) {
      falhas.push("nasceu lote sem nenhuma coluna marcada para receber");
    }
  }
  if (portaDaCasa !== null) {
    await prisma.etapaProducao.update({ where: { id: portaDaCasa.id }, data: { recebeFicha: true } });
  }

  await limpar();
  if ((await prisma.ordemProducao.count()) !== ordensDaCasa.length) {
    falhas.push("o portao deixou lote de teste no quadro da casa");
  }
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
  console.log("gravacao: recusa ficha sem pasta, incompleta e referencia repetida sem tocar na existente, cria, edita sem mudar de pasta, leva a ficha para a pasta da colecao (criada na hora, uma so por mais que a grafia varie), encolhe tecido, renomeia com cascade, move de pasta, exclui com cascade, edita a pasta mudando a marca das fichas sem renumerar, nao grava croqui, e a ficha nova abre o lote com 0 pecas na unica coluna marcada para receber (ligar uma desliga a outra, e sem nenhuma a ficha salva sozinha).");
}

main()
  .catch(async (erro) => {
    await limpar().catch(() => {});
    console.error("gravacao: erro —", erro instanceof Error ? erro.message : erro);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
