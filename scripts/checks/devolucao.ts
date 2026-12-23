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
import { ler } from "../ler";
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
import { MAXIMO_TEXTO_DE_UMA_LINHA } from "@/lib/compras";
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
    // Virgula de pt-BR vira numero, como no Registro de Compras: um segundo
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

  // ------------------------------------------------ as colunas da tabela

  // AS NOVE COLUNAS que a casa pediu em 18/12/2026, escritas aqui POR EXTENSO
  // e nesta ordem. A lista nao se le do componente: portao que monta o
  // esperado a partir da fonte que vigia acompanha qualquer mudanca e nunca
  // reprova nenhuma — foi o defeito de `tags.ts` e `contraste.ts`, consertado
  // em `885eabf`. Coluna a mais, a menos ou fora de ordem reprova aqui.
  const tela = ler("src/components/estoque/devolucoes.tsx");
  const inicio = tela.indexOf("const colunas: Coluna<DevolucaoNaTela>[] = [");
  if (inicio === -1) {
    falhas.push("a tabela da devolucao perdeu o array de colunas");
  } else {
    // So o array: os `titulo` do estado vazio ficam fora dele, e lidos junto
    // fariam o portao contar 11 colunas onde a tela mostra 9.
    const corpoDasColunas = tela.slice(inicio, tela.indexOf("\n  ];", inicio));
    const titulos = [...corpoDasColunas.matchAll(/titulo: "([^"]+)"/g)].map((m) => m[1]);
    igual(
      titulos,
      [
        "Cor do material",
        "NF de devolução",
        "Data da devolução",
        "Metros",
        "Valor total devolvido",
        "Data do pagamento",
        "Descrição da avaria",
        "Código operacional",
        "Status do processo",
      ],
      "as colunas da tabela de devolucao",
    );
    // As quatro que sairam continuam na FICHA, que e onde se preenchem: tirar
    // a coluna nao pode ter tirado o campo, senao a papelada perdeu quatro
    // informacoes que o fornecedor cobra.
    for (const campo of [
      "Quantidade de rolos com avaria",
      "Valor unitário",
      "Representante comercial",
      "Saldo de crédito",
    ]) {
      if (!tela.includes(campo)) {
        falhas.push(`"${campo}" saiu da tabela E da ficha: a coluna devia sair, o campo nao`);
      }
    }
  }

  // ------------------------------------------------ o texto que nao estica

  // Achados em 18/12/2026 jogando dado ruim na tabela. Cada um destes foi
  // visto quebrando a tela antes de virar regra aqui.
  if (inicio !== -1) {
    const corte: [string, RegExp, string][] = [
      // Um codigo de referencia de 120 caracteres SEM ESPACO no nome da cor
      // esticava a coluna para 860px e jogava "Status do processo" para fora
      // da tela — a coluna por onde quem confere tria o trabalho.
      ["a cor", /max-w-\[22rem\][\s\S]{0,400}truncate" title=\{d\.cor\}/, "cortar com teto de largura e title"],
      // O artigo e o mesmo em todas as linhas de um pedido: inteiro, enchia
      // seis linhas seguidas do mesmo texto de 120 caracteres.
      ["o subtitulo da cor", /truncate font-body[\s\S]{0,80}title=\{subtitulo\(d\)\}/, "cortar com title"],
      // Uma NF de 117 caracteres quebrava em quatro linhas de mono enquanto a
      // avaria ao lado, com a mesma cara de identificador, cortava em uma.
      ["a nota fiscal", /truncate font-mono text-mono-sm" title=\{d\.notaFiscal\}/, "cortar como a avaria"],
      // "99.999.999,00" numa linha e "m" sozinho na outra.
      ["a metragem", /whitespace-nowrap">\{formatarMetros/, "manter o numero junto da unidade"],
    ];
    for (const [onde, regra, oque] of corte) {
      if (!regra.test(tela)) falhas.push(`${onde} parou de ${oque} na tabela de devolucao`);
    }
    // O texto cortado e o `title` saem da MESMA funcao: escritos duas vezes,
    // o balao acabaria dizendo algo diferente do que esta na linha.
    if ((tela.match(/subtitulo\(d\)/g) ?? []).length < 2) {
      falhas.push("o subtitulo e o seu title deixaram de sair da mesma funcao");
    }
  }

  // Reprovou, a ficha abre na Conferencia (23/12/2026): e a reprovacao que poe
  // as cores na fila da papelada, alem da linha que aparece nesta aba.
  const conferencia = ler("src/components/estoque/conferencia-pedido.tsx");
  if (!conferencia.includes("if (reprovar) setPapelada(posicoes);") || !conferencia.includes("<FichaDaDevolucao")) {
    falhas.push("a reprovacao na Conferencia parou de abrir a ficha da devolucao");
  }

  // ------------------------------------------------ o teto, nos dois lados

  // O Zod recusa acima de 120 e o Postgres tambem, desde a migration
  // `teto_no_texto_do_pedido`. Se um dos dois mudar sozinho, o outro vira uma
  // recusa que ninguem explica: o formulario aceita e a gravacao estoura.
  const prismaSchema = ler("prisma/schema.prisma");
  for (const coluna of ["artigo", "corFornecedor", "corAlpha"]) {
    const regra = new RegExp(`^\\s*${coluna}\\s+String[^\\n]*@db\\.VarChar\\((\\d+)\\)`, "m");
    const achado = prismaSchema.match(regra);
    if (achado === null) {
      falhas.push(`a coluna "${coluna}" perdeu o VarChar: o banco voltou a aceitar o que o Zod recusa`);
    } else if (Number(achado[1]) !== MAXIMO_TEXTO_DE_UMA_LINHA) {
      falhas.push(
        `a coluna "${coluna}" cobra ${achado[1]} e o Zod cobra ${MAXIMO_TEXTO_DE_UMA_LINHA}: um aceita o que o outro recusa`,
      );
    }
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
    `devolucao: os ${STATUS_DEVOLUCAO.length} estados do processo tem chave e nome unicos, nascem em "pendente" e estado desconhecido cai no primeiro em vez de estourar; os codigos operacionais vao de ${CODIGO_MINIMO} a ${CODIGO_MAXIMO} sem buraco e sem nome inventado, e fora da faixa ou quebrado sao recusados (vazio passa, porque a papelada se preenche aos poucos); o valor total devolvido e metros x valor unitario e o saldo de credito e o total ate haver data de pagamento, os dois DERIVADOS e nenhum deles coluna do banco — faltando metragem ou preco o resultado e null e nao zero, porque zero e um valor e "ninguem preencheu" nao e; finalizar cobra nota, as duas datas, metragem e preco, e nota so de espaco nao conta como nota; a virgula de pt-BR vira numero pelo mesmo parser do Registro de Compras, rolo quebrado e metragem negativa sao recusados; e contra o banco: a cor reprovada aparece na aba SOZINHA e com a avaria escrita pela conferencia antes de qualquer papel existir, o preco do pedido entra como palpite e o valor digitado manda sobre ele, salvar duas vezes edita em vez de duplicar, desfeita a reprovacao a linha sai da aba, cor nao reprovada e cor inventada sao recusadas na fronteira, e apagado o pedido a papelada vai junto; e a tabela mostra as NOVE colunas que a casa pediu, nesta ordem e nenhuma outra — rolos, valor unitario, representante e saldo sairam da tabela e continuam na ficha, com a lista esperada escrita no portao e nao lida do componente, para que coluna renomeada, acrescentada ou fora de lugar reprove; a cor, o seu subtitulo e a nota fiscal CORTAM com title em vez de esticar a coluna (um codigo de 120 caracteres sem espaco jogava o Status para fora da tela), o subtitulo e o seu title saem da mesma funcao, a metragem nao se separa da unidade, a ficha abre na Conferencia no instante da reprovacao, e o teto de ${MAXIMO_TEXTO_DE_UMA_LINHA} caracteres vale nos DOIS lados — Zod e VarChar do Postgres — para o formulario nunca aceitar o que a gravacao recusa.`,
  );
  process.exit(0);
}

main().catch(async (erro) => {
  await limpar().catch(() => {});
  for (const f of falhas) console.error(`  - ${f}`);
  console.error("devolucao: erro inesperado", erro);
  process.exit(1);
});
