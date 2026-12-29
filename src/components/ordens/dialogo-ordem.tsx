"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeftRight,
  Building2,
  CalendarDays,
  Clock,
  FileText,
  Layers,
  RefreshCw,
  Tag as TagIcone,
  X,
} from "lucide-react";
import { Croqui } from "@/components/ficha/croqui";
import { EditorConteudo } from "@/components/ordens/editor-conteudo";
import { Subtarefas } from "@/components/ordens/subtarefas";
import { useSenhaDeAdmin } from "@/components/shell/contexto-senha-admin";
import { Button, estiloBotao } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/field";
import {
  anexar,
  colunasDoQuadro,
  comentar,
  editarOrdem,
  enviarImagemDaOrdem,
  lerAnexos,
  lerComentarios,
  lerConteudo,
  lerHistorico,
  tirarAnexo,
} from "@/lib/acoes-ordens";
import type { Conteudo } from "@/lib/conteudo";
import { formatarMomento } from "@/lib/format";
import {
  atrasada,
  corDaEtapa,
  type CorNaTela,
  deInputEntrega,
  descreverEvento,
  diasNaEtapa,
  encerraOLote,
  nomeDaEtapa,
  paraInputEntrega,
  MAXIMO_ANEXOS,
  MAXIMO_COMENTARIO,
  MAXIMO_TAGS_NA_ORDEM,
  type EtapaOrdem,
  type QuadroNaTela,
  type TagNaTela,
} from "@/lib/ordens";
import type { AnexoNaTela, ComentarioNaTela } from "@/lib/ordens";
import { primeiraImagem } from "@/lib/imagem";
import type { EventoNaTela, ResumoOrdem } from "@/lib/ordens-db";
import { cn } from "@/lib/utils";

// Descricao primeiro e sempre a que abre (29/12/2026, pedido da casa). O croqui
// deixou de ser aba na mesma data: aparece completo e pequeno no alto dela.
//
// Descricao, Recados e Historico lado a lado, como as abas da ficha. O
// historico nao e um rodape do que se escreve: e a outra metade do que o card
// responde. Recado e a terceira coisa, e nao cabe nas outras duas: a descricao
// e o lote (sem autor, e quem edita por cima apaga o que estava), e o historico
// e o que o sistema registrou.
const ABAS = [
  { id: "descricao", nome: "Descrição" },
  { id: "subtarefas", nome: "Subtarefas" },
  { id: "comentarios", nome: "Recados" },
  { id: "anexos", nome: "Anexos" },
  { id: "historico", nome: "Histórico" },
] as const;

type Aba = (typeof ABAS)[number]["id"];

/**
 * O croqui completo da peca, pequeno, no alto da Descricao: os lados que a ficha
 * tem, com as notas. So leitura: quem troca o croqui e a ficha.
 *
 * Um lado so e sem nota ganha a caixa deitada, porque as fichas antigas trazem
 * frente e costas na mesma imagem. Com nota a caixa tem de ser a em pe, a mesma
 * da ficha: a nota e gravada em % dela, e noutra proporcao sairia do lugar.
 */
function CroquiDaPeca({ ordem: o }: { ordem: ResumoOrdem }) {
  const lados = [
    { nome: "frente", url: o.croquiUrl, alt: o.croquiAlt, marcacoes: o.marcacoes },
    { nome: "costas", url: o.croquiCostasUrl, alt: o.croquiCostasAlt, marcacoes: o.marcacoesCostas },
  ].flatMap((l) => (l.url === null ? [] : [{ ...l, url: l.url }]));
  if (lados.length === 0) return null;
  const emPe = lados.length > 1 || lados[0].marcacoes.length > 0;
  return (
    <div className="mt-gutter-md flex max-w-sm gap-gutter-sm">
      {lados.map((l) => (
        // Abre em aba propria, como a imagem dos anexos: aqui ela e pequena, e
        // quem precisa do detalhe precisa dela inteira.
        <a
          key={l.nome}
          href={l.url}
          target="_blank"
          rel="noreferrer"
          title="Abrir em tamanho real"
          aria-label={`Croqui ${l.nome === "frente" ? "da frente" : "das costas"}: abrir em tamanho real`}
          className={cn(
            "block overflow-hidden rounded-md border border-outline-variant bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
            emPe ? "w-1/2" : "w-full",
          )}
        >
          <Croqui retrato={emPe} croqui={{ url: l.url, alt: l.alt ?? "" }} marcacoes={[...l.marcacoes]} rotulo={`croqui (${l.nome})`} />
        </a>
      ))}
    </div>
  );
}

