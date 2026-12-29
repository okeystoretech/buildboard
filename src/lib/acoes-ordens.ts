"use server";

import { revalidatePath } from "next/cache";
import { avisarQuadro } from "@/lib/avisos-ordens";
import { salvarCroqui } from "@/lib/croqui-arquivo";
import {
  anexosDaOrdem,
  apagarAnexo,
  apagarSubtarefa,
  apagarEtapa as apagarColuna,
  apagarQuadro as apagarPainel,
  renomearQuadro as gravarNomeDoQuadro,
  apagarTag as apagarEtiqueta,
  criarEtapa as gravarEtapa,
  criarQuadro as gravarQuadro,
  criarTag as gravarTag,
  criarOrdem as gravarOrdem,
  editarOrdem as gravarEdicao,
  colunasDoQuadro as lerColunas,
  comentariosDaOrdem,
  conteudoDaOrdem,
  gravarAnexo,
  gravarComentario,
  gravarSubtarefa,
  mudarSubtarefa as gravarMudancaDaSubtarefa,
  subtarefasDaOrdem,
  quadroDaEtapa,
  quadroDaOrdem,
  historicoDaOrdem,
  moverOrdem as gravarMovimento,
  moverLotesDaColuna as gravarMovimentoDaColuna,
  editarEtapa as gravarColuna,
  moverEtapa as moverColuna,
  renomearTag as gravarNomeDaTag,
} from "@/lib/ordens-db";
import { autorizarExclusao, exigirEdicao, exigirFerramenta } from "@/lib/sessao";

/**
 * O quadro mudou: recalcula a pagina e avisa quem esta com ela aberta.
 *
 * As duas coisas juntas numa funcao so, e nao duas linhas em cada acao:
 * revalidar sem avisar deixa a outra pessoa olhando o quadro de antes, e
 * avisar sem revalidar faz a aba buscar de novo e receber o mesmo cache.
 * Separadas, bastava esquecer uma num lugar para a falha aparecer so na tela
 * de outra pessoa, que e onde ninguem esta olhando.
 */
function quadroMudou(quadro: string | null, escopo?: "layout") {
  if (escopo === undefined) revalidatePath("/ordens");
  // layout: o quadro sai do seletor de toda a pagina, nao so da lista.
  else revalidatePath("/ordens", escopo);
  avisarQuadro(quadro);
}

// Fronteira fina, como acoes-pasta: a validacao e a gravacao vivem em
// ordens-db, e aqui fica so o que depende do Next.
export async function criarOrdem(entrada: unknown) {
  const s = await exigirEdicao("/ordens");
  const r = await gravarOrdem(entrada, s.usuario.id);
  if (r.ok) quadroMudou(await quadroDaOrdem(r.numero));
  return r;
}

/**
 * As colunas de outro quadro, para o seletor dentro do card.
 *
 * Leitura, nao edicao: exige a ferramenta e nada mais. Quem move e
 * `moverOrdem`, e e la que a permissao de gravar e cobrada.
 */
export async function colunasDoQuadro(quadroId: unknown) {
  await exigirFerramenta("/ordens");
  return lerColunas(quadroId);
}

export async function moverOrdem(numero: unknown, destino: unknown) {
  const s = await exigirEdicao("/ordens");
  // De onde ele sai, antes de sair: atravessando quadro, o lote some de um e
  // aparece no outro, e as abas dos dois precisam saber.
  const origem = typeof numero === "string" ? await quadroDaOrdem(numero) : null;
  const r = await gravarMovimento(numero, destino, s.usuario.id);
  if (r.ok) {
    const chegada = typeof destino === "string" ? await quadroDaEtapa(destino) : null;
    quadroMudou(chegada);
    if (origem !== null && origem !== chegada) avisarQuadro(origem);
  }
  return r;
}

