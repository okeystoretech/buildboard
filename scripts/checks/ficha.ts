// A ficha e contrato (PRODUCT.md): campo vazio e defeito, nao detalhe. Estas
// asserts guardam as regras que o schema promete — se alguem afrouxar o zod
// para "fazer salvar", o portao reprova antes de uma ficha mentirosa chegar
// na faccao.
import {
  FichaTecnicaSchema,
  MarcacaoSchema,
  FICHA_EXEMPLO,
  interpretarGrade,
  interpretarDecimal,
  saidaDaSeta,
  ABAS_FICHA,
  CORES_MARCACAO,
  ESCALA_MARCACAO,
  MAXIMO_COMBINACAO,
  HEX_MARCACAO,
  MARCACAO_PADRAO,
  TAMANHOS_MARCACAO,
  marcacaoDegenerada,
  marcacaoEm,
  moverMarcacao,
  caminhoSuave,
  pontoNoRabisco,
  FERRAMENTAS_CROQUI,
  FERRAMENTAS_IMAGENS,
  TETO_PONTOS_RABISCO,
  DISTANCIA_MINIMA_RABISCO,
  rascunhoDaPasta,
  RASCUNHO_VAZIO,
  pendencias,
  TECIDOS_POR_FOLHA,
  AVIAMENTOS_POR_FOLHA,
  emFolhas,
  tituloAlteracao,
  comLinhasProntas,
  semLinhasVazias,
  completudeDaAba,
  mudancasDeLiberacao,
} from "@/lib/ficha";
import { MARCAS, marcaPorSlug } from "@/lib/marcas";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { ler } from "../ler";
import { reviver, textosIniciais, textosSemTecido } from "@/lib/rascunho";
import { altDoArquivo, ehImagem } from "@/lib/imagem";

const falhas: string[] = [];
let recusadas = 0;
const recusa = (rotulo: string, ficha: unknown) => {
  recusadas++;
  if (FichaTecnicaSchema.safeParse(ficha).success) falhas.push(`${rotulo}: o schema aceitou e devia recusar`);
};

const base = FichaTecnicaSchema.safeParse(FICHA_EXEMPLO);
if (!base.success) falhas.push(`FICHA_EXEMPLO nao passa no schema: ${base.error.issues.map((i) => i.message).join("; ")}`);

recusa("referencia em branco", { ...FICHA_EXEMPLO, referencia: "   " });
recusa("descricao vazia", { ...FICHA_EXEMPLO, descricao: "" });
recusa("grade vazia", { ...FICHA_EXEMPLO, grade: [], tamanhoPiloto: "38" });
recusa("piloto fora da grade", { ...FICHA_EXEMPLO, grade: ["36", "40"], tamanhoPiloto: "38" });
recusa("sem tecido", { ...FICHA_EXEMPLO, tecidos: [] });
recusa("consumo zero", {
  ...FICHA_EXEMPLO,
  tecidos: [{ ...FICHA_EXEMPLO.tecidos[0], consumoM: 0 }],
});
recusa("largura negativa", {
  ...FICHA_EXEMPLO,
  tecidos: [{ ...FICHA_EXEMPLO.tecidos[0], larguraM: -1 }],
});

// Marcacao e porcentagem da caixa do croqui: fora de 0..100 ela imprime fora
// da folha, e tipo desconhecido viria de rascunho corrompido.
const qBase = { tipo: "quadrado", ...MARCACAO_PADRAO, x: 10, y: 10, w: 20, h: 10 };
recusa("marcacao fora da caixa", { ...FICHA_EXEMPLO, marcacoes: [{ ...qBase, x: -5 }] });
recusa("marcacao acima de 100", { ...FICHA_EXEMPLO, marcacoes: [{ ...qBase, w: 140 }] });
recusa("tipo de marcacao desconhecido", { ...FICHA_EXEMPLO, marcacoes: [{ ...qBase, tipo: "circulo" }] });
recusa("cor de marcacao fora da lista", { ...FICHA_EXEMPLO, marcacoes: [{ ...qBase, cor: "rosa-choque" }] });
recusa("tamanho de marcacao fora da lista", { ...FICHA_EXEMPLO, marcacoes: [{ ...qBase, tamanho: "gg" }] });

// Data em aberto e legitima: a prova pode nao ter sido marcada ainda.
// A legenda saiu da tela: imagem sem titulo tem de gravar, ou o Salvar trava.
if (!FichaTecnicaSchema.safeParse({ ...FICHA_EXEMPLO, imagens: [{ titulo: "", imagem: null, marcacoes: [] }] }).success) {
  falhas.push("imagem auxiliar sem titulo devia ser aceita: a tela nao tem mais onde escreve-lo");
}
if (!FichaTecnicaSchema.safeParse({ ...FICHA_EXEMPLO, dataProva: null }).success) {
  falhas.push("data de prova nula devia ser aceita");
}

if (tituloAlteracao(0) !== "1ª Alteração") falhas.push(`tituloAlteracao(0) deu "${tituloAlteracao(0)}"`);
if (tituloAlteracao(2) !== "3ª Alteração") falhas.push(`tituloAlteracao(2) deu "${tituloAlteracao(2)}"`);

// A ficha de exemplo e o que o seed grava: invalida aqui, invalida no banco.
// A unicidade da referencia nao e mais assunto deste portao — virou chave
// primaria, e o Postgres recusa a duplicata. A tolerancia a espaco e caixa na
// busca tambem saiu: agora e consulta, e quem a testa e o portao do banco.
{
  const r = FichaTecnicaSchema.safeParse(FICHA_EXEMPLO);
  if (!r.success) falhas.push(`FICHA_EXEMPLO invalida: ${r.error.issues.map((i) => i.message).join("; ")}`);
}

