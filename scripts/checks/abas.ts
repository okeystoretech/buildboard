// A ficha virou varias folhas da mesma peca. Duas coisas quebram calado aqui.
// Uma: a cor da aba e derivada, e uma aba que nunca sai de "parcial" (ou que
// ja nasce verde) mente sobre o que falta — e ninguem repara, porque a tela
// continua funcionando. Duas: a cor e o unico sinal se o estado nao for dito
// em texto, e quem nao distingue as cores perde a informacao inteira.
import { readdirSync } from "node:fs";
import { ler } from "../ler";
import {
  ABAS_FICHA,
  imagemAuxiliarVazia,
  tiraVazia,
  tiraEscrita,
  marcacaoEm,
  moverPasso,
  PASSO_VAZIO,
  FICHA_EXEMPLO,
  FichaTecnicaSchema,
  RASCUNHO_VAZIO,
  cliqueNoDesenho,
  completudeDaAba,
  folhasNoPapel,
  diferencaDoMolde,
  medidaDoPiloto,
  pendencias,
  sinalDaDiferenca,
  preCustoTotal,
  totalDaLinha,
  type AbaFicha,
  type Completude,
  type FichaTecnica,
  type ParteMolde,
} from "@/lib/ficha";
import { textosSemMedida } from "@/lib/rascunho";

const falhas: string[] = [];
const abas = ler("src/components/ficha/abas.tsx");
const shell = ler("src/components/ficha/ficha-prototipo.tsx");
const CROQUI = { url: `/croqui/${"a".repeat(64)}.webp`, alt: "Croqui" };

function esperar(aba: AbaFicha, f: FichaTecnica, esperado: Completude, caso: string) {
  const obtido = completudeDaAba(aba, f);
  if (obtido !== esperado) falhas.push(`${aba} com ${caso}: deu "${obtido}", esperado "${esperado}"`);
}

// 1. Os tres estados existem de verdade em cada aba. Sem os tres, a cor nao
// informa nada: uma aba sempre verde e uma aba sempre vermelha sao iguais.
const completo: FichaTecnica = { ...FICHA_EXEMPLO, croqui: CROQUI, molde: CROQUI };

esperar("prototipo", RASCUNHO_VAZIO, "vazia", "o rascunho recem-criado");
esperar("prototipo", { ...RASCUNHO_VAZIO, descricao: "Vestido" }, "parcial", "um campo digitado");
esperar("prototipo", completo, "completa", "a ficha de exemplo inteira");

esperar("pre-custo", { ...completo, materiasPrimas: [] }, "vazia", "nenhuma materia-prima");
esperar("pre-custo", { ...completo, materiasPrimas: [{ nome: "PERLON", quantidade: 1.74, valor: 0 }] },
  "parcial", "materia listada sem preco");
esperar("pre-custo", { ...completo, materiasPrimas: [{ nome: "PERLON", quantidade: 0, valor: 8 }] },
  "parcial", "preco sem quantidade");
esperar("pre-custo", completo, "completa", "as dez materias com quantidade e preco");

// A folha tecnica tem oito blocos e numa peca simples a maioria sai em
// branco: a peca da planilha nao leva tira, vies nem gabarito. Por isso
// "tocada" olha tudo — quem marcou um calcador mexeu na aba — e "completa"
// cobra as tres listas que a faccao usa para montar o posto de trabalho.
const semTecnica: FichaTecnica = {
  ...completo,
  aviamentos: [],
  calcadores: [],
  gabaritos: [],
  agulhas: [],
  acabamentos: [],
  informacoesPeca: "",
  combinacao: { type: "doc", content: [] },
  tiras: [],
  vies: [],
};
esperar("tecnica", semTecnica, "vazia", "nenhum dos oito blocos");
esperar("tecnica", { ...semTecnica, calcadores: ["Normal"] }, "parcial", "so um calcador marcado");
esperar("tecnica", { ...semTecnica, informacoesPeca: "Engomar pelo avesso" }, "parcial", "so o texto da peca");
esperar("tecnica", { ...semTecnica, tiras: [{ ...tiraVazia(), sentido: "Fio reto" }] }, "parcial", "so um campo da tira");
// O exemplo traz OVERLOQUE sem agulha, como a planilha da peca: a aba fecha
// so quando todas as maquinas tem agulha.
esperar("tecnica", completo, "parcial", "a maquina do exemplo sem agulha");
// Dai para baixo, a partir da ficha que fecha: com a OVERLOQUE em branco a
// aba ja seria "parcial" por ela, e todo caso abaixo passaria sem provar nada.
const comAgulhas = completo.agulhas.map((a) => ({ ...a, agulha: a.agulha === "" ? "14" : a.agulha }));
const fechada: FichaTecnica = { ...completo, agulhas: comAgulhas };
esperar("tecnica", fechada, "completa", "as duas maquinas com agulha");
esperar("tecnica", { ...fechada, aviamentos: [] }, "parcial", "sem aviamento nenhum");
esperar("tecnica",
  { ...fechada, aviamentos: fechada.aviamentos.map((a, i) => (i === 0 ? { ...a, codigo: "" } : a)) },
  "parcial", "um aviamento sem codigo");
esperar("tecnica",
  { ...fechada, aviamentos: fechada.aviamentos.map((a, i) => (i === 0 ? { ...a, quantidade: "" } : a)) },
  "parcial", "um aviamento sem quantidade");
