// As tags do quadro. O risco aqui nao e a cor: e a etiqueta que some.
//
// Tag e dado partilhado — a mesma "urgente" esta em vinte lotes —, entao
// apaga-la mexe em vinte cards de uma vez. As tres formas de estragar isso
// sao nome repetido (duas etiquetas que ninguem distingue), tag que leva a
// OP junto no Cascade, e etiqueta que sai do lote sem deixar rastro no
// historico.
import { CONTEUDO_VAZIO } from "@/lib/conteudo";
import { prisma } from "@/lib/db";
import {
  CORES_ETAPA,
  MAXIMO_TAGS_NA_ORDEM,
  EdicaoOrdemSchema,
  TagSchema,
  descreverEvento,
} from "@/lib/ordens";
import {
  apagarTag,
  criarOrdem,
  criarTag,
  renomearTag,
  editarOrdem,
  historicoDaOrdem,
  listarEtapas,
  listarOrdens,
  quadroPadrao,
  listarTags,
} from "@/lib/ordens-db";
import { ler } from "../ler";

const falhas: string[] = [];

// O que este portao criou no banco, para a limpeza saber exatamente o que
// apagar. Por id e nao por padrao de nome: uma busca por "tudo que comeca com
// Portao" alcancaria dado de verdade que por acaso se chamasse assim.
const criados: { tags: string[]; ordens: string[] } = { tags: [], ordens: [] };

const limpar = async () => {
  await prisma.ordemProducao.deleteMany({ where: { numero: { in: criados.ordens } } });
  await prisma.tag.deleteMany({ where: { id: { in: criados.tags } } });
};