// O rascunho tem que ser recusado: ficha em branco nao vira contrato.
if (FichaTecnicaSchema.safeParse(RASCUNHO_VAZIO).success) {
  falhas.push("RASCUNHO_VAZIO passou no schema — rascunho incompleto nao pode ser salvavel");
}
if (RASCUNHO_VAZIO.alteracoes.length !== FICHA_EXEMPLO.alteracoes.length) {
  falhas.push("rascunho e ficha preenchida precisam ter as mesmas pautas de alteracao");
}

// Quem digita vem da planilha e separa a grade de um jeito diferente cada vez.
const grade = (t: string) => interpretarGrade(t).join("|");
if (grade("36/38/40") !== "36|38|40") falhas.push(`grade por barra: ${grade("36/38/40")}`);
if (grade("36 / 38 / 40") !== "36|38|40") falhas.push(`grade com espaco: ${grade("36 / 38 / 40")}`);
if (grade("36,38,40") !== "36|38|40") falhas.push(`grade por virgula: ${grade("36,38,40")}`);
// Digitacao no meio do caminho nao pode inventar tamanho vazio.
if (grade("36/") !== "36") falhas.push(`grade incompleta: ${grade("36/")}`);
if (grade("") !== "") falhas.push("grade vazia devia dar lista vazia");

// Metragem em pt-BR entra com virgula; sem isso o consumo do lote sai zerado.
if (interpretarDecimal("1,44") !== 1.44) falhas.push(`metros virgula: ${interpretarDecimal("1,44")}`);
if (interpretarDecimal("1.44") !== 1.44) falhas.push(`metros ponto: ${interpretarDecimal("1.44")}`);
if (interpretarDecimal(" 0,3 ") !== 0.3) falhas.push(`metros com espaco: ${interpretarDecimal(" 0,3 ")}`);
if (interpretarDecimal("abc") !== 0) falhas.push("metros invalido devia dar 0");
if (interpretarDecimal("-2") !== 0) falhas.push("metragem negativa devia dar 0");

// O campo devolve o valor escrito do jeito da casa quando perde o foco, e e
// esse texto que volta a ser lido na proxima tecla: sem tirar a unidade, uma
// segunda edicao zeraria o valor que ja estava certo.
if (interpretarDecimal("R$ 8,00") !== 8) falhas.push(`reais de volta: ${interpretarDecimal("R$ 8,00")}`);
if (interpretarDecimal("R$ 1.079,90") !== 1079.9) falhas.push(`milhar em reais: ${interpretarDecimal("R$ 1.079,90")}`);
if (interpretarDecimal("17,5 cm") !== 17.5) falhas.push(`centimetros de volta: ${interpretarDecimal("17,5 cm")}`);
if (interpretarDecimal("") !== 0) falhas.push("campo em branco devia dar 0");

// A marca nao e mais segmento de rota (a pasta e), mas continua sendo a chave
// da cor da ficha e o nome que sai impresso: slug duplicado ou com caractere
// que a URL escaparia continua sendo defeito de cadastro.
const slugs = new Set<string>();
for (const m of MARCAS) {
  if (marcaPorSlug(m.slug)?.nome !== m.nome) falhas.push(`marcaPorSlug recusou ${m.slug}`);
  if (slugs.has(m.slug)) falhas.push(`slug duplicado em MARCAS: ${m.slug}`);
  slugs.add(m.slug);
  if (!/^[a-z0-9-]+$/.test(m.slug)) falhas.push(`slug ${m.slug} tem caractere que a URL escaparia`);
}
// "LOV CLUB" e o nome, "lov-club" e o slug: so o segundo abre a rota.
if (marcaPorSlug("LOV CLUB") !== null) falhas.push("marcaPorSlug casou pelo nome, devia casar so pelo slug");
if (marcaPorSlug(" OKEY ")?.nome !== "OKEY") falhas.push("marcaPorSlug devia tolerar espaco e caixa no slug");
if (marcaPorSlug("marca-pirata") !== null) falhas.push("marcaPorSlug aceitou marca fora da lista");
if (marcaPorSlug(null) !== null) falhas.push("marcaPorSlug aceitou null");

// Rascunho novo: a marca e a referencia da pasta entram, e o tecido da
// planilha abre. A referencia preenchida nao torna a ficha salvavel — ela
// continua faltando descricao, colecao, grade e o resto do contrato.
for (const m of MARCAS) {
  const r = rascunhoDaPasta(m, "0012026");
  if (r.marca !== m.nome) falhas.push(`rascunhoDaPasta(${m.slug}) nao gravou a marca`);
  if (r.referencia !== "0012026") falhas.push(`rascunhoDaPasta(${m.slug}) nao gravou a referencia da pasta`);
  if (r.tecidos.length !== 1) falhas.push(`rascunhoDaPasta(${m.slug}) devia abrir com um tecido so`);
  if (FichaTecnicaSchema.safeParse(r).success) falhas.push(`rascunhoDaPasta(${m.slug}) nao pode ser salvavel vazio`);
  // A pendencia fala a lingua da ficha, nao o nome da propriedade.
  if (!pendencias(r).includes("Descrição")) falhas.push(`pendencias(${m.slug}) nao cita Descrição`);
  if (pendencias(r).includes("Referência")) falhas.push(`pendencias(${m.slug}) cobra referencia que a pasta ja deu`);
}

// O texto cru da grade e da metragem tem que nascer do valor ja preenchido.
const textos = textosIniciais(FICHA_EXEMPLO);
if (textos.grade !== "36/38/40") falhas.push(`textosIniciais grade: ${textos.grade}`);
if (textos["tecido0.largura"] !== "1,44") falhas.push(`textosIniciais largura: ${textos["tecido0.largura"]}`);
if (textos["tecido1.consumo"] !== "0,3") falhas.push(`textosIniciais consumo: ${textos["tecido1.consumo"]}`);
if (textosIniciais(RASCUNHO_VAZIO).grade !== "") falhas.push("rascunho vazio devia nascer com grade em branco");