esperar("tecnica", { ...fechada, agulhas: [] }, "parcial", "sem maquina nenhuma");
esperar("tecnica", { ...fechada, acabamentos: [] }, "parcial", "sem cor de linha nenhuma");
esperar("tecnica",
  { ...fechada, acabamentos: [{ tipo: "linha", cor: "", fornecedor: "10", codigoCor: "996" }] },
  "parcial", "cor de linha em branco");
// Tamanho fica de fora de proposito: na planilha ele e "x" na maioria dos
// aviamentos, que quer dizer tamanho unico, e cobra-lo deixaria a aba amarela
// em toda ficha.
esperar("tecnica",
  { ...fechada, aviamentos: fechada.aviamentos.map((a) => ({ ...a, tamanho: "" })) },
  "completa", "aviamento sem tamanho");

esperar("descritivo-molde", { ...completo, partesMolde: [], molde: null }, "vazia", "nem partes nem desenho");
esperar("descritivo-molde", { ...completo, molde: null }, "parcial", "partes sem desenho");
esperar("descritivo-molde", { ...completo, partesMolde: [] }, "parcial", "desenho sem partes");
esperar("descritivo-molde", completo, "completa", "partes e desenho");

esperar("medidas", { ...completo, medidas: [] }, "vazia", "nenhuma medida");
esperar("medidas", completo, "completa", "as quinze medidas do exemplo nos tres tamanhos");
// Medida que falta num tamanho e a peca daquele tamanho sem conferencia na
// prova: a aba nao fecha enquanto a grade inteira nao estiver medida.
esperar(
  "medidas",
  { ...completo, medidas: [{ ...completo.medidas[0]!, valores: { "36": 17 } }] },
  "parcial",
  "medida so num dos tres tamanhos",
);
// A medida mora sob o nome do tamanho, nao sob a posicao na grade. Alinhada
// por indice, trocar a grade de ordem faria toda medida da peca escorregar um
// tamanho — e ninguem ve isso antes da prova.
esperar("medidas", { ...completo, grade: ["40", "38", "36"] }, "completa", "a grade na ordem inversa");
// Sem grade nao ha tamanho para medir, e "medida em todos os tamanhos" seria
// verdade sem haver medida nenhuma.
esperar("medidas", { ...completo, grade: [], tamanhoPiloto: "" }, "parcial", "medidas com a grade vazia");

const semMolde = completo.medidas.map((m) => ({ ...m, moldeCm: null }));
// A tabela do molde e metade da aba Imagens desde 29/12/2026: com a foto
// pronta, e ela que decide se a aba fecha.
const FOTO = { url: `/croqui/${"c".repeat(64)}.webp`, alt: "Aviamento" };
const comFoto = { ...completo, imagens: [{ titulo: "", imagem: FOTO, marcacoes: [] }] };
esperar("imagens", { ...comFoto, imagens: [], medidas: [] }, "vazia", "nenhuma foto e nenhuma parte medida");
esperar("imagens", { ...comFoto, imagens: [], medidas: semMolde }, "vazia", "partes sem nenhuma medida de molde");
esperar("imagens", { ...comFoto, medidas: semMolde }, "parcial", "foto pronta e nenhum molde medido");
esperar(
  "imagens",
  { ...comFoto, medidas: completo.medidas.map((m, i) => (i === 0 ? m : { ...m, moldeCm: null })) },
  "parcial",
  "uma parte so com medida de molde",
);
esperar("imagens", comFoto, "completa", "a foto e as onze partes com molde e piloto");
// Piloto e derivado da aba Medidas: com o tamanho piloto fora da grade nao ha
// de onde ler a coluna, entao a diferenca nao existe e a aba nao fecha. E a
// prova de que o numero nao esta guardado numa segunda coluna.
esperar("imagens", { ...comFoto, tamanhoPiloto: "44" }, "parcial", "o tamanho piloto fora da grade");

// A Ficha Operacional fecha quando todo passo diz em que maquina e feito: e
// isso que a faccao procura na folha. Informacao fica de fora de proposito —
// 8 dos 27 passos da planilha nao tem uma, e exigi-la deixaria a aba amarela
// para sempre.
esperar("operacional", { ...completo, passos: [] }, "vazia", "nenhum passo");
esperar("operacional", { ...completo, passos: [{ operacao: "Pregar ziper", maquina: "", informacao: "" }] },
  "parcial", "passo sem maquina");
esperar("operacional", { ...completo, passos: [{ operacao: "", maquina: "RETA", informacao: "" }] },
  "parcial", "maquina sem operacao");
esperar("operacional", { ...completo, passos: [{ operacao: "Pregar ziper", maquina: "RETA", informacao: "" }] },
  "completa", "passo sem informacao de costura");
esperar("operacional", completo, "completa", `os ${FICHA_EXEMPLO.passos.length} passos do exemplo`);

// A folha de imagens fecha com o arquivo de cada imagem. A legenda saiu da
// tela em 28/12/2026 e nao conta mais: exigida, a aba ficaria amarela para
// sempre. Marcacao fica de fora — ha foto que se explica sozinha.
esperar("imagens", { ...completo, imagens: [] }, "parcial", "molde medido e nenhuma imagem");
esperar("imagens", { ...completo, imagens: [{ titulo: "Aviamento", imagem: null, marcacoes: [] }] },
  "parcial", "imagem sem arquivo");
