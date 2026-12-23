"use client";

import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, ChevronDown, FileText, Plus, Tag, Truck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { CorpoCompra } from "@/components/compras/visor-compra";
import { FichaDaDevolucao } from "@/components/estoque/devolucoes";
import type { DevolucaoNaTela } from "@/lib/devolucao";
import {
  MAXIMO_MOTIVO_REPROVACAO,
  SETORES,
  contagemDaDoca,
  corDoSetor,
  faltasDaDoca,
  etapaDeDevolucao,
  etapaDeEntrada,
  fluxoDaRevisao,
  formatarDuracao,
  passagensDaRevisao,
  quantidadeParaEstoque,
  rotuloDaEtapaRevisao,
  setorDe,
  detalheDoStatus,
  ehEtapaFinalDaRevisao,
  statusDe,
  statusDoPedido,
  type EntradaContada,
  type EtapaRevisaoNaTela,
  type EventoRevisaoNaTela,
  type PassagemNaEtapa,
} from "@/lib/estoque";
import {
  concluirRevisao,
  criarEtapaRevisao,
  definirEtapaFinal,
  moverPedido,
  registrarEntrada,
  reprovarCores,
} from "@/lib/acoes-estoque";
import {
  chegadaDoPedido,
  coresReprovadas,
  formatarNumeroCompra,
  formatarQuantidadeDoPedido,
  pedidoReprovado,
  quantidadeTotal,
  textoDoFornecedor,
  totalDoPedido,
  type CompraNaTela,
} from "@/lib/compras";
import { formatarMetros, formatarMomento, formatarQuantidade, formatarReais, SEM_VALOR } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * Quantas colunas por estagio. Cinco, e a classe `lg:grid-cols-5` logo abaixo
 * esta escrita a mao de proposito: o Tailwind compila classe em build, e
 * `grid-cols-${n}` montado em tempo de execucao nao gera CSS nenhum.
 */
const POR_ESTAGIO = 5;

/**
 * A conferencia de um pedido, em pagina propria e em kanban.
 *
 * Era um modal dentro da lista ate 18/12/2026. Virou pagina porque conferir um
 * rolo nao e espiar um registro: o conferente fica nela enquanto anda com o
 * pedido, e o endereco agora se copia, abre noutra guia e sobrevive ao F5.
 *
 * O quadro e o fluxo inteiro, em fileiras de cinco colunas: o card do pedido
 * mora na coluna onde ele esta e carrega consigo os tres botoes que o fazem
 * andar. Clicar na coluna nao move mais nada — era o gesto que levava a pular
 * cinco etapas de uma vez, sem confirmacao.
 */
