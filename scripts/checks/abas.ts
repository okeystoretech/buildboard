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
  completudeDaAba,
  pendencias,
  preCustoTotal,
  totalDaLinha,
  type AbaFicha,
  type Completude,
  type FichaTecnica,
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