esperar("imagens", { ...completo, imagens: [{ titulo: "", imagem: FOTO, marcacoes: [] }] },
  "completa", "arquivo sem legenda");
esperar("imagens", { ...completo, imagens: [{ titulo: "Aviamento", imagem: FOTO, marcacoes: [] }] },
  "completa", "foto com legenda e sem marcacao");
esperar("imagens",
  { ...completo, imagens: [{ titulo: "Aviamento", imagem: FOTO, marcacoes: [] }, { titulo: "Tule", imagem: null, marcacoes: [] }] },
  "parcial", "uma foto pronta e outra sem arquivo");
// O exemplo traz a imagem da planilha sem arquivo: imagem e upload, nao dado
// de semente, e por isso a aba nasce amarela como a do Descritivo.
esperar("imagens", completo, "parcial", "a legenda do exemplo sem o arquivo");

// Cada imagem tem a lista de marcacao dela. Uma lista so compartilhada entre
// as fotos faria anotar numa escrever na outra — o mesmo motivo pelo qual a
// linha de medida nasce de uma funcao e nao de uma constante.
const umaFoto = imagemAuxiliarVazia();
umaFoto.marcacoes.push(marcacaoEm("quadrado", 10, 10));
if (imagemAuxiliarVazia().marcacoes.length !== 0) {
  falhas.push("as imagens auxiliares compartilham a mesma lista de marcacao: anotar numa escreve na outra");
}

// A ordem do passo e a posicao na lista e nada mais: reordenar nao pode
// perder, duplicar nem reescrever passo nenhum, e o numero que sai na folha e
// o indice + 1. Sem isto, mover um passo renumeraria a sequencia que a peca e
// costurada sem ninguem ver.
const sequencia = FICHA_EXEMPLO.passos;
const nomes = (ps: readonly { operacao: string }[]) => ps.map((p) => p.operacao);
const descido = moverPasso(sequencia, 0, 1);
if (descido[0] !== sequencia[1] || descido[1] !== sequencia[0]) {
  falhas.push("moverPasso nao trocou o passo 1 com o 2");
}
const doFimAoComeco = moverPasso(sequencia, sequencia.length - 1, 0);
if (doFimAoComeco[0] !== sequencia[sequencia.length - 1]) {
  falhas.push("moverPasso nao levou o ultimo passo para o comeco");
}
for (const [caso, movido] of [
  ["descer um", descido],
  ["do fim ao comeco", doFimAoComeco],
  ["subir o primeiro", moverPasso(sequencia, 0, -1)],
  ["descer o ultimo", moverPasso(sequencia, sequencia.length - 1, sequencia.length)],
] as const) {
  if (movido.length !== sequencia.length) {
    falhas.push(`moverPasso (${caso}): a sequencia ficou com ${movido.length} passos, eram ${sequencia.length}`);
  }
  if ([...nomes(movido)].sort().join("|") !== [...nomes(sequencia)].sort().join("|")) {
    falhas.push(`moverPasso (${caso}): a sequencia perdeu, duplicou ou reescreveu passo`);
  }
}
// Fora da lista nao mexe em nada: e o que o botao de subir faz no primeiro
// passo e o de descer no ultimo.
if (nomes(moverPasso(sequencia, 0, -1)).join("|") !== nomes(sequencia).join("|")) {
  falhas.push("subir o primeiro passo mudou a sequencia");
}
if (nomes(moverPasso(sequencia, sequencia.length - 1, sequencia.length)).join("|") !== nomes(sequencia).join("|")) {
  falhas.push("descer o ultimo passo mudou a sequencia");
}
// O numero nao e campo: o schema nao tem onde guardar um, e por isso dois
// passos nao podem alegar ser o mesmo numero depois de uma reordenacao.
if ("ordem" in PASSO_VAZIO || "numero" in PASSO_VAZIO) {
  falhas.push("o passo guarda o proprio numero: reordenar passaria a deixar dois passos com o mesmo");
}

// 2. A marca e a referencia ja vem da pasta quando a ficha nasce — a marca e
// dela, a referencia e a proxima livre do ano — e conta-las como preenchimento
// deixaria toda ficha nova em amarelo no primeiro segundo.
esperar("prototipo", { ...RASCUNHO_VAZIO, marca: "LOV CLUB" }, "vazia", "so a marca trocada");
esperar("prototipo", { ...RASCUNHO_VAZIO, marca: "OKEY", referencia: "0012027" }, "vazia", "so o que a pasta deu");

// 3. Verde e o schema passando, nao "todo campo tem alguma coisa": com o
// tamanho piloto fora da grade a ficha nao e contrato, e a aba nao fecha.
esperar("prototipo", { ...completo, tamanhoPiloto: "44" }, "parcial", "o tamanho piloto fora da grade");

// 4. Toda aba da lista tem resposta, agora e quando a lista crescer.
for (const aba of ABAS_FICHA) {
  for (const f of [RASCUNHO_VAZIO, completo]) {
    const c = completudeDaAba(aba.id, f);
    if (!["vazia", "parcial", "completa"].includes(c)) falhas.push(`${aba.id}: completude invalida "${c}"`);
  }
}

