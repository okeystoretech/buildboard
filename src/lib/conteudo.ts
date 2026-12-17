// O conteudo rico da descricao de uma OP: texto formatado e imagens.
//
// Guardado como JSON do editor, nunca como HTML. Essa e a decisao que faz o
// resto ser seguro: HTML guardado precisaria de um limpador na saida, e
// limpador de HTML escrito a mao e onde moram os buracos de XSS. Aqui o que
// entra e reconstruido no por este arquivo, no para no, a partir de uma lista
// fechada — o que nao esta na lista nao sobrevive a gravacao.
//
// Server Action e endpoint publico: o JSON que chega pode ter vindo de
// qualquer lugar, nao do editor. Por isso a limpeza e do servidor, e a tela
// nao tem voto nenhum nisso.
import { CAMINHO_CROQUI } from "@/lib/croqui-caminho";

export type MarcaConteudo = { type: string; attrs?: Record<string, unknown> };
export type NoConteudo = {
  type: string;
  attrs?: Record<string, unknown>;
  content?: NoConteudo[];
  marks?: MarcaConteudo[];
  text?: string;
};
export type Conteudo = { type: "doc"; content: NoConteudo[] };

export const CONTEUDO_VAZIO: Conteudo = { type: "doc", content: [] };

/**
 * A descricao com o croqui da ficha dentro.
 *
 * O lote nasce mostrando a peca: quem abre o card ve o desenho antes de ler
 * qualquer coisa. So em documento vazio — descricao ja escrita nao se mexe —
 * e so com arquivo do cofre, o mesmo endereco que limparConteudo aceita num
 * src. Depois de nascer e documento comum: quem apagar a imagem apagou, e ela
 * nao volta no proximo Salvar.
 */
/**
 * A descricao de um lote que nasce sem ficha, com o titulo digitado na
 * primeira linha.
 *
 * O titulo nao vira coluna no banco de proposito: o card de um lote sem ficha
 * ja se chama pela primeira linha da descricao (primeiraLinhaDoConteudo), e
 * uma coluna nova so para isso precisaria tambem de um campo para corrigi-la
 * depois. Escrito na descricao, o titulo ja nasce editavel no mesmo editor
 * onde o resto do lote e escrito.
 */
export function conteudoComTitulo(titulo: string): Conteudo {
  const limpo = titulo.trim();
  if (limpo === "") return CONTEUDO_VAZIO;
  return { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: limpo }] }] };
}

export function conteudoComCroqui(conteudo: Conteudo, url: string | null, alt: string | null): Conteudo {
  if (url === null || !CAMINHO_CROQUI.test(url)) return conteudo;
  if (conteudo.content.length > 0) return conteudo;
  return { type: "doc", content: [{ type: "image", attrs: { src: url, alt: alt ?? "" } }] };
}

/**
 * A paleta de cor do texto, fechada.
 *
 * Fechada por duas razoes, e a segunda e a que importa: a cor vai para um
 * `style="color: ..."`, e valor livre ali e CSS de terceiro dentro da pagina.
 * `#ff0000` e cor; `red;background:url(http://la/pega?c=` tambem passaria por
 * "cor" num campo de texto solto.
 */
export const CORES_TEXTO = [
  { id: "#b3261e", nome: "Vermelho" },
  { id: "#8a5a00", nome: "Âmbar" },
  { id: "#1f6d33", nome: "Verde" },
  { id: "#1565a0", nome: "Azul" },
  { id: "#6a4c93", nome: "Roxo" },
  { id: "#44474f", nome: "Cinza" },
] as const;

export const CORES_REALCE = [
  { id: "#fff3b0", nome: "Amarelo" },
  { id: "#d7f2d3", nome: "Verde" },
  { id: "#d5e8fb", nome: "Azul" },
  { id: "#fbd9d6", nome: "Rosa" },
] as const;

const HEX_TEXTO = new Set<string>(CORES_TEXTO.map((c) => c.id));
const HEX_REALCE = new Set<string>(CORES_REALCE.map((c) => c.id));

const ALINHAMENTOS = new Set(["left", "center", "right", "justify"]);