// Ao remover um tecido do meio, o texto cru dos seguintes tem que subir com
// eles: senao a largura digitada no tecido 3 aparece no 2.
const tres = { "tecido0.largura": "1,44", "tecido1.largura": "1,5", "tecido2.largura": "1,6" };
const semMeio = textosSemTecido(tres, 1, 3);
if (semMeio["tecido0.largura"] !== "1,44") falhas.push("textosSemTecido mexeu no tecido antes do removido");
if (semMeio["tecido1.largura"] !== "1,6") falhas.push(`textosSemTecido nao subiu o seguinte: ${semMeio["tecido1.largura"]}`);
if ("tecido2.largura" in semMeio) falhas.push("textosSemTecido deixou a chave do ultimo tecido para tras");

// A marcacao nunca sai da caixa do croqui, nem arrastada nem pelo teclado.
const q = { ...marcacaoEm("quadrado", 20, 20), w: 28, h: 18 };
if (q.tipo !== "quadrado") falhas.push("marcacaoEm nao respeitou o tipo");
const qEsq = moverMarcacao(q, "mover", -999, -999);
if (qEsq.tipo === "quadrado" && (qEsq.x !== 0 || qEsq.y !== 0)) falhas.push("quadrado passou da borda esquerda");
const qDir = moverMarcacao(q, "mover", 999, 999);
if (qDir.tipo === "quadrado" && qDir.x + qDir.w !== 100) falhas.push("quadrado passou da borda direita");
const qGrande = moverMarcacao(q, "tamanho", 999, 999);
if (qGrande.tipo === "quadrado" && (qGrande.x + qGrande.w !== 100 || qGrande.y + qGrande.h !== 100)) {
  falhas.push("quadrado cresceu para fora da caixa");
}
const qMinimo = moverMarcacao(q, "tamanho", -999, -999);
if (qMinimo.tipo === "quadrado" && (qMinimo.w !== 3 || qMinimo.h !== 3)) falhas.push("quadrado encolheu a zero");

const seta = { ...marcacaoEm("seta", 20, 20), x2: 50, y2: 45 };
const setaMovida = moverMarcacao(seta, "mover", 999, 0);
if (setaMovida.tipo === "seta") {
  const comprimento = setaMovida.x2 - setaMovida.x;
  if (seta.tipo === "seta" && Math.abs(comprimento - (seta.x2 - seta.x)) > 0.001) {
    falhas.push("mover a seta inteira mudou o comprimento dela");
  }
  if (Math.max(setaMovida.x, setaMovida.x2) !== 100) falhas.push("seta parou antes ou depois da borda");
}
const pontaFora = moverMarcacao(seta, "p2", 999, -999);
if (pontaFora.tipo === "seta" && (pontaFora.x2 !== 100 || pontaFora.y2 !== 0)) falhas.push("ponta da seta saiu da caixa");
// --- As ferramentas da aba Imagens: linha reta e rabisco ------------------
//
// A linha reta guarda os mesmos quatro numeros da seta e por isso nao ganha
// conta propria: ela tem de atravessar as mesmas funcoes. Se um dia alguem
// lhe der campos proprios, e aqui que aparece.
const linha = { ...marcacaoEm("linha", 10, 10), x2: 40, y2: 30 };
if (linha.tipo !== "linha") falhas.push("marcacaoEm nao criou a linha reta");
const linhaMovida = moverMarcacao(linha, "mover", 999, 0);
if (linhaMovida.tipo === "linha" && linhaMovida.x2 !== 100) {
  falhas.push("a linha reta nao parou na borda: ela anda pelas mesmas contas da seta");
}
if (marcacaoDegenerada(linha)) falhas.push("linha reta de verdade tratada como degenerada");
if (!marcacaoDegenerada(marcacaoEm("linha", 10, 10))) {
  falhas.push("linha de comprimento zero devia ser degenerada: clique sem arrastar nao deixa lixo");
}