// 5. Numero de parte repetido e chave duplicada no banco. A Server Action
// aceita qualquer corpo, entao quem recusa e o schema, nao a tela.
const repetido = FichaTecnicaSchema.safeParse({
  ...completo,
  partesMolde: [
    { numero: 3, nome: "BUSTO CENTRAL 4X", circulo: null, seta: null },
    { numero: 3, nome: "ALÇA 2X", circulo: null, seta: null },
  ],
});
if (repetido.success) falhas.push("o schema aceitou duas partes do molde com o mesmo numero");
if (!FichaTecnicaSchema.safeParse({ ...completo, partesMolde: [] }).success) {
  falhas.push("o schema recusou ficha sem partes do molde — a aba 2 nao pode travar a aba 1");
}

// 6. A cor nunca sozinha: cada estado tem texto so para leitor de tela.
for (const estado of ["sem preenchimento", "preenchimento incompleto", "preenchimento concluído"]) {
  if (!abas.includes(estado)) falhas.push(`o estado "${estado}" nao esta escrito em texto no seletor de abas`);
}
if (!/sr-only/.test(abas)) falhas.push("o seletor de abas nao tem texto exclusivo de leitor de tela");

// 7. Vazia e oca. Pintada, a ficha nova abriria com oito avisos de uma vez, e
// aviso que aparece sempre deixa de ser aviso.
if (!/vazia:\s*"border/.test(abas)) falhas.push("o estado vazio do ponto deixou de ser oco");
if (/vazia:\s*"[^"]*\bbg-(?!transparent)/.test(abas)) falhas.push("o estado vazio ganhou cor de fundo");
// Parcial e o dourado (tertiary), nao o vermelho: com a paleta Marinho & Po o
// vermelho e so de atraso, e uma aba pela metade nao esta atrasada.
if (!/parcial:\s*"bg-tertiary"/.test(abas)) falhas.push("o estado parcial saiu do token tertiary (dourado)");
if (!/completa:\s*"bg-concluido"/.test(abas)) falhas.push("o estado completo saiu do token concluido");

// 7b. A pilula veste a mesma situacao do ponto (29/12/2026), no par claro do
// mesmo token; vazia segue sem cor, que e o caso acima.
if (
  !/parcial:\s*"bg-tertiary-container text-on-tertiary-container/.test(abas) ||
  !/completa:\s*"bg-concluido-container text-on-concluido-container/.test(abas) ||
  !abas.includes("PILULA[completude]")
) {
  falhas.push("a pilula da aba deixou de levar a cor da situacao");
}

// 8. O seletor e navegacao, nao conteudo: no papel sai a folha, nunca as abas.
if (!/role="tablist"[\s\S]{0,400}nao-imprime/.test(abas) && !/nao-imprime[\s\S]{0,400}role="tablist"/.test(abas)) {
  falhas.push("o seletor de abas nao esta marcado como nao-imprime");
}

// 9. Cada aba precisa do painel que o aria-controls promete, senao o leitor de
// tela anuncia um destino que nao existe.
for (const aba of ABAS_FICHA) {
  if (!shell.includes(`id="painel-${aba.id}"`)) falhas.push(`a aba ${aba.id} nao tem painel id="painel-${aba.id}"`);
  if (!shell.includes(`aria-labelledby="aba-${aba.id}"`)) falhas.push(`o painel de ${aba.id} nao aponta para a aba`);
}
if (!/aria-controls={`painel-\$\{aba\.id\}`}/.test(abas)) falhas.push("a aba nao aponta para o painel por aria-controls");

// 9b. A ordem da tela e a do papel sao a mesma lista. O papel sai na ordem dos
// blocos do JSX, e a quebra de pagina se decide pela posicao em ABAS_FICHA:
// soltas uma da outra, imprimir duas folhas do meio daria pagina em branco na
// frente, e ninguem veria isso ate o papel sair da impressora.
const naTela = ABAS_FICHA.map((a) => a.id);
const noPapel = [...shell.matchAll(/id="painel-([a-z-]+)"/g)].map((m) => m[1]);
if (naTela.join(" ") !== noPapel.join(" ")) {
  falhas.push(`a ordem das folhas no papel (${noPapel.join(", ")}) nao e a das abas (${naTela.join(", ")})`);
}

// 10. Tela e papel escolhem folha por criterios diferentes. Se a folha fechada
// saisse com "hidden" puro, imprimir a ficha inteira daria uma pagina so.
if (!/print:flex[\s\S]*print:hidden|print:hidden[\s\S]*print:flex/.test(shell)) {
  falhas.push("a visibilidade da folha nao separa tela de impressao");
}

