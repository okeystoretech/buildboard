// A descricao rica de uma OP: texto formatado e imagens, guardado como JSON.
//
// Este portao guarda uma coisa so, e e a mais perigosa do sistema: o que o
// servidor aceita guardar num documento que depois sai desenhado na tela de
// todo mundo. Server Action e endpoint publico — o JSON pode nao ter vindo do
// editor. `javascript:` num link, `src` de terceiro numa imagem e CSS solto
// numa cor sao as tres portas, e as tres se fecham em limparConteudo.
import {
  CONTEUDO_VAZIO,
  conteudoComCroqui,
  conteudoComTitulo,
  CORES_REALCE,
  CORES_TEXTO,
  MAXIMO_NOS,
  MAXIMO_PROFUNDIDADE,
  MAXIMO_TEXTO,
  limparConteudo,
  primeiraLinhaDoConteudo,
  textoDoConteudo,
  type NoConteudo,
} from "@/lib/conteudo";
import { ler } from "../ler";

const falhas: string[] = [];

const doc = (...content: unknown[]) => ({ type: "doc", content });
const paragrafo = (...content: unknown[]) => ({ type: "paragraph", content });
const texto = (text: string, marks?: unknown[]) => ({ type: "text", text, ...(marks ? { marks } : {}) });

/** Todo no do documento limpo, em lista, para procurar o que sobreviveu. */
function todos(valor: unknown): NoConteudo[] {
  const saida: NoConteudo[] = [];
  const andar = (n: NoConteudo) => {
    saida.push(n);
    for (const f of n.content ?? []) andar(f);
  };
  for (const f of (valor as NoConteudo).content ?? []) andar(f);
  return saida;
}

const tipos = (valor: unknown) => new Set(todos(valor).map((n) => n.type));
const marcas = (valor: unknown) => new Set(todos(valor).flatMap((n) => (n.marks ?? []).map((m) => m.type)));

// 1. O link. `javascript:` num href e codigo rodando com um clique, e e o
// caminho mais curto para a sessao de quem le a descricao do lote.
for (const href of [
  "javascript:alert(1)",
  "JaVaScRiPt:alert(1)",
  "data:text/html,<script>alert(1)</script>",
  "vbscript:msgbox",
  "  javascript:alert(1)",
  "/caminho/relativo",
  "file:///etc/passwd",
]) {
  const limpo = limparConteudo(doc(paragrafo(texto("clique", [{ type: "link", attrs: { href } }]))));
  if (marcas(limpo).has("link")) falhas.push(`limparConteudo manteve um link ${href.slice(0, 24)}`);
}
{
  const bom = limparConteudo(doc(paragrafo(texto("ok", [{ type: "link", attrs: { href: "https://okey.com.br/x" } }]))));
  if (!marcas(bom).has("link")) falhas.push("limparConteudo derrubou um link https valido");
}

// 2. A imagem. O endereco vai para o src de uma <img>, e so o cofre do
// sistema entra la — o mesmo controle que a ficha usa no croqui.
const ARQUIVO = `/croqui/${"a".repeat(64)}.webp`;
for (const src of [
  "https://terceiro.example/pixel.png",
  "data:image/svg+xml;base64,PHN2Zz48c2NyaXB0Pg==",
  "/croqui/../../etc/passwd",
  "/croqui/nao-e-hash.webp",
  `/croqui/${"a".repeat(64)}.svg`,
  "javascript:alert(1)",
]) {
  const limpo = limparConteudo(doc({ type: "image", attrs: { src } }));
  if (tipos(limpo).has("image")) falhas.push(`limparConteudo manteve imagem de ${src.slice(0, 32)}`);
}
{
  const boa = limparConteudo(doc({ type: "image", attrs: { src: ARQUIVO, alt: "croqui" } }));
  if (!tipos(boa).has("image")) falhas.push("limparConteudo derrubou imagem do proprio cofre");
}