async function main() {
  // 1. O schema do nome e da cor. Nome em branco nao e nome. A cor sai da
  // paleta ou e um hex de seis digitos: a paleta compila classe no build, e o
  // hex vira um par claro/noturno derivado em src/lib/cor-livre.ts. O que nao
  // passa e qualquer outra forma — o valor termina numa `style` inline.
  const invalidas: [string, unknown][] = [
    ["nome vazio", { nome: "", cor: "coral" }],
    ["nome so com espaco", { nome: "   ", cor: "coral" }],
    ["nome longo demais", { nome: "u".repeat(25), cor: "coral" }],
    ["cor inventada", { nome: "urgente", cor: "arco-iris" }],
    ["sem cor", { nome: "urgente" }],
    ["hex curto", { nome: "urgente", cor: "#ff000" }],
    ["hex sem o #", { nome: "urgente", cor: "ff0000" }],
    ["cor por nome do CSS", { nome: "urgente", cor: "red" }],
    ["hex com CSS pendurado", { nome: "urgente", cor: "#ff0000; color: red" }],
  ];
  for (const [porque, valor] of invalidas) {
    if (TagSchema.safeParse(valor).success) falhas.push(`TagSchema aceitou ${porque}`);
  }
  if (!TagSchema.safeParse({ nome: "  urgente  ", cor: CORES_ETAPA[0].id }).success) {
    falhas.push("TagSchema recusou uma tag valida");
  }
  // A etiqueta usa a mesma paleta da coluna, e ganhou o hex pelo mesmo
  // caminho: o seletor de cor e um componente so.
  if (!TagSchema.safeParse({ nome: "urgente", cor: "#2E7D32" }).success) {
    falhas.push("TagSchema recusou um hex valido: a etiqueta usa a mesma paleta da coluna");
  }
  // O nome sai aparado: " urgente " e "urgente" sao a mesma etiqueta, e o
  // espaco invisivel faria o teste de repetido passar por fora.
  const aparado = TagSchema.safeParse({ nome: "  urgente  ", cor: CORES_ETAPA[0].id });
  if (aparado.success && aparado.data.nome !== "urgente") falhas.push("TagSchema nao aparou o nome da tag");

  // 2. O teto por lote. As etiquetas desenham no rodape do card, e passar
  // disso faz parede de cor onde nao se le nenhuma.
  //
  // O NUMERO VAI ESCRITO AQUI, e nao so a constante: um teste montado com
  // `MAXIMO_TAGS_NA_ORDEM + 1` sobe junto com o teto, e um portao que se
  // ajusta sozinho a mudanca nunca pode reprova-la. Descoberto na bateria de
  // mutacoes de 18/12/2026 — o teto foi para 800 e este portao passou calado.
  if (MAXIMO_TAGS_NA_ORDEM !== 8) {
    falhas.push(`o teto de etiquetas por lote virou ${MAXIMO_TAGS_NA_ORDEM}: eram 8`);
  }
  const base = { pecas: 10, oficina: "", conteudo: CONTEUDO_VAZIO, entregaEm: null };
  const demais = Array.from({ length: MAXIMO_TAGS_NA_ORDEM + 1 }, (_, i) => `t${i}`);
  if (EdicaoOrdemSchema.safeParse({ ...base, tags: demais }).success) {
    falhas.push(`EdicaoOrdemSchema aceitou mais de ${MAXIMO_TAGS_NA_ORDEM} tags no mesmo lote`);
  }
  // Omitido e "nao mexe", nao "tira todas": quem chamar a acao sem o campo
  // nao pode descolar em silencio o que alguem etiquetou na tela.
  const semCampo = EdicaoOrdemSchema.safeParse(base);
  if (!semCampo.success) falhas.push("EdicaoOrdemSchema passou a exigir tags: quem edita sem elas deixa de salvar");
  else if (semCampo.data.tags !== undefined) falhas.push("tags omitidas viraram lista vazia: editar descolaria as etiquetas");

  // 3. O evento em portugues. A tag entra ou sai; nao muda de valor.
  if (descreverEvento({ tipo: "tagueou", campo: "Tag", de: "", para: "urgente" }) !== "Tag aplicada: urgente") {
    falhas.push("descreverEvento nao conta que a tag foi aplicada");
  }
  if (descreverEvento({ tipo: "tagueou", campo: "Tag", de: "urgente", para: "" }) !== "Tag tirada: urgente") {
    falhas.push("descreverEvento nao conta que a tag foi tirada");
  }

  // 4. Contra o banco.
  const antes = await listarTags();
  // B antes de A de proposito: criadas em ordem alfabetica, a ordem de
  // insercao do Postgres passaria pelo assert de ordem sem que ninguem
  // tivesse pedido ordem nenhuma.
  const tagB = await criarTag({ nome: "Portao B", cor: CORES_ETAPA[1].id });
  const tagA = await criarTag({ nome: "Portao A", cor: CORES_ETAPA[0].id });
  for (const t of [tagA, tagB]) if (t.ok) criados.tags.push(t.id);
  if (!tagA.ok || !tagB.ok) {
    falhas.push("criarTag recusou tag valida");
  } else {
    // Nome repetido, inclusive so pela caixa: duas etiquetas que ninguem
    // distingue ao olhar o card.
    const repetida = await criarTag({ nome: "  portao a ", cor: CORES_ETAPA[2].id });
    if (repetida.ok) {
      falhas.push("criarTag aceitou nome repetido (so a caixa e o espaco mudaram)");
      await prisma.tag.delete({ where: { id: repetida.id } });
    }

    const quadro = await quadroPadrao();
    if (quadro === null) throw new Error("o sistema esta sem quadro nenhum");
    const etapas = await listarEtapas(quadro.id);
    const lote = await criarOrdem({ ...base, referencia: null, etapa: etapas[0].id });
    if (lote.ok) criados.ordens.push(lote.numero);
    if (!lote.ok) falhas.push(`criarOrdem recusou o lote do portao: ${lote.erros.join("; ")}`);
    else {
      const eventosAntes = (await historicoDaOrdem(lote.numero)).length;

      // 4a. Aplicar: um evento por etiqueta, e nada mexendo na etapa.
      const naOrdem = await prisma.ordemProducao.findUniqueOrThrow({ where: { numero: lote.numero } });
      const aplicou = await editarOrdem(lote.numero, { ...base, tags: [tagA.id, tagB.id] });
      if (!aplicou.ok) falhas.push(`editarOrdem recusou aplicar tags: ${aplicou.erros.join("; ")}`);
      else if (aplicou.mudancas !== 2) falhas.push(`aplicar duas tags contou ${aplicou.mudancas} mudanca(s)`);

      const comTags = (await listarOrdens(quadro.id)).find((o) => o.numero === lote.numero);
      if (comTags?.tags.length !== 2) falhas.push(`o lote saiu com ${comTags?.tags.length} tag(s), esperadas 2`);
      // Em ordem de nome: a mesma lista no card e no dialogo, senao as
      // pilulas trocam de lugar a cada recarga.
      if (comTags?.tags.map((t) => t.nome).join(",") !== "Portao A,Portao B") {
        falhas.push("as tags do lote nao sairam em ordem de nome");
      }
      const depoisDeAplicar = await prisma.ordemProducao.findUniqueOrThrow({ where: { numero: lote.numero } });
      if (depoisDeAplicar.etapa !== naOrdem.etapa) falhas.push("aplicar tag mudou a etapa do lote");
      if (depoisDeAplicar.entrouNaEtapaEm.getTime() !== naOrdem.entrouNaEtapaEm.getTime()) {
        falhas.push("aplicar tag reiniciou o relogio da coluna");
      }

      const h1 = await historicoDaOrdem(lote.numero);
      const tagueados = h1.filter((e) => e.tipo === "tagueou");
      if (tagueados.length !== 2) falhas.push(`aplicar duas tags gravou ${tagueados.length} evento(s), esperados 2`);
      if (!tagueados.some((e) => e.para === "Portao A" && e.de === "")) {
        falhas.push("o evento de tag aplicada nao guardou o nome da etiqueta");
      }

      // 4b. Salvar as mesmas tags nao e alteracao.
      const semMudanca = await editarOrdem(lote.numero, { ...base, tags: [tagB.id, tagA.id] });
      if (!semMudanca.ok) falhas.push("editarOrdem recusou salvar as mesmas tags");
      else if (semMudanca.mudancas !== 0) falhas.push("salvar as mesmas tags contou mudanca: o historico enche de linha vazia");
      if ((await historicoDaOrdem(lote.numero)).length !== h1.length) {
        falhas.push("salvar as mesmas tags gravou evento");
      }

      // 4c. Editar sem o campo nao descola etiqueta nenhuma.
      const semTags = await editarOrdem(lote.numero, { ...base, oficina: "Mesa do portao" });
      if (!semTags.ok) falhas.push("editarOrdem recusou uma edicao sem o campo de tags");
      const aindaComTags = (await listarOrdens(quadro.id)).find((o) => o.numero === lote.numero);
      if (aindaComTags?.tags.length !== 2) {
        falhas.push("editar sem mandar tags descolou as etiquetas do lote");
      }

      // 4d. Tirar uma: um evento, e a outra fica.
      const tirou = await editarOrdem(lote.numero, { ...base, oficina: "Mesa do portao", tags: [tagA.id] });
      if (!tirou.ok) falhas.push("editarOrdem recusou tirar uma tag");
      else if (tirou.mudancas !== 1) falhas.push(`tirar uma tag contou ${tirou.mudancas} mudanca(s)`);
      const comUma = (await listarOrdens(quadro.id)).find((o) => o.numero === lote.numero);
      if (comUma?.tags.length !== 1 || comUma.tags[0]?.id !== tagA.id) {
        falhas.push("tirar uma tag levou a outra junto");
      }
      const tirada = (await historicoDaOrdem(lote.numero)).find((e) => e.tipo === "tagueou" && e.para === "");
      if (tirada?.de !== "Portao B") falhas.push("o evento de tag tirada nao guardou o nome da etiqueta");

      // 4e. Id inventado nao entra: Server Action e endpoint publico.
      if ((await editarOrdem(lote.numero, { ...base, tags: ["tag-que-nao-existe"] })).ok) {
        falhas.push("editarOrdem aceitou id de tag que nao existe");
      }

      // 4e-bis. Renomear a tag arruma o nome e nao toca em lote nenhum.
      //
      // Ate aqui tag escrita errada se apagava e se criava de novo, o que
      // custava recolar a etiqueta em todos os lotes — e apagar e exclusao,
      // que nem todo mundo tem. A OP guarda o id, nao o nome, entao trocar o
      // rotulo e so trocar o rotulo.
      const eventosAntesDeRenomear = (await historicoDaOrdem(lote.numero)).length;
      const renomeada = await renomearTag(tagA.id, "  Portao A renomeada  ");
      if (!renomeada.ok) falhas.push(`renomearTag recusou um nome valido: ${renomeada.erros.join("; ")}`);
      const depoisDoRename = (await listarTags()).find((t) => t.id === tagA.id);
      if (depoisDoRename?.nome !== "Portao A renomeada") {
        falhas.push(`renomearTag gravou "${depoisDoRename?.nome}": o nome nao foi aparado nem trocado`);
      }
      const aindaColada = (await listarOrdens(quadro.id)).find((o) => o.numero === lote.numero);
      if (!aindaColada?.tags.some((t) => t.id === tagA.id)) {
        falhas.push("renomear a tag descolou a etiqueta do lote: a OP guarda o id, nao o nome");
      }
      if ((await historicoDaOrdem(lote.numero)).length !== eventosAntesDeRenomear) {
        falhas.push("renomear a tag gravou evento no lote: o lote nao mudou, so a etiqueta trocou de nome");
      }
      // O nome de outra tag continua sendo de outra tag, com qualquer caixa.
      if ((await renomearTag(tagA.id, " portao b ")).ok) {
        falhas.push("renomearTag aceitou o nome de outra tag (so a caixa e o espaco mudaram)");
      }
      // Arrumar a propria caixa e o caso que mais importa: "URGENTE" vira
      // "Urgente" sem o sistema dizer que ja existe.
      if (!(await renomearTag(tagA.id, "PORTAO A RENOMEADA")).ok) {
        falhas.push("renomearTag recusou trocar a caixa do proprio nome");
      }
      if ((await renomearTag(tagA.id, "   ")).ok) falhas.push("renomearTag aceitou nome em branco");
      if ((await renomearTag("tag-que-nao-existe", "Qualquer")).ok) {
        falhas.push("renomearTag disse ok para tag inventada");
      }

      // 4f. Apagar a tag tira a etiqueta e NAO leva o lote junto. E a razao
      // deste portao existir: um Cascade pelo lado errado apagaria ordens de
      // producao inteiras ao arrumar o nome de uma etiqueta.
      const eventosAntesDeApagar = (await historicoDaOrdem(lote.numero)).length;
      const apagou = await apagarTag(tagA.id);
      if (!apagou.ok) falhas.push(`apagarTag recusou uma tag existente: ${apagou.erros.join("; ")}`);
      else if (apagou.lotes !== 1) falhas.push(`apagarTag disse ter descolado ${apagou.lotes} lote(s), e era 1`);
      if ((await prisma.ordemProducao.findUnique({ where: { numero: lote.numero } })) === null) {
        falhas.push("apagar a tag apagou a ordem de producao junto");
      }
      const semNenhuma = (await listarOrdens(quadro.id)).find((o) => o.numero === lote.numero);
      if (semNenhuma?.tags.length !== 0) falhas.push("apagar a tag deixou a etiqueta colada no lote");
      if ((await prisma.tagNaOrdem.count({ where: { tagId: tagA.id } })) !== 0) {
        falhas.push("apagar a tag deixou a ligacao orfa no banco");
      }
      if ((await historicoDaOrdem(lote.numero)).length !== eventosAntesDeApagar + 1) {
        falhas.push("apagar a tag descolou a etiqueta sem gravar evento: o historico perde o pulo");
      }
      if (eventosAntes !== 1) falhas.push("o lote do portao nasceu sem o evento de criacao");

      // deleteMany e nao delete: se uma regressao ja levou a ordem, o delete
      // estrito lancaria e o portao sairia com "erro inesperado" em vez de
      // dizer qual assert falhou.
      await prisma.ordemProducao.deleteMany({ where: { numero: lote.numero } });
    }

    if ((await apagarTag("tag-que-nao-existe")).ok) falhas.push("apagarTag disse ok para tag inventada");
    await prisma.tag.deleteMany({ where: { id: { in: [tagA.id, tagB.id] } } });
  }

  if ((await listarTags()).length !== antes.length) falhas.push("o portao deixou tag de teste no banco");

  // 5. A tela. Apagar tag e exclusao, nao edicao: quem nao exclui nao tira a
  // etiqueta do lote dos outros por tabela. (Que a acao exija exclusao e que
  // a tela consulte podeExcluir, o portao `sessao` ja confere em todas.)
  const dialogo = ler("src/components/ordens/dialogo-ordem.tsx");
  if (!dialogo.includes("tags")) {
    falhas.push("o card aberto nao oferece as tags: criar etiqueta que nao se aplica nao serve a ninguem");
  }
  const cartao = ler("src/components/ordens/cartao-ordem.tsx");
  if (!cartao.includes("tags")) falhas.push("o card do quadro nao desenha as tags do lote");

  if (falhas.length) {
    console.error(`tags: ${falhas.length} falha(s)`);
    for (const f of falhas) console.error(`  - ${f}`);
    process.exit(1);
  }
  console.log(
    `tags: nome vazio, longo e repetido recusados (a caixa e o espaco nao criam etiqueta nova), cor saindo da paleta de ${CORES_ETAPA.length} tons ou de um hex de seis digitos (curto, sem #, por nome do CSS e com CSS pendurado recusados), teto de ${MAXIMO_TAGS_NA_ORDEM} por lote, aplicar e tirar deixam um evento cada sem mover o lote, editar sem o campo nao descola nada, e apagar a tag tira a etiqueta de todos os lotes com rastro no historico — sem levar nenhuma ordem junto. Conferido contra o banco.`,
  );
  process.exit(0);
}

// A limpeza roda tambem quando o portao morre no meio. Ele escreve no banco em
// que a casa trabalha: sobra de uma execucao que falhou vira falha da proxima,
// pelo motivo errado — foi o que aconteceu com as tags "Portao A" e "Portao B".
main().catch(async (erro) => {
  await limpar().catch(() => {});
  console.error("tags: erro inesperado", erro);
  process.exit(1);
});