// 10b. O total da ficha de exemplo tem que bater com a planilha do usuario.
// E a conta inteira de ponta a ponta: dez linhas, quantidade vezes valor,
// somadas. A planilha fecha em 93,273 — e 93,27 nao e "quase": significa que
// alguem arredondou por linha, e o usuario veria um numero diferente do dele.
const totalExemplo = preCustoTotal(FICHA_EXEMPLO.materiasPrimas);
if (totalExemplo.toFixed(3) !== "93.273") {
  falhas.push(`o pre-custo da ficha de exemplo deu ${totalExemplo.toFixed(3)}, a planilha fecha em 93,273`);
}
// Linha de menos de um centavo existe de verdade (30 cm de elastex a R$ 0,03)
// e nao pode virar zero no caminho.
const elastex = FICHA_EXEMPLO.materiasPrimas.find((m) => m.nome === "ELASTEX");
if (elastex === undefined || totalDaLinha(elastex).toFixed(3) !== "0.009") {
  falhas.push("a linha de menos de um centavo do pre-custo nao sobreviveu a conta");
}
// E o total nunca e coluna: gravado, viraria um terceiro numero livre para
// discordar dos outros dois.
// Declaracao de campo, nao a palavra solta: a primeira versao desta assert
// casava com o proprio comentario do schema que diz que total nao e coluna.
if (/^\s*total\w*\s+(Decimal|Float|Int|String|BigInt)/im.test(ler("prisma/schema.prisma").split("model MateriaPrima")[1] ?? "")) {
  falhas.push("MateriaPrima ganhou coluna de total — o total e derivado");
}

// 10e. A folha Medidas do Molde da planilha do usuario, coluna por coluna:
// molde, piloto e diferenca das onze partes. Piloto e diferenca nao estao
// guardados em lugar nenhum — saem da coluna TAM 38 da folha Medidas, onde a
// planilha os repete a mao — entao esta tabela confere de ponta a ponta que a
// derivacao devolve os numeros que o usuario ve na planilha dele.
const PLANILHA_MOLDE: [string, number, number, number][] = [
  ["8", 18.2, 18, -0.2],
  ["10", 21.7, 21, -0.7],
  ["95", 4.5, 4.5, 0],
  ["16", 4, 3.5, -0.5],
  ["37", 59.5, 59.5, 0],
  ["86", 15.5, 15.5, 0],
  ["62", 57.4, 57, -0.4],
  ["80", 35, 35, 0],
  ["107", 34, 34, 0],
  ["67", 25.3, 25.5, 0.2],
  ["68", 23.8, 24.5, 0.7],
];
const prontas = FICHA_EXEMPLO.medidas.filter((m) => m.grupo === "pronta");
if (prontas.length !== PLANILHA_MOLDE.length) {
  falhas.push(`o exemplo tem ${prontas.length} partes medidas, a planilha tem ${PLANILHA_MOLDE.length}`);
}
for (const [codigo, molde, piloto, diferenca] of PLANILHA_MOLDE) {
  const m = prontas.find((x) => x.codigo === codigo);
  if (m === undefined) {
    falhas.push(`a parte de codigo ${codigo} saiu da ficha de exemplo`);
    continue;
  }
  if (m.moldeCm !== molde) falhas.push(`codigo ${codigo}: molde ${m.moldeCm}, a planilha tem ${molde}`);
  const lido = medidaDoPiloto(m, FICHA_EXEMPLO.tamanhoPiloto);
  if (lido !== piloto) falhas.push(`codigo ${codigo}: piloto derivado ${lido}, a planilha tem ${piloto}`);
  const d = diferencaDoMolde(m, FICHA_EXEMPLO.tamanhoPiloto);
  // toFixed porque 18 - 18,2 nao da exatamente -0,2 em ponto flutuante, e o
  // que a folha mostra e uma casa decimal.
  if (d === null || d.toFixed(1) !== diferenca.toFixed(1)) {
    falhas.push(`codigo ${codigo}: diferenca ${d}, a planilha tem ${diferenca}`);
  }
}
// Molde em branco nao vira diferenca: a subtracao daria a medida inteira da
// peca como se fosse erro de modelagem.
if (diferencaDoMolde({ ...prontas[0]!, moldeCm: null }, FICHA_EXEMPLO.tamanhoPiloto) !== null) {
  falhas.push("sem medida de molde a diferenca deixou de ser nula");
}
// E os dois nunca viram coluna, pela mesma razao do total do pre-custo.
// Declaracao de campo e nao a palavra solta: a assert do total ja casou uma
// vez com o proprio comentario que dizia que total nao e coluna.
if (/^\s*(piloto|diferenca)\w*\s+(Decimal|Float|Int|String|BigInt)/im.test(
  ler("prisma/schema.prisma").split("model MedidaPeca")[1] ?? "",
)) {
  falhas.push("MedidaPeca ganhou coluna de piloto ou de diferenca — os dois sao derivados");
}

// 10e-bis. A cor da planilha. Vermelho la nao quer dizer "preenchido": marca
// o que identifica a peca — referencia, descricao, colecao, os tecidos, as
// partes do molde. Nas duas folhas de medida nenhuma medida e vermelha; so a
// identificacao repetida do topo, que aqui vive na faixa da marca. A excecao e
// a diferenca do molde, que e um semaforo por sinal.
const folhaMedidas = ler("src/components/ficha/folha-medidas.tsx");
const folhaMolde = ler("src/components/ficha/folha-medidas-molde.tsx");
if (folhaMedidas.includes("text-preenchido")) {
  falhas.push("a folha de Medidas voltou a pintar medida de vermelho — na planilha vermelho identifica a peca, nao mede");
}
// Uma unica vez, dentro do semaforo: molde e piloto sao pretos como na planilha.
if ((folhaMolde.match(/text-preenchido/g) ?? []).length !== 1) {
  falhas.push("a folha Medidas do Molde usa o vermelho fora do semaforo da diferenca");
}
for (const [sinal, tinta] of [
  ["negativa", "text-preenchido"],
  ["zero", "text-on-surface-variant"],
  ["positiva", "text-primary"],
] as const) {
  if (!new RegExp(`${sinal}: "${tinta}"`).test(folhaMolde)) {
    falhas.push(`o semaforo da diferenca perdeu a tinta de ${sinal} (${tinta})`);
  }
}
// O Pre Custo tambem nao tem vermelho na planilha: custo nao identifica a
// peca. Protótipo e Descritivo continuam vermelhos la, e aqui tambem, pela
// classe ENTRADA — por isso a conferencia e por folha e nao global.
if (ler("src/components/ficha/folha-pre-custo.tsx").includes("text-preenchido")) {
  falhas.push("o Pre Custo voltou a pintar valor de vermelho — na planilha a folha inteira e preta");
}

