// O catalogo tem dois riscos, e sao diferentes dos da ficha.
//
// O primeiro e a gravacao: sete tabelas passam pelo mesmo caminho generico, e
// um campo que nao chega la nao da erro nenhum — a coluna fica vazia e quem
// consulta o preco ve um branco onde havia um numero. Por isso o portao grava
// e le de volta em TODAS as vistas, e apaga o que criou.
//
// O segundo e a fronteira: a gravacao e Server Action, logo endpoint publico.
// Campo que a vista nao tem nao pode passar — seria escrever em coluna que a
// tela nao mostra.
import { readFileSync, readdirSync } from "node:fs";
import {
  camposDaTabela,
  formatarValor,
  numeroDoTexto,
  LIMITE_TEXTO,
  acharLinha,
  SUGESTOES,
  sugerir,
  type LinhaCatalogo,
  VISTAS_CATALOGO,
  validarLinha,
  vistaPorId,
  type VistaCatalogo,
} from "@/lib/catalogo";
import { excluirLinhaCatalogo, gravarLinhaCatalogo, lerCatalogo } from "@/lib/catalogo-db";
import { ABAS_FICHA } from "@/lib/ficha";
import { ler } from "../ler";

const falhas: string[] = [];
const MARCA = "__portao_catalogo__";

// 1. As vistas: id unico, coluna obrigatoria que existe, rotulo em toda coluna.
const vistas: readonly VistaCatalogo[] = VISTAS_CATALOGO;
const ids = new Set<string>();
for (const vista of vistas) {
  if (ids.has(vista.id)) falhas.push(`vista duplicada: ${vista.id}`);
  ids.add(vista.id);
  if (!/^[a-z0-9-]+$/.test(vista.id)) falhas.push(`id de vista com caractere estranho: ${vista.id}`);
  if (vista.colunas.length === 0) falhas.push(`${vista.id}: vista sem coluna`);
  if (!vista.colunas.some((c) => c.campo === vista.obrigatorio)) {
    falhas.push(`${vista.id}: obrigatorio "${vista.obrigatorio}" nao e coluna da vista`);
  }
  for (const coluna of vista.colunas) {
    if (coluna.rotulo.trim() === "") falhas.push(`${vista.id}.${coluna.campo}: coluna sem rotulo`);
  }
  if (vistaPorId(vista.id) !== vista) falhas.push(`vistaPorId nao achou ${vista.id}`);
}
if (vistaPorId("tabela-pirata") !== null) falhas.push("vistaPorId aceitou vista que nao existe");

// 2. Duas vistas na mesma tabela precisam de filtro preso, senao Preco Okey
// mostra o preco da Lov Club — e editar uma mexeria na outra.
const porTabela = new Map<string, VistaCatalogo[]>();
for (const vista of vistas) {
  porTabela.set(vista.tabela, [...(porTabela.get(vista.tabela) ?? []), vista]);
}
for (const [tabela, vistas] of porTabela) {
  if (vistas.length === 1) continue;
  for (const vista of vistas) {
    if (!vista.fixo || Object.keys(vista.fixo).length === 0) {
      falhas.push(`${vista.id}: divide a tabela ${tabela} com outra vista e nao tem filtro preso`);
    }
  }
  const assinaturas = new Set(vistas.map((v) => JSON.stringify(v.fixo ?? {})));
  if (assinaturas.size !== vistas.length) falhas.push(`${tabela}: duas vistas com o mesmo filtro`);
  // O campo preso nao pode ser coluna editavel: editar a marca na tela moveria
  // a linha para a outra vista por um caminho que ninguem desenhou.
  for (const vista of vistas) {
    for (const campo of Object.keys(vista.fixo ?? {})) {
      if (vista.colunas.some((c) => c.campo === campo)) {
        falhas.push(`${vista.id}: ${campo} e preso e editavel ao mesmo tempo`);
      }
    }
  }
}

