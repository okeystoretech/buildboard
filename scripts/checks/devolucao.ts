// A aba Devolução de pedidos. O risco aqui é dinheiro: o valor que volta ao
// fornecedor e o crédito que a casa tem a receber. Os dois são DERIVADOS, e a
// regra mais cara deste arquivo é que continuem sendo — uma coluna
// `valorTotalDevolvido` no banco discordaria da metragem no primeiro acerto de
// metragem, e a casa cobraria um número que a nota não confirma.
//
// A segunda regra: a lista sai da COR REPROVADA, não da tabela de devolução.
// Fosse ao contrário, uma avaria recém-registrada sumiria da tela até alguém
// pensar em cadastrá-la — e avaria que some é avaria que não se cobra.
import { readFileSync } from "node:fs";
import {
  CODIGO_MAXIMO,
  CODIGO_MINIMO,
  CODIGOS_OPERACIONAIS,
  DevolucaoSchema,
  STATUS_DEVOLUCAO,
  detalheDoStatusDevolucao,
  faltaParaFinalizar,
  saldoDeCredito,
  valorTotalDevolvido,
} from "@/lib/devolucao";
import { listarDevolucoes, salvarDevolucao } from "@/lib/devolucao-db";
import { criarCompra, excluirCompra } from "@/lib/compras-db";
import { reprovarCores } from "@/lib/estoque-db";
import { prisma } from "@/lib/db";

const falhas: string[] = [];
const igual = (achado: unknown, esperado: unknown, o_que: string) => {
  const a = JSON.stringify(achado);
  const e = JSON.stringify(esperado);
  if (a !== e) falhas.push(`${o_que}: esperava ${e}, veio ${a}`);
};

const FORNECEDOR_DO_PORTAO = "FORNECEDOR DO PORTAO DEVOLUCAO";
const MOTIVO = "rolo com furo no meio da peca";
let compraDoPortao: string | null = null;

async function limpar() {
  if (compraDoPortao !== null) {
    await prisma.compra.deleteMany({ where: { id: compraDoPortao } });
    compraDoPortao = null;
  }
  await prisma.fornecedor.deleteMany({ where: { nome: FORNECEDOR_DO_PORTAO } });
}

