// Estoque de tecidos (P12). O risco aqui e saldo divergente (como o bug entre
// Saldo Balanco e SALDO na planilha), baixa acima do saldo e perda de rastreio
// no desmembramento de rolos ("CPF-R").
import { prisma } from "@/lib/db";
import {
  BaixaRoloSchema,
  CODIGOS_AVARIA,
  DesmembrarRoloSchema,
  EntradaRolosLoteSchema,
  RevisaoRoloSchema,
  diferencaMetragem,
  ehCodigoAvaria,
  ehDisponibilidade,
  ehLocalizacao,
  ehQualidade,
  estadoDoBalanco,
  metragemBase,
  proximoCpfFilho,
  saldoDoRolo,
  sugerirRolosDaConferencia,
  totalBaixas,
  valorDaCompra,
  valorDoSaldo,
} from "@/lib/rolos";
import {
  acharRolo,
  aplicarAjusteBalanco,
  atualizarStatusRolo,
  criarRolosEmLote,
  desmembrarRolo,
  excluirRolo,
  registrarBaixa,
  registrarContagemBalanco,
  revisarRolo,
} from "@/lib/rolos-db";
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

// ---------------------------------------------------------------------------
// 2. Integracao com PostgreSQL (cria e limpa ao final)
// ---------------------------------------------------------------------------
async function provarBanco() {
  const cpfBase = 980_001;
  try {
    // 2.1 Entrada em lote com 2 rolos
    const lote = await criarRolosEmLote({
      primeiroCpf: cpfBase,
      fornecedorNome: "FORNECEDOR CHECK ESTOQUE",
      notaFiscal: "999123",
      artigo: "ALFAIATARIA",
      descricao: "TESTE CHECK P12",
      composicao: "97% POLIESTER 3% ELASTANO",
      precoUnitario: 25.5,
      rolos: [
        { metragemFornecedorM: 50, larguraPadraoM: 1.5, corFornecedor: "PRETO", endereco: "G33" },
        { metragemFornecedorM: 40, larguraPadraoM: 1.5, corFornecedor: "WINE", endereco: "G34" },
      ],
    });
    afirmar(lote.ok, `criarRolosEmLote falhou: ${!lote.ok ? lote.erros.join(", ") : ""}`);
    if (!lote.ok) return;
    criados.push(...lote.ids);
    afirmar(lote.cpfs[0] === "980001" && lote.cpfs[1] === "980002", `CPFs inesperados: ${lote.cpfs.join(",")}`);

    const [rolo1Id, rolo2Id] = lote.ids;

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

provarBanco().then(() => {
  if (falhas.length > 0) {
    console.error("Falhas em scripts/checks/estoque.ts:");
    for (const f of falhas) console.error(" -", f);
    process.exit(1);
  }
  console.log("estoque (regras puras + Postgres): OK");
});