// O rabisco nasce com o ponto repetido porque o schema pede dois, e o segundo
// e trocado no primeiro movimento — somado, todo traco carregaria um ponto
// morto na origem.
const nasce = marcacaoEm("rabisco", 10, 10);
if (nasce.tipo !== "rabisco" || nasce.pontos.length !== 2) {
  falhas.push("o rabisco nao nasce com os dois pontos que o schema exige");
}
const primeiroAndar = pontoNoRabisco(nasce, 20, 20);
if (primeiroAndar.tipo === "rabisco") {
  if (primeiroAndar.pontos.length !== 2) falhas.push("o rabisco somou um ponto em vez de trocar o gemeo do nascimento");
  if (primeiroAndar.pontos[1].x !== 20) falhas.push("o rabisco nao seguiu o ponteiro no primeiro movimento");
}
// A correcao leve do rabisco (28/12/2026): as pontas ficam exatas e o
// tremido de um zigue-zague fino se achata, em vez de virar quina.
const zigue = caminhoSuave([{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 0 }, { x: 3, y: 1 }, { x: 4, y: 0 }]);
const controles = [...zigue.matchAll(/Q(\S+) (\S+) /g)].map((c) => Number(c[2]));
if (!zigue.startsWith("M0 0") || !zigue.endsWith("L4 0")) falhas.push(`o rabisco suavizado tirou as pontas do lugar: ${zigue}`);
if (controles.length !== 3 || controles.some((y) => Math.abs(y - 0.5) > 1e-9)) {
  falhas.push(`o rabisco suavizado nao achatou o tremido: ${zigue}`);
}
if (caminhoSuave([{ x: 1, y: 2 }, { x: 3, y: 4 }]) !== "M1 2 L3 4") falhas.push("o rabisco de dois pontos deixou de ser reto");
// Amostragem por distancia: sem ela um traco lento vira um ponto por quadro.
const perto = pontoNoRabisco(primeiroAndar, 20 + DISTANCIA_MINIMA_RABISCO / 2, 20);
if (perto.tipo === "rabisco" && perto.pontos.length !== 2) {
  falhas.push("o rabisco aceitou um ponto colado no anterior: a amostragem por distancia sumiu");
}
const longe = pontoNoRabisco(primeiroAndar, 30, 30);
if (longe.tipo === "rabisco" && longe.pontos.length !== 3) falhas.push("o rabisco nao aceitou um ponto distante");
// O teto e a rede por baixo da amostragem: sem ele o rascunho e o banco
// engordam com precisao que o olho nao distingue.
let cheio = marcacaoEm("rabisco", 0, 0);
for (let k = 0; k < TETO_PONTOS_RABISCO + 50; k++) cheio = pontoNoRabisco(cheio, (k * 7) % 100, (k * 13) % 100);
if (cheio.tipo === "rabisco" && cheio.pontos.length > TETO_PONTOS_RABISCO) {
  falhas.push(`o rabisco passou do teto: ${cheio.pontos.length} pontos`);
}
if (cheio.tipo === "rabisco" && !MarcacaoSchema.safeParse(cheio).success) {
  falhas.push("o rabisco no teto nao valida: o teto do schema e o do acrescimo discordam");
}
// Ponto fora da caixa e preso na borda, como toda marcacao.
const forcado = pontoNoRabisco(marcacaoEm("rabisco", 50, 50), 999, -999);
if (forcado.tipo === "rabisco" && (forcado.pontos[1].x !== 100 || forcado.pontos[1].y !== 0)) {
  falhas.push("o rabisco aceitou ponto fora da caixa: a anotacao sairia do papel");
}
// Anda inteiro e para na borda pelo ponto que chega primeiro.
const traco = { ...marcacaoEm("rabisco", 10, 10), pontos: [{ x: 10, y: 10 }, { x: 30, y: 40 }] };
const tracoMovido = moverMarcacao(traco, "mover", 999, 0);
if (tracoMovido.tipo === "rabisco") {
  if (tracoMovido.pontos[1].x !== 100) falhas.push("o rabisco nao parou na borda ao ser movido");
  if (tracoMovido.pontos[0].x !== 80) falhas.push("o rabisco se deformou ao andar: os pontos tem de manter a distancia entre si");
}
// Degenerado pelo caminho andado, e nao pela distancia entre as pontas: um
// traco circular comeca e termina no mesmo lugar e e anotacao legitima.
const circular = {
  ...marcacaoEm("rabisco", 50, 50),
  pontos: [{ x: 50, y: 50 }, { x: 60, y: 50 }, { x: 60, y: 60 }, { x: 50, y: 60 }, { x: 50, y: 50 }],
};
if (marcacaoDegenerada(circular)) falhas.push("rabisco fechado tratado como degenerado: o que conta e o caminho andado");
if (!marcacaoDegenerada(marcacaoEm("rabisco", 50, 50))) falhas.push("rabisco sem caminho devia ser degenerado");
// O schema fecha as duas pontas do tamanho da lista.
if (MarcacaoSchema.safeParse({ ...MARCACAO_PADRAO, tipo: "rabisco", pontos: [{ x: 1, y: 1 }] }).success) {
  falhas.push("o schema aceitou rabisco de um ponto so, que nao e traco nenhum");
}

// Que folha oferece o que. A seta e do croqui, onde se aponta um detalhe da
// peca; na aba Imagens marca-se o caminho de uma medida, e ali a ponta nao
// diz nada. Trocar isto em silencio e o jeito de a aba voltar a ter seta.
if (FERRAMENTAS_IMAGENS.includes("seta" as never)) {
  falhas.push("a aba Imagens voltou a oferecer seta");
}
for (const t of ["linha", "rabisco"] as const) {
  if (!FERRAMENTAS_IMAGENS.includes(t)) falhas.push(`a aba Imagens perdeu a ferramenta ${t}`);
  if (FERRAMENTAS_CROQUI.includes(t as never)) falhas.push(`o croqui ganhou ${t}, que e ferramenta da aba Imagens`);
}
if (!FERRAMENTAS_CROQUI.includes("seta")) falhas.push("o croqui perdeu a seta da nota");
const imagensTsx = ler("src/components/ficha/folha-imagens.tsx");
if (!/ferramentas=\{FERRAMENTAS_IMAGENS\}/.test(imagensTsx)) {
  falhas.push("a aba Imagens nao passa as suas ferramentas: ela cai nas do croqui e a seta volta");
}
// A seta da nota nao e ferramenta de barra: ela nasce do clique seguinte a
// uma nota recem-criada. Sem prender esse ramo a lista, a aba Imagens perde
// a seta do botao e continua ganhando a seta pelo clique.
if (!/ferramentas\.includes\("seta"\)[\s\S]{0,160}seta === null/.test(ler("src/components/ficha/croqui.tsx"))) {
  falhas.push("o clique que aponta a seta da nota nao olha a lista de ferramentas: a aba Imagens ganha seta pelo clique");
}

