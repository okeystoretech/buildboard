// Estoque de tecidos (P12). O risco aqui e saldo divergente (como o bug entre
// Saldo Balanco e SALDO na planilha), baixa acima do saldo e perda de rastreio
// no desmembramento de rolos ("CPF-R").
import {
  AtualizarRomaneioEnderecoSchema,
  BaixaRoloSchema,
  CODIGOS_AVARIA,
  DadosRoloSchema,
  DesmembrarRoloSchema,
  EntradaRolosLoteSchema,
  MoverSetorRoloSchema,
  RevisaoRoloSchema,
  SETORES_PADRAO_ESTOQUE,
  SetorEstoqueSchema,
  diferencaMetragem,
  ehCodigoAvaria,
  ehDisponibilidade,
  ehLocalizacao,
  ehQualidade,
  estadoDoBalanco,
  extrairCpfDoQr,
  gerarRolosDaCompra,
  metragemBase,
  proximoCpfFilho,
  saldoDoRolo,
  sugerirRolosDaConferencia,
  totalBaixas,
  valorDaCompra,
  valorDoSaldo,
} from "@/lib/rolos";
import jsQR from "jsqr";
import { codigoQrDoRolo, gerarMatrizQr, gerarPathQr } from "@/lib/qrcode";
import { filtrarRolos } from "@/lib/busca";

const falhas: string[] = [];
const criados: string[] = [];

function afirmar(condicao: boolean, mensagem: string) {
  if (!condicao) falhas.push(mensagem);
}

// ---------------------------------------------------------------------------
// 1. Regras puras (sem banco)
// ---------------------------------------------------------------------------
const roloBase = {
  metragemFornecedorM: 50,
  metragemRevisaoM: 48.5,
  precoUnitario: 20,
  movimentacoes: [{ quantidadeM: 10 }, { quantidadeM: 5.5 }, { quantidadeM: 3 }],
};

afirmar(metragemBase(roloBase) === 48.5, "metragemBase deve priorizar metragemRevisaoM");
afirmar(
  metragemBase({ metragemFornecedorM: 50, metragemRevisaoM: null }) === 50,
  "metragemBase deve usar metragemFornecedorM quando nao revisado",
);
afirmar(totalBaixas(roloBase.movimentacoes) === 18.5, "totalBaixas deve somar todas as movimentacoes");
afirmar(saldoDoRolo(roloBase) === 30, `saldoDoRolo esperado 30, obteve ${saldoDoRolo(roloBase)}`);
afirmar(diferencaMetragem(roloBase) === 1.5, "diferencaMetragem deve ser fornecedor - revisao");
afirmar(
  diferencaMetragem({ metragemFornecedorM: 50, metragemRevisaoM: null }) === null,
  "diferencaMetragem deve ser null sem revisao",
);
afirmar(valorDoSaldo(roloBase) === 600, "valorDoSaldo deve multiplicar saldo * precoUnitario");
afirmar(valorDaCompra(roloBase) === 970, "valorDaCompra deve multiplicar metragemBase * precoUnitario");

const oitoBaixas = Array.from({ length: 8 }, () => ({ quantidadeM: 5 }));
afirmar(
  saldoDoRolo({ metragemFornecedorM: 40, metragemRevisaoM: 40, movimentacoes: oitoBaixas }) === 0,
  "saldoDoRolo deve suportar mais de 7 baixas e zerar em 0 numerico",
);

afirmar(proximoCpfFilho(6851, ["6851"]) === "6851-R", "primeiro filho deve ser 6851-R");
afirmar(proximoCpfFilho(6851, ["6851", "6851-R"]) === "6851-R2", "segundo filho deve ser 6851-R2");
afirmar(proximoCpfFilho(6851, ["6851", "6851-R", "6851-R2"]) === "6851-R3", "terceiro filho deve ser 6851-R3");

afirmar(estadoDoBalanco(30, null, null) === "pendente", "sem contagem deve ser pendente");
afirmar(estadoDoBalanco(30, 30, null) === "aguardando_2a", "so 1a contagem deve ser aguardando_2a");
afirmar(estadoDoBalanco(30, 30, 29) === "verificar", "1a != 2a deve ser verificar");
afirmar(estadoDoBalanco(30, 30, 30) === "ok", "1a == 2a == saldo deve ser ok");
afirmar(estadoDoBalanco(30, 28.5, 28.5) === "ajustar", "1a == 2a != saldo deve ser ajustar");

afirmar(CODIGOS_AVARIA.length === 6, "devem existir os 6 codigos de avaria da P12");
afirmar(ehCodigoAvaria("01") && !ehCodigoAvaria("99"), "ehCodigoAvaria deve validar 01..06");
afirmar(ehDisponibilidade("penhorado_completo") && !ehDisponibilidade("invalido"), "ehDisponibilidade");
afirmar(ehQualidade("aprovado_restricao") && !ehQualidade("invalido"), "ehQualidade");
afirmar(ehLocalizacao("almoxarifado") && !ehLocalizacao("invalido"), "ehLocalizacao");

