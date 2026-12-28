// O risco do banco nao e o SQL, e o mapeamento: paraBanco() converte a ficha
// em zod para linha, e um campo esquecido ali nao da erro nenhum — a coluna
// fica nula e a faccao recebe a ficha incompleta.
//
// Por isso o portao GRAVA uma ficha pelo proprio mapeador e le de volta, em
// vez de conferir a que ja esta na tabela: o seed usa upsert, e no update o
// Prisma so toca nos campos que recebe, entao um campo esquecido deixaria o
// valor antigo e correto na coluna e este portao passaria verificando nada.
// A transacao sempre reverte, entao o portao nao deixa residuo nem se morrer.
import { FICHA_EXEMPLO, marcacaoEm, type FichaTecnica } from "@/lib/ficha";
import { acharFicha, daBase, paraBanco, type LinhaCompleta } from "@/lib/ficha-db";
import { prisma } from "@/lib/db";

const SENTINELA = "__portao_banco__";
// Com croqui e molde preenchidos, nao como FICHA_EXEMPLO os tem. O exemplo
// nasce sem imagem porque o arquivo nao existiria num clone novo; aqui a linha
// e gravada e revertida na mesma transacao, e sem valor as duas conferencias
// comparariam null com null — passariam provando nada sobre as colunas.
const IMAGEM = (n: string) => ({ url: `/croqui/${n.repeat(64)}.webp`, alt: `Imagem ${n}` });
const MODELO: FichaTecnica = {
  ...FICHA_EXEMPLO,
  referencia: SENTINELA,
  croqui: IMAGEM("a"),
  molde: IMAGEM("b"),
  croquiCostas: IMAGEM("d"),
  marcacoesCostas: [marcacaoEm("quadrado", 40, 55)],
  // Com circulo e seta posicionados nas duas primeiras partes, nao como
  // FICHA_EXEMPLO as tem. Sem valor, as quatro colunas da chamada comparariam
  // null com null — passariam provando nada, que foi o que ja aconteceu com a
  // coluna do croqui.
  partesMolde: FICHA_EXEMPLO.partesMolde.map((pm, i) =>
    i === 0
      ? { ...pm, circulo: { x: 12.5, y: 30.25 }, seta: { x: 48, y: 61.75 } }
      : i === 1
        ? { ...pm, circulo: { x: 70, y: 15 }, seta: null }
        : pm,
  ),
  // Duas fotos: uma com arquivo e marcacao, outra so com legenda. Com uma so,
  // as colunas de arquivo e o JSONB da marcacao comparariam null com null e
  // lista vazia com lista vazia — passariam provando nada.
  imagens: [
    { titulo: "Aviamento / Textura", imagem: IMAGEM("c"), marcacoes: [marcacaoEm("quadrado", 20, 30)] },
    { titulo: "Textura do tule", imagem: null, marcacoes: [] },
  ],
  // Combinacao escrita, tira e vies preenchidos e um gabarito marcado:
  // FICHA_EXEMPLO os deixa vazios, e vazio dos dois lados compararia "" com
  // "" e documento vazio com documento vazio — passaria provando nada sobre as
  // doze colunas. O negrito no meio prova que a coluna Json leva a formatacao
  // junto, e nao so o texto.
  combinacao: {
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: [
          { type: "text", text: "Preto com vies " },
          { type: "text", marks: [{ type: "bold" }], text: "off white" },
        ],
      },
    ],
  },
  // Duas tiras: a ordem dentro do tipo tambem tem de voltar.
  tiras: [
    { comprimentoLargura: "120 x 3 cm", sentido: "Fio reto", tecido: "Fendi", aparelho: "Rolote 3mm", quantidade: "4 und" },
    { comprimentoLargura: "60 x 2 cm", sentido: "Fio reto", tecido: "Fendi", aparelho: "Rolote 2mm", quantidade: "2 und" },
  ],
  vies: [{ comprimentoLargura: "80 x 2,5 cm", sentido: "Enviesado", tecido: "Tule", aparelho: "Vies 12mm", quantidade: "2 und" }],
  quantidadeProvas: 3,
  quantidadeRepilotagens: 1,
  // Um nome fora da lista fixa: o "+" da tela tem de voltar do banco.
  gabaritos: ["Caseado", "Pences", "Pesponto duplo"],
  aviamentos: [{ ...FICHA_EXEMPLO.aviamentos[0], classificacao: "metal", foto: { url: "/croqui/" + "a".repeat(64) + ".webp", alt: "Foto" } }],
  // Um ziper tambem: os tres tipos de acabamento passam pela mesma coluna de
  // texto, e so com um deles fora de "linha" o enum prova que volta inteiro.
  acabamentos: [...FICHA_EXEMPLO.acabamentos, { tipo: "ziper", cor: "BEGE", fornecedor: "2540", codigoCor: "121" }],
};