/** Todos os lotes da coluna para outra coluna, de qualquer quadro. Mover e editar, nao excluir. */
export async function moverLotesDaColuna(origem: unknown, destino: unknown) {
  const s = await exigirEdicao("/ordens");
  const r = await gravarMovimentoDaColuna(origem, destino, s.usuario.id);
  if (r.ok) {
    const [saida, chegada] = await Promise.all([
      typeof origem === "string" ? quadroDaEtapa(origem) : null,
      typeof destino === "string" ? quadroDaEtapa(destino) : null,
    ]);
    quadroMudou(chegada);
    if (saida !== null && saida !== chegada) avisarQuadro(saida);
  }
  return r;
}

export async function editarOrdem(numero: unknown, entrada: unknown) {
  const s = await exigirEdicao("/ordens");
  const r = await gravarEdicao(numero, entrada, s.usuario.id);
  if (r.ok) quadroMudou(typeof numero === "string" ? await quadroDaOrdem(numero) : null);
  return r;
}

/**
 * O historico de uma OP, lido quando o card abre.
 *
 * Fica fora da leitura do quadro de proposito: a pagina ja desce com todas as
 * ordens, e os eventos de todas elas junto cresceriam sem teto a cada
 * movimentacao — o quadro ficaria mais pesado a cada semana de uso. Aqui ele
 * custa uma consulta so, do card que a pessoa abriu.
 *
 * Leitura, entao basta ter a ferramenta: ver o historico nao e editar nada.
 */
export async function lerHistorico(numero: unknown) {
  await exigirFerramenta("/ordens");
  if (typeof numero !== "string" || numero === "") return [];
  return historicoDaOrdem(numero);
}

/**
 * Os recados de uma OP, lidos quando o card abre.
 *
 * Mesma razao do historico: o quadro desce com todas as ordens, e os recados
 * de todas elas junto nao cabem nessa descida — o card so mostra quantos sao.
 *
 * Leitura, entao basta ter a ferramenta: ler recado nao e escrever recado.
 */
export async function lerComentarios(numero: unknown) {
  await exigirFerramenta("/ordens");
  if (typeof numero !== "string" || numero === "") return [];
  return comentariosDaOrdem(numero);
}

/**
 * Escreve um recado no lote.
 *
 * Pede edicao, e nao so a ferramenta: o recado fica para todo mundo que abre o
 * lote, com o nome de quem escreveu, e ninguem apaga depois. Quem so consulta
 * o quadro nao deixa marca nele.
 *
 * `quadroMudou` por causa do contador no card — o texto em si o dialogo
 * recarrega sozinho.
 */
export async function comentar(numero: unknown, texto: unknown) {
  const s = await exigirEdicao("/ordens");
  const r = await gravarComentario(numero, texto, s.usuario.id);
  if (r.ok) quadroMudou(typeof numero === "string" ? await quadroDaOrdem(numero) : null);
  return r;
}

/**
 * A descricao de uma OP, lida quando o card abre.
 *
 * Mesma razao do historico: o quadro desce com todas as ordens, e o documento
 * rico de cada uma — texto formatado e imagens — nao cabe nessa descida para
 * alimentar uma linha de card. Aqui ele custa uma consulta, do lote aberto.
 *
 * Leitura, entao basta ter a ferramenta: ler a descricao nao e edita-la. Quem
 * nao pode gravar ja e barrado em editarOrdem.
 *
 * `null` e "nao deu para ler", e o dialogo trava o Salvar enquanto for null:
 * gravar com a descricao em branco apagaria a que esta no banco.
 */
export async function lerConteudo(numero: unknown) {
  await exigirFerramenta("/ordens");
  if (typeof numero !== "string" || numero === "") return null;
  return conteudoDaOrdem(numero);
}

/**
 * A imagem que entra na descricao de um lote.
 *
 * Mesmo cofre do croqui, de proposito: o arquivo passa pelo mesmo sharp (gira
 * pelo EXIF, limita o lado, recusa o que nao e imagem, trava a bomba de
 * descompressao) e ganha o mesmo nome — o sha256 do conteudo ja processado.
 * Um segundo cofre seria um segundo lugar para errar essas cinco coisas.
 *
 * O documento guarda so o endereco; a imagem nunca entra no JSON.
 */
