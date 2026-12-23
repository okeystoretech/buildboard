// O registro de compras. O risco aqui e dinheiro e conferencia de chegada:
// quantidade lida errado vira pedido pago a mais, e cor que o sistema nao
// sabe se chegou faz a casa conferir rolo a rolo na mao.
//
// A conta do total mora em funcao pura e e aqui que ela e conferida; a
// gravacao e provada contra o banco, criando e apagando o que criou.
import { prisma } from "@/lib/db";
import {
  CompraSchema,
  FRETES,
  FornecedorSchema,
  MAXIMO_CORES,
  MAXIMO_LINHAS,
  CAMPOS_DA_COR,
  CAMPOS_DA_NEGOCIACAO,
  CAMPOS_DO_ARTIGO,
  MAXIMO_NUMERO,
  SITUACOES,
  TIPOS,
  ehSituacao,
  chegadaDoPedido,
  ehFrete,
  ehTipoDeCompra,
  formatarNumeroCompra,
  formatarQuantidadeDoPedido,
  quantidadeTotal,
  rotuloDoCampo,
  textoDoFornecedor,
  totalDoPedido,
  type CompraNaTela,
  pedidoRecebido,
  pedidoReprovado,
  coresReprovadas,
} from "@/lib/compras";
import { filtrarCompras, filtrarFornecedores } from "@/lib/busca";
import { CAMINHO_NOTA } from "@/lib/croqui-caminho";
import { caminhoDoCroqui, salvarNota } from "@/lib/croqui-arquivo";
import { unlink } from "node:fs/promises";
import {
  MAXIMO_BYTES_CSV,
  MAXIMO_LINHAS_CSV,
  lerPlanilhaDeFornecedores,
  textoDaPlanilha,
} from "@/lib/fornecedores-csv";
import {
  acharCompra,
  anexarNota,
  criarCompra,
  criarFornecedor,
  editarCompra,
  editarFornecedor,
  excluirCompra,
  excluirFornecedor,
  listarCompras,
  importarFornecedores,
  listarFornecedores,
  proximoNumero,
} from "@/lib/compras-db";
import { ler } from "../ler";

const falhas: string[] = [];

// --- o status da compra (23/12/2026, 2) ---
// Os quatro, na ordem em que a negociacao anda: e a ordem do menu da coluna
// Status. Cada um com a sua tinta, e o Cancelado em vermelho (pedido de
// 23/12/2026): o de erro, e nao o do atraso, que e o tom de cobrar fornecedor.
{
  const nomes = SITUACOES.map((s) => `${s.id}=${s.nome}`).join(", ");
  const esperado = "espera=Em espera, negociacao=Em negociação, aprovado=Aprovado, cancelado=Cancelado";
  if (nomes !== esperado) falhas.push(`status da compra: ${nomes} — esperado ${esperado}`);
  if (new Set(SITUACOES.map((s) => s.pilula)).size !== SITUACOES.length) {
    falhas.push("dois status da compra com a mesma cor: a pilula deixa de distinguir um do outro");
  }
  if (SITUACOES.find((s) => s.id === "cancelado")?.pilula !== "bg-error-container text-on-error-container") {
    falhas.push("o Cancelado do botao de Status nao esta no vermelho de erro");
  }
  if (!ehSituacao("aprovado") || ehSituacao("recebido") || ehSituacao(1)) {
    falhas.push("ehSituacao aceita o que nao e status da compra, ou recusa um que e");
  }
}

// O que este portao criou, para a limpeza saber o que apagar. Por id: "o
// pedido da Dohler" tambem descreve pedido de verdade da casa.
const criados: string[] = [];
// Os fornecedores que este portao fez nascer, pelo nome que so ele usa: um
// pedido de teste cadastra o fornecedor sozinho, e deixa-lo no cadastro
// poluiria a aba da casa.
const FORNECEDOR = "Fornecedor do portao";
const FORNECEDOR_2 = "Outro fornecedor do portao";
const limpar = async () => {
  await prisma.compra.deleteMany({ where: { id: { in: criados } } });
  await prisma.fornecedor.deleteMany({ where: { nome: { in: [FORNECEDOR, FORNECEDOR_2] } } });
};

const PEDIDO = {
  numero: "1",
  artigo: "Tricoline (portao)",
  codigoSistema: "",
  colecao: "",
  fornecedor: FORNECEDOR,
  valor: "10",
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
  cores: [{ corFornecedor: "Off White", corAlpha: "", quantidade: "2", amostraUrl: null, amostraAlt: "" }],
};

// 1. A fronteira. A Server Action e endpoint publico: o que chega nao e o que
// o formulario mandou, e sim o que alguem resolveu mandar.
let recusadas = 0;
const recusa = (nome: string, entrada: unknown) => {
  if (CompraSchema.safeParse(entrada).success) falhas.push(`o schema aceitou ${nome}`);
  else recusadas++;
};

recusa("pedido sem artigo", { ...PEDIDO, artigo: "   " });
// O numero se digita, entao a fronteira e que o segura: sem numero o pedido
// nao se acha, e "1,5" ou "0" nao nomeiam folha nenhuma.
recusa("pedido sem numero", { ...PEDIDO, numero: "" });
recusa("pedido com numero zero", { ...PEDIDO, numero: "0" });
recusa("pedido com numero negativo", { ...PEDIDO, numero: "-3" });
recusa("pedido com numero quebrado", { ...PEDIDO, numero: "1,5" });
recusa("pedido com numero que nao e numero", { ...PEDIDO, numero: "abc" });
recusa("pedido com numero acima do teto", { ...PEDIDO, numero: String(MAXIMO_NUMERO + 1) });
recusa("pedido com composicoes acima do teto", {
  ...PEDIDO,
  composicoes: Array.from({ length: MAXIMO_LINHAS + 1 }, (_, i) => `fio ${i}`),
});
recusa("pedido sem fornecedor", { ...PEDIDO, fornecedor: "" });
// Pedido sem cor nao e pedido: nao ha o que conferir na chegada, e o total
// seria sempre zero.
recusa("pedido sem cor nenhuma", { ...PEDIDO, cores: [] });
recusa("cor sem o nome do fornecedor", { ...PEDIDO, cores: [{ ...PEDIDO.cores[0], corFornecedor: " " }] });
recusa("pedido acima do teto de cores", {
  ...PEDIDO,
  cores: Array.from({ length: MAXIMO_CORES + 1 }, () => PEDIDO.cores[0]),
});
// Frete fora da lista: em texto livre "cif" e "C.I.F." seriam fretes
// diferentes, e a conta do total nao reconheceria nenhum dos dois.
recusa("frete que nao e CIF nem FOB", { ...PEDIDO, freteModo: "CARRETO" });
// O tipo decide a unidade da quantidade: um tipo inventado leria 120 como
// 120 do que, e a conta do total sairia em unidade nenhuma.
recusa("pedido de tipo inventado", { ...PEDIDO, tipo: "parafuso" });
// A amostra vai direto para o src de uma <img>. E o mesmo cuidado do anexo
// do lote: endereco de terceiro e data: nao entram.
recusa("amostra de endereco de terceiro", {
  ...PEDIDO,
  cores: [{ ...PEDIDO.cores[0], amostraUrl: "https://exemplo.com/foto.webp" }],
});
recusa("amostra em data:", {
  ...PEDIDO,
  cores: [{ ...PEDIDO.cores[0], amostraUrl: "data:image/webp;base64,AAAA" }],
});
recusa("amostra com nome fora do sha256", { ...PEDIDO, cores: [{ ...PEDIDO.cores[0], amostraUrl: "/croqui/foto.webp" }] });

// 1.1 O tipo do artigo. Tecido por omissao: a planilha da casa so registrava
// tecido, e pedido antigo nao tinha a pergunta para responder.
const semTipo = CompraSchema.safeParse(PEDIDO);
if (!semTipo.success) falhas.push("o schema recusou pedido sem tipo, que devia valer como tecido");
else if (semTipo.data.tipo !== "tecido") falhas.push(`pedido sem tipo virou "${semTipo.data.tipo}" em vez de tecido`);

// Aviamento nao guarda fio nem gramatura. A tela esconde os dois campos, mas
// o que ja estava digitado continua no formulario: gravado, ele reapareceria
// na proxima abertura descrevendo um ziper como se fosse malha.
const aviamento = CompraSchema.safeParse({
  ...PEDIDO,
  tipo: "aviamento",
  composicoes: ["67% poliester"],
  gramaturas: ["180 g/m2"],
});
if (!aviamento.success) {
  falhas.push(`o schema recusou um aviamento valido: ${aviamento.error.issues.map((i) => i.message).join("; ")}`);
} else if (aviamento.data.composicoes.length !== 0 || aviamento.data.gramaturas.length !== 0) {
  falhas.push("o aviamento gravou composicao ou gramatura: ziper nao tem fio para descrever");
}
if (ehTipoDeCompra("TECIDO")) falhas.push("ehTipoDeCompra aceitou caixa diferente: o banco guardaria dois tipos iguais");
for (const t of TIPOS) {
  if (t.unidade.trim() === "") falhas.push(`o tipo ${t.id} nao diz em que unidade a quantidade e lida`);
}
// Em metro o tecido, em peca o aviamento: a mesma quantidade nas duas
// unidades e a diferenca entre 120 metros e 120 pecas de elastico.
if (!formatarQuantidadeDoPedido("tecido", 120.5).includes("m")) {
  falhas.push(`a quantidade de tecido saiu "${formatarQuantidadeDoPedido("tecido", 120.5)}", e nao em metro`);
}
if (!formatarQuantidadeDoPedido("aviamento", 120).includes("pç")) {
  falhas.push(`a quantidade de aviamento saiu "${formatarQuantidadeDoPedido("aviamento", 120)}", e nao em peca`);
}