// Desenhar: a forma nasce sem tamanho no ponto do clique e o retangulo cresce
// para qualquer lado, inclusive para tras, como nas formas do PowerPoint.
const nova = marcacaoEm("quadrado", 40, 40);
if (nova.tipo === "quadrado" && (nova.w !== 0 || nova.h !== 0)) falhas.push("marcacaoEm nasceu com tamanho");
if (!marcacaoDegenerada(nova)) falhas.push("forma de tamanho zero devia ser degenerada e nao sobrar no croqui");
const paraTras = moverMarcacao(nova, "desenhar", -15, -10);
if (paraTras.tipo === "quadrado") {
  if (paraTras.x !== 25 || paraTras.y !== 30) falhas.push(`desenhar para tras nao reancorou: ${paraTras.x},${paraTras.y}`);
  if (paraTras.w !== 15 || paraTras.h !== 10) falhas.push(`desenhar para tras deu tamanho ${paraTras.w}x${paraTras.h}`);
  if (marcacaoDegenerada(paraTras)) falhas.push("quadrado desenhado de verdade foi tratado como degenerado");
}
const paraFrente = moverMarcacao(nova, "desenhar", 30, 20);
if (paraFrente.tipo === "quadrado" && (paraFrente.x !== 40 || paraFrente.w !== 30)) {
  falhas.push("desenhar para frente nao cresceu a partir do clique");
}
const estourando = moverMarcacao(marcacaoEm("quadrado", 90, 90), "desenhar", 50, 50);
if (estourando.tipo === "quadrado" && (estourando.x + estourando.w > 100 || estourando.y + estourando.h > 100)) {
  falhas.push("quadrado desenhado passou da caixa");
}
const setaNova = marcacaoEm("seta", 30, 30);
if (!marcacaoDegenerada(setaNova)) falhas.push("seta de comprimento zero devia ser degenerada");
const setaDesenhada = moverMarcacao(setaNova, "desenhar", 25, 15);
if (setaDesenhada.tipo === "seta" && (setaDesenhada.x2 !== 55 || setaDesenhada.y2 !== 45)) {
  falhas.push("desenhar a seta nao levou a ponta junto com o ponteiro");
}
if (marcacaoDegenerada(setaDesenhada)) falhas.push("seta desenhada de verdade foi tratada como degenerada");

// Formatacao: toda cor e todo tamanho da lista precisam ter valor de desenho,
// senao a marcacao sai sem cor ou sem traco na tela e no papel.
for (const c of CORES_MARCACAO) {
  if (!/^#[0-9A-F]{6}$/i.test(HEX_MARCACAO[c] ?? "")) falhas.push(`cor ${c} sem hex de desenho`);
}
for (const t of TAMANHOS_MARCACAO) {
  const e = ESCALA_MARCACAO[t];
  if (!e || e.traco <= 0 || e.fonte <= 0) falhas.push(`tamanho ${t} sem traco e fonte`);
}
if (!CORES_MARCACAO.includes(MARCACAO_PADRAO.cor)) falhas.push("a cor padrao da marcacao nao esta na lista");
if (!TAMANHOS_MARCACAO.includes(MARCACAO_PADRAO.tamanho)) falhas.push("o tamanho padrao da marcacao nao esta na lista");
// A marcacao antiga, gravada antes da formatacao existir, tem que completar.
const completada = { ...MARCACAO_PADRAO, ...{ tipo: "quadrado", x: 1, y: 1, w: 9, h: 9 } };
if (!MarcacaoSchema.safeParse(completada).success) falhas.push("marcacao antiga + padrao nao passa no schema");

// O dialogo de impressao lista abas: id duplicado imprimiria a mesma duas vezes.
// Tipo alargado de proposito: com `as const` de um item o TS sabe o tamanho e
// reclama da comparacao, mas a regra vale para a lista que vai crescer.
const abas: readonly { readonly id: string; readonly nome: string }[] = ABAS_FICHA;
if (abas.length === 0) falhas.push("ABAS_FICHA vazia: o dialogo de impressao nasceria sem nada para marcar");
if (new Set(abas.map((a) => a.id)).size !== abas.length) falhas.push("id de aba duplicado em ABAS_FICHA");
for (const a of abas) if (a.nome.trim() === "") falhas.push(`aba ${a.id} sem nome para o dialogo mostrar`);

// Croqui vira data URL no rascunho: sem reduzir, foto de celular estoura a cota.
// Redimensionar virou trabalho do sharp no servidor; quem prova e o portao
// do croqui, contra imagem de verdade em vez de uma conta reimplementada.
if (ehImagem("application/pdf")) falhas.push("ehImagem aceitou PDF no croqui");
if (!ehImagem("image/webp")) falhas.push("ehImagem recusou webp");
if (altDoArquivo("vestido_flacon.png") !== "Croqui vestido flacon") falhas.push(`altDoArquivo: ${altDoArquivo("vestido_flacon.png")}`);
if (altDoArquivo(".png") !== "Croqui anexado") falhas.push("altDoArquivo devia ter texto de reserva");

// Tecidos em folhas de dois: o que sobra vai para a proxima folha, e nenhum
// tecido pode sumir nem aparecer duas vezes no caminho.
const folhasDe = (n: number) => emFolhas(Array.from({ length: n }, (_, k) => k));
const comoTexto = (v: unknown) => JSON.stringify(v);
if (comoTexto(folhasDe(0)) !== comoTexto([[]])) falhas.push("ficha sem tecido perdeu a secao Base");
if (comoTexto(folhasDe(2)) !== comoTexto([[0, 1]])) falhas.push("dois tecidos deviam caber numa folha");
if (comoTexto(folhasDe(3)) !== comoTexto([[0, 1], [2]])) falhas.push("o terceiro tecido devia ir para a folha 2");
if (comoTexto(folhasDe(5)) !== comoTexto([[0, 1], [2, 3], [4]])) falhas.push("cinco tecidos deviam dar tres folhas");
// O mesmo corte serve os aviamentos, com outro tamanho de folha: a 15a linha
// vai para a continuacao, e o indice dela no estado continua sendo 14.
const aviamentosDe = (n: number) => emFolhas(Array.from({ length: n }, (_, k) => k), AVIAMENTOS_POR_FOLHA);
if (aviamentosDe(14).length !== 1) falhas.push("14 aviamentos deviam caber numa folha so");
if (comoTexto(aviamentosDe(15)[1]) !== comoTexto([14])) falhas.push("o 15o aviamento devia abrir a continuacao");
if (comoTexto(aviamentosDe(30).map((f) => f.length)) !== comoTexto([14, 14, 2])) {
  falhas.push(`30 aviamentos deviam dar 14+14+2: ${comoTexto(aviamentosDe(30).map((f) => f.length))}`);
}

for (const n of [0, 1, 2, 3, 4, 7, 10]) {
  const juntos = folhasDe(n).flat();
  if (comoTexto(juntos) !== comoTexto(Array.from({ length: n }, (_, k) => k))) {
    falhas.push(`com ${n} tecidos as folhas somadas nao devolvem a lista original: ${comoTexto(juntos)}`);
  }
  for (const folha of folhasDe(n)) {
    if (folha.length > TECIDOS_POR_FOLHA) falhas.push(`com ${n} tecidos uma folha levou ${folha.length}, acima de ${TECIDOS_POR_FOLHA}`);
  }
}

// A tela le o texto digitado, nao o numero da ficha: sem semear os textos, uma
// ficha vinda do banco abre com as colunas numericas em branco, e o primeiro
// Salvar grava zero por cima do que estava la. A ida e volta tambem pega
// semeadura com ponto no lugar da virgula.
const voltaIgual = (chave: string, n: number) => {
  const t = textos[chave];
  if (t === undefined || t === "") {
    falhas.push(`${chave}: sem texto inicial — o campo abriria em branco com dado no banco`);
    return;
  }
  if (interpretarDecimal(t) !== n) {
    falhas.push(`${chave}: o texto "${t}" volta como ${interpretarDecimal(t)}, nao ${n}`);
  }
};
FICHA_EXEMPLO.tecidos.forEach((t, i) => {
  voltaIgual(`tecido${i}.largura`, t.larguraM);
  voltaIgual(`tecido${i}.consumo`, t.consumoM);
});
FICHA_EXEMPLO.materiasPrimas.forEach((m, i) => {
  voltaIgual(`materia${i}.quantidade`, m.quantidade);
  voltaIgual(`materia${i}.valor`, m.valor);
});

// A caixa da Combinacao tem tamanho fixo ao lado do croqui, e o que nao couber
// nela nao sai no papel. O editor para de aceitar tecla no teto, mas Server
// Action e porta publica: o schema tem de recusar, e recusar — cortar calado
// entregaria a faccao uma ficha sem metade da combinacao.
const combinacaoDe = (n: number) => ({
  ...FICHA_EXEMPLO,
  combinacao: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "a".repeat(n) }] }] },
});
if (!FichaTecnicaSchema.safeParse(combinacaoDe(MAXIMO_COMBINACAO)).success) {
  falhas.push(`a Combinacao com ${MAXIMO_COMBINACAO} caracteres foi recusada — o teto e esse, inclusive`);
}
if (FichaTecnicaSchema.safeParse(combinacaoDe(MAXIMO_COMBINACAO + 1)).success) {
  falhas.push(`a Combinacao com ${MAXIMO_COMBINACAO + 1} caracteres passou: o que excede a caixa some do papel sem avisar`);
}

