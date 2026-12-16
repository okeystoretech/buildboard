// O que o quadro de Ordens mostra: busca, filtro e ordenacao.
//
// Arquivo proprio e nao mais um pedaco de ordens.ts: aquele ja carregava a
// cor da coluna, a escala de dificuldade, as tags, a numeracao da OP, a data
// de entrega e o texto do evento. Isto aqui e outro assunto — nao e o que um
// lote e, e o que a tela escolhe mostrar dele.
//
// Tudo sobre os cards que a pagina ja baixou, e nao com uma consulta nova por
// clique: o quadro desce inteiro de uma vez, entao filtrar no servidor seria
// uma ida ao banco para esconder o que ja esta na tela.
//
// Funcoes puras e nao logica dentro do componente: e aqui que o portao
// alcanca, e "a ordenacao por dificuldade poe Alta em cima" e exatamente o
// tipo de regra que se quebra sem ninguem notar.
import { normalizar } from "@/lib/busca";
import { DIFICULDADES, atrasada, dificuldadeDe, ehEtapaFinal, type EtapaOrdem } from "@/lib/ordens";

/**
 * O que estas funcoes precisam saber de uma OP.
 *
 * Forma e nao `ResumoOrdem`: aquele tipo mora em ordens-db, que importa deste
 * arquivo. Declarado aqui, o import voltaria em circulo.
 */
export type OrdemNoQuadro = {
  readonly numero: string;
  readonly etapa: string;
  readonly dificuldade: string;
  readonly oficina: string;
  readonly referencia: string | null;
  readonly peca: string | null;
  readonly marca: string | null;
  readonly entregaEm: Date | null;
  readonly entrouNaEtapaEm: Date;
  readonly tags: readonly { readonly id: string }[];
};

/** A rota que segura a conexao aberta e avisa quando o quadro muda. */
export const ROTA_AO_VIVO = "/ordens/eventos";

/** O aviso que alcanca toda aba, seja qual for o quadro que ela esteja vendo. */
export const TODO_QUADRO = "*";

/**
 * Se este aviso e para quem esta vendo este quadro.
 *
 * O aviso traz qual quadro mudou, e a peneira e da aba: a rota teria de saber
 * que quadro cada conexao esta vendo, e a aba troca de quadro sem reabrir
 * conexao nenhuma.
 *
 * `TODO_QUADRO` e para todas — tag e quadro mudam o que toda aba desenha, e
 * um lote que nao da para localizar tambem vem assim, porque aba a mais
 * recarregando custa uma consulta e aba a menos fica com o quadro velho.
 */
export function avisoEhMeu(aviso: string, quadroAtual: string): boolean {
  return aviso === TODO_QUADRO || aviso === quadroAtual;
}

/**
 * De quanto em quanto tempo a aba tenta soltar uma recarga que ficou presa.
 *
 * O aviso chega na hora pela conexao aberta, mas pode chegar com o card
 * aberto ou com um cartao na mao do mouse — e ai ele espera. Esta janela e
 * quem percebe que a espera acabou. Nao custa rede: so olha o DOM.
 */
export const INTERVALO_FOLGA = 2_000;

/**
 * De quanto em quanto tempo a aba recarrega quando a conexao aberta caiu de
 * vez — e so entao.
 *
 * `EventSource` reconecta sozinho quando a queda e passageira. Quando o
 * servidor responde o que ele nao aceita (sessao vencida, rota fora do ar),
 * ele fecha e nao tenta mais: sem esta reserva o quadro ficaria velho para
 * sempre, sem nada na tela dizendo isso.
 *
 * Quinze segundos: o chao de fabrica move lote em minutos, e quem caiu para a
 * reserva nao pode ficar olhando um quadro de dez minutos atras.
 */
export const INTERVALO_RESERVA = 15_000;

/**
 * Se o quadro pode se recarregar agora.
 *
 * Recarga troca o que o servidor desenhou debaixo de quem esta mexendo. Os
 * tres casos em que isso estraga alguma coisa:
 *
 * - **aba escondida**: ninguem esta olhando, e a consulta seria so gasto —
 *   quem volta para a aba recarrega na hora, que e quando importa;
 * - **card aberto**: o dialogo nasce dos valores de quando abriu, e o lote
 *   mudando de coluna por baixo tiraria o cartao do lugar com alguem
 *   escrevendo dentro dele;
 * - **arrastando**: o cartao que esta na mao do mouse nao pode ser redesenhado
 *   no meio do caminho.
 */
export function podeAtualizar(estado: {
  readonly visivel: boolean;
  readonly cardAberto: boolean;
  readonly arrastando: boolean;
}): boolean {
  return estado.visivel && !estado.cardAberto && !estado.arrastando;
}

export const ORDENACOES = [
  { id: "entrega", nome: "Entrega mais próxima" },
  { id: "numero", nome: "Número da OP" },
  { id: "dificuldade", nome: "Dificuldade" },
  { id: "tempo", nome: "Tempo na etapa" },
] as const;

export type Ordenacao = (typeof ORDENACOES)[number]["id"];

export type FiltroOrdens = {
  readonly termo: string;
  /** null e "todas as dificuldades", nao "indefinida" — que e uma delas. */
  readonly dificuldade: string | null;
  /** Ids. Vazio e "todas"; com varias, passa quem tiver qualquer uma. */
  readonly tags: readonly string[];
  readonly soAtrasadas: boolean;
};

export const FILTRO_VAZIO: FiltroOrdens = { termo: "", dificuldade: null, tags: [], soAtrasadas: false };