afirmar(!EntradaRolosLoteSchema.safeParse({ artigo: "ALFAIATARIA", rolos: [] }).success, "lote vazio deve falhar");
const loteComColecao = EntradaRolosLoteSchema.safeParse({
  artigo: "ALFAIATARIA",
  colecao: "VERÃO 2027",
  rolos: [{ metragemFornecedorM: 50 }],
});
afirmar(
  loteComColecao.success && loteComColecao.data.colecao === "VERÃO 2027",
  "EntradaRolosLoteSchema deve aceitar e preservar colecao",
);
const loteSemColecao = EntradaRolosLoteSchema.safeParse({
  artigo: "ALFAIATARIA",
  rolos: [{ metragemFornecedorM: 50 }],
});
afirmar(
  loteSemColecao.success && loteSemColecao.data.colecao === "",
  "EntradaRolosLoteSchema deve padronizar colecao vazia",
);
afirmar(!BaixaRoloSchema.safeParse({ tipo: "producao", quantidadeM: -5 }).success, "baixa producao negativa deve falhar");
afirmar(BaixaRoloSchema.safeParse({ tipo: "ajuste", quantidadeM: -5 }).success, "ajuste negativo deve passar");
afirmar(
  RevisaoRoloSchema.safeParse({ metragemRevisaoM: 49.2, qualidade: "aprovado", codigoAvaria: "06" }).success,
  "revisao valida deve passar",
);
afirmar(DesmembrarRoloSchema.safeParse({ quantidadeM: 10 }).success, "desmembramento valido deve passar");

const listaBusca = [
  {
    cpf: "6846",
    notaFiscal: "218172",
    fornecedorNome: "MEGA RAITEX TECIDOS",
    artigo: "ALFAIATARIA",
    descricao: "LONDON LOV",
    corFornecedor: "BORDÔ",
    corAlpha: "WINE",
    lote: "1",
    endereco: "G33",
  },
];
afirmar(filtrarRolos(listaBusca, "bordo").length === 1, "filtrarRolos deve ignorar acento em cor");
afirmar(filtrarRolos(listaBusca, "218172").length === 1, "filtrarRolos deve achar por NF");
afirmar(filtrarRolos(listaBusca, "g33").length === 1, "filtrarRolos deve achar por endereco");
afirmar(filtrarRolos(listaBusca, "inexistente").length === 0, "filtrarRolos sem falso positivo");

// Sugestao automatica de rolos a partir da conferencia de pedido
const sugestaoConferencia = sugerirRolosDaConferencia({
  rolosRecebidos: 3,
  metrosRecebidos: 151,
  cores: [
    { corFornecedor: "BORDÔ", corAlpha: "WINE", quantidade: 103 },
    { corFornecedor: "PRETO", corAlpha: "PRETO", quantidade: 48 },
  ],
});
afirmar(sugestaoConferencia.length === 3, `sugerirRolosDaConferencia esperado 3 rolos, obteve ${sugestaoConferencia.length}`);
const somaSugestao =
  Math.round(sugestaoConferencia.reduce((acc, r) => acc + (r.metragemFornecedorM ?? 0), 0) * 100) / 100;
afirmar(somaSugestao === 151, `soma sugerida deve fechar 151 m, obteve ${somaSugestao}`);
afirmar(
  sugestaoConferencia.filter((r) => r.corAlpha === "WINE").length === 2 &&
    sugestaoConferencia.filter((r) => r.corAlpha === "PRETO").length === 1,
  "cores sugeridas devem seguir proporcao da conferencia (2 WINE, 1 PRETO)",
);

const sugestaoSemQtdRolos = sugerirRolosDaConferencia({
  rolosRecebidos: null,
  metrosRecebidos: null,
  cores: [
    { corFornecedor: "AZUL", corAlpha: "NAVY", quantidade: 60 },
    { corFornecedor: "OFF WHITE", corAlpha: "OFF", quantidade: 40 },
  ],
});
afirmar(
  sugestaoSemQtdRolos.length === 2 &&
    sugestaoSemQtdRolos[0].metragemFornecedorM === 60 &&
    sugestaoSemQtdRolos[1].metragemFornecedorM === 40,
  "sem rolosRecebidos deve criar 1 rolo por cor com a quantidade da cor",
);