const valido = CompraSchema.safeParse(PEDIDO);
if (!valido.success) falhas.push(`o schema recusou um pedido valido: ${valido.error.issues.map((i) => i.message).join("; ")}`);

// 2. O numero escrito em pt-BR. Virgula e decimal, nunca milhar: foi
// exatamente essa regra que, no catalogo, lia "13,505" como treze mil e
// multiplicava o preco por mil em silencio ao salvar sem mexer.
const comQuantidade = (t: string) => {
  const r = CompraSchema.safeParse({ ...PEDIDO, cores: [{ ...PEDIDO.cores[0], quantidade: t }] });
  return r.success ? r.data.cores[0].quantidade : "recusado";
};
for (const [escrito, esperado] of [
  ["18,90", 18.9],
  ["13,505", 13.505],
  ["120,5", 120.5],
  ["1.070,90", 1070.9],
  ["", null],
] as const) {
  const lido = comQuantidade(escrito);
  if (lido !== esperado) falhas.push(`"${escrito}" virou ${String(lido)}, e devia virar ${String(esperado)}`);
}

// 3. A conta do total. O frete so entra no FOB: no CIF ele ja esta no preco
// do fornecedor, e soma-lo de novo cobraria duas vezes pela mesma entrega.
const cores2e3 = [{ quantidade: 2 }, { quantidade: 3 }];
if (quantidadeTotal(cores2e3) !== 5) falhas.push("quantidadeTotal nao somou as cores");
if (quantidadeTotal([{ quantidade: null }, { quantidade: 2 }]) !== 2) {
  falhas.push("quantidadeTotal nao tratou a cor sem quantidade como zero");
}
const base = { valor: 10, cores: cores2e3 };
if (totalDoPedido({ ...base, freteModo: null, freteValor: null }) !== 50) {
  falhas.push("totalDoPedido nao multiplicou a quantidade pelo valor");
}
if (totalDoPedido({ ...base, freteModo: "FOB", freteValor: 7 }) !== 57) {
  falhas.push("totalDoPedido nao somou o frete no FOB");
}
if (totalDoPedido({ ...base, freteModo: "CIF", freteValor: 7 }) !== 50) {
  falhas.push("totalDoPedido somou o frete no CIF: a entrega seria cobrada duas vezes");
}
// Sem preco nao ha total. Zero e um preco; "ninguem digitou" nao e, e um
// pedido sem valor apareceria na lista como R$ 0,00, que e mentira.
if (totalDoPedido({ valor: null, freteModo: "FOB", freteValor: 7, cores: cores2e3 }) !== null) {
  falhas.push("totalDoPedido devolveu numero para pedido sem valor");
}

// 4. A chegada, que e o que a lista mostra sem abrir o card.
const chegada = chegadaDoPedido([{ chegou: true, reprovadaEm: null }, { chegou: false, reprovadaEm: null }]);
if (chegada.chegaram !== 1 || chegada.total !== 2 || chegada.completo) {
  falhas.push("chegadaDoPedido errou a contagem parcial");
}
if (!chegadaDoPedido([{ chegou: true, reprovadaEm: null }]).completo) falhas.push("chegadaDoPedido nao reconheceu o pedido inteiro chegado");
// Lista vazia nao e "tudo chegou": o schema recusa pedido sem cor, mas a
// lista le do banco, que pode ser mais velho que o schema.
if (chegadaDoPedido([]).completo) falhas.push("chegadaDoPedido disse completo para pedido sem cor nenhuma");

// A cor reprovada sai da conta inteira, e nao entra como "nao chegou": a casa
// decidiu em 18/12/2026 que se reprova COR, e o rolo reprovado nao se espera
// mais. Sem isto um pedido de tres cores com uma reprovada ficaria 2 de 3 para
// sempre e nunca viraria recebido.
const comReprovada = chegadaDoPedido([
  { chegou: true, reprovadaEm: null },
  { chegou: false, reprovadaEm: new Date() },
]);
if (comReprovada.chegaram !== 1 || comReprovada.total !== 1 || !comReprovada.completo) {
  falhas.push(
    `a cor reprovada continuou contando na chegada: ${comReprovada.chegaram} de ${comReprovada.total}, completo=${String(comReprovada.completo)}`,
  );
}
// E com todas reprovadas o pedido nao e "recebido": ele caiu.
const tudoReprovado = [{ chegou: false, reprovadaEm: new Date() }];
if (chegadaDoPedido(tudoReprovado).completo) {
  falhas.push("pedido com todas as cores reprovadas saiu como completo");
}
if (!pedidoReprovado({ cores: tudoReprovado })) falhas.push("pedidoReprovado nao reconheceu o pedido inteiro reprovado");
if (pedidoReprovado({ cores: [{ reprovadaEm: null }, { reprovadaEm: new Date() }] })) {
  falhas.push("pedidoReprovado condenou o pedido com uma cor de pe");
}
if (pedidoReprovado({ cores: [] })) falhas.push("pedidoReprovado disse reprovado para pedido sem cor nenhuma");
if (coresReprovadas([{ reprovadaEm: null }, { reprovadaEm: new Date() }]) !== 1) {
  falhas.push("coresReprovadas errou a contagem");
}

// 5. A paleta de frete e fechada e escrita por extenso, com ajuda em texto:
// "CIF" e "FOB" nao se explicam sozinhos para quem entrou esta semana.
if (FRETES.length !== 2) falhas.push("a lista de frete deixou de ter exatamente CIF e FOB");
for (const f of FRETES) {
  if (f.ajuda.trim() === "") falhas.push(`o frete ${f.id} nao diz em texto o que ele significa`);
}
if (ehFrete("cif")) falhas.push("ehFrete aceitou caixa diferente: o banco guardaria dois fretes para o mesmo acordo");

// 4.1 A linha em branco do formulario nao vira linha no banco: o botao
// "Adicionar composicao" cria a linha vazia, e gravar "" seria guardar o
// clique em vez da informacao.
const comLinhas = CompraSchema.safeParse({
  ...PEDIDO,
  composicoes: ["67% poliester", "  ", "33% viscose", ""],
  gramaturas: ["180 g/m2"],
});
if (!comLinhas.success) {
  falhas.push(`o schema recusou composicoes validas: ${comLinhas.error.issues.map((i) => i.message).join("; ")}`);
} else {
  const c = comLinhas.data.composicoes;
  if (c.length !== 2) falhas.push(`sobraram ${c.length} composicoes das 4 enviadas, e deviam sobrar 2`);
  // Em ordem: a composicao e lida como frase ("67% poliester, 33% viscose"),
  // e trocada ela descreve outro tecido.
  if (c[0] !== "67% poliester" || c[1] !== "33% viscose") falhas.push("as composicoes sairam fora da ordem digitada");
}

// 4.2 O cadastro de fornecedores.
if (FornecedorSchema.safeParse({ nome: "   ", codigo: "", telefone1: "", telefone2: "" }).success) {
  falhas.push("o schema aceitou fornecedor sem nome");
}
// O codigo e de outro sistema: entra vazio sem reclamacao, porque o
// fornecedor que nasce de um pedido nao tem um ate alguem ir ao cadastro.
if (!FornecedorSchema.safeParse({ nome: "Döhler", codigo: "", telefone1: "", telefone2: "" }).success) {
  falhas.push("o schema exigiu um codigo escrito: quem nasce de um pedido nao tem nenhum");
}
// Mas a chave tem de vir: com valor por omissao, uma tela que parasse de
// mandar o campo gravaria vazio por cima do que ja estava, sem erro nenhum
// aparecendo. Vale para o codigo e para os dois telefones.
for (const faltando of ["codigo", "telefone1", "telefone2"] as const) {
  const entrada: Record<string, string> = { nome: "Döhler", codigo: "", telefone1: "", telefone2: "" };
  delete entrada[faltando];
  if (FornecedorSchema.safeParse(entrada).success) {
    falhas.push(`o schema completa o ${faltando} que a tela nao mandou: ele se perderia calado`);
  }
}

// 4.3 Os campos do pedido, escritos uma vez so.
//
// A folha pergunta e o visor mostra os mesmos campos. Em duas listas, renomear
// um na folha deixava o visor dizendo o nome velho, e acrescentar outro
// deixava o visor sem ele — sem nada acusando nenhum dos dois.
const CAMPOS = [...CAMPOS_DO_ARTIGO, ...CAMPOS_DA_NEGOCIACAO, ...CAMPOS_DA_COR];
const chaves = new Set(CAMPOS.map((c) => c.chave));
if (chaves.size !== CAMPOS.length) {
  falhas.push("duas listas de campos usam a mesma chave: uma delas pegaria o rotulo da outra");
}
// Rotulo vazio e campo sem nome na folha e celula sem nome no visor.
for (const campo of CAMPOS) {
  for (const t of TIPOS) {
    if (rotuloDoCampo(campo.chave, t.id).trim() === "") falhas.push(`o campo ${campo.chave} ficou sem rotulo`);
  }
}
// "O que é" nao dizia que a escolha e entre tecido e aviamento: o nome do
// campo e o do material comprado, na folha e no visor de uma vez.
if (rotuloDoCampo("tipo", "tecido") !== "Tipo de material") {
  falhas.push(`o campo tipo se chama "${rotuloDoCampo("tipo", "tecido")}": o nome combinado e "Tipo de material"`);
}
/// O rotulo que depende da unidade muda com ela nos dois lugares de uma vez.
// Era o valor ("Valor por m" / "Valor por pç"), que a casa mandou chamar so
// de "Valor". Sobrou a quantidade, e nela a unidade e o que distingue 120
// metros de 120 pecas — sem ela o numero no visor nao diz o que foi comprado.
if (rotuloDoCampo("quantidade", "tecido") === rotuloDoCampo("quantidade", "aviamento")) {
  falhas.push("o rotulo da quantidade nao muda com a unidade: tecido se compra por metro e aviamento por peca");
}
if (!rotuloDoCampo("quantidade", "aviamento").includes("pç")) {
  falhas.push(`a quantidade do aviamento pede "${rotuloDoCampo("quantidade", "aviamento")}", e nao a peca`);
}
// E todo campo le alguma coisa: celula em branco no visor e pedido que
// parece nao ter o dado, e nao pedido em que ninguem preencheu.
if (valido.success) {
  const naTela: CompraNaTela = {
    ...valido.data,
    id: "do-portao",
    criadaEm: new Date(),
    fornecedorCodigo: "",
    cores: valido.data.cores.map((c, i) => ({
      ...c,
      posicao: i,
      chegou: false,
      reprovadaEm: null,
      reprovadaNaEtapa: "",
      reprovadaMotivo: "",
      quantidadeRecebida: null,
    })),
    // Os campos do estoque nao saem do CompraSchema: a folha de compra nao os
    // pergunta. Pedido novo nasce fora do fluxo de revisao, ativo e sem
    // contagem do almoxarifado.
    etapaRevisao: "",
    situacao: "espera",
    canceladaEm: null,
    revisaoConcluidaEm: null,
    metrosRecebidos: null,
    volumesRecebidos: null,
    rolosRecebidos: null,
  };
  for (const campo of [...CAMPOS_DO_ARTIGO, ...CAMPOS_DA_NEGOCIACAO]) {
    if (campo.ler(naTela).trim() === "") falhas.push(`o campo ${campo.chave} nao escreve nada no visor`);
  }
  for (const campo of CAMPOS_DA_COR) {
    if (campo.ler(naTela.cores[0], naTela.tipo).trim() === "") {
      falhas.push(`o campo ${campo.chave} da cor nao escreve nada no visor`);
    }
  }
}