// Tetos. Nao sao capricho: o JSON vem de fora, e sem eles uma unica ordem
// pode levar um documento de megabytes ou um aninhamento fundo o bastante
// para estourar a pilha de quem for desenha-lo.
export const MAXIMO_NOS = 2000;
export const MAXIMO_PROFUNDIDADE = 10;
export const MAXIMO_TEXTO = 20_000;

// So estes nos, e so com estes atributos. Tudo o mais cai na limpeza.
const BLOCOS_COM_ALINHAMENTO = new Set(["paragraph", "heading"]);
const NOS_SIMPLES = new Set([
  "paragraph",
  "bulletList",
  "orderedList",
  "listItem",
  "taskList",
  "blockquote",
  "codeBlock",
  "hardBreak",
  "horizontalRule",
]);

function limparAtributos(tipo: string, attrs: unknown): Record<string, unknown> | undefined {
  const a = typeof attrs === "object" && attrs !== null ? (attrs as Record<string, unknown>) : {};
  const saida: Record<string, unknown> = {};

  if (tipo === "heading") {
    const n = Number(a.level);
    // Tres niveis: a descricao de um lote nao e um livro, e h4 em diante so
    // daria tamanhos que ninguem distingue.
    saida.level = n >= 1 && n <= 3 ? Math.trunc(n) : 1;
  }
  if (tipo === "taskItem") saida.checked = a.checked === true;
  if (tipo === "orderedList") {
    const n = Number(a.start);
    saida.start = Number.isInteger(n) && n >= 1 && n <= 9999 ? n : 1;
  }
  if (BLOCOS_COM_ALINHAMENTO.has(tipo) && typeof a.textAlign === "string" && ALINHAMENTOS.has(a.textAlign)) {
    saida.textAlign = a.textAlign;
  }
  if (tipo === "image") {
    // O endereco so pode ser um arquivo do cofre do sistema. E o mesmo
    // controle do croqui, e pela mesma razao: isto vai para o src de uma
    // <img>, onde `data:` e endereco de terceiro nao entram.
    if (typeof a.src !== "string" || !CAMINHO_CROQUI.test(a.src)) return undefined;
    saida.src = a.src;
    saida.alt = typeof a.alt === "string" ? a.alt.slice(0, 200) : "";
  }
  return Object.keys(saida).length === 0 ? undefined : saida;
}