// Setores padrao e schemas de setor/romaneio/movimentacao
afirmar(
  SETORES_PADRAO_ESTOQUE.length === 2 &&
    SETORES_PADRAO_ESTOQUE[0].estoquePrincipal === true &&
    SETORES_PADRAO_ESTOQUE[0].rotulo === "Almoxarifado",
  "SETORES_PADRAO_ESTOQUE deve ter 2 setores com o Almoxarifado como principal em posicao 0",
);
// Edicao dos dados do rolo no visor: mesmos limites da entrada.
const dadosRolo = {
  artigo: "Viscose",
  dataEntrada: "2026-12-21T12:00:00Z",
  precoUnitario: 12.5,
  larguraPadraoM: 1.5,
};
const dadosOk = DadosRoloSchema.safeParse(dadosRolo);
afirmar(
  dadosOk.success && dadosOk.data.dataEntrada instanceof Date && dadosOk.data.lote === "",
  "DadosRoloSchema deve aceitar o minimo (artigo + data) e completar os textos com vazio",
);
afirmar(!DadosRoloSchema.safeParse({ ...dadosRolo, artigo: " " }).success, "DadosRoloSchema deve recusar artigo vazio");
afirmar(
  !DadosRoloSchema.safeParse({ ...dadosRolo, precoUnitario: Number.NaN }).success,
  "DadosRoloSchema deve recusar preco que nao e numero, em vez de apagar o preco",
);
// Peso: opcional, maior que zero e dentro do Decimal(8,3) do banco.
afirmar(dadosOk.success && dadosOk.data.pesoKg === null, "peso ausente deve virar null (ninguem pesou), e nao zero");
afirmar(DadosRoloSchema.safeParse({ ...dadosRolo, pesoKg: 18.45 }).success, "DadosRoloSchema deve aceitar peso valido");
for (const pesoKg of [0, -1, 10_000, Number.NaN]) {
  afirmar(!DadosRoloSchema.safeParse({ ...dadosRolo, pesoKg }).success, `DadosRoloSchema deve recusar peso ${pesoKg}`);
}
const setorValido = SetorEstoqueSchema.safeParse({ rotulo: "Corte" });
afirmar(
  setorValido.success && setorValido.data.cor === "azul",
  "SetorEstoqueSchema deve aceitar rotulo valido com cor padrao azul",
);
afirmar(!SetorEstoqueSchema.safeParse({ rotulo: "   " }).success, "SetorEstoqueSchema deve recusar rotulo vazio");
afirmar(
  AtualizarRomaneioEnderecoSchema.safeParse({ romaneio: "ROM-123", endereco: "A12" }).success,
  "AtualizarRomaneioEnderecoSchema deve aceitar romaneio e endereco validos",
);
afirmar(
  !AtualizarRomaneioEnderecoSchema.safeParse({ romaneio: "x".repeat(81) }).success,
  "AtualizarRomaneioEnderecoSchema deve recusar romaneio acima de 80 chars",
);
afirmar(
  MoverSetorRoloSchema.safeParse({ setorId: "setor-1", endereco: "B04", metragemAtualM: 25.5 }).success,
  "MoverSetorRoloSchema deve aceitar dados validos com metragemAtualM positiva",
);
afirmar(
  MoverSetorRoloSchema.safeParse({ setorId: "setor-1", metragemAtualM: 0 }).success,
  "MoverSetorRoloSchema deve aceitar metragemAtualM igual a 0",
);
afirmar(
  !MoverSetorRoloSchema.safeParse({ setorId: "setor-1", metragemAtualM: -0.5 }).success,
  "MoverSetorRoloSchema deve recusar metragemAtualM negativa",
);
afirmar(
  !MoverSetorRoloSchema.safeParse({ setorId: "setor-1", metragemAtualM: 100_001 }).success,
  "MoverSetorRoloSchema deve recusar metragemAtualM acima do limite",
);
afirmar(
  !MoverSetorRoloSchema.safeParse({ setorId: "   " }).success,
  "MoverSetorRoloSchema deve recusar setorId vazio",
);

// extrairCpfDoQr
afirmar(extrairCpfDoQr("BB-ROLO:6851") === "6851", "extrairCpfDoQr deve ler BB-ROLO:6851");
afirmar(extrairCpfDoQr("BB-ROLO:6851-R") === "6851-R", "extrairCpfDoQr deve ler BB-ROLO:6851-R");
afirmar(extrairCpfDoQr("bb-rolo:6851-r2") === "6851-R2", "extrairCpfDoQr deve normalizar caixa alta");
afirmar(
  extrairCpfDoQr("https://buildboard.local/estoque-tecidos?qr=6851") === "6851",
  "extrairCpfDoQr deve extrair ?qr=6851 de URL",
);
afirmar(
  extrairCpfDoQr("https://buildboard.local/estoque-tecidos?aba=kanban&qr=6851-R") === "6851-R",
  "extrairCpfDoQr deve extrair &qr=6851-R de URL",
);
afirmar(extrairCpfDoQr("6851") === "6851", "extrairCpfDoQr deve aceitar CPF numerico direto");
afirmar(extrairCpfDoQr(" 6851-r ") === "6851-R", "extrairCpfDoQr deve aceitar CPF filho direto");
afirmar(extrairCpfDoQr("") === null, "extrairCpfDoQr deve retornar null para vazio");
afirmar(extrairCpfDoQr("BB-ROLO:") === null, "extrairCpfDoQr deve retornar null para prefixo sem numero");
afirmar(extrairCpfDoQr("texto-invalido") === null, "extrairCpfDoQr deve retornar null para texto invalido");
afirmar(
  extrairCpfDoQr("https://buildboard.local/estoque-tecidos?outro=6851") === null,
  "extrairCpfDoQr deve retornar null para URL sem parametro qr",
);