// 3. No que o editor nao conhece nao entra. Vale para o que veio colado de
// outro programa e para o que alguem montou a mao e mandou para a acao.
{
  const limpo = limparConteudo(
    doc({ type: "script", content: [texto("alert(1)")] }, { type: "iframe" }, { type: "inventado" }, paragrafo(texto("fica"))),
  );
  for (const t of ["script", "iframe", "inventado"]) {
    if (tipos(limpo).has(t)) falhas.push(`limparConteudo manteve o no "${t}"`);
  }
  if (textoDoConteudo(limpo) !== "fica") falhas.push(`o paragrafo valido nao sobreviveu: "${textoDoConteudo(limpo)}"`);
}
{
  const limpo = limparConteudo(doc(paragrafo(texto("x", [{ type: "marcaEstranha" }, { type: "bold" }]))));
  if (marcas(limpo).has("marcaEstranha")) falhas.push("limparConteudo manteve marca fora da lista");
  if (!marcas(limpo).has("bold")) falhas.push("limparConteudo derrubou o negrito");
}

// 4. A cor. Ela sai num style inline, entao valor livre ali e CSS de terceiro
// dentro da pagina — nao basta "parecer cor".
for (const color of [
  "red;background:url(https://la/pega)",
  "#ff0000",
  "rgb(1,2,3)",
  "var(--primary)",
  "expression(alert(1))",
  "#000000",
]) {
  const limpo = limparConteudo(doc(paragrafo(texto("x", [{ type: "textStyle", attrs: { color } }]))));
  if (marcas(limpo).has("textStyle")) falhas.push(`limparConteudo aceitou a cor "${color.slice(0, 28)}" fora da paleta`);
}
{
  const dentro = limparConteudo(doc(paragrafo(texto("x", [{ type: "textStyle", attrs: { color: CORES_TEXTO[0].id } }]))));
  if (!marcas(dentro).has("textStyle")) falhas.push("limparConteudo derrubou cor da propria paleta");
  const realce = limparConteudo(doc(paragrafo(texto("x", [{ type: "highlight", attrs: { color: CORES_REALCE[0].id } }]))));
  if (!marcas(realce).has("highlight")) falhas.push("limparConteudo derrubou realce da propria paleta");
  const fora = limparConteudo(doc(paragrafo(texto("x", [{ type: "highlight", attrs: { color: "#123456" } }]))));
  if (marcas(fora).has("highlight")) falhas.push("limparConteudo aceitou realce fora da paleta");
}
// Paleta com cor repetida faria duas opcoes indistinguiveis na barra.
for (const [nome, paleta] of [["texto", CORES_TEXTO], ["realce", CORES_REALCE]] as const) {
  if (new Set(paleta.map((c) => c.id)).size !== paleta.length) falhas.push(`a paleta de ${nome} tem cor repetida`);
  for (const c of paleta) {
    if (!/^#[0-9a-f]{6}$/i.test(c.id)) falhas.push(`a cor ${c.id} da paleta de ${nome} nao e hex de seis digitos`);
    if (c.nome.trim() === "") falhas.push(`uma cor da paleta de ${nome} nao tem nome em texto`);
  }
}

// 5. Atributos presos a uma escala. Titulo nivel 9 e alinhamento inventado
// sairiam como classe e estilo que ninguem conferiu.
{
  const alto = limparConteudo(doc({ type: "heading", attrs: { level: 9 }, content: [texto("t")] }));
  const h = todos(alto).find((n) => n.type === "heading");
  if (h?.attrs?.level !== 1) falhas.push(`titulo nivel 9 virou ${String(h?.attrs?.level)}, esperado 1`);
  const bom = limparConteudo(doc({ type: "heading", attrs: { level: 3 }, content: [texto("t")] }));
  if (todos(bom).find((n) => n.type === "heading")?.attrs?.level !== 3) falhas.push("titulo nivel 3 nao sobreviveu");
  const torto = limparConteudo(doc({ type: "paragraph", attrs: { textAlign: "diagonal" }, content: [texto("t")] }));
  if (todos(torto).find((n) => n.type === "paragraph")?.attrs?.textAlign !== undefined) {
    falhas.push("limparConteudo aceitou alinhamento fora da lista");
  }
}

// 6. Os tetos. O JSON vem de fora: sem eles uma ordem leva um documento de
// megabytes, ou um aninhamento fundo o bastante para estourar a pilha de quem
// for desenha-lo.
{
  let fundo: unknown = texto("fundo");
  for (let i = 0; i < MAXIMO_PROFUNDIDADE + 20; i += 1) fundo = { type: "blockquote", content: [fundo] };
  const limpo = limparConteudo(doc(fundo));
  let profundidade = 0;
  let no = limpo.content[0] as NoConteudo | undefined;
  while (no !== undefined) {
    profundidade += 1;
    no = no.content?.[0];
  }
  if (profundidade > MAXIMO_PROFUNDIDADE) falhas.push(`o documento ficou com ${profundidade} niveis, acima do teto`);

  const muitos = limparConteudo(doc(...Array.from({ length: MAXIMO_NOS + 500 }, () => paragrafo(texto("x")))));
  if (todos(muitos).length > MAXIMO_NOS) falhas.push(`o documento ficou com ${todos(muitos).length} nos, acima do teto`);

  const comprido = limparConteudo(doc(paragrafo(texto("a".repeat(MAXIMO_TEXTO + 5000)))));
  if (textoDoConteudo(comprido).length > MAXIMO_TEXTO) falhas.push("o texto passou do teto de caracteres");
}

// 7. O que nao e documento nao vira documento.
for (const lixo of [null, undefined, 42, "texto", [], { type: "paragraph" }, { type: "doc" }]) {
  const limpo = limparConteudo(lixo);
  if (limpo.type !== "doc" || !Array.isArray(limpo.content)) falhas.push(`limparConteudo devolveu algo que nao e documento para ${String(lixo)}`);
}

// 8. O texto puro, que alimenta o card, a busca e o historico. Derivado na
// hora: guardado ao lado do documento, discordaria dele na primeira edicao.
{
  const d = limparConteudo(doc(paragrafo(texto("Primeira linha")), { type: "image", attrs: { src: ARQUIVO } }, paragrafo(texto("Terceira"))));
  const t = textoDoConteudo(d);
  if (t !== "Primeira linha\n[imagem]\nTerceira") falhas.push(`textoDoConteudo deu "${t}"`);
  if (textoDoConteudo(CONTEUDO_VAZIO) !== "") falhas.push("documento vazio devia dar texto vazio");
}

// 8b. A primeira linha, que e tudo o que o card do quadro mostra da descricao.
//
// Funcao propria e nao `textoDoConteudo(d).split("\n")[0]` na tela: aquilo
// obrigava o quadro a descer o documento inteiro de toda OP — ate 20 000
// caracteres cada — para usar uma linha. Tem de dar exatamente o mesmo que o
// corte antigo dava, senao o card muda de texto no dia da troca.
{
  const mesmaCoisa = (d: unknown, caso: string) => {
    const antiga = textoDoConteudo(d).split("\n")[0] ?? "";
    const nova = primeiraLinhaDoConteudo(d);
    if (nova !== antiga) falhas.push(`primeiraLinhaDoConteudo deu "${nova}" onde o corte antigo dava "${antiga}" (${caso})`);
  };
  mesmaCoisa(limparConteudo(doc(paragrafo(texto("Primeira linha")), paragrafo(texto("Segunda")))), "duas linhas");
  // Paragrafo vazio na frente: o card tem de pular ate achar o que foi escrito.
  mesmaCoisa(limparConteudo(doc(paragrafo(), paragrafo(texto("Depois do vazio")))), "paragrafo vazio na frente");
  mesmaCoisa(limparConteudo(doc({ type: "image", attrs: { src: ARQUIVO } }, paragrafo(texto("Abaixo da imagem")))), "imagem primeiro");
  mesmaCoisa(CONTEUDO_VAZIO, "documento vazio");
  mesmaCoisa(null, "nem documento e");
}

// 8c. O croqui que o lote ganha ao nascer.
//
// Quatro regras, e a quarta e a que importa: o documento que sai daqui tem de
// atravessar limparConteudo inteiro. Se o no sair com a forma errada, a
// semente funciona na tela e some no primeiro Salvar — defeito que so
// aparece dias depois.
{
  const semeado = conteudoComCroqui(CONTEUDO_VAZIO, ARQUIVO, "O desenho");
  const img = semeado.content[0];
  if (img?.type !== "image" || img.attrs?.src !== ARQUIVO) {
    falhas.push("conteudoComCroqui nao poe o croqui no documento vazio");
  }
  if (JSON.stringify(limparConteudo(semeado)) !== JSON.stringify(semeado)) {
    falhas.push("o croqui semeado nao sobrevive a limparConteudo: sumiria no primeiro Salvar");
  }
  // Descricao ja escrita nao se mexe: a semente e para o lote que nasce.
  const escrito = limparConteudo(doc(paragrafo(texto("Escrito pela casa"))));
  if (JSON.stringify(conteudoComCroqui(escrito, ARQUIVO, "")) !== JSON.stringify(escrito)) {
    falhas.push("conteudoComCroqui mexeu numa descricao ja escrita");
  }
  // Ficha sem croqui, e endereco de fora do cofre, nao semeiam nada.
  if (conteudoComCroqui(CONTEUDO_VAZIO, null, null).content.length !== 0) {
    falhas.push("conteudoComCroqui inventou imagem para ficha sem croqui");
  }
  if (conteudoComCroqui(CONTEUDO_VAZIO, "https://exemplo.com/a.png", "").content.length !== 0) {
    falhas.push("conteudoComCroqui aceitou endereco de fora do cofre");
  }
}

// 8e. O titulo do lote avulso, que o "+" da coluna digita. Ele nao e coluna
// no banco: vira a primeira linha da descricao, que e por onde o card ja
// chamava o lote sem ficha. Entao as duas pontas tem de casar — o que o
// ajudante escreve e o que primeiraLinhaDoConteudo le de volta, e ainda
// depois da limpeza, que e por onde o documento passa antes de ser gravado.
{
  const titulado = conteudoComTitulo("Amostra do vestido poá");
  if (primeiraLinhaDoConteudo(titulado) !== "Amostra do vestido poá") {
    falhas.push("o titulo do lote nao volta como primeira linha: o card nasceria sem nome");
  }
  if (primeiraLinhaDoConteudo(limparConteudo(titulado)) !== "Amostra do vestido poá") {
    falhas.push("a limpeza come o titulo do lote: ele se perde entre o formulario e o banco");
  }
  if (conteudoComTitulo("   ").content.length !== 0) {
    falhas.push("conteudoComTitulo escreveu paragrafo para titulo em branco: o lote nasceria com linha vazia");
  }
}

// 8d. A semente so vale ligada. A funcao pode estar perfeita e nenhum lote
// nascer com o croqui: as duas portas que criam lote tem de chamar.
for (const [quem, caminho] of [
  ["a ficha", "src/lib/ficha-db.ts"],
  ["o + da coluna", "src/lib/ordens-db.ts"],
] as const) {
  if (!/conteudoComCroqui\(/.test(ler(caminho))) {
    falhas.push(`${quem} abre lote sem passar por conteudoComCroqui: o card nasceria sem o croqui`);
  }
}

// 9. Um documento cheio e legitimo atravessa inteiro. Limpeza que come o que
// a casa escreveu e pior do que limpeza nenhuma: ninguem confia de novo.
{
  const rico = doc(
    { type: "heading", attrs: { level: 2 }, content: [texto("Corte")] },
    paragrafo(texto("forro ", [{ type: "bold" }]), texto("antes", [{ type: "italic" }, { type: "underline" }])),
    { type: "bulletList", content: [{ type: "listItem", content: [paragrafo(texto("item"))] }] },
    { type: "taskList", content: [{ type: "taskItem", attrs: { checked: true }, content: [paragrafo(texto("feito"))] }] },
    { type: "blockquote", content: [paragrafo(texto("nota"))] },
    { type: "codeBlock", content: [texto("x = 1")] },
    { type: "image", attrs: { src: ARQUIVO, alt: "molde" } },
  );
  const limpo = limparConteudo(rico);
  for (const t of ["heading", "paragraph", "bulletList", "listItem", "taskList", "taskItem", "blockquote", "codeBlock", "image"]) {
    if (!tipos(limpo).has(t)) falhas.push(`limparConteudo comeu o no legitimo "${t}"`);
  }
  for (const m of ["bold", "italic", "underline"]) {
    if (!marcas(limpo).has(m)) falhas.push(`limparConteudo comeu a marca legitima "${m}"`);
  }
  if (todos(limpo).find((n) => n.type === "taskItem")?.attrs?.checked !== true) falhas.push("a tarefa marcada perdeu o estado");
}

// 10. A barra de ferramentas escolhe de paleta fechada, e nao de campo livre:
// a cor que a tela oferece tem de ser a mesma que o servidor aceita, senao o
// botao pinta e o Salvar desfaz sem dizer por que.
const editor = ler("src/components/ordens/editor-conteudo.tsx");
// Teto de altura na imagem do editor. Desde que o croqui entra sozinho na
// descricao, foto em pe sem teto enche o painel e empurra os campos do lote
// para fora da vista de quem abre o card.
if (!/\[&_img\]:max-h-/.test(editor)) {
  falhas.push("a imagem do editor perdeu o teto de altura: o croqui sozinho enche o card");
}
if (!editor.includes("CORES_TEXTO") || !editor.includes("CORES_REALCE")) {
  falhas.push("a barra do editor nao usa as paletas de conteudo.ts: a tela ofereceria cor que o servidor recusa");
}
if (/type="color"/.test(editor)) {
  falhas.push("a barra do editor tem seletor de cor livre: valor fora da paleta morre no Salvar, em silencio");
}
if (!/\^https\?:\\\/\\\//.test(editor)) {
  falhas.push("o editor aplica link sem exigir http/https");
}
// A imagem sobe para o cofre; o documento guarda endereco, nunca o arquivo.
if (/data:image|FileReader|toDataURL/.test(editor)) {
  falhas.push("o editor poe a imagem dentro do documento: o JSON da ordem viraria o arquivo");
}
// Documento vazio e `content: []`. Entregue assim ao ProseMirror, a area abre
// sem paragrafo nenhum: nao ha onde por o cursor, a caixa nao recebe uma letra
// e a dica cinza, que mora no primeiro paragrafo, nao aparece.
if (!/content: inicial\.content\.length === 0 \?/.test(editor)) {
  falhas.push("o editor abre o documento vazio sem paragrafo: a Combinacao e o lote novo nao recebem texto nenhum");
}

// O editor nao escolhe mais a porta de envio: ele serve a descricao do lote e
// a Combinacao da ficha, e cada uma exige permissao na sua propria tela. Quem
// chama tem de passar uma acao do cofre — sem isso a imagem colada iria parar
// dentro do documento ou em lugar nenhum.
if (!/enviarImagem\(f\)/.test(editor)) falhas.push("o editor nao manda a imagem para o cofre do sistema");
for (const [arquivo, acao] of [["src/components/ordens/dialogo-ordem.tsx", "enviarImagemDaOrdem"]] as const) {
  if (!new RegExp(`enviarImagem=\\{[\\s\\S]{0,200}${acao}\\(`).test(ler(arquivo))) {
    falhas.push(`${arquivo} abre o editor sem ligar o envio de imagem a ${acao}: a imagem colada nao chega ao cofre`);
  }
}
// A Combinacao da ficha (24/12/2026) e uma caixa pequena de tamanho fixo:
// so negrito, cor e realce, e imagem nenhuma — nem botao, nem colar, nem
// arrastar. Na tela e no papel, os dois editores da Ficha Tecnica.
for (const arquivo of ["src/components/ficha/folha-tecnica.tsx", "src/components/ficha/formulario-tecnica.tsx"]) {
  const tsx = ler(arquivo);
  if (/enviarImagem=/.test(tsx)) falhas.push(`${arquivo}: a Combinacao aceita imagem, e na caixa fixa dela imagem nao cabe`);
  if (!/<EditorConteudo[\s\S]{0,600}\benxuto\b/.test(tsx)) falhas.push(`${arquivo}: a Combinacao com a barra inteira, e ela pede so negrito, cor e realce`);
}


// 11. O documento sai do editor como objeto chao. `getJSON()` devolve os
// `attrs` vivos do ProseMirror, e a Server Action os perde no caminho: o
// link, a cor e o alinhamento chegavam ao servidor sem atributo nenhum e
// morriam na limpeza, sem erro em lugar nenhum.
if (!/JSON\.parse\(JSON\.stringify\(\s*\w+\.getJSON\(\)\s*\)\)/.test(editor)) {
  falhas.push("o editor entrega getJSON() direto: a Server Action perde os attrs, e link, cor e alinhamento somem no Salvar");
}

if (falhas.length) {
  console.error(`conteudo: ${falhas.length} falha(s)`);
  for (const f of falhas) console.error(`  - ${f}`);
  process.exit(1);
}
console.log(
  `conteudo: so os nos e marcas da lista entram, link so http(s), imagem so do cofre do sistema, cor so das paletas de ${CORES_TEXTO.length} e ${CORES_REALCE.length} tons, titulo e alinhamento presos a escala, tetos de ${MAXIMO_NOS} nos / ${MAXIMO_PROFUNDIDADE} niveis / ${MAXIMO_TEXTO} caracteres, documento legitimo atravessa inteiro, o texto puro sai derivado e o lote nasce com o croqui da ficha na descricao (so em documento vazio, so do cofre, e sobrevivendo a limpeza) e o lote avulso com o titulo digitado na primeira linha.`,
);
process.exit(0);