const falhas: string[] = [];
// Toda chave da ficha tem que ser conferida por alguem aqui. Campo novo no
// schema sem linha neste portao derruba o portao, em vez de passar batido.
const porConferir = new Set(Object.keys(MODELO));

// Chaves em ordem alfabetica dos dois lados: o que volta do JSONB vem com a
// ordem do Postgres, que nao e a do literal deste arquivo. Sem isto a
// conferencia acusaria diferenca onde os dois objetos sao iguais.
const estavel = (v: unknown) =>
  JSON.stringify(v, (_, valor) =>
    valor !== null && typeof valor === "object" && !Array.isArray(valor)
      ? Object.fromEntries(Object.entries(valor as Record<string, unknown>).sort(([x], [y]) => x.localeCompare(y)))
      : valor,
  );

function conferir<K extends keyof FichaTecnica>(chave: K, lido: unknown) {
  porConferir.delete(chave as string);
  const a = estavel(lido);
  const b = estavel(MODELO[chave]);
  if (a !== b) falhas.push(`${String(chave)}: banco devolveu ${a}, a ficha tem ${b}`);
}

// Reverter so acontece por excecao; esta e a que nao e erro de verdade.
class Reverter extends Error {}

async function main() {
  if ((await prisma.ficha.count()) === 0) {
    console.error("banco: tabela vazia — rode npm run db:seed.");
    process.exit(1);
  }

  // O tipo do proprio mapeador: quem confere daBase tem que receber o que
  // daBase recebe, senao o portao testa uma forma que o sistema nao usa.
  let lido: LinhaCompleta;
  try {
    await prisma.$transaction(async (tx) => {
      const { tecidos, partesMolde, materiasPrimas, medidas, passos, imagens, aviamentos, agulhas, acabamentos, tiras, ...campos } =
        paraBanco(MODELO);
      // A pasta entra na mesma transacao: a ficha nao existe fora de uma, e a
      // marca que daBase devolve vem dela. Com a marca da pasta diferente da
      // do MODELO a conferencia provaria nada — ela e que tem de voltar.
      const pasta = await tx.pasta.create({
        data: { nome: SENTINELA, marca: MODELO.marca, ano: 2026 },
      });
      await tx.ficha.create({
        data: { ...campos, pastaId: pasta.id, tecidos, partesMolde, materiasPrimas, medidas, passos, imagens, aviamentos, agulhas, acabamentos, tiras },
      });
      lido = await tx.ficha.findUniqueOrThrow({
        where: { referencia: SENTINELA },
        include: {
          pasta: true,
          tecidos: { orderBy: { ordem: "asc" } },
          partesMolde: true,
          materiasPrimas: true,
          medidas: true,
          passos: true,
          imagens: true,
          aviamentos: true,
          agulhas: true,
          acabamentos: true,
          tiras: true,
        },
      });
      throw new Reverter();
    });
  } catch (e) {
    if (!(e instanceof Reverter)) throw e;
  }

  // A marca nao e coluna da ficha: vem da pasta, e e de la que daBase a le.
  conferir("marca", lido!.pasta.marca);
  for (const k of ["referencia", "descricao", "colecao", "estilista", "pilotista",
                   "time", "categoria", "ticketProducao", "grade", "tamanhoPiloto",
                   "margemCostura", "observacaoCostura", "calcadores", "gabaritos",
                   "informacoesPeca"] as const) {
    conferir(k, lido![k]);
  }
  conferir("dataPilotagem", lido!.dataPilotagem);
  conferir("dataProva", lido!.dataProva);
  conferir("dataLiberacao", lido!.dataLiberacao);
  conferir("quantidadeProvas", lido!.quantidadeProvas);
  conferir("quantidadeRepilotagens", lido!.quantidadeRepilotagens);
  conferir("marcacoes", lido!.marcacoes);
  // Colunas separadas de um lado, objeto do outro.
  conferir("croqui", lido!.croquiUrl === null ? null : { url: lido!.croquiUrl, alt: lido!.croquiAlt });
  conferir("croquiCostas", lido!.croquiCostasUrl === null ? null : { url: lido!.croquiCostasUrl, alt: lido!.croquiCostasAlt });
  conferir("marcacoesCostas", lido!.marcacoesCostas);
  conferir("alteracoes", lido!.alteracoes.map((texto) => ({ texto })));
  // A ordem e coluna, nao sorte: sem ela os tecidos trocariam de folha.
  conferir("tecidos", lido!.tecidos.map(({ nome, composicao, larguraM, consumoM }) =>
    ({ nome, composicao, larguraM, consumoM })));
  conferir("molde", lido!.moldeUrl === null ? null : { url: lido!.moldeUrl, alt: lido!.moldeAlt });
  // Por numero e nao por ordem de linha: o numero e a chamada do desenho, e o
  // Postgres nao promete devolver as linhas na ordem em que entraram.
  conferir("partesMolde", [...lido!.partesMolde].sort((a, b) => a.numero - b.numero)
    .map((pm) => ({
      numero: pm.numero,
      nome: pm.nome,
      circulo: pm.circuloX === null || pm.circuloY === null ? null : { x: pm.circuloX, y: pm.circuloY },
      seta: pm.setaX === null || pm.setaY === null ? null : { x: pm.setaX, y: pm.setaY },
    })));
  // Decimal volta como objeto do Prisma, nao number: sem o toNumber a
  // comparacao acusaria diferenca que nao existe — e, pior, daBase entregaria
  // um Decimal onde a ficha promete number, e a multiplicacao do total
  // viraria concatenacao silenciosa.
  conferir("materiasPrimas", [...lido!.materiasPrimas].sort((a, b) => a.ordem - b.ordem)
    .map(({ nome, quantidade, valor }) => ({ nome, quantidade: quantidade.toNumber(), valor: valor.toNumber() })));

  // A medida e a unica linha com um Json dentro: o mapa de tamanho para
  // centimetro passa por JSONB e volta sem tipo. E com tolerancia e molde
  // preenchidos em algumas linhas e nulos noutras — as quatro tabelas do
  // exemplo cobrem os dois casos, senao a conferencia compararia null com
  // null nas duas colunas e passaria provando nada.
  conferir("medidas", [...lido!.medidas].sort((a, b) => a.ordem - b.ordem)
    .map((m) => ({
      grupo: m.grupo,
      codigo: m.codigo,
      nome: m.nome,
      toleranciaCm: m.toleranciaCm,
      valores: m.valores,
      moldeCm: m.moldeCm,
    })));

  // A ordem dos passos e o dado: e ela que diz em que ordem a peca e
  // costurada. Sem o sort aqui, o Postgres pode devolver a sequencia
  // embaralhada e a faccao costuraria a peca de tras para a frente.
  conferir("passos", [...lido!.passos].sort((a, b) => a.ordem - b.ordem)
    .map(({ operacao, maquina, informacao }) => ({ operacao, maquina, informacao })));

  // Imagem e marcacao fazem a volta por tres formas diferentes: duas colunas
  // nulaveis para o arquivo, JSONB para a marcacao e a ordem como coluna. O
  // modelo leva foto com marcacao e foto sem nenhuma — com uma so, a
  // conferencia compararia lista vazia com lista vazia e provaria nada.
  conferir("imagens", [...lido!.imagens].sort((a, b) => a.ordem - b.ordem)
    .map((i) => ({
      titulo: i.titulo,
      imagem: i.url === null ? null : { url: i.url, alt: i.alt },
      marcacoes: i.marcacoes,
    })));

  conferir("combinacao", lido!.combinacao);
  // Dez colunas com prefixo de um lado, dois objetos de cinco campos do
  // outro: trocar tiras por vies na leitura nao daria erro nenhum, e a faccao
  // cortaria a tira no sentido do vies.
  const tirasLidas = (tipo: string) =>
    [...lido!.tiras].filter((t) => t.tipo === tipo).sort((a, b) => a.ordem - b.ordem)
      .map(({ comprimentoLargura, sentido, tecido, aparelho, quantidade }) => ({ comprimentoLargura, sentido, tecido, aparelho, quantidade }));
  conferir("tiras", tirasLidas("tiras"));
  conferir("vies", tirasLidas("vies"));
  conferir("aviamentos", [...lido!.aviamentos].sort((a, b) => a.ordem - b.ordem)
    .map(({ nome, tamanho, codigo, quantidade, classificacao, fotoUrl, fotoAlt }) => ({
      nome, tamanho, codigo, quantidade, classificacao, foto: fotoUrl === null ? null : { url: fotoUrl, alt: fotoAlt ?? "" },
    })));
  conferir("agulhas", [...lido!.agulhas].sort((a, b) => a.ordem - b.ordem)
    .map(({ maquina, agulha }) => ({ maquina, agulha })));
  conferir("acabamentos", [...lido!.acabamentos].sort((a, b) => a.ordem - b.ordem)
    .map(({ tipo, cor, fornecedor, codigoCor }) => ({ tipo, cor, fornecedor, codigoCor })));

  if (porConferir.size > 0) falhas.push(`campo(s) sem conferencia neste portao: ${[...porConferir].join(", ")}`);

  // A referencia vem da URL e acharFicha tem que tolerar o que o antigo
  // buscarFicha tolerava: espaco na borda e caixa diferente nao sao 404.
  //
  // Contra uma ficha que este portao cria e apaga, e nao contra a semeada:
  // apagar a 2922026 pela tela — uso normal — derrubava as tres regras, e
  // portao que quebra quando a casa arruma a casa ensina a ignorar portao.
  // A referencia leva LETRAS de proposito: com a "2922026" de antes, que e
  // so digito, o toUpperCase devolvia a propria string e a regra da caixa
  // passava provando nada — toda referencia da casa e numerica.
  const COM_LETRA = `${SENTINELA}aA`;
  const pastaDoTeste = await prisma.pasta.create({ data: { nome: COM_LETRA, marca: MODELO.marca, ano: 2026 } });
  try {
    // Com os filhos junto, como a transacao acima faz: separa-los aqui so
    // acrescentaria nove nomes que ninguem le. Eles saem por cascade.
    const dados = paraBanco({ ...MODELO, referencia: COM_LETRA });
    await prisma.ficha.create({ data: { ...dados, pastaId: pastaDoTeste.id } });

    const exata = await acharFicha(COM_LETRA);
    if (exata?.referencia !== COM_LETRA) falhas.push("acharFicha nao achou a ficha pela referencia exata");
    if ((await acharFicha(` ${COM_LETRA} `)) === null) falhas.push("acharFicha nao tolera espaco na borda");
    if ((await acharFicha(COM_LETRA.toUpperCase())) === null) falhas.push("acharFicha nao tolera caixa diferente");
    if ((await acharFicha(COM_LETRA.toLowerCase())) === null) falhas.push("acharFicha nao tolera caixa diferente");
    if ((await acharFicha("nao-existe")) !== null) falhas.push("acharFicha devia devolver null para referencia desconhecida");
  } finally {
    // finally: se uma regra acima estourar, a ficha de teste nao fica na
    // tela da casa como trabalho de verdade.
    await prisma.ficha.deleteMany({ where: { referencia: COM_LETRA } });
    await prisma.pasta.delete({ where: { id: pastaDoTeste.id } });
  }

  // Ida e volta pelo par paraBanco/daBase: o que entra tem que voltar igual.
  // Chaves ordenadas: daBase monta na ordem do schema e FICHA_EXEMPLO na
  // ordem da planilha, e so a ordem nunca foi diferenca de dado.
  const estavel = (o: unknown) => JSON.stringify(o, (_k, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v as object).sort(([a], [b]) => a.localeCompare(b)))
      : v);
  // Contra a linha que este portao gravou, nao contra a ficha semeada: editar
  // a 2922026 pela tela e uso normal do sistema, e um portao que quebra com
  // isso ensina a equipe a ignorar portao quebrado.
  if (estavel(daBase(lido!)) !== estavel(MODELO)) {
    falhas.push("daBase nao reconstroi a ficha que paraBanco gravou");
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
  console.log(`banco: paraBanco grava e le de volta os ${Object.keys(MODELO).length} campos, ${lido!.tecidos.length} tecidos em ordem e ${lido!.partesMolde.length} partes do molde por numero, ${lido!.materiasPrimas.length} materias-primas em ordem, sem residuo.`);
}

main()
  .catch((erro) => {
    console.error("banco: nao consegui falar com o Postgres —", erro instanceof Error ? erro.message : erro);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