async function main() {
  // ---------------------------------------------------------------- puras

  // A lista fechada: quatro estados, chave e nome únicos. Estado digitado à
  // mão viraria "Finalizado" e "finalizado" na mesma coluna, e aí nada filtra.
  igual(STATUS_DEVOLUCAO.length, 4, "os estados do processo de devolucao");
  igual(
    new Set(STATUS_DEVOLUCAO.map((s) => s.id)).size,
    STATUS_DEVOLUCAO.length,
    "cada estado da devolucao tem chave propria",
  );
  igual(
    new Set(STATUS_DEVOLUCAO.map((s) => s.nome)).size,
    STATUS_DEVOLUCAO.length,
    "cada estado da devolucao tem nome proprio",
  );
  igual(STATUS_DEVOLUCAO[0]!.id, "pendente", "o estado em que a devolucao nasce");
  igual(
    detalheDoStatusDevolucao("isto-nao-existe").id,
    "pendente",
    "estado desconhecido cai no primeiro em vez de estourar na tela",
  );

  // Os códigos: 50 a 53, sem buraco e sem nome.
  igual([...CODIGOS_OPERACIONAIS], [50, 51, 52, 53], "os codigos operacionais da devolucao");
  igual(CODIGO_MINIMO, 50, "o menor codigo operacional");
  igual(CODIGO_MAXIMO, 53, "o maior codigo operacional");

  // ------------------------------------------------- o dinheiro, derivado

  igual(
    valorTotalDevolvido({ metros: 30, valorUnitario: 12.5 }),
    375,
    "o valor total devolvido e metros vezes valor unitario",
  );
  // Null e NAO zero quando falta um dos dois: zero e um valor, e "ninguem
  // preencheu ainda" nao e. Zero na tela faria a devolucao parecer sem custo.
  igual(
    valorTotalDevolvido({ metros: null, valorUnitario: 12.5 }),
    null,
    "sem metragem nao ha total devolvido",
  );
  igual(
    valorTotalDevolvido({ metros: 30, valorUnitario: null }),
    null,
    "sem valor unitario nao ha total devolvido",
  );
  // Zero metro contado e uma contagem, e vale zero.
  igual(valorTotalDevolvido({ metros: 0, valorUnitario: 12.5 }), 0, "zero metro devolvido vale zero");

  // O crédito: tudo enquanto não houver pagamento, nada depois dele.
  igual(
    saldoDeCredito({ metros: 30, valorUnitario: 12.5, pagoEm: null }),
    375,
    "sem data de pagamento, o credito e o total",
  );
  igual(
    saldoDeCredito({ metros: 30, valorUnitario: 12.5, pagoEm: new Date(2026, 11, 18) }),
    0,
    "pago, o credito zera",
  );
  igual(
    saldoDeCredito({ metros: null, valorUnitario: 12.5, pagoEm: null }),
    null,
    "sem total nao ha credito a declarar",
  );

  // ------------------------------------------- o que falta para finalizar

  igual(
    faltaParaFinalizar({ notaFiscal: "", devolvidaEm: null, metros: null, valorUnitario: null, pagoEm: null }),
    [
      "a nota fiscal de devolução",
      "a data da devolução",
      "a quantidade em metros",
      "o valor unitário",
      "a data do pagamento",
    ],
    "a ficha vazia lista as cinco faltas, na ordem em que a vida acontece",
  );
  igual(
    faltaParaFinalizar({
      notaFiscal: "NF-99",
      devolvidaEm: new Date(2026, 11, 10),
      metros: 30,
      valorUnitario: 12.5,
      pagoEm: new Date(2026, 11, 18),
    }),
    [],
    "a ficha completa nao tem o que faltar",
  );
  // Nota so de espaco nao e nota: sem o trim, " " finalizaria a devolucao.
  igual(
    faltaParaFinalizar({
      notaFiscal: "   ",
      devolvidaEm: new Date(2026, 11, 10),
      metros: 30,
      valorUnitario: 12.5,
      pagoEm: new Date(2026, 11, 18),
    }),
    ["a nota fiscal de devolução"],
    "nota fiscal so de espaco nao conta como nota",
  );

  // -------------------------------------------------- a fronteira (schema)

  const base = {
    compraId: "um-pedido",
    posicao: 0,
    notaFiscal: "NF-1",
    devolvidaEm: null,
    rolosAvariados: "2",
    metros: "30,5",
    valorUnitario: "12,50",
    representante: "Fulano",
    pagoEm: null,
    codigoOperacional: "51",
    status: "pendente",
  };

  const bom = DevolucaoSchema.safeParse(base);
  if (!bom.success) {
    falhas.push(`o schema recusou uma devolucao valida: ${bom.error.issues.map((i) => i.message).join("; ")}`);
  } else {
    // Virgula de pt-BR vira numero, como no Registro de compras: um segundo
    // parser aqui discordaria dele no dia em que um dos dois fosse corrigido.
    igual(bom.data.metros, 30.5, "a metragem digitada em pt-BR vira numero");
    igual(bom.data.valorUnitario, 12.5, "o valor unitario digitado em pt-BR vira numero");
    igual(bom.data.rolosAvariados, 2, "os rolos com avaria viram inteiro");
    igual(bom.data.codigoOperacional, 51, "o codigo operacional vira numero");
  }

  for (const [codigo, porque] of [
    ["49", "abaixo da faixa"],
    ["54", "acima da faixa"],
    ["51,5", "quebrado"],
  ] as const) {
    const r = DevolucaoSchema.safeParse({ ...base, codigoOperacional: codigo });
    if (r.success) falhas.push(`o schema aceitou codigo operacional ${porque} (${codigo})`);
  }
  // Vazio e "ninguem escolheu ainda", e passa: a papelada se preenche aos
  // poucos, e exigir o codigo para salvar a metragem travaria o escritorio.
  const semCodigo = DevolucaoSchema.safeParse({ ...base, codigoOperacional: "" });
  if (!semCodigo.success) falhas.push("o schema exigiu codigo operacional, que se preenche depois");
  else igual(semCodigo.data.codigoOperacional, null, "codigo nao escolhido fica nulo");

  const estadoInventado = DevolucaoSchema.safeParse({ ...base, status: "quase-la" });
  if (estadoInventado.success) falhas.push("o schema aceitou um status de processo que nao existe");

  const rolosQuebrados = DevolucaoSchema.safeParse({ ...base, rolosAvariados: "2,5" });
  if (rolosQuebrados.success) falhas.push("o schema aceitou dois rolos e meio com avaria");

  const metragemNegativa = DevolucaoSchema.safeParse({ ...base, metros: "-3" });
  if (metragemNegativa.success) falhas.push("o schema aceitou metragem negativa na devolucao");

  // ------------------------------------------------------ contra o banco

  await limpar();

  const criada = await criarCompra({
    numero: 90951,
    tipo: "tecido",
    artigo: "TECIDO DO PORTAO DEVOLUCAO",
    codigoSistema: "",
    colecao: "Portao",
    fornecedor: FORNECEDOR_DO_PORTAO,
    valor: "10,00",
    composicoes: [],
    gramaturas: [],
    freteModo: "",
    freteValor: "",
    formaPagamento: "",
    condicoesPagamento: "",
    prazo: "",
    chegadaEm: null,
    pedidoAlpha: "",
    notaFiscal: "",
    cores: [
      { corFornecedor: "AZUL DO PORTAO", corAlpha: "", quantidade: "100", amostraUrl: null, amostraAlt: "" },
      { corFornecedor: "ROSA DO PORTAO", corAlpha: "", quantidade: "50", amostraUrl: null, amostraAlt: "" },
    ],
  });
  if (!criada.ok) {
    falhas.push(`o portao nao conseguiu criar o pedido: ${criada.erros.join("; ")}`);
  } else {
    compraDoPortao = criada.id;

    // Nada reprovado, nada na aba: a devolucao nasce da reprovacao.
    const vazia = (await listarDevolucoes()).filter((d) => d.compraId === compraDoPortao);
    igual(vazia.length, 0, "pedido sem cor reprovada nao aparece na aba de devolucao");

    const reprovou = await reprovarCores(compraDoPortao, [0], true, MOTIVO);
    if (!reprovou.ok) falhas.push(`o portao nao conseguiu reprovar: ${reprovou.erros.join("; ")}`);

    // A LINHA APARECE SOZINHA, antes de qualquer papel existir.
    const apos = (await listarDevolucoes()).filter((d) => d.compraId === compraDoPortao);
    igual(apos.length, 1, "a cor reprovada aparece na aba de devolucao sem ninguem cadastrar nada");
    const linha = apos[0];
    if (linha === undefined) {
      falhas.push("a cor reprovada nao chegou na aba de devolucao");
    } else {
      igual(linha.temPapelada, false, "a linha nasce sem papelada");
      igual(linha.status, "pendente", "a devolucao nasce pendente");
      // A avaria vem da conferencia e nao e copiada: ha um motivo so por rolo.
      igual(linha.descricaoDaAvaria, MOTIVO, "a descricao da avaria vem da reprovacao da conferencia");
      igual(linha.cor, "AZUL DO PORTAO", "a linha e da cor reprovada, nao do pedido inteiro");
      // O preco do pedido entra como palpite, mas fica digitavel.
      igual(linha.valorUnitario, 10, "sem papelada, o valor unitario comeca no preco do pedido");

      // Finalizar sem papel e recusado: seria dizer que acabou uma conversa
      // que nao comecou, e o credito sairia nulo num processo "resolvido".
      const cedoDemais = await salvarDevolucao({
        compraId: linha.compraId,
        posicao: linha.posicao,
        notaFiscal: "",
        devolvidaEm: null,
        rolosAvariados: "",
        metros: "",
        valorUnitario: "",
        representante: "",
        pagoEm: null,
        codigoOperacional: "",
        status: "finalizado",
      });
      if (cedoDemais.ok) falhas.push("a devolucao foi finalizada sem nota, sem datas e sem valores");

      const gravou = await salvarDevolucao({
        compraId: linha.compraId,
        posicao: linha.posicao,
        notaFiscal: "NF-DEV-77",
        devolvidaEm: new Date(2026, 11, 10),
        rolosAvariados: "3",
        metros: "40",
        valorUnitario: "9,50",
        representante: "Beltrano",
        pagoEm: null,
        codigoOperacional: "52",
        status: "andamento",
      });
      if (!gravou.ok) falhas.push(`a papelada nao gravou: ${gravou.erros.join("; ")}`);

      const cheia = (await listarDevolucoes()).find(
        (d) => d.compraId === compraDoPortao && d.posicao === linha.posicao,
      );
      if (cheia === undefined) {
        falhas.push("a devolucao gravada sumiu da lista");
      } else {
        igual(cheia.temPapelada, true, "a devolucao gravada tem papelada");
        igual(cheia.notaFiscal, "NF-DEV-77", "a nota de devolucao foi gravada");
        igual(cheia.metros, 40, "a metragem devolvida foi gravada");
        igual(cheia.valorUnitario, 9.5, "o valor unitario digitado manda sobre o preco do pedido");
        igual(cheia.codigoOperacional, 52, "o codigo operacional foi gravado");
        igual(valorTotalDevolvido(cheia), 380, "o total devolvido sai dos campos gravados");
        igual(saldoDeCredito(cheia), 380, "sem pagamento, o credito e o total");
      }

      // Segunda gravacao EDITA, nao duplica: a linha ja existia na tela antes
      // de existir no banco, e o usuario nao tem como saber disso.
      const denovo = await salvarDevolucao({
        compraId: linha.compraId,
        posicao: linha.posicao,
        notaFiscal: "NF-DEV-77",
        devolvidaEm: new Date(2026, 11, 10),
        rolosAvariados: "3",
        metros: "40",
        valorUnitario: "9,50",
        representante: "Beltrano",
        pagoEm: new Date(2026, 11, 18),
        codigoOperacional: "52",
        status: "finalizado",
      });
      if (!denovo.ok) falhas.push(`a segunda gravacao falhou: ${denovo.erros.join("; ")}`);
      const quantas = (await listarDevolucoes()).filter((d) => d.compraId === compraDoPortao).length;
      igual(quantas, 1, "salvar duas vezes edita a mesma devolucao, nao cria outra");
      const paga = (await listarDevolucoes()).find((d) => d.compraId === compraDoPortao);
      igual(saldoDeCredito(paga!), 0, "pago, o credito zera na lista tambem");

      // Desfeita a reprovacao, a linha sai da aba: papel contra pedido que
      // ninguem recusou nao se cobra de fornecedor nenhum.
      const desfez = await reprovarCores(compraDoPortao, [0], false, "");
      if (!desfez.ok) falhas.push(`o portao nao conseguiu desfazer a reprovacao: ${desfez.erros.join("; ")}`);
      const sumiu = (await listarDevolucoes()).filter((d) => d.compraId === compraDoPortao);
      igual(sumiu.length, 0, "desfeita a reprovacao, a linha sai da aba de devolucao");

      // E gravar contra cor que nao esta reprovada e recusado na fronteira.
      const semReprovacao = await salvarDevolucao({
        compraId: linha.compraId,
        posicao: 1,
        notaFiscal: "NF-X",
        devolvidaEm: null,
        rolosAvariados: "",
        metros: "",
        valorUnitario: "",
        representante: "",
        pagoEm: null,
        codigoOperacional: "",
        status: "pendente",
      });
      if (semReprovacao.ok) falhas.push("gravou devolucao de uma cor que ninguem reprovou");

      const inventada = await salvarDevolucao({
        compraId: linha.compraId,
        posicao: 99,
        notaFiscal: "",
        devolvidaEm: null,
        rolosAvariados: "",
        metros: "",
        valorUnitario: "",
        representante: "",
        pagoEm: null,
        codigoOperacional: "",
        status: "pendente",
      });
      if (inventada.ok) falhas.push("gravou devolucao de uma cor que nao existe");
    }

    // Apagado o pedido, a papelada vai junto: ela nao significa nada sem o
    // rolo a que se refere. O cascade e do banco, e e aqui que se ve.
    await reprovarCores(compraDoPortao, [0], true, MOTIVO);
    await salvarDevolucao({
      compraId: compraDoPortao,
      posicao: 0,
      notaFiscal: "NF-CASCATA",
      devolvidaEm: null,
      rolosAvariados: "",
      metros: "",
      valorUnitario: "",
      representante: "",
      pagoEm: null,
      codigoOperacional: "",
      status: "pendente",
    });
    await excluirCompra(compraDoPortao);
    const orfas = await prisma.devolucaoCompra.count({ where: { compraId: compraDoPortao } });
    igual(orfas, 0, "apagado o pedido, a papelada da devolucao vai junto");
    compraDoPortao = null;
  }

  // ------------------------------------------------ o derivado, no schema

  // A regra mais cara: total e saldo NAO viram coluna. Guardados, eles
  // discordariam da metragem no primeiro acerto de metragem.
  const schema = readFileSync("prisma/schema.prisma", "utf8");
  const modelo = schema.slice(schema.indexOf("model DevolucaoCompra"));
  const corpo = modelo.slice(0, modelo.indexOf("\n}"));
  for (const proibido of ["valorTotal", "saldo", "credito"]) {
    if (new RegExp(`^\\s*${proibido}`, "mi").test(corpo)) {
      falhas.push(`DevolucaoCompra ganhou coluna "${proibido}" — total e saldo sao derivados`);
    }
  }

  await limpar();

  if (falhas.length) {
    console.error(`devolucao: ${falhas.length} falha(s)`);
    for (const f of falhas) console.error(`  - ${f}`);
    process.exit(1);
  }
  console.log(
    `devolucao: os ${STATUS_DEVOLUCAO.length} estados do processo tem chave e nome unicos, nascem em "pendente" e estado desconhecido cai no primeiro em vez de estourar; os codigos operacionais vao de ${CODIGO_MINIMO} a ${CODIGO_MAXIMO} sem buraco e sem nome inventado, e fora da faixa ou quebrado sao recusados (vazio passa, porque a papelada se preenche aos poucos); o valor total devolvido e metros x valor unitario e o saldo de credito e o total ate haver data de pagamento, os dois DERIVADOS e nenhum deles coluna do banco — faltando metragem ou preco o resultado e null e nao zero, porque zero e um valor e "ninguem preencheu" nao e; finalizar cobra nota, as duas datas, metragem e preco, e nota so de espaco nao conta como nota; a virgula de pt-BR vira numero pelo mesmo parser do Registro de compras, rolo quebrado e metragem negativa sao recusados; e contra o banco: a cor reprovada aparece na aba SOZINHA e com a avaria escrita pela conferencia antes de qualquer papel existir, o preco do pedido entra como palpite e o valor digitado manda sobre ele, salvar duas vezes edita em vez de duplicar, desfeita a reprovacao a linha sai da aba, cor nao reprovada e cor inventada sao recusadas na fronteira, e apagado o pedido a papelada vai junto.`,
  );
  process.exit(0);
}

main().catch(async (erro) => {
  await limpar().catch(() => {});
  for (const f of falhas) console.error(`  - ${f}`);
  console.error("devolucao: erro inesperado", erro);
  process.exit(1);
});