/// 5.0 A busca da aba de pedidos acha pelo numero nas duas grafias — e e aqui
// que se confere, porque filtrarCompras repete o padStart de
// formatarNumeroCompra (busca.ts e puro e nao importa compras.ts). Os dois
// discordando, quem digita "0010" nao acha o pedido 10 e a busca parece
// quebrada sem nenhum erro aparecer.
{
  const pedido = {
    numero: 53,
    artigo: "x",
    fornecedor: "y",
    fornecedorCodigo: "",
    colecao: "",
    codigoSistema: "",
    pedidoAlpha: "",
    notaFiscal: "",
    cores: [],
  };
  if (filtrarCompras([pedido], formatarNumeroCompra(53)).length !== 1) {
    falhas.push("filtrarCompras nao acha o pedido pelo numero que formatarNumeroCompra escreve: as duas grafias divergiram");
  }
}

// 5.0.1 O endereco da nota so do cofre do sistema. Ele vira href de um link na
// tela: endereco de terceiro, javascript: e data: entram pela mesma porta por
// onde a amostra ja tentou entrar.
for (const [nome, valor] of [
  ["endereco de terceiro", "https://exemplo.com/nota.pdf"],
  ["javascript:", "javascript:alert(1)"],
  ["data:", "data:application/pdf;base64,AAAA"],
  ["caminho fora do cofre", "/croqui/../../etc/passwd"],
  ["extensao que o cofre nao guarda", `/croqui/${"a".repeat(64)}.exe`],
] as const) {
  if (CompraSchema.safeParse({ ...PEDIDO, notaFiscalUrl: valor }).success) {
    falhas.push(`o schema aceitou ${nome} como arquivo da nota`);
  }
}
if (!CompraSchema.safeParse({ ...PEDIDO, notaFiscalUrl: "" }).success) {
  falhas.push("o schema recusou pedido sem nota anexada: a maioria dos pedidos nao tem uma");
}
if (!CompraSchema.safeParse({ ...PEDIDO, notaFiscalUrl: `/croqui/${"a".repeat(64)}.pdf` }).success) {
  falhas.push("o schema recusou um PDF vindo do proprio cofre");
}
// O cofre entrega o .pdf: sem isto o upload grava e a rota nunca o serve.
if (caminhoDoCroqui(`${"a".repeat(64)}.pdf`) === null) {
  falhas.push("o cofre nao reconhece o nome de um PDF: a nota subiria e a rota devolveria 404");
}
if (caminhoDoCroqui("../../etc/passwd") !== null || caminhoDoCroqui(`${"a".repeat(64)}.exe`) !== null) {
  falhas.push("o cofre aceitou nome fora do formato: o .pdf abriu a porta para outra coisa");
}
if (!CAMINHO_NOTA.test(`/croqui/${"a".repeat(64)}.webp`)) {
  falhas.push("CAMINHO_NOTA recusa a foto do papel: a nota tambem chega fotografada");
}

// 5.1 O numero escrito, com os quatro digitos: e por ele que a casa e o
// fornecedor falam do mesmo pedido, entao "53" e "0053" nao podem ser duas
// grafias do mesmo numero circulando em e-mail.
if (formatarNumeroCompra(53) !== "0053") {
  falhas.push(`formatarNumeroCompra(53) escreveu "${formatarNumeroCompra(53)}" em vez de "0053"`);
}