// gerarRolosDaCompra (Pontos 4, 6, 7, 8 e 9)
const dataChegada = new Date("2026-12-20T12:00:00Z");
const compraBase = {
  id: "compra-1",
  fornecedorId: "forn-1",
  chegadaEm: dataChegada,
  notaFiscal: "NF-5544",
  notaFiscalUrl: "/croqui/nota.pdf",
  valor: 32.5,
  artigo: "LINHO MISTO",
  descricao: "LINHO PREMIUM",
  colecao: "INVERNO 2027",
  codigoSistema: "ALPHA-99",
  composicoes: ["70% VISCOSE", "30% LINHO"],
};

// 1 cor -> reuso completo de campos, endereco e romaneio vazios
const gerados1Cor = gerarRolosDaCompra(
  {
    ...compraBase,
    metrosRecebidos: 55,
    rolosRecebidos: 1,
    cores: [{ corFornecedor: "CRU", corAlpha: "NATURAL", quantidade: 55, chegou: true, reprovadaEm: null }],
  },
  7001,
);
afirmar(gerados1Cor.length === 1, "gerarRolosDaCompra com 1 cor deve gerar 1 rolo");
afirmar(
  gerados1Cor[0].cpf === "7001" &&
    gerados1Cor[0].numeroBase === 7001 &&
    gerados1Cor[0].notaFiscal === "NF-5544" &&
    gerados1Cor[0].notaFiscalUrl === "/croqui/nota.pdf" &&
    gerados1Cor[0].fornecedorId === "forn-1" &&
    gerados1Cor[0].precoUnitario === 32.5 &&
    gerados1Cor[0].artigo === "LINHO MISTO" &&
    gerados1Cor[0].colecao === "INVERNO 2027" &&
    gerados1Cor[0].codigoTecidoAlpha === "ALPHA-99" &&
    gerados1Cor[0].composicao === "70% VISCOSE / 30% LINHO" &&
    gerados1Cor[0].endereco === "" &&
    gerados1Cor[0].romaneio === "" &&
    gerados1Cor[0].disponibilidade === "disponivel" &&
    gerados1Cor[0].dataEntrada === dataChegada,
  "gerarRolosDaCompra deve reutilizar campos da Compra e iniciar endereco/romaneio vazios",
);

// 3 cores e 6 rolos recebidos -> 2 por cor, 6 CPFs sequenciais distintos
const gerados6Rolos = gerarRolosDaCompra(
  {
    ...compraBase,
    metrosRecebidos: 300,
    rolosRecebidos: 6,
    cores: [
      { corFornecedor: "PRETO", corAlpha: "BLK", quantidade: 100, chegou: true, reprovadaEm: null },
      { corFornecedor: "BRANCO", corAlpha: "WHT", quantidade: 100, chegou: true, reprovadaEm: null },
      { corFornecedor: "MARINHO", corAlpha: "NVY", quantidade: 100, chegou: true, reprovadaEm: null },
    ],
  },
  7100,
);
afirmar(gerados6Rolos.length === 6, `esperado 6 rolos, obteve ${gerados6Rolos.length}`);
afirmar(
  gerados6Rolos.map((r) => r.cpf).join(",") === "7100,7101,7102,7103,7104,7105",
  "CPFs devem ser sequenciais e distintos para cada rolo",
);
afirmar(
  gerados6Rolos.filter((r) => r.corFornecedor === "PRETO").length === 2 &&
    gerados6Rolos.filter((r) => r.corFornecedor === "BRANCO").length === 2 &&
    gerados6Rolos.filter((r) => r.corFornecedor === "MARINHO").length === 2,
  "6 rolos para 3 cores iguais devem distribuir 2 por cor",
);

// Ponto 8: rolosRecebidos nulo ou menor que N cores -> NUNCA colapsa em 1 CPF
const geradosRolosNulo = gerarRolosDaCompra(
  {
    ...compraBase,
    metrosRecebidos: 120,
    rolosRecebidos: null,
    cores: [
      { corFornecedor: "VERDE", corAlpha: "GRN", quantidade: 70, chegou: false, reprovadaEm: null },
      { corFornecedor: "AREIA", corAlpha: "SND", quantidade: 50, chegou: false, reprovadaEm: null },
    ],
  },
  7200,
);
afirmar(
  geradosRolosNulo.length === 2 &&
    geradosRolosNulo[0].cpf === "7200" &&
    geradosRolosNulo[1].cpf === "7201",
  "rolosRecebidos nulo com 2 cores deve gerar 2 rolos com CPFs distintos",
);