// Valor que a folha calcula e ninguem digita sai em negrito, para se destacar
// do que foi digitado ao lado: diferenca do molde, piloto, total da linha,
// total da peca. Conferido por contagem, entao <output> novo sem RESULTADO
// esbarra aqui em vez de sair igual ao resto no papel.
for (const arquivo of readdirSync("src/components/ficha").filter((f) => f.startsWith("folha"))) {
  // Sem as linhas de import nem a propria declaracao: nelas o nome aparece
  // sem pintar nada.
  const texto = ler(`src/components/ficha/${arquivo}`)
    .replace(/^import [\s\S]*?;$/gm, "")
    .replace(/^export const RESULTADO.*$/gm, "");
  const saidas = (texto.match(/<output/g) ?? []).length;
  const negritos = (texto.match(/RESULTADO/g) ?? []).length;
  if (saidas !== negritos) {
    falhas.push(`${arquivo}: ${saidas} valor(es) calculado(s) e ${negritos} em negrito — resultado sem destaque`);
  }
}

// E as onze linhas da planilha, com a cor que ela da a cada uma: quatro
// vermelhas, cinco cinzas e duas azuis.
{
  const contagem = { negativa: 0, zero: 0, positiva: 0 };
  for (const [codigo] of PLANILHA_MOLDE) {
    const m = prontas.find((x) => x.codigo === codigo);
    if (m === undefined) continue;
    contagem[sinalDaDiferenca(diferencaDoMolde(m, FICHA_EXEMPLO.tamanhoPiloto))]++;
  }
  const esperado = { negativa: 4, zero: 5, positiva: 2 };
  for (const k of ["negativa", "zero", "positiva"] as const) {
    if (contagem[k] !== esperado[k]) {
      falhas.push(`diferencas ${k}: ${contagem[k]}, a planilha pinta ${esperado[k]}`);
    }
  }
}
// Residuo de ponto flutuante nao pode pintar de vermelho um numero que a folha
// mostra como "0 cm".
if (sinalDaDiferenca(-1e-15) !== "zero") falhas.push("um residuo de ponto flutuante virou diferenca negativa");
if (sinalDaDiferenca(18 - 18.2) !== "negativa") falhas.push("a diferenca de -0,2 deixou de ser negativa");
if (sinalDaDiferenca(null) !== "zero") falhas.push("diferenca inexistente deveria ficar neutra, nao colorida");

// 10f. Remover uma linha de medida leva o texto digitado dela junto, e as
// seguintes descem uma casa. Sem isso o que foi digitado na linha 3 reaparece
// na 4 — ja aconteceu com a largura do tecido, e aqui uma das chaves e por
// tamanho da grade, que muda.
{
  const antes = {
    grade: "36/38/40",
    "medida0.tam.36": "17",
    "medida1.tam.36": "20",
    "medida1.molde": "21,7",
    "medida2.tam.38": "4,5",
  };
  const depois = textosSemMedida(antes, 1);
  if (depois["medida1.tam.38"] !== "4,5") falhas.push("a medida da linha seguinte nao desceu uma casa");
  if (depois["medida1.molde"] !== undefined) falhas.push("o molde da linha removida ficou para tras");
  if (depois["medida0.tam.36"] !== "17") falhas.push("a linha anterior a removida mudou de lugar");
  if (depois["medida2.tam.38"] !== undefined) falhas.push("a ultima chave de texto nao saiu");
  if (depois.grade !== "36/38/40") falhas.push("remover uma medida mexeu no texto da grade");
}

// 10c. A chamada do desenho. Seta sem circulo nao tem de onde sair, e o
// corpo chega pela Server Action, nao so pela tela.
const comParte = (parte: object) => FichaTecnicaSchema.safeParse({ ...completo, partesMolde: [parte] }).success;
if (comParte({ numero: 1, nome: "ALÇA 2X", circulo: null, seta: { x: 10, y: 10 } })) {
  falhas.push("o schema aceitou seta sem circulo");
}
if (!comParte({ numero: 1, nome: "ALÇA 2X", circulo: { x: 10, y: 10 }, seta: { x: 40, y: 50 } })) {
  falhas.push("o schema recusou uma chamada completa");
}
if (!comParte({ numero: 1, nome: "ALÇA 2X", circulo: null, seta: null })) {
  falhas.push("o schema exigiu circulo — a legenda vale sem o desenho posicionado");
}
for (const fora of [{ x: -1, y: 10 }, { x: 10, y: 101 }]) {
  if (comParte({ numero: 1, nome: "ALÇA 2X", circulo: fora, seta: null })) {
    falhas.push(`o schema aceitou circulo fora da caixa: ${JSON.stringify(fora)}`);
  }
}