export async function enviarImagemDaOrdem(
  dados: FormData,
): Promise<{ ok: true; url: string } | { ok: false; erro: string }> {
  await exigirEdicao("/ordens");
  const arquivo = dados.get("imagem");
  if (!(arquivo instanceof File)) return { ok: false, erro: "Nenhum arquivo recebido." };
  try {
    const { url } = await salvarCroqui(new Uint8Array(await arquivo.arrayBuffer()));
    return { ok: true, url };
  } catch (e) {
    // A mensagem do sharp para arquivo corrompido nao ajuda quem esta na tela.
    return { ok: false, erro: e instanceof Error ? e.message : "Não foi possível ler a imagem." };
  }
}

/**
 * As imagens presas a uma OP, lidas quando o card abre.
 *
 * Mesma razao do historico e dos recados: o quadro desce com todas as ordens,
 * e o card mostra so quantas sao.
 */
export async function lerAnexos(numero: unknown) {
  await exigirFerramenta("/ordens");
  if (typeof numero !== "string" || numero === "") return [];
  return anexosDaOrdem(numero);
}

/**
 * Prende uma imagem ao lote: o mesmo cofre, numa chamada so.
 *
 * O arquivo e gravado por `salvarCroqui` — o mesmo sharp que o croqui usa —
 * e o endereco que ele devolve e o que vai para a tabela. Fazer as duas
 * coisas aqui, e nao em duas acoes, e o que impede o cofre de encher de
 * arquivo que nenhum lote aponta porque a segunda chamada nunca veio.
 *
 * `quadroMudou` por causa do contador no card.
 */
export async function anexar(
  numero: unknown,
  dados: FormData,
): Promise<{ ok: true } | { ok: false; erros: string[] }> {
  const s = await exigirEdicao("/ordens");
  const arquivo = dados.get("imagem");
  if (!(arquivo instanceof File)) return { ok: false, erros: ["Nenhum arquivo recebido."] };
  let url: string;
  try {
    ({ url } = await salvarCroqui(new Uint8Array(await arquivo.arrayBuffer())));
  } catch (e) {
    // A mensagem do sharp para arquivo corrompido nao ajuda quem esta na tela.
    return { ok: false, erros: [e instanceof Error ? e.message : "Não foi possível ler a imagem."] };
  }
  const r = await gravarAnexo(numero, url, s.usuario.id);
  if (r.ok) quadroMudou(typeof numero === "string" ? await quadroDaOrdem(numero) : null);
  return r;
}

/**
 * Tira uma imagem do lote.
 *
 * O arquivo continua no cofre — sai so a linha que o prende a este lote. Mesmo
 * assim e exclusao: a foto some do lote para todo mundo (22/12/2026).
 */
export async function tirarAnexo(id: unknown, senha: unknown) {
  const a = await autorizarExclusao("/ordens", senha);
  if (!a.ok) return a;
  const r = await apagarAnexo(id);
  if (r.ok) quadroMudou(await quadroDaOrdem(r.numero));
  return r;
}

/** As subtarefas do lote, lidas quando a aba abre: o card mostra so a conta. */
export async function lerSubtarefas(numero: unknown) {
  await exigirFerramenta("/ordens");
  if (typeof numero !== "string" || numero === "") return [];
  return subtarefasDaOrdem(numero);
}

export async function criarSubtarefa(numero: unknown, texto: unknown) {
  await exigirEdicao("/ordens");
  const r = await gravarSubtarefa(numero, texto);
  if (r.ok) quadroMudou(typeof numero === "string" ? await quadroDaOrdem(numero) : null);
  return r;
}

export async function mudarSubtarefa(id: unknown, muda: { feita?: unknown; texto?: unknown }) {
  await exigirEdicao("/ordens");
  const r = await gravarMudancaDaSubtarefa(id, muda);
  if (r.ok) quadroMudou(await quadroDaOrdem(r.numero));
  return r;
}