// A Combinacao e documento rico e viaja pelo localStorage, que qualquer
// script da pagina escreve. Ela nao tem conserto por caminho de arquivo como o
// croqui: o rascunho forjado abaixo poria um javascript: no src da <img> e um
// endereco de terceiro no href do <a> da tela — antes mesmo de alguem clicar
// em Salvar, porque a tela desenha o rascunho.
const forjado = reviver(
  JSON.stringify({
    ficha: {
      referencia: "2922026",
      combinacao: {
        type: "doc",
        content: [
          { type: "image", attrs: { src: "javascript:alert(1)" } },
          { type: "paragraph", content: [{ type: "text", marks: [{ type: "link", attrs: { href: "javascript:alert(2)" } }], text: "ok" }] },
          { type: "script", content: [{ type: "text", text: "nao" }] },
        ],
      },
    },
  }),
  FICHA_EXEMPLO,
);
if (forjado === null) {
  falhas.push("rascunho com Combinacao forjada foi descartado inteiro — perde-se o resto do que foi digitado");
} else {
  const cru = JSON.stringify(forjado.ficha.combinacao);
  if (cru.includes("javascript:")) falhas.push(`a Combinacao do rascunho chegou a tela com javascript: dentro (${cru.slice(0, 80)})`);
  if (cru.includes('"script"')) falhas.push("a Combinacao do rascunho trouxe um no que conteudo.ts nao conhece");
}

// Rascunho gravado por uma versao anterior do sistema, sem os campos que
// vieram depois. Sem completar pela ficha do servidor, a tela quebra no
// primeiro .length de um array que ainda nao existia quando ele foi gravado —
// e o que a pessoa ve e uma pagina em branco, sem rascunho e sem explicacao.
const deOntem = JSON.stringify({
  ficha: { referencia: "2922026", descricao: "Vestido Flacon", tecidos: [] },
  textos: { grade: "36/38" },
});
const revivido = reviver(deOntem, FICHA_EXEMPLO);
if (revivido === null) {
  falhas.push("rascunho de versao anterior foi descartado inteiro");
} else {
  for (const chave of Object.keys(FICHA_EXEMPLO) as (keyof typeof FICHA_EXEMPLO)[]) {
    if (revivido.ficha[chave] === undefined) {
      falhas.push(`rascunho antigo revive sem ${String(chave)} — a tela quebra no primeiro uso do campo`);
    }
  }
  // O que a pessoa digitou continua sendo dela: completar nao e sobrescrever.
  if (revivido.ficha.referencia !== "2922026") falhas.push("o rascunho antigo perdeu o que estava digitado");
  if (revivido.ficha.tecidos.length !== 0) falhas.push("o rascunho antigo teve a lista vazia trocada pela do exemplo");
  // E os textos junto: sem eles a coluna numerica abre vazia mostrando o
  // placeholder, que se le como valor preenchido e nao e.
  revivido.ficha.materiasPrimas.forEach((m, i) => {
    if (m.valor > 0 && (revivido.textos[`materia${i}.valor`] ?? "") === "") {
      falhas.push(`rascunho antigo revive sem o texto de materia${i}.valor — a coluna abre no placeholder`);
    }
  });
  if (revivido.textos.grade !== "36/38") falhas.push("o rascunho antigo perdeu a grade que estava digitada");
}