/**
 * Quantos filtros estao escondendo card. O numero sai no botao "Filtrar", que
 * e o unico aviso de que ha filtro ligado depois que os controles passaram
 * para dentro de um painel — fechado, nada mais na barra os mostra.
 *
 * As tags contam como uma: elas se somam em OU e sao um criterio so ("tem
 * alguma destas"). Contar tres tags como tres filtros diria que ha mais coisa
 * escondendo do que ha.
 */
export function quantosFiltros(f: FiltroOrdens): number {
  return (
    (f.termo.trim() === "" ? 0 : 1) +
    (f.dificuldade === null ? 0 : 1) +
    (f.tags.length === 0 ? 0 : 1) +
    (f.soAtrasadas ? 1 : 0)
  );
}

/** Se ha algo escondendo card: e o que acende o "Limpar" e explica o vazio. */
export function temFiltro(f: FiltroOrdens): boolean {
  // Derivado da contagem, e nao uma segunda lista dos mesmos quatro campos:
  // filtro novo acrescentado so la passa a valer nos dois na mesma hora.
  return quantosFiltros(f) > 0;
}

/**
 * A busca da topbar: numero da OP, peca, oficina, referencia e marca.
 *
 * Sem acento e sem caixa dos dois lados, como a busca das pastas: quem digita
 * "macacao" tem de achar "Macacão", senao a barra so serve para quem lembra
 * do til.
 */
export function combinaBusca(o: OrdemNoQuadro, termo: string): boolean {
  // `normalizar` e o mesmo da busca de fichas e pastas: uma regra so para
  // "achar sem acento e sem caixa" em todas as telas. Uma copia aqui
  // divergiria na primeira correcao que so uma das duas recebesse.
  const t = normalizar(termo);
  if (t === "") return true;
  return textoBuscavel(o).includes(t);
}

/**
 * Os campos buscaveis do lote, ja sem acento e sem caixa, numa string so.
 *
 * Guardado por lote em vez de recalculado a cada tecla: `normalizar` desmonta
 * a string em NFD, varre a faixa combinante e abaixa a caixa, e isso saia
 * cinco vezes por lote por tecla digitada na topbar. Num quadro cheio (~7900
 * OPs) sao ~39500 normalizacoes por tecla, na mesma thread que desenha.
 *
 * A chave e o proprio objeto da OP e nao o numero: dado novo do servidor e
 * objeto novo, entao o texto guardado nunca envelhece em relacao ao lote, e a
 * entrada morre junto com o lote que saiu do quadro.
 */
const textoDoLote = new WeakMap<OrdemNoQuadro, string>();

function textoBuscavel(o: OrdemNoQuadro): string {
  const guardado = textoDoLote.get(o);
  if (guardado !== undefined) return guardado;
  // A quebra de linha separa os campos porque termo digitado nao tem uma:
  // juntos sem separador, "Mesa 01" e "0012027" casariam com "010012027",
  // que nao esta escrito em campo nenhum.
  const texto = [o.numero, o.peca ?? "", o.oficina, o.referencia ?? "", o.marca ?? ""]
    .map(normalizar)
    .join("\n");
  textoDoLote.set(o, texto);
  return texto;
}

export function filtrarOrdens<T extends OrdemNoQuadro>(
  ordens: readonly T[],
  filtro: FiltroOrdens,
  etapas: readonly EtapaOrdem[],
  agora: Date,
): T[] {
  return ordens.filter((o) => {
    if (!combinaBusca(o, filtro.termo)) return false;
    if (filtro.dificuldade !== null && o.dificuldade !== filtro.dificuldade) return false;
    // Qualquer uma das marcadas, nao todas: marcar a segunda tag amplia o que
    // se ve, que e o que a casa espera de uma lista de etiquetas.
    if (filtro.tags.length > 0 && !o.tags.some((t) => filtro.tags.includes(t.id))) return false;
    if (filtro.soAtrasadas && !atrasada(o.entregaEm, ehEtapaFinal(etapas, o.etapa), agora)) return false;
    return true;
  });
}

export function ordenarOrdens<T extends OrdemNoQuadro>(ordens: readonly T[], chave: Ordenacao): T[] {
  // Posicao na escala, do mais apertado para o menos: a ordem em que
  // DIFICULDADES esta escrita, de tras para a frente.
  const peso = (d: string) => DIFICULDADES.findIndex((x) => x.id === dificuldadeDe(d).id);
  const porEntrega = (a: T, b: T) => {
    // Sem data vai para o fim: lote sem prazo nao disputa o topo da coluna
    // com quem entrega amanha.
    if (a.entregaEm === null && b.entregaEm === null) return 0;
    if (a.entregaEm === null) return 1;
    if (b.entregaEm === null) return -1;
    return a.entregaEm.getTime() - b.entregaEm.getTime();
  };
  // Desempate sempre pelo numero: sem ele duas OPs iguais no criterio
  // trocariam de lugar a cada recarga, e o quadro pareceria mexer sozinho.
  const porNumero = (a: T, b: T) => a.numero.localeCompare(b.numero, "pt-BR");

  const comparar: Record<Ordenacao, (a: T, b: T) => number> = {
    entrega: (a, b) => porEntrega(a, b) || porNumero(a, b),
    numero: porNumero,
    dificuldade: (a, b) => peso(b.dificuldade) - peso(a.dificuldade) || porEntrega(a, b) || porNumero(a, b),
    // Quem esta ha mais tempo parado na coluna fica em cima: e o lote que a
    // casa precisa olhar.
    tempo: (a, b) => a.entrouNaEtapaEm.getTime() - b.entrouNaEtapaEm.getTime() || porNumero(a, b),
  };
  return [...ordens].sort(comparar[chave]);
}