export async function tirarSubtarefa(id: unknown, senha: unknown) {
  const a = await autorizarExclusao("/ordens", senha);
  if (!a.ok) return a;
  const r = await apagarSubtarefa(id);
  if (r.ok) quadroMudou(await quadroDaOrdem(r.numero));
  return r;
}

// As colunas do quadro. Criar e renomear sao edicao; apagar e exclusao, e
// nao por simetria: apagar uma coluna move todo lote que estava nela, e quem
// nao pode excluir nao pode mexer no lote dos outros por tabela.
export async function criarEtapa(quadroId: unknown, entrada: unknown) {
  await exigirEdicao("/ordens");
  const r = await gravarEtapa(quadroId, entrada);
  if (r.ok) quadroMudou(typeof quadroId === "string" ? quadroId : null);
  return r;
}

/**
 * Um quadro novo, com as colunas de partida dentro.
 *
 * Edicao e nao exclusao, como criar coluna: nada do que ja existe se perde.
 * Apagar o quadro pede a senha de um administrador, como toda exclusao.
 */
export async function criarQuadro(nome: unknown) {
  await exigirEdicao("/ordens");
  // null: o seletor de quadros desenha em toda aba, esteja ela em qual for.
  const r = await gravarQuadro(nome);
  if (r.ok) quadroMudou(null);
  return r;
}

export async function renomearQuadro(id: unknown, nome: unknown) {
  await exigirEdicao("/ordens");
  const r = await gravarNomeDoQuadro(id, nome);
  if (r.ok) quadroMudou(null);
  return r;
}

/** Apaga o quadro, com a senha de um administrador. */
export async function apagarQuadro(id: unknown, senha: unknown) {
  const a = await autorizarExclusao("/ordens", senha);
  if (!a.ok) return a;

  const r = await apagarPainel(id);
  if (r.ok) quadroMudou(null, "layout");
  return r;
}

export async function editarEtapa(id: unknown, entrada: unknown) {
  await exigirEdicao("/ordens");
  const r = await gravarColuna(id, entrada);
  if (r.ok) quadroMudou(typeof id === "string" ? await quadroDaEtapa(id) : null);
  return r;
}

/**
 * Reordenar e edicao e nao exclusao: nenhum lote muda de coluna, e nada do
 * que ja existe se perde — a fila so muda de ordem.
 */
export async function moverEtapa(id: unknown, destino: unknown) {
  await exigirEdicao("/ordens");
  const r = await moverColuna(id, destino);
  if (r.ok) quadroMudou(typeof id === "string" ? await quadroDaEtapa(id) : null);
  return r;
}

export async function apagarEtapa(id: unknown, destino: unknown, senha: unknown) {
  const a = await autorizarExclusao("/ordens", senha);
  if (!a.ok) return a;
  const r = await apagarColuna(id, destino, a.sessao.usuario.id);
  // Pelo destino e nao pela coluna apagada: essa ja nao esta no banco.
  if (r.ok) quadroMudou(typeof destino === "string" ? await quadroDaEtapa(destino) : null);
  return r;
}

// As tags. Mesma divisao das colunas, e pela mesma razao: criar e edicao,
// apagar e exclusao — a tag esta colada em lotes que nao sao de quem apaga, e
// apaga-la tira a etiqueta de todos eles de uma vez.
export async function criarTag(entrada: unknown) {
  await exigirEdicao("/ordens");
  // null: a etiqueta vai para a lista do card e do filtro de todo quadro.
  const r = await gravarTag(entrada);
  if (r.ok) quadroMudou(null);
  return r;
}

/** Arruma o nome de uma etiqueta. Edicao, nao exclusao: nenhum lote se perde. */
export async function renomearTag(id: unknown, nome: unknown) {
  await exigirEdicao("/ordens");
  const r = await gravarNomeDaTag(id, nome);
  if (r.ok) quadroMudou(null);
  return r;
}

export async function apagarTag(id: unknown, senha: unknown) {
  const a = await autorizarExclusao("/ordens", senha);
  if (!a.ok) return a;
  const r = await apagarEtiqueta(id, a.sessao.usuario.id);
  if (r.ok) quadroMudou(null);
  return r;
}