// E os ITENS das listas, nao so os campos do topo: a mescla de topo troca a
// lista inteira ou mantem a antiga, mas nao alcanca dentro dela. Item gravado
// antes de um campo existir chega sem ele e derruba a tela igual — foi assim
// que ela quebrou pela segunda vez, um nivel abaixo da primeira correcao.
const magro = JSON.stringify({
  ficha: {
    ...FICHA_EXEMPLO,
    tecidos: [{ nome: "Alfaiataria Fendi" }],
    partesMolde: [{ numero: 1, nome: "ALÇA 2X" }],
    materiasPrimas: [{ nome: "PERLON" }],
  },
  textos: {},
});
const comItens = reviver(magro, FICHA_EXEMPLO);
if (comItens === null) {
  falhas.push("rascunho com itens de versao anterior foi descartado inteiro");
} else {
  const listas = [
    ["tecidos", comItens.ficha.tecidos, FICHA_EXEMPLO.tecidos[0]],
    ["partesMolde", comItens.ficha.partesMolde, FICHA_EXEMPLO.partesMolde[0]],
    ["materiasPrimas", comItens.ficha.materiasPrimas, FICHA_EXEMPLO.materiasPrimas[0]],
  ] as const;
  for (const [nome, revividos, molde] of listas) {
    for (const chave of Object.keys(molde)) {
      if ((revividos[0] as Record<string, unknown>)?.[chave] === undefined) {
        falhas.push(`${nome}: item de versao anterior revive sem ${chave} — a tela quebra no primeiro uso`);
      }
    }
  }
  if (comItens.ficha.partesMolde[0]?.nome !== "ALÇA 2X") {
    falhas.push("o item do rascunho antigo perdeu o que estava digitado");
  }
}

// A seta presa ao quadrado sai da borda mais perto do alvo, nao do centro: do
// centro o traco cruzaria a propria anotacao. A conta e uma projecao presa aos
// limites, e cada lado do retangulo tem que sair pelo seu.
{
  const q = { x: 20, y: 20, w: 20, h: 10 }; // de (20,20) a (40,30)
  const casos: [string, { x: number; y: number }, { x: number; y: number }][] = [
    ["alvo abaixo sai pela borda de baixo, na altura dele", { x: 30, y: 80 }, { x: 30, y: 30 }],
    ["alvo acima sai pela de cima", { x: 25, y: 2 }, { x: 25, y: 20 }],
    ["alvo a direita sai pela lateral direita", { x: 90, y: 24 }, { x: 40, y: 24 }],
    ["alvo a esquerda sai pela lateral esquerda", { x: 1, y: 28 }, { x: 20, y: 28 }],
    ["alvo na diagonal sai pelo canto", { x: 95, y: 95 }, { x: 40, y: 30 }],
    ["alvo dentro do quadrado nao sai da caixa", { x: 30, y: 25 }, { x: 30, y: 25 }],
  ];
  for (const [nome, alvoDoCaso, esperado] of casos) {
    const saida = saidaDaSeta(q, alvoDoCaso);
    if (saida.x !== esperado.x || saida.y !== esperado.y) {
      falhas.push(`saidaDaSeta — ${nome}: deu (${saida.x}, ${saida.y}), esperado (${esperado.x}, ${esperado.y})`);
    }
  }
  // Quadrado arrastado da direita para a esquerda tem largura negativa; sem
  // normalizar, a saida escaparia da caixa.
  const invertido = saidaDaSeta({ x: 40, y: 30, w: -20, h: -10 }, { x: 90, y: 90 });
  if (invertido.x !== 40 || invertido.y !== 30) {
    falhas.push(`saidaDaSeta com largura negativa saiu em (${invertido.x}, ${invertido.y})`);
  }
}

// A camada de marcacao precisa receber clique tambem no vazio: e no vazio que
// se aponta a seta do quadrado. Deixada so com pointer-events nas formas, o
// ramo de "clique fora de qualquer marcacao" vira codigo morto — o portao
// passa, o tipo fecha, e nada acontece quando a pessoa clica.
{
  const fonte = ler("src/components/ficha/croqui.tsx");
  if (!/anotavel && croqui !== null[\s\S]{0,80}pointer-events-auto/.test(fonte)) {
    falhas.push("a camada do croqui nao recebe clique no vazio — a seta do quadrado nunca e criada");
  }
}