const geradosRolosMenorQueCores = gerarRolosDaCompra(
  {
    ...compraBase,
    metrosRecebidos: 90,
    rolosRecebidos: 1,
    cores: [
      { corFornecedor: "ROSA", corAlpha: "PNK", quantidade: 45, chegou: true, reprovadaEm: null },
      { corFornecedor: "LILAS", corAlpha: "LIL", quantidade: 45, chegou: true, reprovadaEm: null },
    ],
  },
  7250,
);
afirmar(
  geradosRolosMenorQueCores.length === 2 &&
    geradosRolosMenorQueCores[0].cpf === "7250" &&
    geradosRolosMenorQueCores[1].cpf === "7251",
  "rolosRecebidos menor que numero de cores deve gerar pelo menos 1 CPF por cor",
);

// Cores reprovadas ignoradas e cores com chegou=true priorizadas
const geradosFiltrados = gerarRolosDaCompra(
  {
    ...compraBase,
    metrosRecebidos: 50,
    rolosRecebidos: null,
    cores: [
      { corFornecedor: "REPROVADA", corAlpha: "REP", quantidade: 50, chegou: true, reprovadaEm: new Date() },
      { corFornecedor: "CHEGOU", corAlpha: "OK", quantidade: 50, chegou: true, reprovadaEm: null },
      { corFornecedor: "PENDENTE", corAlpha: "PEN", quantidade: 50, chegou: false, reprovadaEm: null },
    ],
  },
  7300,
);
afirmar(
  geradosFiltrados.length === 1 && geradosFiltrados[0].corFornecedor === "CHEGOU",
  "deve ignorar cores reprovadas e priorizar cores com chegou=true",
);

// Contada por cor: um rolo por cor de pe com os metros DELA. O total do
// pedido (320) ainda tem os 100 m da Cru reprovada; nao pode ir parar na Areia.
const geradosPorCor = gerarRolosDaCompra(
  {
    ...compraBase,
    metrosRecebidos: 320,
    rolosRecebidos: null,
    cores: [
      { corFornecedor: "CRU", corAlpha: "", quantidade: 100, chegou: true, reprovadaEm: new Date(), quantidadeRecebida: 100 },
      { corFornecedor: "AREIA", corAlpha: "", quantidade: 140, chegou: true, reprovadaEm: null, quantidadeRecebida: 120 },
      { corFornecedor: "BEGE", corAlpha: "", quantidade: 80, chegou: true, reprovadaEm: null, quantidadeRecebida: 0 },
    ],
  },
  7350,
);
afirmar(
  geradosPorCor.length === 1 && geradosPorCor[0].corFornecedor === "AREIA" && geradosPorCor[0].metragemFornecedorM === 120,
  "contada por cor, cada cor de pe vira um rolo com a sua metragem, sem a reprovada e sem rolo vazio",
);

// Sem cores cadastradas -> gera Math.max(1, rolosRecebidos ?? 1)
const geradosSemCores = gerarRolosDaCompra(
  {
    ...compraBase,
    metrosRecebidos: 150,
    rolosRecebidos: 3,
    cores: [],
  },
  7400,
);
afirmar(
  geradosSemCores.length === 3 && geradosSemCores.map((r) => r.cpf).join(",") === "7400,7401,7402",
  "sem cores cadastradas deve gerar rolosRecebidos rolos com CPFs sequenciais",
);

// ---------------------------------------------------------------------------
// 2. Integracao com PostgreSQL (cria e limpa ao final)
// ---------------------------------------------------------------------------
// 1.11 Gerador de QR Code offline + round-trip com jsQR (Ponto 10 / iPhone)
const matrizQr = gerarMatrizQr(codigoQrDoRolo("6851"));
afirmar(matrizQr.length === 21, "QR Code de BB-ROLO:6851 deve gerar matriz versao 1 (21x21)");
afirmar(
  matrizQr[0][0] === true && matrizQr[0][6] === true && matrizQr[6][0] === true && matrizQr[0][14] === true && matrizQr[14][0] === true,
  "QR Code deve conter finder patterns nos 3 cantos",
);
afirmar(gerarPathQr(matrizQr).startsWith("M"), "gerarPathQr deve gerar path SVG valido");

