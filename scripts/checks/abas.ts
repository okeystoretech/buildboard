// A ficha virou oito folhas da mesma peca. Duas coisas quebram calado aqui.
// Uma: a cor da aba e derivada, e uma aba que nunca sai de "parcial" (ou que
// ja nasce verde) mente sobre o que falta — e ninguem repara, porque a tela
// continua funcionando. Duas: a cor e o unico sinal se o estado nao for dito
// em texto, e quem nao distingue as cores perde a informacao inteira.
import { readdirSync } from "node:fs";
import { ler } from "../ler";
import {
  ABAS_FICHA,
  FICHA_EXEMPLO,
  FichaTecnicaSchema,
  RASCUNHO_VAZIO,
  cliqueNoDesenho,
  completudeDaAba,
  pendencias,
  preCustoTotal,
  totalDaLinha,
  type AbaFicha,
  type Completude,
  type FichaTecnica,
  type ParteMolde,
} from "@/lib/ficha";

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

esperar("descritivo-molde", { ...completo, partesMolde: [], molde: null }, "vazia", "nem partes nem desenho");
esperar("descritivo-molde", { ...completo, molde: null }, "parcial", "partes sem desenho");
esperar("descritivo-molde", { ...completo, partesMolde: [] }, "parcial", "desenho sem partes");
esperar("descritivo-molde", completo, "completa", "partes e desenho");

// 2. A marca ja vem escolhida quando a ficha nasce: conta-la como
// preenchimento deixaria toda ficha nova em amarelo no primeiro segundo.
esperar("prototipo", { ...RASCUNHO_VAZIO, marca: "Lov Club" }, "vazia", "so a marca trocada");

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
if (!/parcial:\s*"bg-atrasado"/.test(abas)) falhas.push("o estado parcial saiu do token atrasado");
if (!/completa:\s*"bg-concluido"/.test(abas)) falhas.push("o estado completo saiu do token concluido");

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

if (falhas.length) {
  console.error(`abas: ${falhas.length} falha(s)`);
  for (const f of falhas) console.error(`  - ${f}`);
  process.exit(1);
}
console.log(
  `abas: ${ABAS_FICHA.length} abas, pre-custo de exemplo em R$ ${totalExemplo.toFixed(3)} como na planilha, os tres estados alcancaveis em cada uma, vazio oco, estado tambem em texto, cada aba com seu painel, e o schema recusa numero de parte repetido.`,
);