// 10c-bis. A maquina de estados do clique no desenho. Quatro regras que se
// contradizem com facilidade, e nenhuma delas tem botao proprio: errar uma
// so aparece com o mouse na mao.
{
  const P = (x: number, y: number) => ({ x, y });
  const vazio = { partes: [] as ParteMolde[], selecao: null, colocando: true };

  // 1. Com a ferramenta armada o clique cria a chamada numerada e ja deixa ela
  // escolhida — e o que faz o proximo clique virar seta sem botao no meio.
  const nasceu = cliqueNoDesenho(vazio, P(10, 20));
  if (nasceu.partes.length !== 1 || nasceu.partes[0]?.numero !== 1) falhas.push("o clique armado nao criou a chamada 1");
  if (nasceu.partes[0]?.circulo?.x !== 10) falhas.push("a chamada nasceu fora do ponto do clique");
  if (nasceu.partes[0]?.seta !== null) falhas.push("a chamada nasceu com seta");
  if (nasceu.selecao?.numero !== 1 || nasceu.selecao.alvo !== "circulo") falhas.push("a chamada nova nao ficou escolhida");
  if (nasceu.colocando) falhas.push("a ferramenta continuou armada e o proximo clique criaria outra chamada");

  // 2. O clique seguinte no vazio e a ponta da seta, sem passar por botao.
  const comSeta = cliqueNoDesenho(nasceu, P(60, 70));
  if (comSeta.partes[0]?.seta?.x !== 60) falhas.push("o clique seguinte nao virou a seta da chamada");
  if (comSeta.selecao !== null) falhas.push("a chamada continuou escolhida depois de ganhar a seta");

  // 3. Chamada que ja tem seta nao a move sozinha: clique no vazio perto dela
  // seria arrastar a seta sem querer.
  const depois = cliqueNoDesenho({ ...comSeta, selecao: { numero: 1, alvo: "circulo" } }, P(5, 5));
  if (depois.partes[0]?.seta?.x !== 60) falhas.push("um clique no vazio mudou a seta de uma chamada que ja tinha uma");

  // 4. Seta apagada e circulo de pe: escolher o circulo e clicar no vazio
  // refaz a seta. E o caminho de refazer, sem botao de adicionar seta.
  const semSeta = { partes: comSeta.partes.map((p) => ({ ...p, seta: null })), selecao: null, colocando: false };
  const refeita = cliqueNoDesenho({ ...semSeta, selecao: { numero: 1, alvo: "circulo" } }, P(33, 44));
  if (refeita.partes[0]?.seta?.y !== 44) falhas.push("nao da para refazer a seta escolhendo o circulo e clicando no vazio");

  // 5. Sem nada escolhido, clique no vazio so limpa a selecao.
  const nada = cliqueNoDesenho({ ...semSeta, selecao: null }, P(1, 2));
  if (nada.partes !== semSeta.partes) falhas.push("clique no vazio sem selecao mexeu nas partes");

  // 6. A numeracao continua do maior, nao do tamanho da lista: tirar a parte 7
  // nao pode fazer a proxima nascer 7 e apontar para o recorte errado.
  const salteadas = { partes: [{ numero: 9, nome: "x", circulo: P(1, 1), seta: null }], selecao: null, colocando: true };
  if (cliqueNoDesenho(salteadas, P(2, 2)).partes[1]?.numero !== 10) {
    falhas.push("a chamada nova nao continuou do maior numero");
  }
}

// 10c-ter. Os atalhos e o que saiu da tela. Sem botao de adicionar seta e sem
// botao de adicionar parte: descricao so nasce pelo desenho, com circulo.
const tela = ler("src/components/ficha/folha-descritivo.tsx");
if (/Adicionar seta|>\s*Seta\s*</.test(tela)) falhas.push("voltou um botao de adicionar seta");
if (/>\s*Parte\s*</.test(tela)) falhas.push("voltou um botao de adicionar parte avulsa na lista");
if (!/e\.key === "Delete"/.test(tela)) falhas.push("Delete deixou de apagar a seta escolhida");
// Sem isto a seta nao recebe clique: no padrao do SVG um traco transparente
// nao e alvo de ponteiro, e a linha larga de acerto nao pega nada — entao nao
// da para escolher a seta, e o Delete fica sem o que apagar.
if (!/pointerEvents="stroke"/.test(tela)) falhas.push("a area de acerto da seta nao testa o traco — a seta deixa de ser clicavel");
if (!/ctrlKey \|\| e\.metaKey/.test(tela) || !/"z"/.test(tela)) falhas.push("Ctrl+Z deixou de desfazer");
// Atalho que rouba o Delete e o desfazer de dentro de um campo de texto e
// defeito pior que nao ter atalho.
if (!/HTMLInputElement|HTMLTextAreaElement/.test(tela)) {
  falhas.push("os atalhos nao poupam os campos de texto — Ctrl+Z tomaria o desfazer do navegador");
}

