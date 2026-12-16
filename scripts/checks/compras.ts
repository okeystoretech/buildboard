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
  MAXIMO_CORES,
  chegadaDoPedido,
  ehFrete,
  formatarNumeroCompra,
  quantidadeTotal,
  totalDoPedido,
} from "@/lib/compras";
import { acharCompra, criarCompra, editarCompra, excluirCompra, listarCompras } from "@/lib/compras-db";
import { ler } from "../ler";

const falhas: string[] = [];

// O que este portao criou, para a limpeza saber o que apagar. Por id: "o
// pedido da Dohler" tambem descreve pedido de verdade da casa.
const criados: string[] = [];
const limpar = async () => {
  await prisma.compra.deleteMany({ where: { id: { in: criados } } });
};

const PEDIDO = {
  artigo: "Tricoline (portao)",
  colecao: "",
  fornecedor: "Fornecedor do portao",
  valor: "10",
  composicao: "",
  gramatura: "",
  freteModo: "",
  freteValor: "",
  formaPagamento: "",
  condicoesPagamento: "",
  prazo: "",
  chegadaEm: null,
  pedidoAlpha: "",
  notaFiscal: "",
  cores: [{ corFornecedor: "Off White", corAlpha: "", quantidade: "2", chegou: false, amostraUrl: null, amostraAlt: "" }],
};

// 1. A fronteira. A Server Action e endpoint publico: o que chega nao e o que
// o formulario mandou, e sim o que alguem resolveu mandar.
let recusadas = 0;
const recusa = (nome: string, entrada: unknown) => {
  if (CompraSchema.safeParse(entrada).success) falhas.push(`o schema aceitou ${nome}`);
  else recusadas++;
};

recusa("pedido sem artigo", { ...PEDIDO, artigo: "   " });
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
const chegada = chegadaDoPedido([{ chegou: true }, { chegou: false }]);
if (chegada.chegaram !== 1 || chegada.total !== 2 || chegada.completo) {
  falhas.push("chegadaDoPedido errou a contagem parcial");
}
if (!chegadaDoPedido([{ chegou: true }]).completo) falhas.push("chegadaDoPedido nao reconheceu o pedido inteiro chegado");
// Lista vazia nao e "tudo chegou": o schema recusa pedido sem cor, mas a
// lista le do banco, que pode ser mais velho que o schema.
if (chegadaDoPedido([]).completo) falhas.push("chegadaDoPedido disse completo para pedido sem cor nenhuma");

// 5. A paleta de frete e fechada e escrita por extenso, com ajuda em texto:
// "CIF" e "FOB" nao se explicam sozinhos para quem entrou esta semana.
if (FRETES.length !== 2) falhas.push("a lista de frete deixou de ter exatamente CIF e FOB");
for (const f of FRETES) {
  if (f.ajuda.trim() === "") falhas.push(`o frete ${f.id} nao diz em texto o que ele significa`);
}
if (ehFrete("cif")) falhas.push("ehFrete aceitou caixa diferente: o banco guardaria dois fretes para o mesmo acordo");