function limparMarcas(marks: unknown): MarcaConteudo[] | undefined {
  if (!Array.isArray(marks)) return undefined;
  const saida: MarcaConteudo[] = [];
  for (const m of marks.slice(0, 8)) {
    if (typeof m !== "object" || m === null) continue;
    const { type, attrs } = m as MarcaConteudo;
    const a = typeof attrs === "object" && attrs !== null ? (attrs as Record<string, unknown>) : {};
    if (["bold", "italic", "underline", "strike", "code"].includes(type)) saida.push({ type });
    else if (type === "textStyle" && typeof a.color === "string" && HEX_TEXTO.has(a.color)) {
      saida.push({ type, attrs: { color: a.color } });
    } else if (type === "highlight" && typeof a.color === "string" && HEX_REALCE.has(a.color)) {
      saida.push({ type, attrs: { color: a.color } });
    } else if (type === "link" && typeof a.href === "string" && /^https?:\/\/[^\s<>"]{1,500}$/i.test(a.href)) {
      // So http e https. `javascript:` num href e execucao de codigo com um
      // clique, e e o caminho mais curto para roubar a sessao de quem le.
      saida.push({ type, attrs: { href: a.href } });
    }
  }
  return saida.length === 0 ? undefined : saida;
}

/**
 * Reconstroi o documento a partir do que chegou, mantendo so o que esta na
 * lista. Limpa em vez de recusar: quem cola de um e-mail traz nos que o
 * editor nao conhece, e recusar o Salvar inteiro por causa de um span
 * perdido faria a pessoa perder o que escreveu.
 */
export function limparConteudo(valor: unknown): Conteudo {
  let nos = 0;
  let texto = 0;

  const no = (bruto: unknown, profundidade: number): NoConteudo | null => {
    if (typeof bruto !== "object" || bruto === null) return null;
    if (nos >= MAXIMO_NOS || profundidade > MAXIMO_PROFUNDIDADE) return null;
    const { type, attrs, content, marks, text } = bruto as NoConteudo;
    if (typeof type !== "string") return null;
    nos += 1;

    if (type === "text") {
      if (typeof text !== "string" || text === "") return null;
      const sobra = MAXIMO_TEXTO - texto;
      if (sobra <= 0) return null;
      const recortado = text.slice(0, sobra);
      texto += recortado.length;
      const m = limparMarcas(marks);
      return m === undefined ? { type, text: recortado } : { type, text: recortado, marks: m };
    }

    const ehConhecido = NOS_SIMPLES.has(type) || ["heading", "taskItem", "image"].includes(type);
    if (!ehConhecido) return null;

    const a = limparAtributos(type, attrs);
    // Imagem sem endereco valido deixa de ser imagem: sem o atributo nao ha
    // o que desenhar, e um <img> sem src vira icone quebrado na tela.
    if (type === "image" && a === undefined) return null;

    const filhos: NoConteudo[] = [];
    if (Array.isArray(content)) {
      for (const f of content) {
        const limpo = no(f, profundidade + 1);
        if (limpo !== null) filhos.push(limpo);
      }
    }
    const saida: NoConteudo = { type };
    if (a !== undefined) saida.attrs = a;
    if (filhos.length > 0) saida.content = filhos;
    return saida;
  };

  const doc = typeof valor === "object" && valor !== null ? (valor as NoConteudo) : null;
  if (doc === null || doc.type !== "doc" || !Array.isArray(doc.content)) return CONTEUDO_VAZIO;
  const content: NoConteudo[] = [];
  for (const f of doc.content) {
    const limpo = no(f, 1);
    if (limpo !== null) content.push(limpo);
  }
  return { type: "doc", content };
}

/**
 * O texto puro do documento, para o card, a busca e o historico.
 *
 * Derivado, nunca gravado: guardado ao lado do documento, discordaria dele na
 * primeira edicao que esquecesse de atualizar os dois.
 */
export function textoDoConteudo(valor: unknown): string {
  const partes: string[] = [];
  const andar = (no: NoConteudo) => {
    if (no.type === "text" && typeof no.text === "string") partes.push(no.text);
    else if (no.type === "image") partes.push("[imagem]");
    if (Array.isArray(no.content)) for (const f of no.content) andar(f);
    // Bloco fecha linha: sem isto dois paragrafos virariam uma frase so,
    // grudada, no card e no historico. A imagem conta como bloco — ela
    // tambem ocupa a sua linha.
    if (no.type !== "text") partes.push("\n");
  };
  const doc = typeof valor === "object" && valor !== null ? (valor as NoConteudo) : null;
  if (doc !== null && Array.isArray(doc.content)) for (const f of doc.content) andar(f);
  return partes.join("").replace(/\n{2,}/g, "\n").trim();
}

/**
 * A primeira linha escrita do documento — o que o card do quadro mostra.
 *
 * Existe para o quadro nao descer o documento inteiro de toda OP: a pagina
 * desce com todas as ordens de uma vez, e cada descricao comporta ate
 * MAXIMO_TEXTO caracteres e MAXIMO_NOS nos. Usar `textoDoConteudo` e cortar no
 * primeiro `\n` obrigava a montar o texto completo de cada lote para jogar
 * fora tudo menos a primeira linha.
 *
 * Para no primeiro bloco com algo escrito, e nao no primeiro bloco: paragrafo
 * vazio na frente e coisa que se digita sem querer, e o card mostraria uma
 * linha em branco. E o mesmo que o corte antigo fazia — `textoDoConteudo`
 * colapsa as linhas vazias antes de devolver.
 */
export function primeiraLinhaDoConteudo(valor: unknown): string {
  const doc = typeof valor === "object" && valor !== null ? (valor as NoConteudo) : null;
  if (doc === null || !Array.isArray(doc.content)) return "";
  for (const bloco of doc.content) {
    // Um bloco por vez pelo mesmo caminho do texto puro: dois extratores de
    // texto acabariam discordando sobre o que e uma linha.
    const linha = textoDoConteudo({ type: "doc", content: [bloco] }).split("\n")[0] ?? "";
    if (linha !== "") return linha;
  }
  return "";
}