// 3. O catalogo nao e aba da ficha: ele nao imprime, nao conta no estado de
// preenchimento e nao disputa id com as oito folhas.
if (ABAS_FICHA.length !== 8) falhas.push(`a ficha deixou de ter 8 folhas (${ABAS_FICHA.length}): o catalogo virou aba?`);
for (const folha of readdirSync("src/components/ficha").filter((f) => f.startsWith("folha-"))) {
  const fonte = ler(`src/components/ficha/${folha}`);
  // O catalogo e consulta, nao conteudo da ficha: a gaveta, a tabela e o banco
  // dentro de uma folha poriam o catalogo no papel e no calculo de
  // preenchimento da aba.
  if (/GavetaCatalogo|TabelaCatalogo|catalogo-db/.test(fonte)) {
    falhas.push(`${folha} puxa o catalogo: ele entraria na impressao da ficha`);
  }
  // A excecao e a sugestao enquanto se digita: a Ficha Operacional sugere a
  // operacao e a Ficha Tecnica o aviamento, e o que a sugestao escreve e campo
  // da ficha, nao linha do catalogo. Vale so por <datalist>, que o navegador
  // nao desenha e a impressora nao ve — uma lista visivel voltaria a ser
  // catalogo na folha.
  const SUGEREM = ["folha-operacional.tsx", "folha-tecnica.tsx", "folha-medidas.tsx"];
  if (/acoes-catalogo/.test(fonte)) {
    if (!SUGEREM.includes(folha)) {
      falhas.push(`${folha} le o catalogo: so ${SUGEREM.join(" e ")} sugerem`);
    } else if (!dentroDeDatalist(fonte)) {
      falhas.push(`${folha} le o catalogo fora de um <datalist>: a sugestao viraria conteudo da folha`);
    } else if (/salvarLinhaCatalogo|apagarLinhaCatalogo/.test(fonte)) {
      falhas.push(`${folha} grava no catalogo: a folha consulta, quem edita e a gaveta`);
    }
  }
}
// Clicar na aba de agora limpava a lista sem trocar de vista: o efeito que
// carrega nao rodava e a gaveta ficava em "Carregando…" para sempre (22/12/2026).
if (!/if \(v\.id === vistaId\) return;\s*setLinhas\(null\)/.test(ler("src/components/ficha/gaveta-catalogo.tsx"))) {
  falhas.push("gaveta: clicar na aba de agora limpa a lista e ela nao volta (Carregando para sempre)");
}
/**
 * Toda chamada de `sugerir` da folha esta dentro de um <datalist>?
 *
 * Exigir so que exista um <datalist> no arquivo nao basta: a Ficha Tecnica tem
 * dois, e uma terceira sugestao solta no meio da folha passaria escondida
 * atras deles. O que nao pode e linha de catalogo desenhada na folha — e e
 * `sugerir` que desenha. `acharLinha` fica de fora de proposito: ela nao
 * desenha nada, so copia o valor escolhido para o campo da ficha.
 */