// 6. A tela. Apagar pedido e exclusao, nao edicao (o portao `sessao` ja
// confere que a acao exige exclusao; aqui e a tela que nao pode oferecer).
const lista = ler("src/components/compras/lista-compras.tsx");
if (!lista.includes("podeExcluir")) {
  falhas.push("a lista de compras nao consulta podeExcluir: ofereceria excluir a quem nao exclui");
}
// Apagar pedido nao tem volta e nao pede senha como a pasta: tem de pedir o
// segundo clique. A lixeira fica ao lado do botao de abrir, e um toque
// errado levaria um pedido de verdade.
if (!lista.includes("confirmando !== ")) {
  falhas.push("a lixeira do pedido apaga no primeiro clique: exclusao sem volta precisa de confirmacao");
}
// Status e Cores na letra da tabela (14px), e nao na de etiqueta (12px):
// pedido de 23/12/2026, eram as duas colunas que a casa mais le na lista.
{
  const coluna = (chave: string) => lista.slice(lista.indexOf(`chave: "${chave}"`), lista.indexOf("chave:", lista.indexOf(`chave: "${chave}"`) + 8));
  if (!/appearance-none[^"]*text-label-lg/.test(coluna("situacao"))) falhas.push("o Status da lista de compras nao esta na letra de 14px");
  const badges = coluna("cores").match(/<Badge[\s\S]*?>/g) ?? [];
  if (badges.length < 2 || badges.some((b) => !b.includes("text-label-lg"))) falhas.push("as etiquetas da coluna Cores nao estao na letra de 14px");
}
// A coluna de data mostra `chegadaEm`, que a negociacao combina antes de o
// tecido sair do fornecedor: e previsao, nao chegada. O titulo da coluna
// repete a letra do rotulo do campo, e nada no codigo liga os dois — se um
// mudar sozinho, a tabela e a folha passam a chamar o mesmo dado de duas
// coisas.
const rotuloDaChegada = rotuloDoCampo("chegadaEm", "tecido");
if (!lista.includes(`titulo: "${rotuloDaChegada}"`)) {
  falhas.push(`a coluna de data da lista nao se chama "${rotuloDaChegada}", como o campo na folha`);
}

// window.alert trava a aba inteira ate alguem clicar, e numa lista a recusa
// tem de caber na propria tela.
if (lista.includes("window.alert")) {
  falhas.push("a lista avisa por window.alert: o alerta nativo prende a aba");
}

// A unidade segue o tipo do pedido. Em metro fixo, 120 pecas de elastico
// apareciam como "120 m"; em peca fixa, 120,5 m de malha viravam "121 pcs" e
// meio metro sumia da tela.
if (!lista.includes("formatarQuantidadeDoPedido(c.tipo")) {
  falhas.push("a lista mostra a quantidade em unidade fixa: ela tem de seguir tecido ou aviamento");
}
if (lista.includes("formatarMetros")) {
  falhas.push("a lista ainda mede em metro: aviamento se compra por peca");
}
// O numero e o que identifica o pedido: sem ele na lista, dois pedidos do
// mesmo artigo e fornecedor viram a mesma linha para quem olha.
if (!lista.includes("formatarNumeroCompra")) {
  falhas.push("a lista nao mostra o numero do pedido: as linhas deixam de se identificar");
}

// O formulario e por passos, e a recusa do servidor pode ser de um campo que
// esta em outro passo. Por isso a lista de erros vem ANTES do primeiro
// `passo !== `: dentro de um passo, ela so apareceria para quem ja estivesse
// olhando o campo errado.
const dialogo = ler("src/components/compras/dialogo-compra.tsx");
const ondeErros = dialogo.indexOf("{erros.length === 0");
const ondePasso = dialogo.indexOf("{passo !== ");
if (ondeErros === -1 || ondePasso === -1 || ondeErros > ondePasso) {
  falhas.push("a lista de erros do formulario ficou dentro de um passo: a recusa sumiria de quem esta noutro");
}

// A aba de fornecedores tambem apaga cadastro: as mesmas duas travas da
// lista de pedidos valem aqui.
const cadastro = ler("src/components/compras/lista-fornecedores.tsx");
if (!cadastro.includes("podeExcluir")) {
  falhas.push("a aba de fornecedores nao consulta podeExcluir: ofereceria excluir a quem nao exclui");
}
if (!cadastro.includes("confirmando !== ")) {
  falhas.push("a lixeira do fornecedor apaga no primeiro clique: exclusao sem volta precisa de confirmacao");
}
// O codigo aparece na lista: um codigo que so existe no formulario nao serve
// para achar o fornecedor na tela.
if (!cadastro.includes("f.codigo")) {
  falhas.push("a aba de fornecedores nao mostra o codigo: ele so existiria dentro do formulario");
}
// E a tela manda o codigo nas duas gravacoes: sem ele na chamada, a casa
// digitava o codigo e ele nao chegava ao banco.
for (const acao of ["criarFornecedor", "editarFornecedor"]) {
  if (!new RegExp(`${acao}\\([^)]*codigo`).test(cadastro)) {
    falhas.push(`a aba de fornecedores chama ${acao} sem o codigo: o que fosse digitado ali se perderia`);
  }
}
// A busca filtra as linhas da tabela, e nao so a contagem no alto: uma caixa
// de busca que nao muda a lista e enfeite que promete o que nao faz.
if (!cadastro.includes("filtrarFornecedores(fornecedores,") || cadastro.includes("linhas={[...fornecedores]}")) {
  falhas.push("a aba de fornecedores nao filtra o cadastro: a busca nao acharia nada");
}

// O visor e so leitura. Sem isto, um campo editavel dentro dele deixaria a
// casa digitando numa folha que nunca grava — e um Salvar que grava seria
// gravacao fora do formulario, sem a trilha de passos que confere o pedido.
const visor = ler("src/components/compras/visor-compra.tsx");
if (visor.includes("acoes-compras")) {
  falhas.push("o visor do pedido chama acao de gravar: ele e so leitura");
}
if (visor.includes("<Input") || visor.includes("<Textarea")) {
  falhas.push("o visor do pedido tem campo de digitar: o que se digita ali nao grava em lugar nenhum");
}
// A amostra amplia no clique, e por botao: quem confere a cor contra o rolo
// precisa ver a foto grande, e com <img> solta o teclado nao chega nela.
if (!visor.includes("aria-expanded")) {
  falhas.push("a amostra do visor nao amplia por botao: no teclado ninguem abriria a foto");
}

// A folha monta cada campo a mao, porque cada um e um controle diferente, mas
// o rotulo vem da lista. Escrito aqui, ele voltaria a divergir do visor.
if (/<Field\s+label="/.test(dialogo)) {
  falhas.push("a folha escreve rotulo de campo a mao: ele voltaria a divergir do visor");
}
// E o visor percorre as listas, em vez de repetir os campos.
for (const lista of ["CAMPOS_DO_ARTIGO", "CAMPOS_DA_NEGOCIACAO", "CAMPOS_DA_COR"]) {
  // A chamada e nao so o nome: com a linha de import o nome continua no
  // arquivo mesmo depois de alguem parar de percorrer a lista.
  if (!new RegExp(`${lista}\\.(map|filter)\\(`).test(visor)) {
    falhas.push(`o visor nao percorre ${lista}: os campos voltariam a ser dois textos`);
  }
}
// Menos a chegada, que na folha e uma caixa de marcar e aqui e o estado da
// cor: rotulo compartilhado faria um dos dois mentir.
if (visor.replace('rotulo="Chegada"', "").includes('rotulo="')) {
  falhas.push("o visor escreve rotulo de campo a mao: ele voltaria a divergir da folha");
}

// Cada dado do visor no seu contorno: solto na grade, o rotulo de um campo
// e o valor do campo de baixo se liam como se fossem do mesmo.
if (!/function Dado\([\s\S]{0,600}border border-outline-variant/.test(visor)) {
  falhas.push("o dado do visor perdeu o contorno: os campos voltam a se misturar na grade");
}

// E a largura do campo tambem sai da lista: escrita a mao na folha, a
// condicao de pagamento longa voltaria a caber numa coluna de um terco num
// dos dois lugares so.
for (const [onde, fonte] of [["a folha", dialogo], ["o visor", visor]] as const) {
  // A chamada, nao o nome: a linha de import mantem o nome no arquivo mesmo
  // depois de alguem voltar a escrever a largura a mao.
  if (!fonte.includes("campoEhLargo(")) {
    falhas.push(`${onde} decide a largura do campo por conta propria: ela voltaria a divergir`);
  }
}

// A amostra mora no cofre, que e rota propria atras de sessao: o otimizador
// de imagem do Next busca a URL por fora e nao leva o cookie, entao a foto da
// cor voltava 404 em vez de aparecer.
for (const [onde, fonte] of [["o formulario", dialogo], ["o visor", visor]] as const) {
  if (fonte.includes('from "next/image"')) {
    falhas.push(`${onde} do pedido carrega a amostra por next/image: o otimizador nao entra no cofre`);
  }
}
// E o cofre so abre para quem tem a ferramenta: sem o registro de compras na
// lista, quem so compra nao ve a amostra que ele mesmo enviou.
const cofre = ler("src/app/croqui/[arquivo]/route.ts");
if (!cofre.includes('"/compras"')) {
  falhas.push("o cofre do croqui nao abre para o registro de compras: a amostra da cor voltaria 404");
}

// 6.1 A busca do cadastro, em funcao pura. Sem tirar o acento ela falha
// justamente no portugues: "dohler" tem de achar "Dohler" escrito com trema.
const doCadastro = [
  { nome: "Döhler", codigo: "F-102", telefone1: "11 90000-0000", telefone2: "" },
  { nome: "Santista", codigo: "F-77", telefone1: "", telefone2: "11 98888-7777" },
] as const;
if (filtrarFornecedores(doCadastro, "dohler").length !== 1) {
  falhas.push("a busca de fornecedor nao achou o nome com acento");
}
// Nos dois telefones: quem anota o segundo numero procura por ele depois.
if (filtrarFornecedores(doCadastro, "90000").length !== 1) {
  falhas.push("a busca de fornecedor nao procura no telefone 1");
}
if (filtrarFornecedores(doCadastro, "98888").length !== 1) {
  falhas.push("a busca de fornecedor nao procura no telefone 2");
}
// E pelo codigo: e por ele que a casa chama o fornecedor no outro sistema, e
// quem tem a nota na mao digita "F-102" antes de lembrar a grafia do nome.
if (filtrarFornecedores(doCadastro, "f-102").length !== 1) {
  falhas.push("a busca de fornecedor nao procura no codigo");
}
if (filtrarFornecedores(doCadastro, "   ").length !== 2) {
  falhas.push("a busca de fornecedor com termo vazio escondeu o cadastro");
}
if (filtrarFornecedores(doCadastro, "coats").length !== 0) {
  falhas.push("a busca de fornecedor devolveu quem nao combina com o termo");
}

// 6.2 O codigo no pedido. Sem ele, dois fornecedores de nome parecido viram
// a mesma linha para quem confere a nota, que vem pelo codigo e nao pelo nome.
const comCod = { fornecedor: "Döhler", fornecedorCodigo: "F-102" };
if (!textoDoFornecedor(comCod).startsWith("F-102")) {
  falhas.push(`o pedido mostra o fornecedor como "${textoDoFornecedor(comCod)}": o codigo tem de vir na frente`);
}
if (!textoDoFornecedor(comCod).includes("Döhler")) {
  falhas.push("o pedido trocou o nome do fornecedor pelo codigo: quem le a tela conhece a casa pelo nome");
}
// E quem nasceu de um pedido nao tem codigo: " · Döhler" solto na tela era
// traco sem nada antes.
if (textoDoFornecedor({ fornecedor: "Döhler", fornecedorCodigo: "" }) !== "Döhler") {
  falhas.push("o fornecedor sem codigo vem com separador sobrando na tela");
}
// Nos dois lugares, da mesma funcao: escrito a mao, o codigo aparecia no
// visor e sumia da lista (ou o contrario) sem nada acusar.
for (const [onde, fonte] of [
  ["a lista", lista],
  ["o visor", visor],
] as const) {
  if (!fonte.includes("textoDoFornecedor(") && !fonte.includes("campo.ler(")) {
    falhas.push(`${onde} escreve o fornecedor por conta propria: o codigo voltaria a aparecer so num lugar`);
  }
}

// 7. A planilha de fornecedores, lida em funcao pura.
//
// A casa exporta do Excel, que no Brasil separa por ponto e virgula e as
// vezes grava em windows-1252: lido errado, "Döhler" entra no cadastro como
// "D?hler" e vira um segundo fornecedor na primeira compra.
{
  const basica = lerPlanilhaDeFornecedores(
    ['Código;Nome;Telefone 1;Telefone 2', 'F-102;Döhler;11 90000-0000;11 98888-7777'].join("\n"),
  );
  if (!basica.ok) {
    falhas.push(`o leitor recusou uma planilha valida: ${basica.erro}`);
  } else {
    const l = basica.linhas[0];
    if (l.codigo !== "F-102" || l.nome !== "Döhler" || l.telefone1 !== "11 90000-0000" || l.telefone2 !== "11 98888-7777") {
      falhas.push(`o leitor embaralhou as colunas da planilha: ${JSON.stringify(l)}`);
    }
  }

  // Virgula tambem, que e o separador de quem exporta em ingles, e o campo
  // entre aspas com virgula dentro nao pode virar duas colunas.
  const comVirgula = lerPlanilhaDeFornecedores(['cod,fornecedor,tel', 'F-9,"Malhas, Cia",11 1'].join("\n"));
  if (!comVirgula.ok) {
    falhas.push(`o leitor recusou a planilha separada por virgula: ${comVirgula.erro}`);
  } else if (comVirgula.linhas[0].nome !== "Malhas, Cia" || comVirgula.linhas[0].telefone1 !== "11 1") {
    falhas.push(`o leitor partiu o nome entre aspas: ${JSON.stringify(comVirgula.linhas[0])}`);
  }

  // Sem cabecalho nao da para adivinhar qual coluna e o nome: gravar na sorte
  // encheria o cadastro de fornecedores chamados "11 90000-0000".
  if (lerPlanilhaDeFornecedores(["F-102;Döhler;11 90000-0000", "F-77;Santista;11 2"].join("\n")).ok) {
    falhas.push("o leitor aceitou planilha sem cabecalho: as colunas entrariam trocadas no cadastro");
  }

  // A linha de total que a casa deixa embaixo da tabela, e a linha em branco
  // do fim do arquivo: contadas, nao gravadas como fornecedor sem nome.
  const comSobra = lerPlanilhaDeFornecedores(['Nome;Telefone 1', 'Döhler;11 1', ';', ';99'].join("\n"));
  if (!comSobra.ok) {
    falhas.push(`o leitor recusou a planilha com linha em branco no fim: ${comSobra.erro}`);
  } else if (comSobra.linhas.length !== 1 || comSobra.ignoradas !== 2) {
    falhas.push(`o leitor gravou linha sem nome: ${comSobra.linhas.length} linhas e ${comSobra.ignoradas} ignoradas`);
  }

  // E o teto: a planilha da casa tem dezenas de linhas, e um arquivo errado
  // escolhido por engano nao pode virar milhares de gravacoes numa transacao.
  const gigante = ["Nome", ...Array.from({ length: MAXIMO_LINHAS_CSV + 1 }, (_, i) => `Fornecedor ${i}`)].join("\n");
  if (lerPlanilhaDeFornecedores(gigante).ok) {
    falhas.push(`o leitor aceitou planilha com mais de ${MAXIMO_LINHAS_CSV} fornecedores`);
  }

  // E O TETO TEM DE CABER NO RELOGIO. Medido em 18/12/2026: as 2000 linhas
  // levam 4,78s numa transacao so, e o padrao do Prisma para transacao
  // interativa e 5s — o import estourava exatamente no teto que a casa
  // publica, e numa maquina mais lenta estouraria sempre. Nao se mede aqui
  // (seriam 5s em todo `npm run check`): confere-se que o prazo foi escrito.
  const importador = ler("src/lib/compras-db.ts");
  const bloco = importador.slice(importador.indexOf("export async function importarFornecedores"));
  const corpo = bloco.slice(0, bloco.indexOf("\n}\n"));
  const prazo = corpo.match(/timeout:\s*([\d_]+)/);
  if (prazo === null) {
    falhas.push(
      "a transacao do import de fornecedores perdeu o `timeout`: volta aos 5s padrao do Prisma, e as 2000 linhas do teto levam 4,78s",
    );
  } else if (Number(prazo[1]!.replace(/_/g, "")) < 15_000) {
    falhas.push(`o prazo da transacao do import caiu para ${prazo[1]}ms: pouco para as 2000 linhas do teto`);
  }

  // A planilha nao passa pelo FornecedorSchema (grava direto, numa transacao
  // so), entao o leitor tem de entregar linha que o schema aceitaria: celula
  // de 300 letras colada de outro sistema entraria no banco inteira, por fora
  // do limite que a tela respeita.
  const comprida = lerPlanilhaDeFornecedores(
    ["Código;Nome;Telefone 1", `${"C".repeat(300)};${"N".repeat(300)};${"T".repeat(300)}`].join("\n"),
  );
  if (!comprida.ok) {
    falhas.push(`o leitor recusou a planilha de celula longa: ${comprida.erro}`);
  } else if (!FornecedorSchema.safeParse(comprida.linhas[0]).success) {
    falhas.push("o leitor entregou linha que o cadastro recusaria: a planilha gravaria por fora do limite da tela");
  }

  // O acento em windows-1252, que e o que o Excel do Windows grava: 0xF6 e o
  // "ö" la, e byte invalido em UTF-8.
  const latin = new Uint8Array([0x44, 0xf6, 0x68, 0x6c, 0x65, 0x72]);
  if (textoDaPlanilha(latin) !== "Döhler") {
    falhas.push(`a planilha do Excel do Windows virou "${textoDaPlanilha(latin)}" em vez de Döhler`);
  }
  const utf8 = new TextEncoder().encode("Döhler");
  if (textoDaPlanilha(utf8) !== "Döhler") {
    falhas.push(`a planilha em UTF-8 virou "${textoDaPlanilha(utf8)}"`);
  }
}

// 7.1 A tela do cadastro: os dois telefones saem dela, e o botao de importar
// manda o arquivo para o servidor em vez de tentar ler o CSV no navegador.
// Nas duas chamadas: numa so, o campo digitado sumia no outro caminho sem
// erro nenhum aparecer — criar gravava o telefone e editar o apagava.
for (const chamada of ["criarFornecedor({", "editarFornecedor(fornecedor.id, {"]) {
  const i = cadastro.indexOf(chamada);
  const trecho = i === -1 ? "" : cadastro.slice(i, cadastro.indexOf("})", i) + 2);
  for (const campo of ["nome", "codigo", "telefone1", "telefone2"]) {
    // O valor digitado, e nao so o nome do campo: `telefone2: ""` mandava a
    // chave com texto vazio por cima do que a tela acabara de mostrar.
    if (!new RegExp(`\\b${campo}\\s*[,}]|\\b${campo}:\\s*${campo}\\b`).test(trecho)) {
      falhas.push(`a tela do cadastro nao manda ${campo} em ${chamada}: ele se perderia nesse caminho`);
    }
  }
}
if (!cadastro.includes("importarFornecedores(")) {
  falhas.push("a tela do cadastro nao chama importarFornecedores: o botao de planilha nao gravaria nada");
}
// Cada telefone na sua coluna: juntos numa so, o numero do segundo parecia
// continuacao do primeiro para quem copia o telefone da tela.
for (const campo of ["telefone1", "telefone2"]) {
  if (!new RegExp(`chave: "${campo}"`).test(cadastro)) {
    falhas.push(`a lista de fornecedores nao tem a coluna do ${campo}: quem o cadastrou nao o veria de volta`);
  }
}

/// O modal da nota fiscal: ele grava sozinho e aceita os dois formatos em que
// a nota chega — PDF do fornecedor e foto do papel que veio na caixa.
const nota = ler("src/components/compras/dialogo-nota-fiscal.tsx");
for (const [chamada, porque] of [
  ["anexarNotaFiscal\\(", "nao grava o que foi digitado"],
  ["enviarNota\\(", "nao manda o arquivo para o cofre"],
] as const) {
  if (!new RegExp(chamada).test(nota)) falhas.push(`o modal da nota ${porque}`);
}
const aceita = /accept="([^"]*)"/.exec(nota)?.[1] ?? "";
if (aceita === "") falhas.push("o portao nao achou o accept do modal da nota: as duas regras abaixo passariam sozinhas");
if (!aceita.includes("application/pdf")) {
  falhas.push("o modal da nota nao oferece PDF, que e como o fornecedor manda a nota");
}
if (!aceita.includes("image/")) {
  falhas.push("o modal da nota nao oferece imagem: a nota que veio no papel entra fotografada");
}
// A folha nao pergunta a nota, mas carrega o anexo de ida e volta. Sem isto o
// default "" do schema apaga pelo lapis o arquivo que o modal guardou — e
// nada na tela diria que o papel sumiu.
if (!/notaFiscalUrl: c\?\.notaFiscalUrl/.test(dialogo)) {
  falhas.push("a folha nao carrega o arquivo da nota: salvar o pedido pelo lapis apagaria o anexo");
}
// E a rota entrega o PDF como PDF, e para baixar.
const rotaDoCofre = ler("src/app/croqui/[arquivo]/route.ts");
if (!rotaDoCofre.includes("application/pdf")) {
  falhas.push("a rota do cofre nao entrega PDF: a nota sobe e volta como imagem quebrada");
}
if (!rotaDoCofre.includes("Content-Disposition")) {
  falhas.push("a rota abre o PDF na aba em vez de baixar: PDF de terceiro aberto inline roda o que tem dentro");
}

// A tabela do registro de compras pagina: as duas abas passam por este
// componente, e sem corte a lista de um ano inteiro desceria numa pagina so.
const tabela = ler("src/components/ui/data-table.tsx");
if (!tabela.includes("paginar(")) {
  falhas.push("a tabela do registro de compras nao pagina: a lista inteira desceria de uma vez");
}
if (!tabela.includes("LINHAS_POR_PAGINA")) {
  falhas.push("a tabela do registro de compras conta as linhas por pagina por conta propria");
}
// O campo de fornecedor sugere no maximo o que a busca permite, e so depois
// de digitar: o cadastro da casa passa de mil nomes, e a lista inteira no
// datalist rolava mais do que digitar o nome.
if (!dialogo.includes("sugestoes(fornecedores, campos.fornecedor")) {
  falhas.push("a folha oferece o cadastro inteiro de fornecedores no datalist: mil nomes para escolher um");
}

// Lista nova volta para a primeira pagina: sem isso, buscar estando na
// pagina 2 mostrava "pagina 2 de 2" e escondia o comeco do que foi achado.
if (!tabela.includes("setPagina(1)")) {
  falhas.push("a tabela nao volta para a primeira pagina quando a lista muda: a busca cairia no meio");
}
/// E o contorno, que e o que separa a tabela do cartao e uma coluna da outra.
/// Ele mora na caixa da tabela, e o formato e o da casa: folha arredondada por
/// fora com a paginacao dentro, tabela quadrada por dentro.
const moldura = ler("src/components/ui/moldura-tabela.tsx");
const corpoDe = (nome: string) => moldura.slice(moldura.indexOf(`function ${nome}`)).split("\n}\n")[0];
if (!/<MolduraTabela[\s\S]*<CaixaTabela>[\s\S]*<table[\s\S]*<\/table>[\s\S]*<\/CaixaTabela>[\s\S]*<nav[\s\S]*<\/MolduraTabela>/.test(tabela)) {
  falhas.push("a tabela do registro de compras saiu da moldura, ou a paginacao ficou fora da folha");
}
if (!/rounded-lg/.test(corpoDe("MolduraTabela")) || !/\bp-gutter/.test(corpoDe("MolduraTabela"))) {
  falhas.push("a folha das tabelas perdeu o canto redondo ou a margem em volta da tabela");
}
if (!/border border-outline-variant/.test(corpoDe("CaixaTabela")) || /rounded/.test(corpoDe("CaixaTabela"))) {
  falhas.push("a caixa da tabela perdeu o contorno ou ficou arredondada: a tabela e quadrada por dentro");
}

// Uma fonte so na tabela. O numero do pedido e o total saiam em mono de 12px
// ao lado do artigo de 14px e do cabecalho de 12px: tres tamanhos e duas
// familias na mesma linha, e nada disso da erro em lugar nenhum — por isso a
// regra mora aqui. O tamanho vive no <table>; cabecalho e celula herdam.
const classesDaTabela = /<table[^>]*\sclassName="([^"]*)"/.exec(tabela)?.[1] ?? "";
const DA_TABELA = {
  "font-body": "as celulas voltam a herdar a familia de fora",
  "text-label-lg": "as colunas voltam a ler de tamanhos diferentes",
  tabular: "os algarismos saem de coluna, que era o unico servico do mono",
};
for (const [classe, porque] of Object.entries(DA_TABELA)) {
  if (!classesDaTabela.includes(classe)) {
    falhas.push(`a tabela do registro de compras perdeu "${classe}": ${porque}`);
  }
}
// Cabecalho e corpo sem tamanho proprio, senao a heranca acima nao vale nada.
const cabecalho = /<thead[\s>][\s\S]*?<\/thead>/.exec(tabela)?.[0] ?? "";
const corpo = /<tbody[\s>][\s\S]*?<\/tbody>/.exec(tabela)?.[0] ?? "";
// Sem isto, um <thead> renomeado deixaria as duas regras abaixo passando
// sobre string vazia — verdes provando nada, que e o pior dos dois mundos.
if (cabecalho === "" || corpo === "") {
  falhas.push("o portao nao achou o thead ou o tbody da tabela: as regras de fonte passariam sozinhas");
}
for (const [parte, fonte] of [["cabecalho", cabecalho], ["corpo", corpo]] as const) {
  if (/text-(?:body|label|title|headline|display|mono)-/.test(fonte)) {
    falhas.push(`o ${parte} da tabela voltou a ter tamanho proprio: ele deixa de ler igual ao resto`);
  }
}
// E nenhuma das duas abas reabre a excecao por fora, com coluna em mono.
for (const [aba, fonte] of [["pedidos", lista], ["fornecedores", cadastro]] as const) {
  if (/mono: true|font-mono|text-mono-/.test(fonte)) {
    falhas.push(`a aba de ${aba} pediu coluna em mono: a tabela volta a misturar familia na mesma linha`);
  }
}