// As ferramentas de cor e tamanho ficam numa faixa propria logo abaixo da
// imagem (28/12/2026). Penduradas na forma escolhida, por cima do desenho,
// cobriam o que se anotava e, perto da borda, os campos da ficha embaixo.
{
  const fonte = ler("src/components/ficha/croqui.tsx");
  if (/ancora\.(?:x|y)/.test(fonte)) {
    falhas.push("o painel da nota voltou a pender da forma, por cima da imagem");
  }
  // A faixa vem depois do involucro da imagem, e nao dentro dele: dentro, ela
  // seria cortada pelo overflow ou cobriria o desenho de novo.
  const faixa = fonte.indexOf("Faixa propria logo abaixo da imagem");
  const caixa = fonte.indexOf('"croqui-caixa relative overflow-hidden');
  if (faixa === -1 || caixa === -1 || faixa < caixa || !/<\/div>\s*<\/div>\s*\{!editando \|\| sel === undefined/.test(fonte)) {
    falhas.push("o painel da nota deixou de ser uma faixa abaixo da imagem");
  }
  // A seta deixou de ser forma avulsa; o botao dela nao pode voltar.
  if (/\["quadrado", "seta"\] as const/.test(fonte)) {
    falhas.push("voltou o botao de seta avulsa na Ficha Protótipo");
  }
}

// Marcacao gravada antes desta seta existir tem que continuar valendo: daBase
// descarta a lista inteira quando ela nao valida, e com isso iriam todas as
// anotacoes da ficha.
{
  const antiga = { tipo: "quadrado", x: 10, y: 10, w: 20, h: 20, texto: "", cor: "vermelho", tamanho: "m" };
  const r = MarcacaoSchema.safeParse(antiga);
  if (!r.success) falhas.push("quadrado gravado antes da seta deixou de validar — a ficha perderia as marcacoes");
  else if (r.data.tipo === "quadrado" && r.data.seta !== null) falhas.push("quadrado antigo nao reviveu com seta nula");
}

// A dica cinza de campo vazio e exemplo, nunca valor. Ela some no papel, mas
// na tela um "BUSTO CENTRAL 4X" cinza se le como a parte ja preenchida, e numa
// calca nao e nem parte dessa peca. Por isso toda dica comeca em "Ex.:": a
// marca separa o exemplo do dado sem tirar o exemplo.
{
  const folhas = readdirSync("src/components/ficha").filter(
    (f) => f.endsWith(".tsx") && f !== "folha.tsx" && f !== "gaveta-catalogo.tsx",
  );
  for (const arquivo of folhas) {
    // A caixa de busca fica de fora: a dica dela e o que se procura ("Buscar
    // referência..."), e nao se confunde com campo ja preenchido.
    const semBusca = ler(join("src/components/ficha", arquivo)).replace(/<SearchInput[\s\S]*?\/>/g, "");
    for (const m of semBusca.matchAll(/placeholder="([^"]*)"/g)) {
      if (!m[1].startsWith("Ex.: ")) {
        falhas.push(`${arquivo}: a dica "${m[1]}" nao comeca em "Ex.:" — na tela ela se le como valor preenchido`);
      }
    }
  }
}

// Historico da liberacao: so o que mudou, escrito como a tela mostra, e ficha
// nova sem data nem contagem nao registra nada.
{
  const sem = { ...FICHA_EXEMPLO, dataLiberacao: null, quantidadeProvas: 0, quantidadeRepilotagens: 0 };
  if (mudancasDeLiberacao(null, sem).length !== 0) falhas.push("mudancasDeLiberacao: ficha nova vazia registrou mudanca");
  if (mudancasDeLiberacao(sem, sem).length !== 0) falhas.push("mudancasDeLiberacao: nada mudou e registrou");
  const m = mudancasDeLiberacao(sem, { ...sem, quantidadeProvas: 2, dataLiberacao: new Date("2026-12-28T12:00:00Z") });
  const provas = m.find((x) => x.campo === "quantidadeProvas");
  if (m.length !== 2 || provas?.de !== "0" || provas?.para !== "2") falhas.push(`mudancasDeLiberacao: esperava data e provas, veio ${JSON.stringify(m)}`);
  if (m.find((x) => x.campo === "dataLiberacao")?.para !== "28/12/2026") falhas.push("mudancasDeLiberacao: data fora do formato da tela");
}
if (FichaTecnicaSchema.safeParse({ ...FICHA_EXEMPLO, quantidadeProvas: -1 }).success) falhas.push("quantidade de provas negativa passou");
if (FichaTecnicaSchema.safeParse({ ...FICHA_EXEMPLO, quantidadeRepilotagens: 1.5 }).success) falhas.push("repilotagem fracionada passou");

// Linha pronta: toda lista vazia ganha uma na tela, e ela nao trava o Salvar
// nem conta como trabalho feito na aba.
{
  const pronta = comLinhasProntas({ ...FICHA_EXEMPLO, aviamentos: [], passos: [], imagens: [], acabamentos: [] });
  if (pronta.aviamentos.length !== 1 || pronta.passos.length !== 1 || pronta.imagens.length !== 1) {
    falhas.push("comLinhasProntas: lista vazia devia ganhar uma linha");
  }
  if (new Set(pronta.acabamentos.map((a) => a.tipo)).size !== 3) falhas.push("comLinhasProntas: cada tipo de acabamento devia ter linha");
  if (comLinhasProntas(FICHA_EXEMPLO).aviamentos.length !== FICHA_EXEMPLO.aviamentos.length) {
    falhas.push("comLinhasProntas: lista com linha nao ganha outra");
  }
  if (!FichaTecnicaSchema.safeParse(semLinhasVazias(pronta)).success) falhas.push("semLinhasVazias: a linha pronta travou o schema");
  if (pendencias(pronta).length !== 0) falhas.push("pendencias: a linha pronta virou pendencia");
  const soLinhaPronta = comLinhasProntas({ ...RASCUNHO_VAZIO });
  if (completudeDaAba("tecnica", soLinhaPronta) !== "vazia") falhas.push("completudeDaAba: linha pronta marcou a aba como tocada");
  // Meio preenchida continua sendo cobrada: so a linha inteira em branco sai.
  const meia = { ...FICHA_EXEMPLO, aviamentos: [{ ...FICHA_EXEMPLO.aviamentos[0], nome: "" }] };
  if (pendencias(meia).length === 0) falhas.push("semLinhasVazias: tirou linha meio preenchida");
}

if (falhas.length) {
  console.error(`ficha: ${falhas.length} falha(s)`);
  for (const f of falhas) console.error(`  - ${f}`);
  process.exit(1);
}
const campos = Object.keys(FICHA_EXEMPLO).length;
console.log(
  `ficha: ${campos} campos na aba 1, exemplo valido, schema recusa ${recusadas} invalidas e o rascunho, marcacao presa na caixa, linha reta e rabisco com amostragem, teto e caminho andado, ferramentas separadas por folha, numeros voltam do texto inteiros, rascunho de versao anterior revive inteiro, e toda dica cinza comeca em "Ex.:".`,
);
process.exit(0);