function dentroDeDatalist(fonte: string): boolean {
  const faixas = [...fonte.matchAll(/<datalist[\s\S]*?<\/datalist>/g)].map(
    (m) => [m.index, m.index + m[0].length] as const,
  );
  for (const m of fonte.matchAll(/\bsugerir\(/g)) {
    const linha = fonte.slice(fonte.lastIndexOf("\n", m.index) + 1, fonte.indexOf("\n", m.index));
    if (linha.includes("@/lib/catalogo")) continue;
    if (!faixas.some(([a, b]) => m.index > a && m.index < b)) return false;
  }
  return true;
}

// A sugestao de codigo nas Medidas: o codigo acha o nome da medida, e o nome
// aparece no corpo da opcao — codigo sozinho nao diz que medida e. As Medidas
// do Molde mostram codigo e nome so para ler, copiados das Medidas: sugerir
// nas duas seria a mesma linha preenchida por dois caminhos, que acabam
// discordando.
const medidas = ler("src/components/ficha/folha-medidas.tsx");
if (!/carregarCatalogo\("codigos-de-medidas"\)/.test(medidas)) {
  falhas.push("as Medidas nao leem mais os codigos da casa: o codigo voltou a ser texto decorado");
}
if (!/sugerir\(codigos, medida\.codigo, "codigo"\)/.test(medidas)) {
  falhas.push("as Medidas pararam de sugerir pelo codigo");
}
if (!/nome: achada\.valores\.nome/.test(medidas)) {
  falhas.push("escolher o codigo nas Medidas deixou de trazer o nome da medida junto");
}
if (!/<option key=\{l\.id\} value=\{l\.valores\.codigo\}>/.test(medidas)) {
  falhas.push("a sugestao de codigo perdeu o nome no corpo da opcao: so o numero nao diz que medida e");
}
// Visto na tela: codigo tem um a tres digitos, e da para digitar um inteiro
// antes de a lista chegar do servidor — sem isto o nome nao entrava e parecia
// que a sugestao estava quebrada.
if (!/pendente\.current = \{ i, codigo: valor \}/.test(medidas)) {
  falhas.push("o codigo digitado antes de a lista chegar voltou a ficar sozinho na linha");
}
// So a linha que a pessoa digitou, e so com o nome ainda vazio: completar por
// cima do que ela escreveu seria a tela apagando trabalho dela.
if (!/m\.codigo !== p\.codigo \|\| m\.nome !== ""/.test(medidas)) {
  falhas.push("a sugestao atrasada voltou a poder escrever por cima do nome que a pessoa digitou");
}

const molde = ler("src/components/ficha/folha-medidas-molde.tsx");
if (/acoes-catalogo/.test(molde)) {
  falhas.push("as Medidas do Molde passaram a sugerir tambem: a mesma linha com dois caminhos de preenchimento");
}

const gaveta = ler("src/components/ficha/gaveta-catalogo.tsx");
if (!/<dialog[\s\S]{0,400}nao-imprime/.test(gaveta)) {
  falhas.push("a gaveta do catalogo nao e marcada nao-imprime: o catalogo sairia no papel da ficha");
}
if (/role="tab"/.test(gaveta)) falhas.push("a gaveta se declara aba: ela nao e uma folha da ficha");
const prototipo = ler("src/components/ficha/ficha-prototipo.tsx");
// AbasFicha e um tablist: um botao que nao e aba dentro dele quebra o que o
// leitor de tela promete. O tablist mora em abas.tsx, e na ficha AbasFicha
// fecha em si mesma; a gaveta so entraria nele por um desses dois caminhos.
if (/GavetaCatalogo/.test(ler("src/components/ficha/abas.tsx"))) {
  falhas.push("a gaveta esta dentro do tablist das abas (abas.tsx)");
}
if (/<AbasFicha\b(?:(?!\/>)[\s\S])*?>[\s\S]*?<GavetaCatalogo[\s\S]*?<\/AbasFicha>/.test(prototipo)) {
  falhas.push("a gaveta esta dentro do tablist das abas (filha de AbasFicha)");
}

// 4. A fronteira: campo desconhecido, valor que nao e texto e obrigatorio em
// branco sao recusados; o que passa vem aparado.
const aviamentos = vistaPorId("aviamentos")!;
const bom = validarLinha(aviamentos, { nome: "  BOTAO X  ", codigo: "123" });
if (!bom.ok) falhas.push(`validarLinha recusou linha boa: ${bom.erros.join("; ")}`);
else {
  if (bom.valores.nome !== "BOTAO X") falhas.push("validarLinha nao aparou o texto");
  if (bom.valores.custo !== "") falhas.push("coluna ausente devia virar texto vazio");
  if (Object.keys(bom.valores).length !== aviamentos.colunas.length) {
    falhas.push("validarLinha devolveu campo que a vista nao tem");
  }
}
for (const [caso, entrada] of [
  ["campo desconhecido", { nome: "X", ordem: "9999" }],
  ["coluna de outra vista", { nome: "X", quadril: "100" }],
  ["valor que nao e texto", { nome: 42 }],
  ["obrigatorio em branco", { nome: "   ", codigo: "1" }],
  ["texto gigante", { nome: "x".repeat(LIMITE_TEXTO + 1) }],
  ["linha que nao e objeto", "nome=X"],
  ["lista no lugar da linha", ["X"]],
] as const) {
  if (validarLinha(aviamentos, entrada).ok) falhas.push(`validarLinha aceitou ${caso}`);
}

// 4b. Dinheiro e porcentagem, do jeito que a planilha escreveu.
for (const [tipo, de, para] of [
  ["dinheiro", "14", "R$ 14,00"],
  ["dinheiro", "29.5", "R$ 29,50"],
  ["dinheiro", "2,71", "R$ 2,71"],
  // Fracao de centavo: o grafite custa R$ 0,056 a unidade e a peca leva dezenas.
  ["dinheiro", "0.056", "R$ 0,056"],
  ["dinheiro", "1,079,90", "R$ 1.079,90"],
  ["dinheiro", "1.079,90", "R$ 1.079,90"],
  ["dinheiro", "1.079", "R$ 1.079,00"],
  // A planilha tem "5,OO" e "6,OO", com a letra O no lugar do zero.
  ["dinheiro", "5,OO", "R$ 5,00"],
  ["dinheiro", " 14 ", "R$ 14,00"],
  // Quem edita pela tela ve "R$ 14,00" no campo e digita por cima: o valor
  // volta ja com o R$, e tem de ser entendido assim mesmo.
  ["dinheiro", "R$ 12.5", "R$ 12,50"],
  ["dinheiro", "R$ 1.079,90", "R$ 1.079,90"],
  ["porcentagem", "20%", "20%"],
  ["dinheiro", "X", "X"],
  ["dinheiro", "", ""],
  ["dinheiro", "a combinar", "a combinar"],
  // A coluna guarda o porcento como ele e escrito: 20 e vinte por cento, e
  // 0,2 e dois decimos de um por cento. Ate 14/12/2026 o codigo adivinhava a
  // escala (acima de 1 e porcento) porque a coluna era texto, e erraria no
  // primeiro imposto abaixo de 1% — era a divida D4, paga junto com o D3.
  ["porcentagem", "0.2", "0,2%"],
  ["porcentagem", "20", "20%"],
  ["porcentagem", "0.5", "0,5%"],
  ["porcentagem", "20%%", "20%"],
  ["porcentagem", "20 %", "20%"],
  ["porcentagem", "5.6", "5,6%"],
  ["porcentagem", "", ""],
  ["porcentagem", "isento", "isento"],
] as const) {
  const achado = formatarValor(tipo, de);
  if (achado !== para) falhas.push(`formatarValor(${tipo}, "${de}") deu "${achado}", esperava "${para}"`);
  // Cada edicao de linha reformata o que ja estava gravado: formatar duas
  // vezes tem de dar o mesmo, senao "R$ 14,00" vira "R$ 1.400,00" na segunda.
  const outra = formatarValor(tipo, achado);
  if (outra !== achado) falhas.push(`formatarValor nao e idempotente: "${achado}" virou "${outra}"`);
}
if (formatarValor(undefined, "14") !== "14") falhas.push("coluna sem tipo foi formatada");

// 5. O JSON da planilha tem exatamente os campos que as tabelas esperam. Um
// campo a mais seria descartado em silencio pelo seed; um a menos entraria
// como coluna vazia e ninguem veria.
const bruto = JSON.parse(readFileSync("prisma/catalogo.json", "utf8")) as Record<string, Record<string, string>[]>;
const CHAVES: Record<string, string> = {
  operacional: "operacao",
  codigosMedida: "codigoMedida",
  aviamentos: "aviamento",
  tecidos: "tecido",
  costura: "precoCostura",
  precoVenda: "precoVenda",
  medidasBase: "medidaBase",
};
for (const [chave, tabela] of Object.entries(CHAVES)) {
  const linhas = bruto[chave];
  if (!Array.isArray(linhas) || linhas.length === 0) {
    falhas.push(`catalogo.json: ${chave} vazio`);
    continue;
  }
  for (const linha of linhas) {
    const sobrando = Object.keys(linha).filter((k) => !camposDaTabela(tabela as never).includes(k));
    if (sobrando.length > 0) {
      falhas.push(`catalogo.json: ${chave} tem campo que a tabela nao guarda: ${sobrando.join(", ")}`);
      break;
    }
    if (!Object.values(linha).some((v) => String(v).trim() !== "")) {
      falhas.push(`catalogo.json: ${chave} tem linha inteiramente vazia`);
      break;
    }
    // Embaixo da tabela de precos a planilha tem um bloco de multiplicadores
    // (Okey atacado 3,3) nas mesmas colunas. Porte fora de P1..P9 e ele.
    if (tabela === "precoVenda" && !/^P\s*\d+$/i.test(linha.porte ?? "")) {
      falhas.push(`catalogo.json: precoVenda tem linha que nao e preco (porte "${linha.porte}")`);
      break;
    }
  }
}

// A Ficha Operacional sugere operacoes do catalogo enquanto se digita. Sao no
// maximo tres, por pedido: a lista poupa digitacao, e longa custa mais leitura
// do que digitar. Sem termo nao ha sugestao — a lista inteira nao e sugestao,
// e o catalogo repete a mesma operacao em sequencias diferentes.
const catalogoFalso = [
  { id: "1", valores: { operacao: "FECHAR OMBRO", maquina: "OVERLOQUE", informacao: "com fita" } },
  { id: "2", valores: { operacao: "FECHAR LATERAL", maquina: "OVERLOQUE", informacao: "" } },
  { id: "3", valores: { operacao: "fechar gancho", maquina: "RETA", informacao: "" } },
  { id: "4", valores: { operacao: "FECHAR BAINHA", maquina: "GALONEIRA", informacao: "" } },
  { id: "5", valores: { operacao: "FECHAR OMBRO", maquina: "RETA", informacao: "outra sequencia" } },
  { id: "6", valores: { operacao: "PREGAR ZÍPER", maquina: "RETA", informacao: "" } },
];
const nomes = (termo: string) => sugerir(catalogoFalso, termo, "operacao").map((l) => l.valores.operacao);
if (SUGESTOES !== 3) falhas.push(`SUGESTOES e ${SUGESTOES}: o pedido eram 3`);
if (nomes("fechar").length !== 3) falhas.push(`"fechar" devia dar 3 sugestoes, deu ${nomes("fechar").length}`);
if (nomes("").length !== 0) falhas.push("campo vazio nao devia sugerir nada");
if (nomes("ziper")[0] !== "PREGAR ZÍPER") falhas.push(`busca sem acento falhou: ${JSON.stringify(nomes("ziper"))}`);
if (nomes("fechar o").length !== 1) falhas.push(`"FECHAR OMBRO" repetido devia entrar uma vez: ${JSON.stringify(nomes("fechar o"))}`);
if (nomes("nao existe").length !== 0) falhas.push("termo sem par nao devia sugerir nada");

// A Ficha Tecnica procura o aviamento pelos dois lados: pelo nome, e pelo
// codigo do fornecedor, que e o que esta escrito na etiqueta na mao de quem
// digita. Um achando o outro e o que preenche a linha.
const avFalsos: LinhaCatalogo[] = [
  { id: "a", valores: { nome: "ZÍPER COMUM", codigo: "574", fornecedor: "RIRI" } },
  { id: "b", valores: { nome: "Zíper Invisível", codigo: "575", fornecedor: "RIRI" } },
  { id: "c", valores: { nome: "ETIQUETA", codigo: "1140", fornecedor: "X" } },
];
const porCodigo = sugerir(avFalsos, "57", "codigo").map((l) => l.valores.codigo);
if (porCodigo.join(",") !== "574,575") falhas.push(`sugestao por codigo: ${JSON.stringify(porCodigo)}`);
const porNome = sugerir(avFalsos, "ziper", "nome").map((l) => l.valores.codigo);
if (porNome.join(",") !== "574,575") falhas.push(`sugestao por nome sem acento: ${JSON.stringify(porNome)}`);
if (acharLinha(avFalsos, "574", "codigo")?.valores.nome !== "ZÍPER COMUM") {
  falhas.push("o codigo nao achou o nome do aviamento");
}
if (acharLinha(avFalsos, "zíper comum", "nome")?.valores.codigo !== "574") {
  falhas.push("o nome nao achou o codigo do aviamento");
}
if (acharLinha(avFalsos, "nao existe", "nome") !== undefined) {
  falhas.push("valor fora do catalogo devia ficar como texto livre");
}

async function main() {
  // Uma rodada que morreu no meio deixa linha marcada no catalogo de verdade:
  // varre antes de comecar, para o portao nunca sujar a lista da equipe.
  for (const vista of vistas) {
    for (const linha of await lerCatalogo(vista.id)) {
      if (Object.values(linha.valores).some((v) => v.includes(MARCA))) {
        await excluirLinhaCatalogo(vista.id, linha.id);
      }
    }
  }

  // 6. Ida e volta em todas as vistas: grava pelo proprio caminho da tela, le
  // de volta, edita e apaga. Uma coluna que nao chega ao banco aparece aqui.
  for (const vista of vistas) {
    // Dinheiro e porcentagem vao como a equipe digita ("12.5", "20") para a
    // ida e volta provar que o numero entra numero e volta escrito. Desde o
    // D3 a coluna e Decimal: a formatacao saiu da gravacao e passou para a
    // leitura, e este bloco e o que prova que a troca nao perdeu o caminho.
    const digitado = (c: (typeof vista.colunas)[number], i: number) =>
      c.tipo === "dinheiro" ? "12.5" : c.tipo === "porcentagem" ? "20" : `${MARCA}-${c.campo}-${i}`;
    const gravado = (c: (typeof vista.colunas)[number], i: number) =>
      c.tipo === "dinheiro" ? "R$ 12,50" : c.tipo === "porcentagem" ? "20%" : `${MARCA}-${c.campo}-${i}`;
    const valores = Object.fromEntries(vista.colunas.map((c, i) => [c.campo, digitado(c, i)]));
    const criada = await gravarLinhaCatalogo(vista.id, null, valores);
    if (!criada.ok) {
      falhas.push(`${vista.id}: gravacao recusada — ${criada.erros.join("; ")}`);
      continue;
    }

    const lidas = await lerCatalogo(vista.id);
    const minha = lidas.find((l) => l.id === criada.id);
    if (!minha) {
      falhas.push(`${vista.id}: a linha gravada nao voltou na leitura da vista`);
    } else {
      vista.colunas.forEach((coluna, i) => {
        const esperado = gravado(coluna, i);
        if (minha.valores[coluna.campo] !== esperado) {
          falhas.push(`${vista.id}.${coluna.campo}: digitou "${valores[coluna.campo]}", esperava "${esperado}", leu "${minha.valores[coluna.campo]}"`);
        }
      });
    }

    // Editar muda so o que foi mandado, e nao tira a linha da vista — o campo
    // preso (a marca) tem de continuar valendo depois do update.
    const editada = await gravarLinhaCatalogo(vista.id, criada.id, {
      ...valores,
      [vista.obrigatorio]: `${MARCA}-editado`,
    });
    if (!editada.ok) falhas.push(`${vista.id}: edicao recusada — ${editada.erros.join("; ")}`);
    const depois = (await lerCatalogo(vista.id)).find((l) => l.id === criada.id);
    if (depois?.valores[vista.obrigatorio] !== `${MARCA}-editado`) {
      falhas.push(`${vista.id}: a edicao nao chegou ao banco`);
    }

    // Vazamento entre vistas da mesma tabela: a linha da Lov Club nao pode
    // aparecer — nem ser editavel — na lista do Preco Okey.
    for (const outra of vistas) {
      if (outra.tabela !== vista.tabela || outra.id === vista.id) continue;
      if ((await lerCatalogo(outra.id)).some((l) => l.id === criada.id)) {
        falhas.push(`${outra.id} mostra uma linha de ${vista.id}: o filtro preso nao esta valendo`);
      }
    }

    const apagada = await excluirLinhaCatalogo(vista.id, criada.id);
    if (!apagada.ok) falhas.push(`${vista.id}: exclusao recusada`);
    if ((await lerCatalogo(vista.id)).some((l) => l.id === criada.id)) {
      falhas.push(`${vista.id}: a linha excluida continuou na vista`);
    }
  }

  // 7. Vista que nao existe nao grava nem le — e id de vista vem do navegador.
  if ((await gravarLinhaCatalogo("tabela-pirata", null, { nome: "x" })).ok) {
    falhas.push("gravarLinhaCatalogo aceitou vista que nao existe");
  }
  if ((await lerCatalogo("tabela-pirata")).length !== 0) falhas.push("lerCatalogo inventou linhas para vista que nao existe");

  // 8. O catalogo foi semeado, e o que esta la dentro ja esta escrito do jeito
  // da casa: numero solto numa coluna de dinheiro e planilha vazando para a
  // tela, e e o que este portao existe para impedir.
  for (const vista of vistas) {
    const linhas = await lerCatalogo(vista.id);
    if (linhas.length === 0) falhas.push(`${vista.id}: nenhuma linha no banco — rode npm run db:seed`);
    for (const coluna of vista.colunas) {
      if (!coluna.tipo) continue;
      const marca = coluna.tipo === "dinheiro" ? "R$ " : "%";
      const crus = linhas
        .map((l) => l.valores[coluna.campo] ?? "")
        .filter((v) => v !== "" && !v.includes(marca) && formatarValor(coluna.tipo, v) !== v);
      if (crus.length > 0) {
        falhas.push(`${vista.id}.${coluna.campo}: ${crus.length} valor(es) sem ${marca.trim()} no banco, o primeiro "${crus[0]}"`);
      }
    }
  }

  // 9. O preco e numero no banco, nao texto formatado (D3).
  //
  // Enquanto era texto, a coluna aceitava "R$ 1.099,90", "X" e "abc" lado a
  // lado, e nenhuma conta podia sair dali sem adivinhar. O risco agora e o
  // contrario e e silencioso: uma coluna de dinheiro nova nascer String de
  // novo, ou o valor voltar da leitura diferente do que entrou.
  // So a secao do catalogo: `valor` tambem e coluna da MateriaPrima da ficha,
  // que e Decimal nao-nulavel por motivo proprio. Recortada pelos marcos do
  // proprio arquivo, e nao por uma lista de nomes de model aqui dentro —
  // lista copiada e lista que diverge na primeira tabela nova.
  const texto = ler("prisma/schema.prisma");
  const inicio = texto.indexOf("// Catalogo: o banco de dados da casa");
  const fim = texto.indexOf("model Usuario");
  if (inicio === -1 || fim === -1 || fim < inicio) {
    falhas.push("nao achei a secao do catalogo no schema: os marcos mudaram e esta regra parou de olhar o que diz olhar");
  }
  const schema = texto.slice(inicio, fim);
  for (const vista of vistas) {
    for (const coluna of vista.colunas) {
      if (!coluna.tipo) continue;
      const linha = new RegExp(`^\\s*${coluna.campo}\\s+(\\S+)`, "m").exec(schema);
      if (!linha) {
        falhas.push(`${coluna.campo} tem tipo na vista e nao existe no schema`);
      } else if (linha[1] !== "Decimal?") {
        falhas.push(`${coluna.campo} e coluna de ${coluna.tipo} e esta ${linha[1]} no schema: numero guardado como texto nao alimenta conta nenhuma`);
      }
    }
  }

  // O "X" da costura e a coluna em branco sao a mesma ausencia desde o D3, e
  // nenhuma das duas pode virar zero: preco zero e de graca, e ausencia nao e.
  const costura = vistaPorId("costura");
  if (costura) {
    const comX = await gravarLinhaCatalogo("costura", null, {
      marca: MARCA, peca: `${MARCA}-X`, nivel: "N9", valor: "X", valorAte: "", observacao: "",
    });
    if (!comX.ok) {
      falhas.push(`costura: o "X" foi recusado na gravacao — ${comX.erros.join("; ")}`);
    } else {
      const lida = (await lerCatalogo("costura")).find((l) => l.id === comX.id);
      for (const campo of ["valor", "valorAte"]) {
        const v = lida?.valores[campo] ?? "(sumiu)";
        if (v !== "") falhas.push(`costura.${campo}: "X" e vazio tinham de virar ausencia, e ${campo} voltou "${v}"`);
      }
      await excluirLinhaCatalogo("costura", comX.id);
    }
    // Texto que nao e numero nem "X" e recusado, com o nome da coluna. Antes
    // do D3 ele entrava e so aparecia torto na tela; agora viraria ausencia,
    // e preco que some calado e pior do que o erro.
    const lixo = validarLinha(costura, { marca: MARCA, peca: `${MARCA}-lixo`, nivel: "N9", valor: "abc", valorAte: "", observacao: "" });
    if (lixo.ok) falhas.push('costura.valor: "abc" passou pela validacao de uma coluna de dinheiro');
    else if (!lixo.erros.some((e) => e.includes("Valor"))) {
      falhas.push(`costura.valor: o erro nao diz qual coluna — ${lixo.erros.join("; ")}`);
    }
  }

  // A regra de milhar e da planilha e vale so para o ponto. Com virgula,
  // "13,505" sao treze reais e meio: lido como milhar, abrir a linha e salvar
  // sem mexer multiplicaria o preco por mil em silencio.
  for (const [texto, esperado] of [["1.079", 1079], ["13,505", 13.505], ["0.056", 0.056], ["R$ 1.099,90", 1099.9]] as const) {
    if (numeroDoTexto(texto) !== esperado) {
      falhas.push(`numeroDoTexto("${texto}") deu ${numeroDoTexto(texto)}, esperava ${esperado}`);
    }
  }

  // E o que esta gravado volta estavel: o que a tela escreve, relido, da o
  // mesmo numero. E a volta que a edicao faz todo dia.
  for (const vista of vistas) {
    for (const linha of await lerCatalogo(vista.id)) {
      for (const coluna of vista.colunas) {
        const escrito = linha.valores[coluna.campo] ?? "";
        if (!coluna.tipo || escrito === "") continue;
        if (numeroDoTexto(escrito) === null) {
          falhas.push(`${vista.id}.${coluna.campo}: "${escrito}" nao volta a ser numero`);
        }
      }
    }
  }

  if (falhas.length) {
    console.error(`catalogo: ${falhas.length} falha(s)`);
    for (const f of falhas) console.error(`  - ${f}`);
    process.exit(1);
  }
  const linhas = vistas.length;
  console.log(`catalogo: ${linhas} vistas com ida e volta pelo banco, preco em Decimal com o "X" e o branco virando ausencia, texto que nao e numero recusado, milhar so com ponto, fronteira recusa campo estranho, o catalogo nao e aba nem sai no papel, e as Medidas sugerem pelo codigo (com o nome da medida na opcao) sem as Medidas do Molde sugerirem tambem.`);
  process.exit(0);
}

main().catch((erro) => {
  console.error("catalogo: erro —", erro instanceof Error ? erro.message : erro);
  process.exit(1);
});