// 5.1 O numero escrito. Quatro digitos e prefixo, como o "OP-0053" da ordem:
// e por ele que a casa e o fornecedor falam do mesmo pedido, entao "53" e
// "0053" nao podem ser duas grafias do mesmo numero circulando em e-mail.
if (formatarNumeroCompra(53) !== "PC-0053") {
  falhas.push(`formatarNumeroCompra(53) escreveu "${formatarNumeroCompra(53)}" em vez de "PC-0053"`);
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
if (!lista.includes("confirmando")) {
  falhas.push("a lixeira do pedido apaga no primeiro clique: exclusao sem volta precisa de confirmacao");
}
// window.alert trava a aba inteira ate alguem clicar, e numa lista a recusa
// tem de caber na propria tela.
if (lista.includes("window.alert")) {
  falhas.push("a lista avisa por window.alert: o alerta nativo prende a aba");
}

// Tecido se compra por metro. formatarQuantidade escreve "pcs" e arredonda:
// com ele, 120,5 m aparecia como "121 pcs" e meio metro sumia da tela.
if (lista.includes("formatarQuantidade")) {
  falhas.push("a lista mostra a quantidade em pecas: tecido se compra por metro, e o arredondamento come a fracao");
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

async function main() {
  // 7. Contra o banco: o que entra tem que voltar igual.
  const antes = (await listarCompras()).length;

  const criada = await criarCompra({
    ...PEDIDO,
    valor: "18,90",
    freteModo: "FOB",
    freteValor: "100",
    pedidoAlpha: "AL-9",
    cores: [
      { corFornecedor: "Off White", corAlpha: "Branco Okey", quantidade: "120,5", chegou: false, amostraUrl: null, amostraAlt: "" },
      { corFornecedor: "Preto", corAlpha: "", quantidade: "80", chegou: true, amostraUrl: null, amostraAlt: "" },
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
      if (lida.freteModo !== "FOB") falhas.push("o frete nao voltou do banco");
      if (lida.pedidoAlpha !== "AL-9") falhas.push("o numero do pedido no Alpha nao voltou");
      if (lida.cores.length !== 2) falhas.push(`voltaram ${lida.cores.length} cores, e entraram 2`);
      // A posicao e a ordem da folha: trocada, a amostra 1 passa a descrever
      // a cor 2 e a conferencia na chegada aponta para o rolo errado.
      if (lida.cores[0]?.corFornecedor !== "Off White" || lida.cores[1]?.corFornecedor !== "Preto") {
        falhas.push("as cores voltaram fora da ordem em que foram gravadas");
      }
      if (lida.cores[0]?.quantidade !== 120.5) falhas.push("a fracao da quantidade nao sobreviveu ao banco");
      if (lida.cores[0]?.chegou !== false || lida.cores[1]?.chegou !== true) {
        falhas.push("o 'chegou' de cada cor nao voltou como entrou");
      }
      // (120,5 + 80) de tecido x 18,90, mais 100 de frete FOB
      const total = totalDoPedido(lida);
      if (total === null || Math.abs(total - 3889.45) > 0.001) {
        falhas.push(`o total do pedido lido do banco deu ${String(total)}, e devia dar 3889.45`);
      }
    }

    // Editar troca as cores inteiras: a posicao e o indice na lista, entao
    // tirar uma renumera as outras de qualquer jeito.
    const editada = await editarCompra(criada.id, {
      ...PEDIDO,
      artigo: "Tricoline (portao) II",
      cores: [{ corFornecedor: "Azul", corAlpha: "", quantidade: "5", chegou: true, amostraUrl: null, amostraAlt: "" }],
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
    if ((await editarCompra(criada.id, { ...PEDIDO, cores: [] })).ok) {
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

  // 8. O numero do pedido, contra o banco. E sequencia e nao a menor livre
  // como a OP: numero de pedido ja saiu em e-mail e nota, e reusado faria duas
  // compras diferentes responderem pelo mesmo nome na conversa com o
  // fornecedor.
  const primeira = await criarCompra(PEDIDO);
  const segunda = await criarCompra(PEDIDO);
  if (!primeira.ok || !segunda.ok) {
    falhas.push("criarCompra recusou os pedidos da prova do numero");
  } else {
    criados.push(primeira.id, segunda.id);
    const a = await acharCompra(primeira.id);
    const b = await acharCompra(segunda.id);
    if (!a || !b) {
      falhas.push("os pedidos da prova do numero nao voltaram do banco");
    } else {
      if (a.numero === b.numero) falhas.push(`dois pedidos nasceram com o mesmo numero (${a.numero})`);
      if (b.numero <= a.numero) falhas.push(`o segundo pedido nasceu com numero menor (${b.numero} depois de ${a.numero})`);

      // Editar nao renumera: o numero ja esta no pedido que o fornecedor tem
      // na mao, e trocar o artigo nao faz dele outro pedido.
      const editada = await editarCompra(segunda.id, { ...PEDIDO, artigo: "Outro artigo (portao)" });
      if (!editada.ok) falhas.push(`editarCompra recusou a edicao da prova do numero: ${editada.erros.join("; ")}`);
      const depois = await acharCompra(segunda.id);
      if (depois?.numero !== b.numero) falhas.push(`editar o pedido trocou o numero: ${String(depois?.numero)} em vez de ${b.numero}`);

      // Apagado, o numero NAO volta ao bolo.
      await excluirCompra(segunda.id);
      criados.splice(criados.indexOf(segunda.id), 1);
      const terceira = await criarCompra(PEDIDO);
      if (!terceira.ok) {
        falhas.push("criarCompra recusou o pedido depois da exclusao");
      } else {
        criados.push(terceira.id);
        const c = await acharCompra(terceira.id);
        if (c?.numero === b.numero) falhas.push(`o numero ${b.numero} do pedido apagado foi dado a outro pedido`);
      }
    }
    for (const id of [...criados]) await excluirCompra(id);
    criados.length = 0;
  }

  if ((await listarCompras()).length !== antes) falhas.push("o portao deixou pedido de teste no banco");

  // O contador volta ao que era antes deste portao rodar. Ele cria e apaga
  // pedidos a cada `npm run check`, e sem isto o primeiro pedido de verdade da
  // casa nasceria PC-0030 — numero queimado por teste. So aqui, depois de
  // todas as provas: a regra de que numero apagado nao volta e provada acima,
  // e ela vale para os pedidos da casa, nao para os que este arquivo inventou.
  const maior = (await prisma.compra.aggregate({ _max: { numero: true } }))._max.numero;
  await prisma.$queryRawUnsafe(
    `SELECT setval(pg_get_serial_sequence('"Compra"', 'numero'), $1, $2)`,
    maior ?? 1,
    maior !== null,
  );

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
    `compras: o numero do pedido e sequencia do banco, que nao repete nem reaproveita o de pedido apagado e sobrevive a edicao; o schema recusa ${recusadas} entradas invalidas (sem artigo, sem fornecedor, sem cor, acima do teto de ${MAXIMO_CORES}, frete fora de CIF/FOB e tres amostras fora do cofre), virgula lida como decimal e nao como milhar, o frete somando so no FOB e o total nulo sem preco, a chegada contada por cor, e o pedido indo e voltando do banco com as cores em ordem, a edicao trocando as cores inteiras e o apagar levando-as junto — conferido contra o banco, sem residuo.`,
  );
  process.exit(0);
}

main().catch(async (erro) => {
  await limpar().catch(() => {});
  for (const f of falhas) console.error(`  - ${f}`);
  console.error("compras: erro inesperado", erro);
  process.exit(1);
});