async function main() {
  // 7. Contra o banco: o que entra tem que voltar igual.
  const antes = (await listarCompras()).length;

  // O numero proposto e o maior ja usado mais um — e nao a contagem de linhas,
  // que com um pedido apagado no meio proporia um numero ja em uso.
  const maior = (await prisma.compra.aggregate({ _max: { numero: true } }))._max.numero ?? 0;
  const proposto = await proximoNumero();
  if (proposto !== maior + 1) falhas.push(`proximoNumero propos ${proposto}, e o maior em uso e ${maior}`);

  const criada = await criarCompra({
    ...PEDIDO,
    numero: String(proposto),
    composicoes: ["67% poliester", "", "33% viscose"],
    gramaturas: ["180 g/m2"],
    valor: "18,90",
    codigoSistema: "TEC-4411",
    freteModo: "FOB",
    freteValor: "100",
    pedidoAlpha: "AL-9",
    cores: [
      { corFornecedor: "Off White", corAlpha: "Branco Okey", quantidade: "120,5", amostraUrl: null, amostraAlt: "" },
      { corFornecedor: "Preto", corAlpha: "", quantidade: "80", amostraUrl: null, amostraAlt: "" },
    ],
  });
  if (!criada.ok) {
    falhas.push(`criarCompra recusou um pedido valido: ${criada.erros.join("; ")}`);
  } else {
    criados.push(criada.id);
    const lida = await acharCompra(criada.id);
    if (lida === null) {
      falhas.push("acharCompra nao achou o pedido que acabou de ser criado");
    } else {
      if (lida.valor !== 18.9) falhas.push(`o valor voltou ${String(lida.valor)} em vez de 18.9`);
      if (lida.numero !== proposto) falhas.push(`o numero voltou ${lida.numero} em vez de ${proposto}`);
      if (lida.composicoes.join(" | ") !== "67% poliester | 33% viscose") {
        falhas.push(`as composicoes voltaram "${lida.composicoes.join(" | ")}" do banco`);
      }
      if (lida.gramaturas.length !== 1) falhas.push("a gramatura nao voltou do banco");
      // O fornecedor nasce do pedido: quem registra escreve o nome e segue, e
      // o cadastro aparece sozinho na outra aba.
      if (lida.fornecedor !== FORNECEDOR) falhas.push(`o fornecedor voltou "${lida.fornecedor}"`);
      if ((await listarFornecedores()).find((f) => f.nome === FORNECEDOR) === undefined) {
        falhas.push("o pedido nao cadastrou o fornecedor que citou");
      }
      if (lida.freteModo !== "FOB") falhas.push("o frete nao voltou do banco");
      if (lida.pedidoAlpha !== "AL-9") falhas.push("o numero do pedido no Alpha nao voltou");
      // Coluna nova: ela nasceu com default no banco, entao uma gravacao que a
      // esquecesse voltaria "" — verde pelo caminho errado se so conferissemos
      // que a leitura nao quebra.
      if (lida.codigoSistema !== "TEC-4411") {
        falhas.push(`o codigo do artigo no sistema voltou "${lida.codigoSistema}", e entrou "TEC-4411"`);
      }
      if (lida.cores.length !== 2) falhas.push(`voltaram ${lida.cores.length} cores, e entraram 2`);
      // A posicao e a ordem da folha: trocada, a amostra 1 passa a descrever
      // a cor 2 e a conferencia na chegada aponta para o rolo errado.
      if (lida.cores[0]?.corFornecedor !== "Off White" || lida.cores[1]?.corFornecedor !== "Preto") {
        falhas.push("as cores voltaram fora da ordem em que foram gravadas");
      }
      if (lida.cores[0]?.quantidade !== 120.5) falhas.push("a fracao da quantidade nao sobreviveu ao banco");
      // A folha NAO declara chegada: desde 18/12/2026 quem marca e a nota
      // fiscal. Gravado por ela, todo rolo nasce por chegar — e um envio que
      // afirmasse o contrario nao teria por onde entrar.
      if (lida.cores.some((c) => c.chegou)) {
        falhas.push("a folha de compra gravou cor como chegada: so a nota fiscal pode dizer isso");
      }
      // Provado pelo comportamento e nao pela forma do schema: um envio que
      // afirme a chegada tem o campo descartado na porta, em vez de chegar ao
      // banco.
      const forjado = CompraSchema.safeParse({
        ...PEDIDO,
        numero: 90901,
        cores: [{ corFornecedor: "Forjada", corAlpha: "", quantidade: "1", chegou: true, amostraUrl: null, amostraAlt: "" }],
      });
      if (!forjado.success) falhas.push("o schema recusou um pedido valido so por trazer `chegou` a mais");
      else if ("chegou" in forjado.data.cores[0]!) {
        falhas.push("o `chegou` enviado pela folha atravessou o schema: daria para forjar a chegada de um rolo");
      }
      // (120,5 + 80) de tecido x 18,90, mais 100 de frete FOB
      const total = totalDoPedido(lida);
      if (total === null || Math.abs(total - 3889.45) > 0.001) {
        falhas.push(`o total do pedido lido do banco deu ${String(total)}, e devia dar 3889.45`);
      }
    }

    // 5.2 O cofre e a nota. PDF entra como veio; o que nao e PDF desce pelo
    // caminho da imagem, que recusa o que nao for foto — senao bastaria
    // renomear qualquer coisa para .pdf para guardar um binario no cofre.
    {
      const pdf = new TextEncoder().encode("%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n%%EOF\n");
      const guardado = await salvarNota(pdf);
      if (!CAMINHO_NOTA.test(guardado.url) || !guardado.url.endsWith(".pdf")) {
        falhas.push(`salvarNota guardou o PDF como "${guardado.url}"`);
      }
      // O nome e o sha256: a mesma nota anexada duas vezes e um arquivo so.
      if ((await salvarNota(pdf)).url !== guardado.url) {
        falhas.push("a mesma nota anexada duas vezes gerou dois arquivos no cofre");
      }
      const caminho = caminhoDoCroqui(guardado.url.replace("/croqui/", ""));
      if (caminho === null) falhas.push("a rota do cofre nao acha o PDF que acabou de ser guardado");
      else await unlink(caminho).catch(() => {});

      let recusou = false;
      await salvarNota(new TextEncoder().encode("isto nao e PDF nem imagem")).catch(() => {
        recusou = true;
      });
      if (!recusou) falhas.push("salvarNota aceitou arquivo que nao e PDF nem imagem");
    }

    // 5.3 Anexar a nota grava o papel E o que chegou, sem tocar no resto do
    // pedido. Anexar a nota e receber a mercadoria sao o mesmo gesto da doca,
    // e ate 18/12/2026 nao havia onde dizer que chegaram 2 das 3 cores: o
    // pedido so virava recebido pela folha de edicao, que apaga e recria as
    // cores. `chegaram` e a verdade inteira e nao um diff — o que fica de
    // fora volta a nao ter chegado.
    const ARQUIVO = `/croqui/${"b".repeat(64)}.pdf`;
    const anexada = await anexarNota(criada.id, { notaFiscal: "NF-123", notaFiscalUrl: ARQUIVO, chegaram: [1] });
    if (!anexada.ok) falhas.push(`anexarNota recusou uma nota valida: ${anexada.erros.join("; ")}`);
    const comNota = (await listarCompras()).find((c) => c.id === criada.id);
    if (comNota === undefined) falhas.push("o pedido sumiu depois de anexar a nota");
    else {
      if (comNota.notaFiscal !== "NF-123") falhas.push(`o numero da nota voltou "${comNota.notaFiscal}"`);
      if (comNota.notaFiscalUrl !== ARQUIVO) falhas.push(`o arquivo da nota voltou "${comNota.notaFiscalUrl}"`);
      if (comNota.cores.length !== 2) falhas.push(`anexar a nota deixou ${comNota.cores.length} cores, e eram 2`);
      if (comNota.cores[1]?.chegou !== true) falhas.push("a cor marcada na nota nao ficou como chegada");
      if (comNota.cores[0]?.chegou !== false) falhas.push("a cor fora da lista da nota continuou marcada como chegada");
      if (comNota.artigo !== PEDIDO.artigo) falhas.push("anexar a nota mexeu no artigo do pedido");
    }
    // Desmarcar volta atras: quem marcou o rolo errado corrige na mesma tela.
    await anexarNota(criada.id, { notaFiscal: "NF-123", notaFiscalUrl: ARQUIVO, chegaram: [] });
    if ((await acharCompra(criada.id))?.cores.some((c) => c.chegou) === true) {
      falhas.push("desmarcar todas as cores na nota nao desfez a chegada");
    }
    // E com todas marcadas o pedido vira recebido — que e o que abre a
    // conferencia no Controle de Entrada e Avarias e manda o pedido para a
    // aba Historico.
    await anexarNota(criada.id, { notaFiscal: "NF-123", notaFiscalUrl: ARQUIVO, chegaram: [0, 1] });
    const inteiro = await acharCompra(criada.id);
    if (inteiro === null || !pedidoRecebido(inteiro)) {
      falhas.push("com todas as cores marcadas na nota o pedido nao virou recebido");
    }
    // Sem a lista a gravacao e recusada, e nao tratada como "nada chegou":
    // um envio que a esquecesse apagaria a conferencia inteira em silencio.
    if ((await anexarNota(criada.id, { notaFiscal: "x", notaFiscalUrl: ARQUIVO })).ok) {
      falhas.push("anexarNota aceitou envio sem `chegaram`: apagaria a chegada de todas as cores em silencio");
    }
    // A fronteira vale aqui tambem: o endereco vira href na tela.
    if (
      (await anexarNota(criada.id, { notaFiscal: "", notaFiscalUrl: "https://exemplo.com/nota.pdf", chegaram: [] })).ok
    ) {
      falhas.push("anexarNota aceitou arquivo fora do cofre");
    }
    if (
      (await anexarNota("00000000-0000-0000-0000-000000000000", { notaFiscal: "x", notaFiscalUrl: "", chegaram: [] }))
        .ok
    ) {
      falhas.push("anexarNota disse ok para pedido que nao existe");
    }

    // Editar troca as cores inteiras: a posicao e o indice na lista, entao
    // tirar uma renumera as outras de qualquer jeito.
    const editada = await editarCompra(criada.id, {
      ...PEDIDO,
      numero: String(proposto),
      artigo: "Tricoline (portao) II",
      cores: [{ corFornecedor: "Azul", corAlpha: "", quantidade: "5", amostraUrl: null, amostraAlt: "" }],
    });
    if (!editada.ok) falhas.push(`editarCompra recusou uma edicao valida: ${editada.erros.join("; ")}`);
    const depoisDaEdicao = await acharCompra(criada.id);
    if (depoisDaEdicao?.cores.length !== 1 || depoisDaEdicao.cores[0]?.corFornecedor !== "Azul") {
      falhas.push("editar o pedido nao trocou as cores: as antigas ficaram no banco");
    }
    if (depoisDaEdicao?.artigo !== "Tricoline (portao) II") falhas.push("editar o pedido nao mudou o artigo");
    // As duas cores antigas sairam mesmo, e nao viraram orfas de compraId.
    if ((await prisma.corDaCompra.count({ where: { compraId: criada.id } })) !== 1) {
      falhas.push("as cores antigas ficaram no banco depois da edicao");
    }

    if ((await editarCompra("00000000-0000-0000-0000-000000000000", PEDIDO)).ok) {
      falhas.push("editarCompra disse ok para pedido que nao existe");
    }
    if ((await editarCompra(criada.id, { ...PEDIDO, numero: String(proposto), cores: [] })).ok) {
      falhas.push("editarCompra aceitou tirar todas as cores do pedido");
    }

    // Apagar leva as cores junto: cor de pedido que nao existe nao responde
    // pergunta nenhuma, e ficaria presa pela chave.
    const apagada = await excluirCompra(criada.id);
    if (!apagada.ok) falhas.push(`excluirCompra recusou um pedido que existe: ${apagada.erros.join("; ")}`);
    if ((await prisma.corDaCompra.count({ where: { compraId: criada.id } })) !== 0) {
      falhas.push("apagar o pedido deixou as cores dele no banco");
    }
    if ((await excluirCompra(criada.id)).ok) falhas.push("excluirCompra disse ok para pedido que nao existe");
    criados.length = 0;
  }

  // 8. O numero do pedido, contra o banco. Unico porque e identidade: dois
  // pedidos com o mesmo numero nao se distinguem no telefone com o
  // fornecedor.
  const n = await proximoNumero();
  const primeira = await criarCompra({ ...PEDIDO, numero: String(n) });
  if (!primeira.ok) {
    falhas.push(`criarCompra recusou o pedido da prova do numero: ${primeira.erros.join("; ")}`);
  } else {
    criados.push(primeira.id);

    // O tipo vai e volta do banco, e o aviamento volta sem fio: a coluna e
    // String livre, e um tipo que a tela nao conhece leria a quantidade na
    // unidade errada.
    const nAviamento = await proximoNumero();
    const avi = await criarCompra({
      ...PEDIDO,
      numero: String(nAviamento),
      tipo: "aviamento",
      artigo: "Zíper (portao)",
      composicoes: ["67% poliester"],
      gramaturas: ["180 g/m2"],
    });
    if (!avi.ok) {
      falhas.push(`criarCompra recusou um aviamento valido: ${avi.erros.join("; ")}`);
    } else {
      criados.push(avi.id);
      const lidoAvi = await acharCompra(avi.id);
      if (lidoAvi?.tipo !== "aviamento") falhas.push(`o tipo voltou "${String(lidoAvi?.tipo)}" em vez de aviamento`);
      if (lidoAvi !== null && (lidoAvi.composicoes.length !== 0 || lidoAvi.gramaturas.length !== 0)) {
        falhas.push("o aviamento voltou do banco com fio ou gramatura");
      }
    }

    const repetida = await criarCompra({ ...PEDIDO, numero: String(n), artigo: "Outro (portao)" });
    if (repetida.ok) {
      criados.push(repetida.id);
      falhas.push(`criarCompra aceitou o numero ${n} duas vezes`);
      // Pelo texto da recusa, e nao por uma recusa qualquer: o numero repetido
      // tem conserto (trocar o numero), e uma frase generica nao diz isso.
    } else if (!repetida.erros.some((e) => e.includes("Já existe o pedido"))) {
      falhas.push(`criarCompra recusou o numero repetido por outro motivo: ${repetida.erros.join("; ")}`);
    }

    // E o fornecedor que a gravacao recusada inventou no caminho nao fica no
    // cadastro: a transacao leva os dois ou nenhum.
    if ((await listarFornecedores()).some((f) => f.nome === FORNECEDOR_2)) {
      falhas.push("o fornecedor da gravacao recusada ficou no cadastro");
    }
    const recusadaComFornecedorNovo = await criarCompra({
      ...PEDIDO,
      numero: String(n),
      fornecedor: FORNECEDOR_2,
    });
    if (recusadaComFornecedorNovo.ok) {
      criados.push(recusadaComFornecedorNovo.id);
      falhas.push("criarCompra aceitou numero repetido so por trocar o fornecedor");
    } else if ((await listarFornecedores()).some((f) => f.nome === FORNECEDOR_2)) {
      falhas.push("o pedido recusado pelo numero deixou o fornecedor novo cadastrado");
    }

    // A caixa nao cria fornecedor novo: "FORNECEDOR DO PORTAO" e o mesmo de
    // quem a casa ja compra, e dois cadastros partiriam o historico ao meio.
    const outroNumero = await proximoNumero();
    const comCaixa = await criarCompra({
      ...PEDIDO,
      numero: String(outroNumero),
      fornecedor: FORNECEDOR.toUpperCase(),
    });
    if (!comCaixa.ok) {
      falhas.push(`criarCompra recusou o pedido da prova de caixa: ${comCaixa.erros.join("; ")}`);
    } else {
      criados.push(comCaixa.id);
      const doFornecedor = (await listarFornecedores()).filter(
        (f) => f.nome.toUpperCase() === FORNECEDOR.toUpperCase(),
      );
      if (doFornecedor.length !== 1) {
        falhas.push(`o mesmo fornecedor em outra caixa virou ${doFornecedor.length} cadastros`);
      }
      // O numero se edita: a casa lanca hoje o pedido que o fornecedor ja
      // chama de outro numero.
      const trocado = MAXIMO_NUMERO - 1;
      const renumerada = await editarCompra(comCaixa.id, { ...PEDIDO, numero: String(trocado) });
      if (!renumerada.ok) falhas.push(`editarCompra recusou trocar o numero: ${renumerada.erros.join("; ")}`);
      if ((await acharCompra(comCaixa.id))?.numero !== trocado) falhas.push("editar nao trocou o numero do pedido");
      // Mas nao para um numero que ja e de outro pedido.
      const colidida = await editarCompra(comCaixa.id, { ...PEDIDO, numero: String(n) });
      if (colidida.ok) falhas.push(`editarCompra levou o pedido para o numero ${n}, que ja e de outro`);
    }

    // 9. O cadastro de fornecedores. Quem responde por pedido nao sai: o
    // pedido ficaria sem de quem foi comprado.
    const cadastrados = await listarFornecedores();
    const doPortao = cadastrados.find((f) => f.nome === FORNECEDOR);
    if (doPortao === undefined) {
      falhas.push("o fornecedor dos pedidos de teste sumiu do cadastro");
    } else {
      if (doPortao.pedidos === 0) falhas.push("o cadastro nao contou os pedidos do fornecedor");
      const presa = await excluirFornecedor(doPortao.id);
      if (presa.ok) falhas.push("excluirFornecedor apagou um fornecedor que responde por pedidos");
      // O fornecedor nasce do pedido sem codigo, e e no cadastro que ele
      // ganha um: se a gravacao perdesse o campo, a casa digitava o codigo e
      // ele sumia da tela sem erro nenhum.
      if (doPortao.codigo !== "") falhas.push(`o fornecedor nascido do pedido veio com codigo "${doPortao.codigo}"`);
      const comCodigo = { nome: FORNECEDOR, codigo: "F-102", telefone1: "11 90000-0000", telefone2: "11 97777-1111" };
      if ((await editarFornecedor(doPortao.id, comCodigo)).ok) {
        const depois = (await listarFornecedores()).find((f) => f.id === doPortao.id);
        if (depois?.telefone1 !== "11 90000-0000") falhas.push("editar o fornecedor nao gravou o telefone 1");
        if (depois?.telefone2 !== "11 97777-1111") falhas.push("editar o fornecedor nao gravou o telefone 2");
        if (depois?.codigo !== "F-102") falhas.push(`o codigo voltou "${String(depois?.codigo)}" em vez de F-102`);
      } else {
        falhas.push("editarFornecedor recusou uma edicao valida");
      }
    }

    const solto = await criarFornecedor({ nome: FORNECEDOR_2, codigo: "F-77", telefone1: "", telefone2: "" });
    if (!solto.ok) {
      falhas.push(`criarFornecedor recusou um cadastro valido: ${solto.erros.join("; ")}`);
    } else {
      // Repetido so na caixa continua sendo o mesmo fornecedor.
      const repetido = await criarFornecedor({ nome: FORNECEDOR_2.toUpperCase(), codigo: "", telefone1: "", telefone2: "" });
      if (repetido.ok) {
        falhas.push("criarFornecedor cadastrou o mesmo nome duas vezes, so mudando a caixa");
      }
      if ((await listarFornecedores()).find((f) => f.id === solto.id)?.codigo !== "F-77") {
        falhas.push("criarFornecedor nao gravou o codigo do cadastro novo");
      }
      const semPedido = await excluirFornecedor(solto.id);
      if (!semPedido.ok) falhas.push(`excluirFornecedor recusou um cadastro sem pedido: ${semPedido.erros.join("; ")}`);
    }

    // 7.2 A planilha gravada. O risco e duplicar: a casa ja tem no cadastro o
    // fornecedor que nasceu de um pedido, e importar a planilha nao pode criar
    // um segundo com o mesmo nome em outra caixa — isso partiria o historico
    // de compras do fornecedor ao meio.
    const csv = (linhas: string[]) => new TextEncoder().encode(linhas.join("\n"));
    const vindos: string[] = [];
    const planilha = await importarFornecedores(
      csv([
        "Código;Nome;Telefone 1;Telefone 2",
        `F-500;${FORNECEDOR.toUpperCase()};11 95555-0001;`,
        `F-501;${FORNECEDOR_2};11 95555-0002;11 94444-0002`,
        ";;;",
      ]),
    );
    if (!planilha.ok) {
      falhas.push(`a importacao recusou uma planilha valida: ${planilha.erros.join("; ")}`);
    } else {
      if (planilha.criados !== 1 || planilha.atualizados !== 1 || planilha.ignoradas !== 1) {
        falhas.push(
          `a importacao contou ${planilha.criados} criados, ${planilha.atualizados} atualizados e ${planilha.ignoradas} ignorados`,
        );
      }
      const agora = await listarFornecedores();
      const mesmos = agora.filter((f) => f.nome.toLowerCase() === FORNECEDOR.toLowerCase());
      if (mesmos.length !== 1) {
        falhas.push(`a importacao deixou ${mesmos.length} cadastros do mesmo fornecedor: o historico se parte`);
      }
      // E o nome fica como esta no cadastro: a planilha escreve em caixa alta,
      // e quem acertou a grafia na tela fez de proposito.
      if (mesmos[0]?.nome !== FORNECEDOR) {
        falhas.push(`a importacao reescreveu o nome do cadastro como "${String(mesmos[0]?.nome)}"`);
      }
      if (mesmos[0]?.telefone1 !== "11 95555-0001" || mesmos[0]?.codigo !== "F-500") {
        falhas.push("a importacao nao gravou o codigo e o telefone de quem ja estava no cadastro");
      }
      const novo = agora.find((f) => f.nome === FORNECEDOR_2);
      if (novo === undefined) {
        falhas.push("a importacao nao criou o fornecedor que a planilha trouxe de novo");
      } else {
        if (novo.telefone2 !== "11 94444-0002") falhas.push("a importacao nao gravou o telefone 2 da planilha");
        vindos.push(novo.id);
      }
    }

    // Nome repetido dentro do proprio arquivo: a segunda linha sobrescreveria
    // a primeira e a casa veria "atualizado" sem saber qual das duas ficou.
    const duplicada = await importarFornecedores(csv(["Nome;Telefone 1", "Coats;11 1", "COATS;11 2"]));
    if (duplicada.ok) {
      falhas.push("a importacao aceitou o mesmo nome duas vezes no arquivo: uma linha sobrescreveria a outra");
      for (const f of await listarFornecedores()) if (f.nome.toLowerCase() === "coats") vindos.push(f.id);
    }
    // Arquivo vazio e arquivo grande demais sao recusados ANTES de decodificar
    // — a Server Action e endpoint publico, e um arquivo qualquer viraria
    // string inteira na memoria do servidor antes de dar erro. Os dois acabam
    // recusados de um jeito ou de outro (sem cabecalho), por isso o que se
    // confere aqui e a frase: quem escolheu o arquivo errado tem de ler o
    // motivo certo, e nao "falta a coluna Nome".
    const vazio = await importarFornecedores(new Uint8Array());
    if (vazio.ok || !vazio.erros[0].includes("vazio")) {
      falhas.push(`a importacao nao recusou o arquivo vazio como vazio: ${vazio.ok ? "aceitou" : vazio.erros[0]}`);
    }
    const grande = await importarFornecedores(new Uint8Array(MAXIMO_BYTES_CSV + 1));
    if (grande.ok || !grande.erros[0].includes("KB")) {
      falhas.push(`a importacao nao recusou o arquivo grande pelo tamanho: ${grande.ok ? "aceitou" : grande.erros[0]}`);
    }

    for (const id of vindos) await excluirFornecedor(id);

    for (const id of [...criados]) await excluirCompra(id);
    criados.length = 0;
    await prisma.fornecedor.deleteMany({ where: { nome: { in: [FORNECEDOR, FORNECEDOR_2] } } });
  }

  if ((await listarCompras()).length !== antes) falhas.push("o portao deixou pedido de teste no banco");

  // Fornecedor de teste nao fica no cadastro da casa: a aba de fornecedores
  // e lida por gente, e um "Fornecedor do portao" la dentro e sujeira.
  if ((await prisma.fornecedor.count({ where: { nome: { in: [FORNECEDOR, FORNECEDOR_2] } } })) !== 0) {
    falhas.push("o portao deixou fornecedor de teste no cadastro");
  }

  // A limpeza roda tambem quando o portao FALHA, e nao so quando ele morre:
  // falha e a corrida com mais chance de ter deixado pedido de teste na lista
  // da casa.
  if (falhas.length) {
    await limpar().catch(() => {});
    console.error(`compras: ${falhas.length} falha(s)`);
    for (const f of falhas) console.error(`  - ${f}`);
    process.exit(1);
  }
  console.log(
    `compras: a folha e o visor tiram os ${CAMPOS.length} campos do pedido da mesma lista, com rotulo em toda unidade e nenhuma celula em branco; o artigo e tecido ou aviamento — tipo fora dos dois recusado, aviamento gravado sem fio nem gramatura e lido do banco com a quantidade em peca, e a busca do cadastro achando nome acentuado, codigo e os dois telefones, com o codigo indo e voltando do banco, aparecendo na frente do nome no pedido, e o fornecedor nascido de um pedido entrando sem ele; a planilha do Excel e lida em ponto e virgula ou virgula, com aspas, acento de windows-1252, cabecalho exigido, linha sem nome contada e teto de ${MAXIMO_LINHAS_CSV}, e gravada sem duplicar quem ja estava no cadastro nem aceitar nome repetido no arquivo; o numero do pedido e unico e se edita, proposto como o maior mais um, com o repetido recusado em frase e sem deixar o fornecedor da gravacao recusada no cadastro; o fornecedor nasce do pedido e a caixa nao o duplica, e quem responde por pedido nao se apaga; o schema recusa ${recusadas} entradas invalidas (sem artigo, sem fornecedor, sem cor, acima do teto de ${MAXIMO_CORES}, frete fora de CIF/FOB e tres amostras fora do cofre), virgula lida como decimal e nao como milhar, o frete somando so no FOB e o total nulo sem preco, a chegada contada por cor, a coluna de data da lista chamada como o campo na folha, e o pedido indo e voltando do banco com as cores em ordem, a edicao trocando as cores inteiras e o apagar levando-as junto — conferido contra o banco, sem residuo.`,
  );
  process.exit(0);
}

main().catch(async (erro) => {
  await limpar().catch(() => {});
  for (const f of falhas) console.error(`  - ${f}`);
  console.error("compras: erro inesperado", erro);
  process.exit(1);
});