/**
 * O card aberto: o lote de um lado, o que a casa precisa saber dele do outro.
 *
 * Duas colunas e a forma pedida: a esquerda e o conteudo que se escreve e se
 * le — a descricao e tudo o que ja aconteceu —, e a direita e a ficha de
 * propriedades do lote, cada uma com rotulo proprio. Num telefone a barra cai
 * para baixo do conteudo, porque 20rem de propriedades ao lado de nada seria
 * uma coluna espremida sobre a outra.
 *
 * O historico nao tem botao de apagar, e nao e esquecimento: log que se apaga
 * nao responde pergunta nenhuma. A unica saida de um evento e o cascade da
 * propria ordem.
 */
export function DialogoOrdem({
  ordem: o,
  quadros,
  quadroAtual,
  etapas,
  tags,
  agora,
  aoMover,
  aoFechar,
}: {
  ordem: ResumoOrdem;
  // Os quadros da casa e aquele em que este card esta, para o seletor de
  // lugar do lote.
  quadros: readonly QuadroNaTela[];
  quadroAtual: QuadroNaTela;
  // As colunas do quadro que esta na tela. As de outro quadro chegam quando
  // se escolhe esse outro quadro — nao desce o mapa inteiro da fabrica para
  // abrir um card.
  etapas: readonly EtapaOrdem[];
  // Todas as tags do quadro, para marcar e desmarcar. `o.tags` e so as que
  // este lote ja tem.
  tags: readonly TagNaTela[];
  agora: Date;
  aoMover: (destino: string) => void;
  aoFechar: () => void;
}) {
  const router = useRouter();
  const dialogo = useRef<HTMLDialogElement>(null);
  const [pecas, setPecas] = useState(String(o.pecas));
  const [oficina, setOficina] = useState(o.oficina);
  const [entrega, setEntrega] = useState(paraInputEntrega(o.entregaEm));
  // null enquanto nao chegou. O quadro desce so a primeira linha de cada
  // lote, entao o documento desta OP e buscado na abertura.
  const [conteudo, setConteudo] = useState<Conteudo | null>(null);
  const [etiquetas, setEtiquetas] = useState<string[]>(o.tags.map((t) => t.id));
  const [erros, setErros] = useState<string[]>([]);
  const [ocupado, setOcupado] = useState(false);
  // null enquanto nao chegou: historico vazio e "nunca aconteceu nada", que e
  // outra coisa e nao existe (toda OP nasce com o evento "criou").
  const [historico, setHistorico] = useState<EventoNaTela[] | null>(null);
  const [aba, setAba] = useState<Aba>("descricao");

  // Seta anda entre as abas, como na ficha: numa barra de abas o Tab entra e
  // sai, e quem navega por teclado troca de aba com as setas.
  const teclado = (e: KeyboardEvent<HTMLDivElement>) => {
    const passo = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (passo === 0) return;
    e.preventDefault();
    const i = ABAS.findIndex((a) => a.id === aba);
    const proxima = ABAS[(i + passo + ABAS.length) % ABAS.length];
    setAba(proxima.id);
    document.getElementById(`aba-${proxima.id}-${o.numero}`)?.focus();
  };

  // Mesmo <dialog> nativo do resto do sistema: Esc, prisao de foco e inert do
  // fundo vem do navegador. O card so monta este componente quando abre, entao
  // os campos nascem do que esta gravado a cada abertura — fechar no Esc com o
  // formulario sujo e reabrir mostraria a edicao abandonada como se fosse o
  // que o banco tem.
  useEffect(() => {
    dialogo.current?.showModal();
  }, []);

  // O historico so e buscado quando o card abre, e nao junto do quadro: os
  // eventos de todas as OPs cresceriam sem teto a cada movimentacao.
  useEffect(() => {
    let vivo = true;
    void lerHistorico(o.numero).then((eventos) => {
      if (vivo) setHistorico(eventos);
    });
    return () => {
      vivo = false;
    };
  }, [o.numero]);

  // A descricao, pela mesma razao: o card mostra uma linha, e o documento
  // inteiro so desce para quem abriu o lote. Pedido separado do historico de
  // proposito — a descricao e a aba que ja esta na tela, e esperar pela aba
  // escondida a faria chegar depois sem precisar.
  useEffect(() => {
    let vivo = true;
    void lerConteudo(o.numero).then((doc) => {
      if (vivo && doc !== null) setConteudo(doc);
    });
    return () => {
      vivo = false;
    };
  }, [o.numero]);

  const salvar = async () => {
    // Trava dupla, com o disabled do botao: gravar antes do documento chegar
    // mandaria uma descricao vazia por cima da que esta no banco.
    if (conteudo === null) return;
    setOcupado(true);
    const r = await editarOrdem(o.numero, {
      pecas: Number(pecas),
      oficina,
      conteudo,
      tags: etiquetas,
      entregaEm: deInputEntrega(entrega),
    });
    setOcupado(false);
    if (!r.ok) {
      setErros(r.erros);
      return;
    }
    aoFechar();
    router.refresh();
  };

  const etapa = corDaEtapa(etapas.find((e) => e.id === o.etapa)?.cor ?? "");
  const dias = diasNaEtapa(o.entrouNaEtapaEm, agora);
  const atrasou = atrasada(o.entregaEm, encerraOLote(etapas, o.etapa), agora);
  // Quem criou sai do proprio historico: e o evento "criou" que guarda a
  // pessoa. Uma coluna "criadaPor" na OP seria a mesma informacao em dois
  // lugares, livres para discordar.
  const quemCriou = historico?.find((e) => e.tipo === "criou")?.quem ?? null;

  return (
    <dialog
      ref={dialogo}
      onClose={aoFechar}
      aria-labelledby={`dialogo-${o.numero}`}
      // cursor-auto corta uma heranca: o <dialog> e filho do CartaoOrdem, que
      // mora no involucro de arraste do quadro (`cursor-grab`), entao sem isto
      // a mao aberta do arraste valia dentro do dialogo inteiro — inclusive
      // sobre o editor, onde o cursor tem de ser o de texto. Aqui, e nao no
      // editor: a heranca atinge tudo que esta dentro, nao so ele.
      // Largura em vw com teto: o lote abre quase na tela inteira, como a
      // referencia aprovada, mas um monitor ultralargo nao estica a linha de
      // texto do editor ate ficar ilegivel.
      // Altura mandada, nao max-h: com teto o dialogo encolhia ate o tamanho
      // do que tinha escrito, e um lote de duas linhas abria uma janelinha no
      // meio da tela com o editor espremido. Agora o editor fica com o que
      // sobra em qualquer lote.
      className="m-auto h-[92vh] w-[94vw] max-w-[110rem] cursor-auto flex-col overflow-hidden rounded-lg bg-surface-container-lowest p-0 text-on-surface backdrop:bg-inverse-surface/40 open:flex"
    >
      <header className="flex items-start gap-gutter-md border-b border-outline-variant px-gutter-lg py-gutter-md">
        <div className="flex flex-1 flex-col gap-gutter-xs">
          <h2 id={`dialogo-${o.numero}`} className="font-headline text-headline-md text-balance">
            {o.peca ?? (o.primeiraLinha || "Ordem sem peça")}
          </h2>
          <p className="font-body text-body-sm text-on-surface-variant tabular-nums">
            {[
              o.numero,
              // Quem criou so aparece quando se sabe: a OP da carga de teste
              // nasce sem pessoa por tras, e "Criada por  em 13/12" penduraria
              // a frase no vazio.
              quemCriou === null
                ? `Criada em ${formatarMomento(o.criadaEm)}`
                : `Criada por ${quemCriou} em ${formatarMomento(o.criadaEm)}`,
              o.referencia,
              o.grade.length === 0 ? null : `Grade ${o.grade.join("/")}`,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <Button variant="icon" size="icon" onClick={aoFechar} aria-label={`Fechar ${o.numero}`}>
          <X className="size-5" aria-hidden />
        </Button>
      </header>

      <div className="grid min-h-0 flex-1 overflow-hidden md:grid-cols-[1fr_24rem]">
        <div className="flex min-h-0 flex-col overflow-hidden">
          <div role="tablist" aria-label={`Conteúdo de ${o.numero}`} className="flex gap-gutter-md border-b border-outline-variant px-gutter-lg" onKeyDown={teclado}>
            {ABAS.map((a) => (
              <button
                key={a.id}
                type="button"
                role="tab"
                id={`aba-${a.id}-${o.numero}`}
                aria-selected={aba === a.id}
                aria-controls={`painel-${a.id}-${o.numero}`}
                // Roving tabindex: o Tab entra na barra uma vez e as setas
                // andam entre as abas. Duas paradas de Tab para duas abas
                // fariam o teclado atravessar a barra em vez de entrar nela.
                tabIndex={aba === a.id ? 0 : -1}
                onClick={() => setAba(a.id)}
                className={cn(
                  "-mb-px border-b-2 py-gutter-sm font-body text-label-lg transition-colors duration-state-change",
                  aba === a.id
                    ? "border-primary text-primary"
                    : "border-transparent text-on-surface-variant hover:text-on-surface",
                )}
              >
                {a.nome}
                {a.id === "subtarefas" && o.subtarefas.total > 0 ? (
                  <span className="ml-1.5 font-normal tabular-nums">
                    {o.subtarefas.feitas}/{o.subtarefas.total}
                  </span>
                ) : null}
              </button>
            ))}
          </div>

          {/* Sem folga em cima: a barra do editor gruda no topo daqui, e a folga
              do container ficaria acima dela, com o texto passando por la. */}
          <div className="min-h-0 flex-1 overflow-y-auto px-gutter-lg pb-gutter-md">
            {aba === "descricao" ? (
              <div role="tabpanel" id={`painel-descricao-${o.numero}`} aria-labelledby={`aba-descricao-${o.numero}`}>
                <CroquiDaPeca ordem={o} />
                {/* Espaco livre, nao campo: texto formatado e imagem, com a
                    barra de ferramentas em cima. O que ele devolve e o
                    documento do editor, e quem decide o que pode estar la
                    dentro e o servidor, em conteudo.ts. */}
                {conteudo === null ? (
                  <p className="py-gutter-md font-body text-body-sm text-on-surface-variant">Carregando a descrição…</p>
                ) : (
                  <EditorConteudo
                    inicial={conteudo}
                    aoMudar={setConteudo}
                    dica="Ex.: lote dividido em duas remessas, a primeira sai dia 18"
                    enviarImagem={async (f) => {
                      const dados = new FormData();
                      dados.set("imagem", f);
                      return enviarImagemDaOrdem(dados);
                    }}
                  />
                )}
              </div>
            ) : aba === "subtarefas" ? (
              <div
                role="tabpanel"
                id={`painel-subtarefas-${o.numero}`}
                aria-labelledby={`aba-subtarefas-${o.numero}`}
                className="pt-gutter-md"
              >
                <Subtarefas numero={o.numero} />
              </div>
            ) : aba === "comentarios" ? (
              <div
                role="tabpanel"
                id={`painel-comentarios-${o.numero}`}
                aria-labelledby={`aba-comentarios-${o.numero}`}
                className="pt-gutter-md"
              >
                <Recados numero={o.numero} />
              </div>
            ) : aba === "anexos" ? (
              <div
                role="tabpanel"
                id={`painel-anexos-${o.numero}`}
                aria-labelledby={`aba-anexos-${o.numero}`}
                className="pt-gutter-md"
              >
                <Anexos numero={o.numero} />
              </div>
            ) : (
              <div
                role="tabpanel"
                id={`painel-historico-${o.numero}`}
                aria-labelledby={`aba-historico-${o.numero}`}
                className="flex flex-col gap-gutter-sm pt-gutter-md"
              >
                {historico === null ? (
                  <p className="font-body text-body-sm text-on-surface-variant">Carregando o histórico…</p>
                ) : (
                  <ol className="flex flex-col gap-gutter-sm">
                    {historico.map((e) => (
                      <li key={e.id} className="flex flex-col gap-0.5">
                        {/* line-clamp e so desenho: a descricao inteira esta
                            gravada nos dois lados do evento, e e ela que
                            responde "o que estava escrito antes". */}
                        <p className="font-body text-body-md text-on-surface line-clamp-3">{descreverEvento(e)}</p>
                        <p className="font-body text-label-sm text-on-surface-variant tabular-nums">
                          {formatarMomento(e.quando)}
                          {e.quem === null ? " · pelo sistema" : ` · ${e.quem}`}
                        </p>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            )}
          </div>
        </div>

        <aside
          aria-label={`Propriedades de ${o.numero}`}
          className="flex flex-col gap-gutter-sm overflow-y-auto bg-surface-container-low px-gutter-md py-gutter-md md:border-l md:border-outline-variant"
        >
          {/* A ficha do lote, so para ler e imprimir: a rota mora sob /ordens e
              abre para quem tem o quadro, mesmo sem a ferramenta da ficha.
              Lote sem referencia nao tem ficha para onde ir. */}
          {o.referencia === null ? null : (
            <Link
              href={`/ordens/ficha/${encodeURIComponent(o.referencia)}?quadro=${encodeURIComponent(quadroAtual.id)}`}
              className={cn(estiloBotao({ variant: "secondary", size: "sm" }), "w-fit")}
            >
              <FileText className="size-[16px]" aria-hidden />
              Ir à ficha
            </Link>
          )}
          {/* Onde o lote esta, e o unico lugar da tela que o move desde que a
              seta saiu do card. Quadro e coluna, porque daqui ele alcanca
              qualquer quadro: o arraste segue preso ao quadro que esta na
              tela, que e o unico que o mouse enxerga. */}
          <Propriedade icone={ArrowLeftRight} rotulo="Onde está">
            <MoverLote
              ordem={o}
              quadros={quadros}
              quadroAtual={quadroAtual}
              etapas={etapas}
              cor={etapa}
              // Mover fecha o card. Ele nasce dos valores de quando abriu, e
              // depois do movimento esses valores mentem: a coluna, o relogio
              // dela e, atravessando quadro, o proprio quadro a que o lote
              // pertence. Card aberto sobre lote que ja nao esta ali e pior do
              // que card fechado.
              aoMover={(destino) => {
                aoMover(destino);
                aoFechar();
              }}
            />
          </Propriedade>
          <Propriedade icone={Clock} rotulo="Tempo na etapa">
            <span className="font-body text-body-sm tabular-nums">
              {dias === 0 ? "entrou hoje" : dias === 1 ? "1 dia" : `${dias} dias`}
            </span>
          </Propriedade>
          <Propriedade icone={RefreshCw} rotulo="Última atualização">
            <span className="font-body text-body-sm tabular-nums">{formatarMomento(o.atualizadaEm)}</span>
          </Propriedade>

          <hr className="border-outline-variant" />

          <Propriedade icone={Layers} rotulo="Peças" campo>
            {(id) => (
              <Input
                id={id}
                inputMode="numeric"
                value={pecas}
                onChange={(e) => setPecas(e.target.value.replace(/\D/g, ""))}
              />
            )}
          </Propriedade>
          <Propriedade icone={Building2} rotulo="Oficina" campo>
            {(id) => (
              <Input id={id} value={oficina} onChange={(e) => setOficina(e.target.value)} placeholder="Ex.: Mesa 01" />
            )}
          </Propriedade>
          <Propriedade icone={CalendarDays} rotulo="Entrega" campo>
            {(id) => (
              <Input id={id} type="date" value={entrega} onChange={(e) => setEntrega(e.target.value)} />
            )}
          </Propriedade>
          {/* As etiquetas. Marcar e desmarcar com o teclado tambem: o checkbox
              e de verdade, so escondido, e a pilula e a sua etiqueta. */}
          <Propriedade icone={TagIcone} rotulo="Tags">
            {tags.length === 0 ? (
              <p className="font-body text-body-sm text-on-surface-variant">
                Nenhuma tag criada ainda. Elas nascem em &ldquo;Filtros&rdquo;, na borda direita do quadro.
              </p>
            ) : (
              <div className="flex flex-wrap gap-gutter-xs">
                {tags.map((t) => {
                  const marcada = etiquetas.includes(t.id);
                  // Cheio quando colada, so contorno quando nao: duas pilulas
                  // coloridas lado a lado nao diriam qual esta no lote.
                  const cor = corDaEtapa(t.cor);
                  return (
                    <label
                      key={t.id}
                      style={marcada ? cor.style : undefined}
                      className={cn(
                        "flex cursor-pointer items-center gap-2 rounded-sm px-3 py-1 font-body text-label-sm",
                        "ring-offset-surface-container-low focus-within:ring-2 focus-within:ring-on-surface focus-within:ring-offset-2",
                        marcada ? cor.pilula : "border border-outline-variant text-on-surface-variant",
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={marcada}
                        // O teto e o mesmo do servidor: oferecer a nona
                        // etiqueta para o Salvar recusar depois seria pior.
                        disabled={!marcada && etiquetas.length >= MAXIMO_TAGS_NA_ORDEM}
                        onChange={() =>
                          setEtiquetas((atual) =>
                            atual.includes(t.id) ? atual.filter((id) => id !== t.id) : [...atual, t.id],
                          )
                        }
                        className="sr-only"
                      />
                      <span aria-hidden className={cn("size-2 shrink-0 rounded-full", marcada ? cor.ponto : "bg-outline-variant")} />
                      {t.nome}
                    </label>
                  );
                })}
              </div>
            )}
          </Propriedade>
          {/* Atraso e texto, nao so cor: a pilula vermelha sozinha nao diz o
              que esta vermelho para quem nao distingue a cor. */}
          {atrasou ? (
            <p className="rounded-md bg-error-container px-gutter-sm py-1 font-body text-label-sm text-on-error-container">
              Entrega vencida.
            </p>
          ) : null}
        </aside>
      </div>

      <footer className="flex flex-col gap-gutter-sm border-t border-outline-variant px-gutter-lg py-gutter-md">
        {erros.length === 0 ? null : (
          <p
            role="alert"
            className="rounded-md bg-error-container px-gutter-md py-gutter-sm font-body text-body-md text-on-error-container"
          >
            {erros.join(" ")}
          </p>
        )}
        <div className="flex justify-end gap-gutter-sm">
          <Button variant="secondary" onClick={aoFechar} disabled={ocupado}>
            Cancelar
          </Button>
          <Button onClick={salvar} disabled={pecas === "" || ocupado || conteudo === null} carregando={ocupado}>
            Salvar
          </Button>
        </div>
      </footer>
    </dialog>
  );
}

/**
 * Os recados do lote: quem escreveu, quando, e o que disse.
 *
 * Estado proprio e nao do dialogo: um recado grava sozinho, sem passar pelo
 * Salvar do rodape, e nao faz parte do formulario do lote. Quem escreveu um
 * recado e fechou no Cancelar nao perde o recado.
 *
 * Nao ha apagar nem editar, de proposito: recado com nome de autor que o autor
 * reescreve depois nao serve para combinar nada entre dois turnos.
 */
function Recados({ numero }: { numero: string }) {
  // null enquanto nao chegou: lista vazia e "ninguem escreveu nada", que e o
  // caso comum e tem texto proprio.
  const [lista, setLista] = useState<ComentarioNaTela[] | null>(null);
  const [texto, setTexto] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");
  const campo = useId();

  useEffect(() => {
    let vivo = true;
    void lerComentarios(numero).then((c) => {
      if (vivo) setLista(c);
    });
    return () => {
      vivo = false;
    };
  }, [numero]);

  const enviar = async () => {
    setOcupado(true);
    const r = await comentar(numero, texto);
    if (r.ok) {
      setTexto("");
      setErro("");
      setLista(await lerComentarios(numero));
    } else {
      setErro(r.erros.join(" "));
    }
    setOcupado(false);
  };

  return (
    <div className="flex flex-col gap-gutter-md">
      {lista === null ? (
        <p className="font-body text-body-sm text-on-surface-variant">Carregando os recados…</p>
      ) : lista.length === 0 ? (
        <p className="font-body text-body-sm text-on-surface-variant">
          Nenhum recado neste lote. O que for combinado aqui fica com o nome de quem escreveu.
        </p>
      ) : (
        <ol className="flex flex-col gap-gutter-sm">
          {lista.map((c) => (
            <li key={c.id} className="flex flex-col gap-0.5">
              {/* whitespace-pre-line: o recado e texto puro, e a quebra de
                  linha que a pessoa digitou e parte do que ela disse. */}
              <p className="whitespace-pre-line font-body text-body-md text-on-surface">{c.texto}</p>
              <p className="font-body text-label-sm text-on-surface-variant tabular-nums">
                {formatarMomento(c.quando)}
                {c.quem === null ? " · autor removido" : ` · ${c.quem}`}
              </p>
            </li>
          ))}
        </ol>
      )}

      <div className="flex flex-col gap-gutter-sm border-t border-outline-variant pt-gutter-md">
        <label htmlFor={campo} className="font-body text-label-lg text-on-surface-variant">
          Escrever um recado
        </label>
        <Textarea
          id={campo}
          value={texto}
          maxLength={MAXIMO_COMENTARIO}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Ex.: a oficina pediu mais dois dias na costura"
          aria-invalid={erro === "" ? undefined : true}
          aria-describedby={erro === "" ? undefined : `${campo}-erro`}
        />
        {erro === "" ? null : (
          <p id={`${campo}-erro`} role="alert" className="font-body text-body-sm text-error">
            {erro}
          </p>
        )}
        <div className="flex items-center justify-between gap-gutter-sm">
          <p className="font-body text-label-sm text-on-surface-variant tabular-nums">
            {texto.length}/{MAXIMO_COMENTARIO}
          </p>
          <Button onClick={enviar} disabled={texto.trim() === "" || ocupado} carregando={ocupado}>
            Enviar
          </Button>
        </div>
      </div>
    </div>
  );
}

/**
 * As imagens presas ao lote: a foto que a oficina manda, o print do defeito.
 *
 * Mesmo cofre do croqui — quem grava o arquivo e `salvarCroqui`, dentro da
 * acao `anexar`. Aqui so entra o arquivo escolhido e sai a grade.
 *
 * Estado proprio, como os Recados: anexar grava sozinho, sem passar pelo
 * Salvar do rodape.
 */
function Anexos({ numero }: { numero: string }) {
  const pedirSenha = useSenhaDeAdmin();
  const [lista, setLista] = useState<AnexoNaTela[] | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");
  const arquivo = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let vivo = true;
    void lerAnexos(numero).then((a) => {
      if (vivo) setLista(a);
    });
    return () => {
      vivo = false;
    };
  }, [numero]);

  const subir = async (f: File) => {
    setOcupado(true);
    const dados = new FormData();
    dados.set("imagem", f);
    const r = await anexar(numero, dados);
    setErro(r.ok ? "" : r.erros.join(" "));
    if (r.ok) setLista(await lerAnexos(numero));
    setOcupado(false);
  };

  const tirar = async (id: string) => {
    setOcupado(true);
    const r = await pedirSenha({
      descricao: "A foto sai deste lote para todo mundo.",
      executar: (senha) => tirarAnexo(id, senha),
    });
    // So volta resultado quando deu certo: a senha errada fica no dialogo.
    if (r !== null) {
      setErro("");
      setLista(await lerAnexos(numero));
    }
    setOcupado(false);
  };

  const cheio = lista !== null && lista.length >= MAXIMO_ANEXOS;

  return (
    <div className="flex flex-col gap-gutter-md">
      {lista === null ? (
        <p className="font-body text-body-sm text-on-surface-variant">Carregando os anexos…</p>
      ) : lista.length === 0 ? (
        <p className="font-body text-body-sm text-on-surface-variant">
          Nenhuma imagem neste lote. Entra foto da oficina, print do defeito, o que vier junto da peça.
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-gutter-sm sm:grid-cols-3">
          {lista.map((a) => (
            <li key={a.id} className="flex flex-col gap-gutter-xs">
              {/* Abre em aba propria: a miniatura cabe na grade, e quem precisa
                  conferir o defeito precisa da imagem inteira. */}
              <a
                href={a.url}
                target="_blank"
                rel="noreferrer"
                className="overflow-hidden rounded-sm border border-outline-variant focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                {/* <img> e nao next/image: o cofre e uma rota propria atras de
                    sessao, e o otimizador do Next nao atravessa essa porta. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={a.url} alt={`Anexo de ${formatarMomento(a.quando)}`} className="aspect-square w-full object-cover" />
              </a>
              <p className="font-body text-label-sm text-on-surface-variant tabular-nums">
                {formatarMomento(a.quando)}
                {a.quem === null ? "" : ` · ${a.quem}`}
              </p>
              <Button variant="secondary" onClick={() => void tirar(a.id)} disabled={ocupado}>
                Tirar
              </Button>
            </li>
          ))}
        </ul>
      )}

      {erro === "" ? null : (
        <p role="alert" className="font-body text-body-sm text-error">
          {erro}
        </p>
      )}

      <div className="flex items-center gap-gutter-sm border-t border-outline-variant pt-gutter-md">
        <Button onClick={() => arquivo.current?.click()} disabled={ocupado || cheio} carregando={ocupado}>
          Anexar imagem
        </Button>
        <p className="font-body text-label-sm text-on-surface-variant tabular-nums">
          {lista === null ? "" : `${lista.length}/${MAXIMO_ANEXOS}`}
        </p>
      </div>

      <input
        ref={arquivo}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = primeiraImagem(e.target.files);
          // Limpa o campo: escolher a mesma imagem duas vezes seguidas nao
          // dispara change nenhum se o valor continuar la.
          e.target.value = "";
          if (f === null) setErro("Só imagem entra no anexo (PNG, JPG ou WEBP).");
          else void subir(f);
        }}
      />
    </div>
  );
}

/**
 * Para onde o lote vai: o quadro e a coluna, em dois passos.
 *
 * Dois seletores e nao um so com tudo dentro: os 19 quadros da casa somam
 * dezenas de colunas, e uma lista unica repetiria "A fazer" dezoito vezes sem
 * dizer de quem e cada uma.
 *
 * As colunas do quadro escolhido so sao buscadas quando ele deixa de ser o
 * que esta na tela — esse ja desceu com a pagina. Enquanto a lista nao chega,
 * o seletor de coluna fica desligado em vez de oferecer uma lista errada.
 */
function MoverLote({
  ordem: o,
  quadros,
  quadroAtual,
  etapas,
  cor,
  aoMover,
}: {
  ordem: ResumoOrdem;
  quadros: readonly QuadroNaTela[];
  quadroAtual: QuadroNaTela;
  etapas: readonly EtapaOrdem[];
  cor: CorNaTela;
  aoMover: (destino: string) => void;
}) {
  const idQuadro = useId();
  const idColuna = useId();
  const [quadroId, setQuadroId] = useState<string>(quadroAtual.id);
  const [colunas, setColunas] = useState<readonly EtapaOrdem[]>(etapas);
  const [buscando, setBuscando] = useState(false);

  const trocarQuadro = async (id: string) => {
    setQuadroId(id);
    // O quadro da tela ja desceu com a pagina: so os outros custam leitura.
    if (id === quadroAtual.id) {
      setColunas(etapas);
      return;
    }
    setBuscando(true);
    // Falhando a leitura, a lista fica vazia e o seletor desligado: melhor
    // nao poder mover do que mover para uma coluna que nao existe.
    const lidas = await colunasDoQuadro(id).catch(() => [] as EtapaOrdem[]);
    setBuscando(false);
    setColunas(lidas);
  };

  return (
    <div className="flex flex-col gap-gutter-xs">
      <span style={cor.style} className={cn("inline-flex w-fit rounded-sm px-2 py-0.5 font-body text-label-sm", cor.pilula)}>
        {nomeDaEtapa(etapas, o.etapa)}
      </span>
      <label htmlFor={idQuadro} className="sr-only">
        Quadro de destino
      </label>
      <Select
        id={idQuadro}
        className="h-9 min-h-0 w-full py-1"
        value={quadroId}
        onChange={(e) => void trocarQuadro(e.target.value)}
      >
        {quadros.map((q) => (
          <option key={q.id} value={q.id}>
            {q.nome}
          </option>
        ))}
      </Select>
      <label htmlFor={idColuna} className="sr-only">
        Coluna de destino
      </label>
      <Select
        id={idColuna}
        className="h-9 min-h-0 w-full py-1"
        disabled={buscando || colunas.length === 0}
        // Sem valor fixo: o seletor e um comando, nao um campo. Escolher move
        // na hora, e depois disso o lote esta onde a pilula acima ja diz.
        value=""
        onChange={(e) => {
          if (e.target.value !== "") aoMover(e.target.value);
        }}
      >
        <option value="">{buscando ? "Buscando as colunas…" : "Mover para…"}</option>
        {colunas.map((c) => (
          <option key={c.id} value={c.id} disabled={c.id === o.etapa}>
            {c.rotulo}
            {c.id === o.etapa ? " (onde está)" : ""}
          </option>
        ))}
      </Select>
    </div>
  );
}

/**
 * Uma linha da barra de propriedades: icone, rotulo e valor.
 *
 * Nao e o `Field` da casa, que poe o rotulo acima e serve formulario de
 * coluna larga. Aqui o rotulo fica ao lado, numa coluna de 20rem, e metade
 * das linhas nao e campo nenhum — e fato gravado, que nao se digita.
 */
function Propriedade({
  icone: Icone,
  rotulo,
  campo,
  children,
}: {
  icone: typeof Clock;
  rotulo: string;
  // Quando o valor e um campo, o rotulo precisa ser <label> preso a ele por
  // id: rotulo solto ao lado de um <input> nao e lido como o nome dele.
  campo?: boolean;
  children: ReactNode | ((id: string) => ReactNode);
}) {
  const id = useId();
  const Rotulo = campo ? "label" : "span";
  return (
    <div className="grid grid-cols-[7rem_1fr] items-center gap-gutter-sm">
      <Rotulo
        {...(campo ? { htmlFor: id } : {})}
        className="flex items-center gap-gutter-xs font-body text-label-sm text-on-surface-variant"
      >
        <Icone className="size-[14px] shrink-0" aria-hidden />
        {rotulo}
      </Rotulo>
      {/* min-w-0: em grade, a celula nasce com a largura minima do conteudo, e
          um <input type="date"> e largo o bastante para estourar a barra
          inteira para fora do dialogo. */}
      <div className="flex min-w-0 flex-col">{typeof children === "function" ? children(id) : children}</div>
    </div>
  );
}