export function ConferenciaPedido({
  compra,
  etapas,
  eventos,
  devolucoes,
  agora,
}: {
  compra: CompraNaTela;
  etapas: readonly EtapaRevisaoNaTela[];
  eventos: readonly EventoRevisaoNaTela[];
  /** A papelada das cores reprovadas DESTE pedido. */
  devolucoes: readonly DevolucaoNaTela[];
  agora: string;
}) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [criando, setCriando] = useState(false);
  const [rotulo, setRotulo] = useState("");
  const [setor, setSetor] = useState<string>(SETORES[0].id);
  const [reprovando, setReprovando] = useState(false);
  // O destino que espera a contagem do almoxarifado. Null e "nenhum dialogo
  // aberto"; guardar o destino e nao um booleano deixa o dialogo gravar sem
  // ter de redescobrir para onde o card ia.
  const [entrando, setEntrando] = useState<string | null>(null);
  const [historico, setHistorico] = useState(false);
  // As cores cuja papelada de devolucao se abre agora, uma por vez. A ficha
  // so aparece quando a linha chega do servidor, depois do refresh.
  const [papelada, setPapelada] = useState<number[]>([]);
  const fichaAberta = devolucoes.find((d) => d.posicao === papelada[0]) ?? null;

  // Uma porta so para as acoes: todas recusam do mesmo jeito, e o que muda e
  // so a chamada.
  const executar = async (acao: () => Promise<{ ok: true; id: string } | { ok: false; erros: string[] }>) => {
    setOcupado(true);
    setErro(null);
    const r = await acao();
    setOcupado(false);
    // Sem estado otimista, como no quadro das ordens: o pedido so anda depois
    // que o servidor gravou. Andar na tela e ter de desfazer quando a acao
    // recusa e pior que esperar os milissegundos.
    if (r.ok) router.refresh();
    else setErro(r.erros.join(" "));
    return r.ok;
  };

  const criar = async () => {
    const ok = await executar(() => criarEtapaRevisao({ rotulo, setor }));
    if (ok) {
      setRotulo("");
      setCriando(false);
    }
  };

  const momento = new Date(agora);
  const status = statusDe(statusDoPedido(compra, momento));

  // A primeira coluna e o fora-do-fluxo: o pedido comeca ali, e e para la que
  // ele volta se alguem registrou a entrada por engano. Entra na mesma fila
  // das etapas para as setas andarem por uma lista so. A Devolucao vem no fim
  // da tela mas fora do fluxo: so a reprovacao leva o card ate ela.
  const fluxo = fluxoDaRevisao(etapas);
  const devolucao = etapaDeDevolucao(etapas);
  const fila = [
    { id: "", rotulo: "Não registrado", setor: null as string | null, devolucao: false },
    ...fluxo,
    ...(devolucao === null ? [] : [devolucao]),
  ];
  const onde = Math.max(
    0,
    fila.findIndex((e) => e.id === compra.etapaRevisao),
  );
  const naDevolucao = devolucao !== null && compra.etapaRevisao === devolucao.id;
  const concluida = compra.revisaoConcluidaEm !== null;
  const naFinal = ehEtapaFinalDaRevisao(etapas, compra.etapaRevisao);
  // Da Devolucao, o Voltar devolve as cores boas a coluna em que a reprovacao
  // pegou o pedido; com todas reprovadas nao ha o que voltar a conferir.
  const ondeCaiu = compra.cores.find((c) => c.reprovadaEm !== null)?.reprovadaNaEtapa ?? "";
  const anterior = concluida
    ? null
    : naDevolucao
      ? pedidoReprovado(compra)
        ? null
        : (fila.find((e) => e.id === ondeCaiu) ?? fila[0])
      : onde > 0
        ? fila[onde - 1]
        : null;
  const proxima = concluida || naDevolucao || naFinal || onde >= fila.length - 1 ? null : fila[onde + 1];

  // As fileiras do quadro. Cinco por estagio, e o que sobrar forma o estagio
  // seguinte: o fluxo da casa tem dez colunas hoje, mas quem criar a decima
  // primeira nao deve achar a tela quebrada.
  const estagios: (typeof fila)[] = [];
  for (let i = 0; i < fila.length; i += POR_ESTAGIO) estagios.push(fila.slice(i, i + POR_ESTAGIO));

  // A coluna de entrada pergunta antes de receber o card: e ela que registra o
  // que chegou na doca. Pergunta SEMPRE que o card pousa nela, inclusive na
  // volta de uma coluna adiante — por isso o dialogo nasce preenchido com o
  // que ja foi contado, para confirmar ou corrigir em vez de apagar.
  const entrada = etapaDeEntrada(fluxo);
  const mover = (destino: string) => {
    if (entrada !== null && destino === entrada.id) setEntrando(destino);
    else void executar(() => moverPedido(compra.id, destino));
  };

  // O log vira a conta do tempo: a estadia numa coluna vai de um evento ao
  // proximo. Da ultima para a primeira na tela, porque o que interessa de
  // relance e onde o rolo esta parado agora.
  const passagens = passagensDaRevisao(eventos, momento).reverse();
  // A estadia aberta e a primeira da lista virada — a que ainda nao terminou.
  // Nulo antes do primeiro movimento, e em pedido movido antes de o historico
  // existir: ali a tela diz que nao sabe, em vez de inventar um tempo.
  const naEtapaHa = passagens[0]?.saiuEm === null ? (passagens[0]?.duracaoMs ?? null) : null;

  const cartao = (
    <CartaoPedido
      compra={compra}
      status={status}
      detalhe={detalheDoStatus(compra, momento)}
      ocupado={ocupado}
      anterior={anterior}
      proxima={proxima}
      naEtapaHa={naEtapaHa}
      concluida={concluida}
      aoConcluir={
        naFinal && !concluida && !pedidoReprovado(compra)
          ? () => void executar(() => concluirRevisao(compra.id))
          : null
      }
      aoMover={mover}
      aoReprovar={() => setReprovando(true)}
      aoAbrirHistorico={() => setHistorico(true)}
    />
  );

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Fundo sobre fundo, como a Ficha Tecnica (pedido de 23/12/2026): o
          azul arredondado por baixo e as secoes brancas por cima, o quadro e as
          informacoes do pedido. So os cantos de fora se arredondam. */}
      <div className="flex flex-col gap-gutter-sm rounded-xl bg-surface-container-high p-gutter-sm">
        <section
          aria-labelledby="revisao-titulo"
          className="flex flex-col gap-gutter-lg rounded-t-lg bg-surface-container-lowest px-gutter-lg py-gutter-md"
        >
          <div className="flex items-center justify-between gap-gutter-md flex-wrap">
            <h2 id="revisao-titulo" className="font-headline text-title-md text-on-surface">
              Revisão do tecido
            </h2>
            <Button variant="ghost" size="sm" onClick={() => setCriando((c) => !c)} disabled={ocupado}>
              <Plus className="size-4" aria-hidden />
              Nova coluna
            </Button>
          </div>

          {/* O aviso de que a coluna e do fluxo inteiro vai escrito: o controle
              mora na pagina de um pedido, e dali parece que o efeito e so dele. */}
          {!criando ? null : (
            <div className="flex flex-col gap-gutter-sm rounded-md border border-outline-variant p-gutter-sm">
              <p className="font-body text-body-sm text-on-surface-variant">
                A coluna entra no fluxo inteiro, não só neste pedido, e aparece antes da etapa final.
              </p>
              <div className="flex items-end gap-gutter-sm flex-wrap">
                <Field label="Nome da coluna" className="min-w-48 flex-1">
                  {(props) => (
                    <Input
                      {...props}
                      value={rotulo}
                      maxLength={60}
                      onChange={(e) => setRotulo(e.target.value)}
                      placeholder="Ex.: Conferir metragem"
                    />
                  )}
                </Field>
                <Field label="Setor responsável" className="min-w-40">
                  {(props) => (
                    <Select {...props} value={setor} onChange={(e) => setSetor(e.target.value)}>
                      {SETORES.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.nome}
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
                <Button size="sm" onClick={criar} carregando={ocupado} disabled={rotulo.trim() === ""}>
                  Criar
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setCriando(false)} disabled={ocupado}>
                  Cancelar
                </Button>
              </div>
            </div>
          )}

          {erro === null ? null : (
            <p
              role="alert"
              className="rounded-md bg-error-container px-gutter-md py-gutter-sm font-body text-body-md text-on-error-container"
            >
              {erro}
            </p>
          )}

          {etapas.length === 0 ? (
            <p className="font-body text-body-md text-on-surface-variant">
              O fluxo de revisão está sem coluna nenhuma. Crie a primeira para começar a andar com o pedido.
            </p>
          ) : (
            estagios.map((colunas, e) => (
              <section key={e} className="flex flex-col gap-gutter-sm" aria-label={`${e + 1}º estágio da revisão`}>
                {/* A faixa do estagio: o fluxo tem dez colunas, e dividi-lo em duas
                    fileiras nomeadas e o que deixa o caminho inteiro na tela sem
                    virar uma fita que rola de lado. */}
                <p className="flex items-center gap-gutter-sm font-body text-label-sm uppercase text-on-surface-variant">
                  <span className="h-px flex-1 bg-outline-variant" aria-hidden />
                  {e + 1}º estágio
                  <span className="h-px flex-1 bg-outline-variant" aria-hidden />
                </p>

                <ol className="grid grid-cols-1 gap-gutter-sm sm:grid-cols-3 lg:grid-cols-5">
                  {colunas.map((etapa) => {
                    const aqui = fila[onde]?.id === etapa.id;
                    const cor = etapa.setor === null ? null : corDoSetor(etapa.setor);
                    const ehFinal = etapa.id !== "" && ehEtapaFinalDaRevisao(etapas, etapa.id);
                    return (
                      <li
                        key={etapa.id === "" ? "fora" : etapa.id}
                        aria-current={aqui ? "step" : undefined}
                        className="flex flex-col gap-gutter-sm"
                      >
                        {/* Cabecalho da coluna: ponto, nome e quantos cards tem. O
                            nome quebra em vez de truncar — "Cortar amostras para
                            teste de encolhimento" cortado deixa de dizer qual e a
                            etapa, que e a unica coisa que a coluna diz. */}
                        <div
                          className={cn(
                            "flex items-start justify-between gap-gutter-sm rounded-md border px-gutter-sm py-2",
                            cor === null
                              ? "border-outline-variant bg-surface-container text-on-surface-variant"
                              : cn(cor.pilula, "border-on-surface/25"),
                            ehFinal && "outline-2 -outline-offset-2 outline-dashed outline-current",
                          )}
                        >
                          <span className="font-body text-label-lg">
                            <span
                              className={cn(
                                "mr-1.5 inline-block size-2 rounded-full align-middle",
                                cor === null ? "bg-outline" : cor.ponto,
                              )}
                              aria-hidden
                            />
                            {etapa.rotulo}
                            {ehFinal ? <span className="font-body text-label-sm"> · etapa final</span> : null}
                            {/* O setor escrito, e nao so a cor do ponto: quem nao
                                distingue as cores perdia a informacao inteira, e o
                                mesmo setor se repete em colunas vizinhas. */}
                            {etapa.setor === null ? null : (
                              <span className="block font-body text-label-sm">{setorDe(etapa.setor).nome}</span>
                            )}
                          </span>
                          <span className="font-body text-label-sm tabular shrink-0">{aqui ? 1 : 0}</span>
                        </div>

                        {aqui ? (
                          cartao
                        ) : (
                          /* Coluna vazia desenhada e nao em branco: sem a moldura,
                             a fileira vira um buraco e deixa de se ler como coluna. */
                          <p className="grid min-h-20 place-items-center rounded-md border border-dashed border-outline-variant font-body text-label-sm text-on-surface-variant">
                            Vazio
                          </p>
                        )}

                        {etapa.id === "" || ehFinal || etapa.devolucao ? null : (
                          <button
                            type="button"
                            onClick={() => void executar(() => definirEtapaFinal(etapa.id))}
                            disabled={ocupado}
                            className="self-start font-body text-label-sm text-on-surface-variant underline underline-offset-2 hover:text-on-surface focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50"
                          >
                            Tornar etapa final
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </section>
            ))
          )}
        </section>

        {/* As informacoes do pedido comecam recolhidas: quem abre esta tela vem
            andar com o rolo, e os tres blocos de campos empurravam o quadro para
            fora da primeira dobra. <details> e nao estado proprio — o teclado e o
            "abrir tudo" da busca do navegador ja sabem lidar com ele. */}
        <details className="group rounded-b-lg bg-surface-container-lowest">
          <summary className="flex cursor-pointer items-center gap-gutter-sm px-gutter-lg py-gutter-sm min-h-touch font-body text-label-lg text-on-surface marker:content-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary">
            <ChevronDown
              className="size-4 shrink-0 transition-transform duration-state-change ease-state-change group-open:rotate-180"
              aria-hidden
            />
            Informações do pedido
            <span className="font-body text-label-sm text-on-surface-variant">artigo, cores e negociação</span>
          </summary>
          <div className="flex flex-col gap-gutter-lg border-t border-outline-variant px-gutter-lg py-gutter-md">
            <CorpoCompra compra={compra} />
          </div>
        </details>
      </div>

      {!reprovando ? null : (
        <DialogoReprovar
          compra={compra}
          ocupado={ocupado}
          aoFechar={() => setReprovando(false)}
          aoConfirmar={async (posicoes, reprovar, motivo) => {
            const ok = await executar(() => reprovarCores(compra.id, posicoes, reprovar, motivo));
            if (!ok) return;
            setReprovando(false);
            // Reprovou: a papelada da devolucao abre na hora, cor por cor.
            if (reprovar) setPapelada(posicoes);
          }}
          aoAbrirDevolucao={(posicao) => {
            setReprovando(false);
            setPapelada([posicao]);
          }}
        />
      )}

      {fichaAberta === null ? null : (
        <FichaDaDevolucao
          key={fichaAberta.posicao}
          devolucao={fichaAberta}
          aoFechar={() => {
            setPapelada((fila) => fila.slice(1));
            router.refresh();
          }}
        />
      )}

      {!historico ? null : (
        <DialogoHistorico
          compra={compra}
          etapas={etapas}
          passagens={passagens}
          aoFechar={() => setHistorico(false)}
        />
      )}

      {entrando === null ? null : (
        <DialogoEntrada
          compra={compra}
          rotulo={rotuloDaEtapaRevisao(etapas, entrando)}
          ocupado={ocupado}
          aoFechar={() => setEntrando(null)}
          aoConfirmar={async (contagem) => {
            const ok = await executar(() => registrarEntrada(compra.id, entrando, contagem));
            if (ok) setEntrando(null);
          }}
        />
      )}


    </div>
  );
}

/**
 * O card do pedido, na coluna onde ele esta.
 *
 * Os tres botoes moram dentro dele e nao numa barra acima do quadro: e o card
 * que anda, e o gesto fica onde esta a coisa que se move. Veste a cor do
 * estado — vermelho atrasado, verde recebido — porque e o que faz a fileira
 * se ler de longe.
 */
function CartaoPedido({
  compra,
  status,
  detalhe,
  ocupado,
  anterior,
  proxima,
  naEtapaHa,
  concluida,
  aoConcluir,
  aoMover,
  aoReprovar,
  aoAbrirHistorico,
}: {
  compra: CompraNaTela;
  status: { nome: string; pilula: string; ponto: string };
  detalhe: string;
  ocupado: boolean;
  anterior: { id: string; rotulo: string } | null;
  proxima: { id: string; rotulo: string } | null;
  /** Ha quanto tempo o card esta nesta coluna; nulo antes do primeiro movimento. */
  naEtapaHa: number | null;
  concluida: boolean;
  /** O Concluir da etapa final; nulo onde o pedido nao pode ser concluido. */
  aoConcluir: (() => void) | null;
  aoMover: (destino: string) => void;
  aoReprovar: () => void;
  aoAbrirHistorico: () => void;
}) {
  const { chegaram, total } = chegadaDoPedido(compra.cores);
  const reprovadas = coresReprovadas(compra.cores);
  // So as cores de pe: a reprovada saiu do pedido e nao conta contra a doca.
  const pedida = quantidadeTotal(compra.cores.filter((c) => c.reprovadaEm === null));
  // A MESMA funcao que o lancamento ao estoque vai ler: o card nao pode
  // mostrar um numero e o estoque receber outro.
  const vale = quantidadeParaEstoque(compra, pedida);
  // Veio menos que o pedido: o numero fica vermelho E a nota diz por que, cor
  // nunca sozinha. Veio a mais nao e divergencia que a casa pediu para marcar.
  // Cor por cor desde 23/12/2026: uma cor curta e outra sobrando nao se anulam.
  const faltas = faltasDaDoca(compra);
  const faltou = faltas.length > 0;
  // O botao para dentro do <article> que tambem e clicavel: o clique no botao
  // nao pode subir e abrir o historico por cima da acao que a pessoa pediu.
  const soDele = (f: () => void) => (e: ReactMouseEvent) => {
    e.stopPropagation();
    f();
  };

  return (
    /* Contorno no card: o fundo tintado e a superficie sao vizinhos de
       claridade, e sem fio os dois se fundem na casca fria. `on-surface/25`
       e nao a mesma coisa com `current`: `currentColor` nao aceita
       modificador de alfa no Tailwind 3 e a classe sai sem regra nenhuma, o
       que o portao de tokens agora recusa. */
    <article
      onClick={aoAbrirHistorico}
      className={cn(
        "flex flex-col gap-gutter-xs rounded-md border border-on-surface/25 p-gutter-sm",
        "cursor-pointer",
        status.pilula,
      )}
    >
      <span className="flex items-baseline justify-between gap-gutter-xs">
        <span className="font-body text-label-sm uppercase">
          <span className={cn("mr-1.5 inline-block size-2 rounded-full align-middle", status.ponto)} aria-hidden />
          Pedido <strong className="font-mono text-mono-sm">{formatarNumeroCompra(compra.numero)}</strong>
        </span>
        <strong className="text-label-sm tabular-nums shrink-0">{formatarReais(totalDoPedido(compra))}</strong>
      </span>

      <span className="font-body text-body-sm">{compra.artigo}</span>
      <span className="flex items-center gap-1.5 font-body text-label-sm">
        <Truck className="size-3.5 shrink-0" aria-hidden />
        {textoDoFornecedor(compra)}
      </span>
      {/* O QUE A DOCA CONTOU (casa, 18/12/2026), e desde 23/12/2026 a falta
          marcada: veio menos que o pedido, o numero fica vermelho e a nota
          logo abaixo escreve a divergencia — cor nunca sozinha.
          "recebidos"/"pedidos" fica, porque o numero sozinho nao diz qual dos
          dois e: sem contagem, o que aparece ainda e a quantidade do pedido. */}
      <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-body text-label-sm">
        <Tag className="size-3.5 shrink-0" aria-hidden />
        <strong className={cn("text-label-sm tabular-nums", faltou && "text-error")}>
          {formatarQuantidadeDoPedido(compra.tipo, vale)}
        </strong>
        <span>
          {contagemDaDoca(compra) === null ? "pedidos" : "recebidos"} · {chegaram} de {total} chegaram
        </span>
      </span>
      {!faltou ? null : (
        <span className="font-body text-label-sm font-medium text-error">
          Divergência:{" "}
          {faltas
            .map(
              (f) =>
                `${f.cor === "" ? "" : `${f.cor}, `}${formatarQuantidadeDoPedido(compra.tipo, f.contada)} de ${formatarQuantidadeDoPedido(compra.tipo, f.pedida)}`,
            )
            .join("; ")}
        </span>
      )}

      {/* O estado escrito, e nao so a cor do card: cor sozinha nunca carrega o
          significado, aqui como no StatusPill e nas colunas do quadro. */}
      <span className="border-t border-on-surface/20 pt-gutter-xs font-body text-label-sm">
        {status.nome}
        {detalhe === "" ? "" : ` · ${detalhe}`}
      </span>
      {/* O que foi reprovado fica escrito no card: quem confere ve aqui que
          saiu rolo do pedido, sem ter de trocar de aba. A papelada da
          devolucao mora na ficha da Devolucao, que le estas mesmas
          cores — o card nao a repete, so avisa que ela tem assunto. */}
      {reprovadas === 0 ? null : (
        <span className="font-body text-label-sm">
          {reprovadas} {reprovadas === 1 ? "cor reprovada" : "cores reprovadas"}, fora da contagem
        </span>
      )}
      {!concluida ? null : (
        <span className="flex items-center gap-1.5 font-body text-label-sm font-medium">
          <Check className="size-3.5 shrink-0" aria-hidden />
          Conferência concluída{compra.tipo === "aviamento" ? "" : " · tecido no estoque"}
        </span>
      )}

      {/* Canto inferior direito e reprovar na ponta esquerda, longe do
          Continuar: o gesto que nao se desfaz nao fica encostado no que se
          repete. 36px em vez dos 44 do botao de formulario — aqui sao tres
          numa tira estreita, com folga em volta. */}
      <div className="flex items-center justify-between gap-gutter-xs pt-gutter-xs">
        {/* O contador na ponta esquerda, longe dos tres botoes. E <button> e
            nao enfeite: o <article> inteiro abre o historico no clique, mas
            so um controle de verdade chega pelo teclado e se anuncia no
            leitor de tela. */}
        <button
          type="button"
          onClick={soDele(aoAbrirHistorico)}
          className="flex items-center gap-1.5 rounded-sm text-label-sm tabular-nums text-on-surface focus-visible:outline-2"
        >
          <span className="pulso-etapa inline-block size-2 shrink-0 rounded-full bg-primary" aria-hidden />
          {naEtapaHa === null ? "sem registro" : formatarDuracao(naEtapaHa)}
          <span className="sr-only"> nesta etapa — abrir o histórico de movimentações</span>
        </button>
        <span className="flex items-center gap-gutter-xs">
        {/* Reprova COR e nao o pedido: decisao da casa em 18/12/2026 — um rolo
            com defeito nao condena os outros dois. Com todas as cores
            marcadas o pedido inteiro cai, e isso sai derivado. A cor reprovada
            NAO sai da tabela: ela e a linha que a ficha da Devolucao le,
            e some-la daqui apagaria a devolucao junto. */}
        <Button
          variant="secondary"
          size="icon"
          className="size-9"
          disabled={ocupado || concluida}
          onClick={soDele(aoReprovar)}
          aria-label="Reprovar cores do pedido"
          title="Reprovar cores do pedido"
        >
          <X className="size-4" aria-hidden />
        </Button>
        <Button
          variant="secondary"
          size="icon"
          className="size-9"
          disabled={ocupado || anterior === null}
          onClick={soDele(() => aoMover(anterior?.id ?? ""))}
          aria-label={anterior === null ? "Voltar (o pedido não tem para onde voltar)" : `Voltar para ${anterior.rotulo}`}
        >
          <ArrowLeft className="size-4" aria-hidden />
        </Button>
        {/* Na etapa final a seta vira Concluir: e ele que da entrada no
            estoque, e depois disso o card nao anda mais. */}
        {aoConcluir !== null ? (
          <Button size="sm" className="h-9" disabled={ocupado} onClick={soDele(aoConcluir)}>
            <Check className="size-4" aria-hidden />
            Concluir
          </Button>
        ) : (
          <Button
            size="icon"
            className="size-9"
            disabled={ocupado || proxima === null}
            onClick={soDele(() => aoMover(proxima?.id ?? ""))}
            aria-label={
              proxima === null ? "Continuar (o pedido não tem para onde seguir)" : `Continuar para ${proxima.rotulo}`
            }
          >
            <ArrowRight className="size-4" aria-hidden />
          </Button>
        )}
        </span>
      </div>
    </article>
  );
}

/**
 * Escolher as cores que a conferencia reprova.
 *
 * Dialogo e nao um clique direto no botao: reprovar tira o rolo da contagem do
 * pedido, e com todas as cores marcadas derruba o pedido inteiro. Nenhum dos
 * dois e gesto para acontecer de um toque numa tira de tres botoes.
 *
 * Lista tambem o que ja foi reprovado, para desfazer: quem marcou a cor errada
 * nao tem outra porta, e sem ela a correcao so sairia no banco.
 */
function DialogoReprovar({
  compra,
  ocupado,
  aoFechar,
  aoConfirmar,
  aoAbrirDevolucao,
}: {
  compra: CompraNaTela;
  ocupado: boolean;
  aoFechar: () => void;
  aoConfirmar: (posicoes: number[], reprovar: boolean, motivo: string) => void;
  aoAbrirDevolucao: (posicao: number) => void;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [marcadas, setMarcadas] = useState<number[]>([]);
  const [motivo, setMotivo] = useState("");

  useEffect(() => {
    const el = dialogo.current;
    if (el && !el.open) el.showModal();
  }, []);

  const dePe = compra.cores.filter((c) => c.reprovadaEm === null);
  const caidas = compra.cores.filter((c) => c.reprovadaEm !== null);
  // Com todas as de pe marcadas o pedido inteiro cai: o aviso vai escrito,
  // antes do clique, porque a contagem do card so diria isso depois.
  const derrubaTudo = dePe.length > 0 && marcadas.length === dePe.length;

  return (
    <dialog
      ref={dialogo}
      onClose={aoFechar}
      aria-labelledby="reprovar-titulo"
      className="m-auto w-[min(32rem,92vw)] bg-surface-container-lowest text-on-surface rounded-md p-0 backdrop:bg-inverse-surface/40 open:flex flex-col"
    >
      <div className="flex items-center justify-between gap-gutter-md border-b border-outline-variant px-gutter-lg py-gutter-md">
        <div className="flex items-baseline gap-gutter-sm min-w-0">
          <h2 id="reprovar-titulo" className="font-headline text-headline-md truncate">
            Reprovar cores
          </h2>
          <span className="font-mono text-mono-sm text-on-surface-variant shrink-0">
            {formatarNumeroCompra(compra.numero)}
          </span>
        </div>
        <Button variant="icon" size="icon" onClick={() => dialogo.current?.close()} aria-label="Fechar">
          <X className="size-[18px]" aria-hidden />
        </Button>
      </div>

      <div className="px-gutter-lg py-gutter-md flex flex-col gap-gutter-md">
        <p className="font-body text-body-sm text-on-surface-variant">
          A cor reprovada sai da contagem do pedido e o card vai para a etapa{" "}
          <strong className="font-medium">Devolução</strong>, do Financeiro. Em seguida abre a ficha da devolução,
          onde se preenche a nota, os valores e o crédito com o fornecedor.
        </p>

        {dePe.length === 0 ? (
          <p className="font-body text-body-md text-on-surface-variant">Nenhuma cor de pé neste pedido.</p>
        ) : (
          <fieldset className="flex flex-col gap-gutter-sm">
            <legend className="font-body text-label-sm text-on-surface-variant">
              {compra.tipo === "aviamento" ? "Aviamentos do pedido" : "Cores do pedido"}
            </legend>
            <ul className="flex flex-col gap-gutter-xs">
              {dePe.map((cor) => {
                const marcada = marcadas.includes(cor.posicao);
                return (
                  <li key={cor.posicao}>
                    <label className="flex items-center gap-gutter-sm min-h-touch cursor-pointer rounded-md border border-outline-variant px-gutter-sm py-gutter-xs hover:bg-surface-container-low">
                      <input
                        type="checkbox"
                        checked={marcada}
                        onChange={() =>
                          setMarcadas((atual) =>
                            marcada ? atual.filter((p) => p !== cor.posicao) : [...atual, cor.posicao],
                          )
                        }
                        className="size-4 shrink-0 accent-primary"
                      />
                      <span className="flex flex-col min-w-0">
                        <span className="font-body text-body-md truncate">{cor.corFornecedor}</span>
                        <span className="font-body text-label-sm text-on-surface-variant truncate">
                          {cor.corAlpha === "" ? "sem cor no sistema" : cor.corAlpha} ·{" "}
                          {formatarQuantidadeDoPedido(compra.tipo, cor.quantidade ?? 0)}
                        </span>
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </fieldset>
        )}

        {!derrubaTudo ? null : (
          <p role="alert" className="rounded-sm bg-roxo-container text-on-roxo-container px-gutter-md py-gutter-sm font-body text-body-md">
            São todas as cores de pé: o pedido inteiro fica reprovado.
          </p>
        )}

        {/* A justificativa vale para as cores marcadas nesta vez, e e ela que
            a aba de devolucao vai ler como "Descricao da Avaria". Teto de 250
            por `maxLength`, como os campos da Ficha Operacional: cortar na
            digitacao e melhor que recusar depois de escrito. Nao e exigida —
            quem marcou a cor errada tem de poder desfazer sem redacao. */}
        {dePe.length === 0 ? null : (
          <Field label="Justificativa da reprovação" ajuda={`Opcional, até ${MAXIMO_MOTIVO_REPROVACAO} caracteres.`}>
            {(props) => (
              <Textarea
                {...props}
                rows={3}
                maxLength={MAXIMO_MOTIVO_REPROVACAO}
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                placeholder="Ex.: furo no meio da peça, a 12 m da ponta."
              />
            )}
          </Field>
        )}

        {caidas.length === 0 ? null : (
          <div className="flex flex-col gap-gutter-sm border-t border-outline-variant pt-gutter-md">
            <p className="font-body text-label-sm text-on-surface-variant">Já reprovadas</p>
            <ul className="flex flex-col gap-gutter-xs">
              {caidas.map((cor) => (
                <li key={cor.posicao} className="flex items-start justify-between gap-gutter-sm">
                  <span className="flex min-w-0 flex-col">
                    <span className="font-body text-body-md truncate">{cor.corFornecedor}</span>
                    {/* A justificativa gravada fica a vista: sem ela, desfazer
                        apagaria um texto que ninguem chegou a reler. */}
                    {cor.reprovadaMotivo === "" ? null : (
                      <span className="font-body text-label-sm text-on-surface-variant">{cor.reprovadaMotivo}</span>
                    )}
                  </span>
                  <span className="flex shrink-0 gap-gutter-xs">
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={ocupado}
                      onClick={() => aoAbrirDevolucao(cor.posicao)}
                    >
                      <FileText className="size-4" aria-hidden />
                      Devolução
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={ocupado}
                      onClick={() => aoConfirmar([cor.posicao], false, "")}
                    >
                      Desfazer
                    </Button>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="flex items-center justify-end gap-gutter-sm border-t border-outline-variant px-gutter-lg py-gutter-md">
        <Button variant="ghost" onClick={() => dialogo.current?.close()}>
          Cancelar
        </Button>
        <Button
          disabled={ocupado || marcadas.length === 0}
          onClick={() => aoConfirmar(marcadas, true, motivo)}
          className="bg-roxo-container text-on-roxo-container hover:bg-roxo-container"
        >
          Reprovar {marcadas.length === 0 ? "" : marcadas.length}
        </Button>
      </div>
    </dialog>
  );
}

/**
 * O que chegou na doca, perguntado quando o card pousa na coluna de entrada.
 *
 * Pergunta ANTES de mover, e grava as duas coisas juntas: perguntado depois,
 * quem fechasse o dialogo deixaria o card na coluna afirmando uma entrada que
 * ninguem contou. Desistindo, o card nao anda.
 *
 * Nasce preenchido com o que ja foi contado, porque a coluna tambem recebe o
 * card de volta de uma etapa adiante: em branco, a volta apagaria a contagem da
 * primeira passagem sem ninguem pedir.
 *
 * Um campo POR COR de pe (23/12/2026): metros em tecido, pecas em aviamento.
 * Cada cor vira o rolo dela no estoque com o que foi contado dela, e a
 * reprovada nao aparece: os metros dela voltam ao fornecedor. Volumes e rolos
 * sairam da pergunta; o que ja estava gravado neles segue como estava.
 */
function DialogoEntrada({
  compra,
  rotulo,
  ocupado,
  aoFechar,
  aoConfirmar,
}: {
  compra: CompraNaTela;
  rotulo: string;
  ocupado: boolean;
  aoFechar: () => void;
  aoConfirmar: (contagem: EntradaContada) => void;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const comMetros = compra.tipo !== "aviamento";
  // Texto e nao numero no estado: o <input type="number"> devolve "" enquanto
  // se digita "1." ou se apaga tudo, e converter a cada tecla trocaria o campo
  // por 0 debaixo de quem esta escrevendo.
  const dePe = compra.cores.filter((c) => c.reprovadaEm === null);
  const [contadas, setContadas] = useState<Record<number, string>>(() =>
    Object.fromEntries(dePe.map((c) => [c.posicao, c.quantidadeRecebida === null ? "" : String(c.quantidadeRecebida)])),
  );

  useEffect(() => {
    const el = dialogo.current;
    if (el && !el.open) el.showModal();
  }, []);

  // Campo em branco e null ("ainda nao contaram"), nunca 0: zero e uma
  // contagem, e diria que o volume chegou vazio.
  const numero = (texto: string): number | null => {
    const limpo = texto.trim().replace(",", ".");
    if (limpo === "") return null;
    const n = Number(limpo);
    return Number.isFinite(n) && n >= 0 ? n : null;
  };

  return (
    <dialog
      ref={dialogo}
      onClose={aoFechar}
      aria-labelledby="entrada-titulo"
      className="m-auto w-[min(32rem,92vw)] bg-surface-container-lowest text-on-surface rounded-md p-0 backdrop:bg-inverse-surface/40 open:flex flex-col"
    >
      <div className="flex items-center justify-between gap-gutter-md border-b border-outline-variant px-gutter-lg py-gutter-md">
        <div className="flex items-baseline gap-gutter-sm min-w-0">
          <h2 id="entrada-titulo" className="font-headline text-headline-md truncate">
            Registrar entrada
          </h2>
          <span className="font-mono text-mono-sm text-on-surface-variant shrink-0">
            {formatarNumeroCompra(compra.numero)}
          </span>
        </div>
        <Button variant="icon" size="icon" onClick={() => dialogo.current?.close()} aria-label="Fechar">
          <X className="size-[18px]" aria-hidden />
        </Button>
      </div>

      <div className="px-gutter-lg py-gutter-md flex flex-col gap-gutter-md">
        <p className="font-body text-body-sm text-on-surface-variant">
          O que a doca contou ao receber o pedido. O card fica em “{rotulo}” depois de gravar, esperando a conferência
          seguir. Campo em branco é “ainda não contaram” — zero diz que chegou vazio.
        </p>

        {dePe.map((c) => (
          <Field
            key={c.posicao}
            label={`${c.corFornecedor} · ${comMetros ? "metros recebidos" : "peças recebidas"}`}
            ajuda={`Pedido: ${formatarQuantidadeDoPedido(compra.tipo, c.quantidade)}`}
          >
            {(props) => (
              <Input
                {...props}
                type="number"
                min="0"
                step={comMetros ? "0.01" : "1"}
                inputMode={comMetros ? "decimal" : "numeric"}
                value={contadas[c.posicao] ?? ""}
                onChange={(e) => setContadas((v) => ({ ...v, [c.posicao]: e.target.value }))}
              />
            )}
          </Field>
        ))}
      </div>

      <div className="flex items-center justify-end gap-gutter-sm border-t border-outline-variant px-gutter-lg py-gutter-md">
        <Button variant="ghost" onClick={() => dialogo.current?.close()}>
          Cancelar
        </Button>
        <Button
          disabled={ocupado}
          onClick={() =>
            // O total do pedido o servidor soma das cores; metros e rolos aqui
            // so seguem o que ja estava gravado.
            aoConfirmar({
              metros: compra.metrosRecebidos,
              volumes: compra.volumesRecebidos,
              rolos: compra.rolosRecebidos,
              cores: dePe.map((c) => {
                const n = numero(contadas[c.posicao] ?? "");
                return { posicao: c.posicao, quantidade: n === null || comMetros ? n : Math.trunc(n) };
              }),
            })
          }
        >
          Registrar e mover
        </Button>
      </div>
    </dialog>
  );
}

/**
 * O HISTORICO DO CARD: por onde o rolo passou e quanto tempo ficou em cada
 * coluna.
 *
 * Tabela e nao lista: sao quatro medidas da mesma natureza repetidas por
 * linha, e e assim que se compara coluna com coluna de relance — qual delas
 * segura o rolo. Numa lista, o olho teria de reler cada item inteiro.
 *
 * Uma linha POR PASSAGEM e nao somada por coluna: o pedido volta a uma coluna
 * que ja visitou — e para isso que o Voltar existe —, e somar as estadias
 * esconderia a devolucao, que e justamente o que se quer ver aqui.
 */
function DialogoHistorico({
  compra,
  etapas,
  passagens,
  aoFechar,
}: {
  compra: CompraNaTela;
  etapas: readonly EtapaRevisaoNaTela[];
  passagens: readonly PassagemNaEtapa[];
  aoFechar: () => void;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialogo.current;
    if (el && !el.open) el.showModal();
  }, []);

  return (
    <dialog
      ref={dialogo}
      onClose={aoFechar}
      aria-labelledby="historico-titulo"
      className="m-auto w-[min(46rem,92vw)] bg-surface-container-lowest text-on-surface rounded-md p-0 backdrop:bg-inverse-surface/40 open:flex flex-col"
    >
      <div className="flex items-center justify-between gap-gutter-md border-b border-outline-variant px-gutter-lg py-gutter-md">
        <div className="flex items-baseline gap-gutter-sm min-w-0">
          <h2 id="historico-titulo" className="font-headline text-headline-md truncate">
            Histórico do pedido
          </h2>
          <span className="font-mono text-mono-sm text-on-surface-variant shrink-0">
            {formatarNumeroCompra(compra.numero)}
          </span>
        </div>
        <Button variant="icon" size="icon" onClick={() => dialogo.current?.close()} aria-label="Fechar">
          <X className="size-[18px]" aria-hidden />
        </Button>
      </div>

      <div className="flex max-h-[70vh] flex-col gap-gutter-md overflow-auto px-gutter-lg py-gutter-md">
        {/* O que a doca contou. Os mesmos rotulos do dialogo que perguntou:
            aviamento nao tem metragem, e o que ali foi "Pecas" nao pode
            voltar como "Rolos". */}
        <dl className="grid grid-cols-2 gap-gutter-sm sm:grid-cols-3">
          {[
            ...(compra.tipo === "aviamento"
              ? []
              : [
                  [
                    "Metros recebidos",
                    compra.metrosRecebidos === null ? SEM_VALOR : formatarMetros(compra.metrosRecebidos),
                  ] as const,
                ]),
            ["Volumes", compra.volumesRecebidos === null ? SEM_VALOR : formatarQuantidade(compra.volumesRecebidos)],
            [
              compra.tipo === "aviamento" ? "Peças" : "Rolos",
              compra.rolosRecebidos === null ? SEM_VALOR : formatarQuantidade(compra.rolosRecebidos),
            ],
          ].map(([rotulo, valor]) => (
            <div key={rotulo} className="flex flex-col">
              <dt className="font-body text-label-sm text-on-surface-variant">{rotulo}</dt>
              <dd className="font-mono text-mono-sm text-on-surface">{valor}</dd>
            </div>
          ))}
        </dl>

        {passagens.length === 0 ? (
          <p className="font-body text-body-sm text-on-surface-variant">
            Este pedido ainda não andou pelo fluxo, ou foi movido antes de o histórico existir — nesse caso não há
            tempo a mostrar, e inventá-lo seria pior que a ausência.
          </p>
        ) : (
          <table className="w-full border-collapse">
            <caption className="sr-only">
              Movimentações do pedido, da mais recente para a mais antiga, com o tempo em cada etapa.
            </caption>
            <thead>
              <tr className="border-b border-outline-variant text-left">
                {["Etapa", "Entrou em", "Quem moveu", "Tempo"].map((t) => (
                  <th
                    key={t}
                    scope="col"
                    className="py-gutter-xs font-body text-label-sm font-medium text-on-surface-variant"
                  >
                    {t}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {passagens.map((p) => (
                <tr key={p.entrouEm.toISOString()} className="border-b border-outline-variant/60 last:border-b-0">
                  <td className="py-gutter-xs pr-gutter-sm font-body text-body-md">
                    {rotuloDaEtapaRevisao(etapas, p.etapaId)}
                  </td>
                  <td className="py-gutter-xs pr-gutter-sm text-label-sm tabular-nums text-on-surface-variant">
                    {formatarMomento(p.entrouEm)}
                  </td>
                  <td className="py-gutter-xs pr-gutter-sm font-body text-body-sm text-on-surface-variant">
                    {p.porQuem ?? "o sistema"}
                  </td>
                  <td className="py-gutter-xs text-label-sm tabular-nums">
                    {formatarDuracao(p.duracaoMs)}
                    {p.saiuEm === null ? (
                      <span className="text-on-surface-variant"> (aqui)</span>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </dialog>
  );
}