// 10d. A chamada fica sobre um desenho, nao sobre a superficie do sistema:
// cor de tema a faria sumir no modo noturno e divergir do papel. Hex cru,
// como a marcacao do croqui ja faz.
const descritivo = ler("src/components/ficha/folha-descritivo.tsx");
if (!/const TINTA = HEX_MARCACAO\.vermelho;/.test(descritivo)) {
  falhas.push("a tinta da chamada saiu do hex cru da marcacao — no escuro ela troca de cor e o papel discorda");
}
if (/(stroke|fill)=\{?["`]?(hsl\(var|text-|bg-)/.test(descritivo)) {
  falhas.push("a chamada usa token de tema para pintar sobre o desenho");
}

// 11. Linha em branco e defeito, nao rascunho silencioso: ela vira pendencia
// em vez de chegar vazia na faccao.
if (pendencias({ ...completo, partesMolde: [...completo.partesMolde, { numero: 99, nome: "", circulo: null, seta: null }] }).length === 0) {
  falhas.push("parte do molde em branco nao vira pendencia");
}

// 12. E a pendencia e da ficha inteira: ela trava o Salvar de todas as abas.
// Mostrada dentro de uma folha, some ao trocar de aba — e o botao fica
// apagado sem nada na tela dizendo por que.
if (!shell.includes("pendencias(f)")) falhas.push("o shell nao calcula as pendencias da ficha");
for (const arquivo of readdirSync("src/components/ficha").filter((f) => f.startsWith("folha-"))) {
  if (ler(`src/components/ficha/${arquivo}`).includes("pendencias(")) {
    falhas.push(`${arquivo} mostra pendencia dentro da folha — some quando a pessoa troca de aba`);
  }
}

// 13. Folha vazia nao gasta papel. Na ficha 0242027 o Descritivo do Molde e as
// Imagens saiam como duas paginas de A4 com so a faixa do topo. O criterio e o
// mesmo ponto oco da aba, para o papel e a tela nao discordarem sobre o que e
// "vazia".
{
  const ids = ABAS_FICHA.map((a) => a.id);
  const todas = (e: Completude) =>
    Object.fromEntries(ids.map((id) => [id, e])) as Record<AbaFicha, Completude>;

  const mistura = todas("vazia");
  mistura.prototipo = "completa";
  mistura.medidas = "parcial";
  const saem = folhasNoPapel(ids, mistura);
  if (saem.join() !== "prototipo,medidas") {
    falhas.push(`folha vazia foi para o papel: saiu "${saem.join()}" em vez de "prototipo,medidas"`);
  }

  // A borda: ficha nova, tudo vazio. Ai a folha em branco e o produto — e
  // tambem como se tira uma folha avulsa para preencher a mao na prova.
  if (folhasNoPapel(ids, todas("vazia")).length !== ids.length) {
    falhas.push("ficha inteiramente vazia nao imprimiu nada: a folha em branco para preencher a mao sumiu");
  }
  // E marcar uma folha vazia so, no dialogo, tem de dar essa folha.
  if (folhasNoPapel(["imagens"], todas("vazia")).join() !== "imagens") {
    falhas.push("marcar so uma folha vazia nao imprimiu nada: nao da mais para tirar a folha em branco avulsa");
  }
  // Nao mexe em quem tem conteudo.
  if (folhasNoPapel(ids, todas("parcial")).length !== ids.length) {
    falhas.push("folha com conteudo ficou de fora do papel");
  }
}

// E a decisao e uma so: o shell nao pode voltar a olhar "impressas" direto,
// senao a quebra de pagina abre uma folha em branco antes da primeira que sai.
if (/impressas\.includes\(/.test(shell)) {
  falhas.push("o shell escolhe folha pelo 'impressas' cru — folha vazia volta ao papel e a quebra de pagina erra a primeira");
}

// 14. Tira escrita e tira com qualquer um dos cinco campos: e esse "qualquer"
// que decide se Tiras/Rolote e Vies vao para o papel. Um campo so, e o bloco
// sai inteiro — os outros quatro em branco vao junto, porque ali o branco e a
// resposta.
if (tiraEscrita(tiraVazia())) falhas.push("tira sem nenhum campo contou como escrita: o bloco vazio volta ao papel");
if (tiraEscrita({ ...tiraVazia(), sentido: "   " })) {
  falhas.push("tira so com espaco contou como escrita: o bloco em branco volta ao papel");
}
for (const campo of ["comprimentoLargura", "sentido", "tecido", "aparelho", "quantidade"] as const) {
  if (!tiraEscrita({ ...tiraVazia(), [campo]: "x" })) {
    falhas.push(`tira com ${campo} preenchido nao contou como escrita: o bloco sumiria do papel com dado dentro`);
  }
}

if (falhas.length) {
  console.error(`abas: ${falhas.length} falha(s)`);
  for (const f of falhas) console.error(`  - ${f}`);
  process.exit(1);
}
console.log(
  `abas: ${ABAS_FICHA.length} abas, pre-custo de exemplo em R$ ${totalExemplo.toFixed(3)} e as ${PLANILHA_MOLDE.length} diferencas de molde como na planilha, piloto e diferenca derivados, medida presa ao nome do tamanho, os tres estados alcancaveis em cada aba, vazio oco, estado tambem em texto, cada aba com seu painel, o schema recusa numero de parte repetido, tira escrita e tira com qualquer um dos cinco campos, e folha vazia nao vai para o papel (menos quando a ficha inteira esta vazia, que e a folha em branco para preencher a mao).`,
);