for (const cpfTeste of ["6851", "6852", "6851-R", "10042-R2"]) {
  const m = gerarMatrizQr(codigoQrDoRolo(cpfTeste));
  const quiet = 4;
  const escala = 4;
  const dim = (m.length + quiet * 2) * escala;
  const rgba = new Uint8ClampedArray(dim * dim * 4);
  for (let y = 0; y < dim; y += 1) {
    for (let x = 0; x < dim; x += 1) {
      const mx = Math.floor(x / escala) - quiet;
      const my = Math.floor(y / escala) - quiet;
      const escuro = mx >= 0 && my >= 0 && mx < m.length && my < m.length && m[my][mx];
      const v = escuro ? 0 : 255;
      const i = (y * dim + x) * 4;
      rgba[i] = v;
      rgba[i + 1] = v;
      rgba[i + 2] = v;
      rgba[i + 3] = 255;
    }
  }
  const decodificado = jsQR(rgba, dim, dim, { inversionAttempts: "dontInvert" });
  afirmar(
    decodificado !== null && extrairCpfDoQr(decodificado.data) === cpfTeste,
    `round-trip QR -> jsQR -> extrairCpfDoQr falhou para CPF ${cpfTeste}`,
  );
}

async function provarBanco() {
  const { prisma } = await import("@/lib/db");
  const {
    acharRolo,
    aplicarAjusteBalanco,
    atualizarStatusRolo,
    criarRolosEmLote,
    desmembrarRolo,
    excluirRolo,
    listarSetoresEstoque,
    moverRoloDeSetor,
    registrarBaixa,
    registrarContagemBalanco,
    revisarRolo,
  } = await import("@/lib/rolos-db");
  const cpfBase = 980_001;
  try {
    // 2.1 Entrada em lote com 2 rolos
    const lote = await criarRolosEmLote({
      primeiroCpf: cpfBase,
      fornecedorNome: "FORNECEDOR CHECK ESTOQUE",
      notaFiscal: "999123",
      artigo: "ALFAIATARIA",
      descricao: "TESTE CHECK P12",
      colecao: "VERÃO 2027",
      composicao: "97% POLIESTER 3% ELASTANO",
      precoUnitario: 25.5,
      rolos: [
        { metragemFornecedorM: 50, larguraPadraoM: 1.5, pesoKg: 18.45, corFornecedor: "PRETO", endereco: "G33" },
        { metragemFornecedorM: 40, larguraPadraoM: 1.5, corFornecedor: "WINE", endereco: "G34" },
      ],
    });
    afirmar(lote.ok, `criarRolosEmLote falhou: ${!lote.ok ? lote.erros.join(", ") : ""}`);
    if (!lote.ok) return;
    criados.push(...lote.ids);
    afirmar(lote.cpfs[0] === "980001" && lote.cpfs[1] === "980002", `CPFs inesperados: ${lote.cpfs.join(",")}`);

    const [rolo1Id, rolo2Id] = lote.ids;
    const pesados = [await acharRolo(rolo1Id), await acharRolo(rolo2Id)];
    afirmar(pesados[0]?.pesoKg === 18.45, `peso gravado na entrada devia voltar 18.45, voltou ${pesados[0]?.pesoKg}`);
    afirmar(pesados[1]?.pesoKg === null, "rolo sem peso na entrada devia voltar null");

    // 2.2 Revisao de qualidade
    const rev = await revisarRolo(rolo1Id, {
      metragemRevisaoM: 48,
      larguraRevisaoM: 1.48,
      qualidade: "aprovado",
      codigoAvaria: "06",
      revisor: "DAVI",
    });
    afirmar(rev.ok, "revisarRolo deve funcionar");

    const rolo1PosRev = await acharRolo(rolo1Id);
    afirmar(rolo1PosRev !== null && saldoDoRolo(rolo1PosRev) === 48, "saldo apos revisao deve usar metragemRevisaoM (48)");
    afirmar(rolo1PosRev !== null && diferencaMetragem(rolo1PosRev) === 2, "diferenca deve ser 50 - 48 = 2");

    // 2.3 Desmembramento (gera 980001-R e 980001-R2)
    const desm1 = await desmembrarRolo(rolo1Id, {
      quantidadeM: 8,
      qualidade: "aprovado_restricao",
      observacao: "Trecho com fio puxado",
    });
    afirmar(desm1.ok, `desmembrarRolo 1 falhou: ${!desm1.ok ? desm1.erros.join(", ") : ""}`);
    if (desm1.ok) {
      criados.push(desm1.id);
      const filho1 = await acharRolo(desm1.id);
      afirmar(filho1?.cpf === "980001-R", `CPF filho 1 esperado 980001-R, obteve ${filho1?.cpf}`);
      afirmar(filho1?.roloPaiId === rolo1Id, "filho deve apontar para roloPaiId");
      afirmar(filho1?.colecao === "VERÃO 2027", `filho deve herdar colecao VERÃO 2027, obteve ${filho1?.colecao}`);
      afirmar(filho1?.pesoKg === null, "o pedaco desmembrado nao herda o peso do pai: ninguem o pesou");
    }

    const desm2 = await desmembrarRolo(rolo1Id, { quantidadeM: 5, qualidade: "aprovado_restricao" });
    afirmar(desm2.ok, "desmembrarRolo 2 deve funcionar");
    if (desm2.ok) {
      criados.push(desm2.id);
      const filho2 = await acharRolo(desm2.id);
      afirmar(filho2?.cpf === "980001-R2", `CPF filho 2 esperado 980001-R2, obteve ${filho2?.cpf}`);
    }

    // Saldo restante do rolo1: 48 - 8 - 5 = 35
    // 2.4 Baixa acima do saldo deve falhar
    const baixaExcedente = await registrarBaixa(rolo1Id, { tipo: "producao", quantidadeM: 40 });
    afirmar(!baixaExcedente.ok, "baixa acima do saldo disponivel deve ser recusada");

    // 2.5 8 baixas no mesmo rolo (prova fim do limite de 7 da P12) ate zerar
    for (let i = 0; i < 7; i += 1) {
      const b = await registrarBaixa(rolo1Id, {
        tipo: i < 5 ? "producao" : "piloto",
        quantidadeM: 4,
        referenciaOc: `OC-TESTE-${i + 1}`,
      });
      afirmar(b.ok, `baixa ${i + 1} deve funcionar`);
    }
    const b8 = await registrarBaixa(rolo1Id, { tipo: "producao", quantidadeM: 7, referenciaOc: "OC-TESTE-8" });
    afirmar(b8.ok, "8a baixa que zera o rolo deve funcionar");

    const rolo1Zerado = await acharRolo(rolo1Id);
    afirmar(rolo1Zerado !== null && saldoDoRolo(rolo1Zerado) === 0, "saldo apos 8 baixas deve ser 0");
    afirmar(
      rolo1Zerado?.disponibilidade === "finalizado" && rolo1Zerado?.localizacao === "finalizado",
      "rolo zerado deve transicionar automaticamente para finalizado",
    );

    // 2.5b Revisao nao pode derrubar a metragem base abaixo do que ja saiu:
    // isso deixaria o rolo com saldo negativo.
    const revAbaixo = await revisarRolo(rolo1Id, { metragemRevisaoM: 20, qualidade: "aprovado" });
    afirmar(!revAbaixo.ok, "revisao abaixo do total ja baixado deve ser recusada");
    const rolo1PosRevAbaixo = await acharRolo(rolo1Id);
    afirmar(
      rolo1PosRevAbaixo !== null && saldoDoRolo(rolo1PosRevAbaixo) === 0,
      "saldo deve continuar 0 depois da revisao recusada",
    );

    // 2.6 Exclusao fisica de rolo com movimentacoes deve ser recusada
    const exclBloqueada = await excluirRolo(rolo1Id);
    afirmar(!exclBloqueada.ok, "rolo com movimentacoes nao deve permitir exclusao fisica");

    // 2.7 Status manual + Balanco (contagem dupla + ajuste) no rolo 2 (saldo 40)
    const st = await atualizarStatusRolo(rolo2Id, {
      disponibilidade: "penhorado_sobra",
      localizacao: "penhora_almoxarifado",
      endereco: "H10",
    });
    afirmar(st.ok, "atualizarStatusRolo deve funcionar");

    const ano = new Date().getFullYear();
    const cont = await registrarContagemBalanco(rolo2Id, {
      referenciaAno: ano,
      contagem1M: 38.5,
      responsavel1: "ANA",
      contagem2M: 38.5,
      responsavel2: "DAVI",
    });
    afirmar(cont.ok, "registrarContagemBalanco deve funcionar");

    const ajuste = await aplicarAjusteBalanco(rolo2Id, ano);
    afirmar(ajuste.ok, `aplicarAjusteBalanco falhou: ${!ajuste.ok ? ajuste.erros.join(", ") : ""}`);

    const rolo2Ajustado = await acharRolo(rolo2Id);
    afirmar(rolo2Ajustado !== null && saldoDoRolo(rolo2Ajustado) === 38.5, "saldo apos ajuste de balanco deve ser 38.5");

    // 2.8 Validacoes de fronteira e saldo em ajuste/exclusao
    const ajusteAnoInvalido = await aplicarAjusteBalanco(rolo2Id, Number.NaN);
    afirmar(!ajusteAnoInvalido.ok, "aplicarAjusteBalanco deve recusar referenciaAno invalido");

    const ajusteExcedente = await registrarBaixa(rolo2Id, { tipo: "ajuste", quantidadeM: 100 });
    afirmar(!ajusteExcedente.ok, "ajuste positivo acima do saldo disponivel deve ser recusado");

    const estorno = await registrarBaixa(rolo2Id, { tipo: "ajuste", quantidadeM: -1.5, observacao: "Estorno teste" });
    afirmar(estorno.ok, "ajuste negativo (estorno) deve ser aceito");

    // 2.8.1 Mover setor com metragemAtualM (Ponto 10): saldo atual de rolo2Id e 40 (38.5 - (-1.5))
    const setores = await listarSetoresEstoque();
    const setorDestino = setores.find((s) => !s.estoquePrincipal) ?? setores[0];
    afirmar(Boolean(setorDestino), "deve existir ao menos um setor de destino");
    if (setorDestino) {
      const movSetor = await moverRoloDeSetor(rolo2Id, {
        setorId: setorDestino.id,
        endereco: "C12",
        metragemAtualM: 32.25,
      });
      afirmar(movSetor.ok, `moverRoloDeSetor com metragemAtualM falhou: ${!movSetor.ok ? movSetor.erros.join(", ") : ""}`);
      const rolo2Movido = await acharRolo(rolo2Id);
      afirmar(
        rolo2Movido !== null && rolo2Movido.setorId === setorDestino.id && rolo2Movido.endereco === "C12",
        "moverRoloDeSetor deve atualizar setorId e endereco",
      );
      afirmar(
        rolo2Movido !== null && saldoDoRolo(rolo2Movido) === 32.25,
        `saldo apos moverRoloDeSetor com metragemAtualM esperado 32.25, obteve ${rolo2Movido ? saldoDoRolo(rolo2Movido) : "null"}`,
      );
      const movAjuste = rolo2Movido?.movimentacoes.find(
        (m) => m.tipo === "ajuste" && m.observacao.includes(`Atualização de metragem ao mover para ${setorDestino.rotulo}`),
      );
      afirmar(
        Boolean(movAjuste) && movAjuste?.quantidadeM === 7.75,
        `deve gerar MovimentacaoRolo de ajuste com diferenca 7.75, obteve ${movAjuste?.quantidadeM ?? "nenhuma"}`,
      );

      // Metragem igual ao saldo atual nao deve criar movimentacao espuria
      const qtdMovAntes = rolo2Movido?.movimentacoes.length ?? 0;
      const movIgual = await moverRoloDeSetor(rolo2Id, {
        setorId: setorDestino.id,
        metragemAtualM: 32.25,
      });
      afirmar(movIgual.ok, "moverRoloDeSetor com metragem igual ao saldo deve funcionar");
      const rolo2AposIgual = await acharRolo(rolo2Id);
      afirmar(
        (rolo2AposIgual?.movimentacoes.length ?? 0) === qtdMovAntes,
        "metragem igual ao saldo atual nao deve criar MovimentacaoRolo extra",
      );

      // Zerar metragem (metragemAtualM: 0) deve finalizar o rolo automaticamente
      const movZero = await moverRoloDeSetor(rolo2Id, {
        setorId: setorDestino.id,
        metragemAtualM: 0,
      });
      afirmar(movZero.ok, "moverRoloDeSetor zerando metragem deve funcionar");
      const rolo2Zerado = await acharRolo(rolo2Id);
      afirmar(
        rolo2Zerado !== null && saldoDoRolo(rolo2Zerado) === 0 && rolo2Zerado.disponibilidade === "finalizado",
        "zerar metragem em moverRoloDeSetor deve atualizar saldo para 0 e finalizar o rolo",
      );
    }

    // 2.9 Exclusao fisica de rolo sem movimentacoes (caminho feliz)
    const loteAvulso = await criarRolosEmLote({
      primeiroCpf: cpfBase + 50,
      fornecedorNome: "FORNECEDOR CHECK ESTOQUE",
      artigo: "ALFAIATARIA",
      rolos: [{ metragemFornecedorM: 20, corFornecedor: "PRETO" }],
    });
    afirmar(loteAvulso.ok, "criacao de rolo avulso para teste de exclusao deve funcionar");
    if (loteAvulso.ok) {
      criados.push(...loteAvulso.ids);
      const exclOk = await excluirRolo(loteAvulso.ids[0]);
      afirmar(exclOk.ok, "rolo sem movimentacoes deve permitir exclusao fisica");
    }
  } finally {
    if (criados.length > 0) {
      await prisma.roloTecido.deleteMany({ where: { id: { in: criados } } });
    }
    await prisma.fornecedor.deleteMany({ where: { nome: "FORNECEDOR CHECK ESTOQUE" } });
    await prisma.$disconnect();
  }
}

async function main() {
  const comBanco = Boolean(process.env.DATABASE_URL?.trim());
  if (comBanco) {
    await provarBanco();
  }
  if (falhas.length > 0) {
    console.error("Falhas em scripts/checks/rolos.ts:");
    for (const f of falhas) console.error(" -", f);
    process.exit(1);
  }
  console.log(
    comBanco
      ? "rolos (regras puras + Postgres): OK"
      : "rolos (regras puras; Postgres pulado sem DATABASE_URL): OK",
  );
}

void main();
