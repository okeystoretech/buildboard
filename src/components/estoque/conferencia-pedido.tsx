"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, ChevronDown, Plus, Tag, Truck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { CorpoCompra } from "@/components/compras/visor-compra";
import {
  SETORES,
  corDoSetor,
  setorDe,
  detalheDoStatus,
  ehEtapaFinalDaRevisao,
  statusDe,
  statusDoPedido,
  type EtapaRevisaoNaTela,
} from "@/lib/estoque";
import { cancelarPedido, criarEtapaRevisao, definirEtapaFinal, moverPedido, reprovarCores } from "@/lib/acoes-estoque";
import {
  chegadaDoPedido,
  coresReprovadas,
  formatarNumeroCompra,
  formatarQuantidadeDoPedido,
  quantidadeTotal,
  textoDoFornecedor,
  totalDoPedido,
  type CompraNaTela,
} from "@/lib/compras";
import { formatarReais } from "@/lib/format";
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
  agora,
}: {
  compra: CompraNaTela;
  etapas: readonly EtapaRevisaoNaTela[];
  agora: string;
}) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [criando, setCriando] = useState(false);
  const [rotulo, setRotulo] = useState("");
  const [setor, setSetor] = useState<string>(SETORES[0].id);
  const [reprovando, setReprovando] = useState(false);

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
  // das etapas para as setas andarem por uma lista so.
  const fila = [{ id: "", rotulo: "Não registrado", setor: null as string | null }, ...etapas];
  const onde = Math.max(
    0,
    fila.findIndex((e) => e.id === compra.etapaRevisao),
  );
  const anterior = onde > 0 ? fila[onde - 1] : null;
  const proxima = onde < fila.length - 1 ? fila[onde + 1] : null;

  // As fileiras do quadro. Cinco por estagio, e o que sobrar forma o estagio
  // seguinte: o fluxo da casa tem dez colunas hoje, mas quem criar a decima
  // primeira nao deve achar a tela quebrada.
  const estagios: (typeof fila)[] = [];
  for (let i = 0; i < fila.length; i += POR_ESTAGIO) estagios.push(fila.slice(i, i + POR_ESTAGIO));

  const cartao = (
    <CartaoPedido
      compra={compra}
      status={status}
      detalhe={detalheDoStatus(compra, momento)}
      ocupado={ocupado}
      anterior={anterior}
      proxima={proxima}
      aoMover={(destino) => void executar(() => moverPedido(compra.id, destino))}
      aoReprovar={() => setReprovando(true)}
    />
  );

  return (
    <div className="flex flex-col gap-gutter-lg">
      <div className="flex items-center justify-between gap-gutter-md flex-wrap">
        <h2 className="font-body text-label-lg text-on-surface-variant">Revisão do tecido</h2>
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

                    {etapa.id === "" || ehFinal ? null : (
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

      {!reprovando ? null : (
        <DialogoReprovar
          compra={compra}
          ocupado={ocupado}
          aoFechar={() => setReprovando(false)}
          aoConfirmar={async (posicoes, reprovar) => {
            const ok = await executar(() => reprovarCores(compra.id, posicoes, reprovar));
            if (ok) setReprovando(false);
          }}
        />
      )}

      {/* As informacoes do pedido comecam recolhidas: quem abre esta tela vem
          andar com o rolo, e os tres blocos de campos empurravam o quadro para
          fora da primeira dobra. <details> e nao estado proprio — o teclado e o
          "abrir tudo" da busca do navegador ja sabem lidar com ele. */}
      <details className="group rounded-md border border-outline-variant">
        <summary className="flex cursor-pointer items-center gap-gutter-sm px-gutter-md py-gutter-sm min-h-touch font-body text-label-lg text-on-surface marker:content-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary">
          <ChevronDown
            className="size-4 shrink-0 transition-transform duration-state-change ease-state-change group-open:rotate-180"
            aria-hidden
          />
          Informações do pedido
          <span className="font-body text-label-sm text-on-surface-variant">artigo, cores e negociação</span>
        </summary>
        <div className="flex flex-col gap-gutter-lg border-t border-outline-variant p-gutter-md">
          <CorpoCompra compra={compra} />
        </div>
      </details>

      {/* Cancelar nao apaga o pedido: ele fica na lista com o estado trocado, e
          quem o apaga de vez e o Registro de compras, atras da permissao de
          excluir. Por isso nao pede o segundo clique que a lixeira de la pede —
          isto tem volta. */}
      <div className="flex items-center gap-gutter-sm flex-wrap border-t border-outline-variant pt-gutter-md">
        <Button
          variant="secondary"
          size="sm"
          carregando={ocupado}
          onClick={() => void executar(() => cancelarPedido(compra.id, compra.canceladaEm === null))}
        >
          {compra.canceladaEm === null ? "Cancelar este pedido" : "Reativar este pedido"}
        </Button>
        <span className="font-body text-label-sm text-on-surface-variant">
          {compra.canceladaEm === null
            ? "O pedido continua na lista, marcado como cancelado. Dá para reativar depois."
            : "Reativar devolve o pedido ao estado que os dados dele indicarem."}
        </span>
      </div>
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
  aoMover,
  aoReprovar,
}: {
  compra: CompraNaTela;
  status: { nome: string; pilula: string; ponto: string };
  detalhe: string;
  ocupado: boolean;
  anterior: { id: string; rotulo: string } | null;
  proxima: { id: string; rotulo: string } | null;
  aoMover: (destino: string) => void;
  aoReprovar: () => void;
}) {
  const { chegaram, total } = chegadaDoPedido(compra.cores);
  const reprovadas = coresReprovadas(compra.cores);

  return (
    /* Contorno no card: o fundo tintado e a superficie sao vizinhos de
       claridade, e sem fio os dois se fundem na casca fria. `on-surface/25`
       e nao a mesma coisa com `current`: `currentColor` nao aceita
       modificador de alfa no Tailwind 3 e a classe sai sem regra nenhuma, o
       que o portao de tokens agora recusa. */
    <article className={cn("flex flex-col gap-gutter-xs rounded-md border border-on-surface/25 p-gutter-sm", status.pilula)}>
      <span className="flex items-baseline justify-between gap-gutter-xs">
        <span className="font-body text-label-sm uppercase">
          <span className={cn("mr-1.5 inline-block size-2 rounded-full align-middle", status.ponto)} aria-hidden />
          Pedido <strong className="font-mono text-mono-sm">{formatarNumeroCompra(compra.numero)}</strong>
        </span>
        <strong className="font-mono text-mono-sm shrink-0">{formatarReais(totalDoPedido(compra))}</strong>
      </span>

      <span className="font-body text-body-sm">{compra.artigo}</span>
      <span className="flex items-center gap-1.5 font-body text-label-sm">
        <Truck className="size-3.5 shrink-0" aria-hidden />
        {textoDoFornecedor(compra)}
      </span>
      <span className="flex items-center gap-1.5 font-body text-label-sm">
        <Tag className="size-3.5 shrink-0" aria-hidden />
        {formatarQuantidadeDoPedido(compra.tipo, quantidadeTotal(compra.cores))} · {chegaram} de {total} chegaram
      </span>

      {/* O estado escrito, e nao so a cor do card: cor sozinha nunca carrega o
          significado, aqui como no StatusPill e nas colunas do quadro. */}
      <span className="border-t border-on-surface/20 pt-gutter-xs font-body text-label-sm">
        {status.nome}
        {detalhe === "" ? "" : ` · ${detalhe}`}
      </span>
      {/* O que foi reprovado fica escrito no card. A aba de devolucao de
          materiais ainda nao existe, entao esta linha e o unico lugar onde a
          casa ve que saiu rolo do pedido — sem ela a cor reprovada sumiria da
          contagem e de mais nada diria que ela existiu. */}
      {reprovadas === 0 ? null : (
        <span className="font-body text-label-sm">
          {reprovadas} {reprovadas === 1 ? "cor reprovada" : "cores reprovadas"}, fora da contagem
        </span>
      )}

      {/* Canto inferior direito e reprovar na ponta esquerda, longe do
          Continuar: o gesto que nao se desfaz nao fica encostado no que se
          repete. 36px em vez dos 44 do botao de formulario — aqui sao tres
          numa tira estreita, com folga em volta. */}
      <div className="flex items-center justify-end gap-gutter-xs pt-gutter-xs">
        {/* Reprova COR e nao o pedido: decisao da casa em 18/12/2026 — um rolo
            com defeito nao condena os outros dois. Com todas as cores
            marcadas o pedido inteiro cai, e isso sai derivado. A aba de
            devolucao de materiais ainda nao existe, entao a linha reprovada
            fica no banco e escrita no card, e nao some sem rastro. */}
        <Button
          variant="secondary"
          size="icon"
          className="size-9"
          disabled={ocupado}
          onClick={aoReprovar}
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
          onClick={() => aoMover(anterior?.id ?? "")}
          aria-label={anterior === null ? "Voltar (o pedido está na primeira coluna)" : `Voltar para ${anterior.rotulo}`}
        >
          <ArrowLeft className="size-4" aria-hidden />
        </Button>
        <Button
          size="icon"
          className="size-9"
          disabled={ocupado || proxima === null}
          onClick={() => aoMover(proxima?.id ?? "")}
          aria-label={
            proxima === null ? "Continuar (o pedido está na última coluna)" : `Continuar para ${proxima.rotulo}`
          }
        >
          <ArrowRight className="size-4" aria-hidden />
        </Button>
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
}: {
  compra: CompraNaTela;
  ocupado: boolean;
  aoFechar: () => void;
  aoConfirmar: (posicoes: number[], reprovar: boolean) => void;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [marcadas, setMarcadas] = useState<number[]>([]);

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
          A cor reprovada sai da contagem do pedido e do fluxo da conferência. A linha fica guardada — a aba de
          devolução de materiais ainda não existe.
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
          <p role="alert" className="rounded-sm bg-coral-container text-on-coral-container px-gutter-md py-gutter-sm font-body text-body-md">
            São todas as cores de pé: o pedido inteiro fica reprovado.
          </p>
        )}

        {caidas.length === 0 ? null : (
          <div className="flex flex-col gap-gutter-sm border-t border-outline-variant pt-gutter-md">
            <p className="font-body text-label-sm text-on-surface-variant">Já reprovadas</p>
            <ul className="flex flex-col gap-gutter-xs">
              {caidas.map((cor) => (
                <li key={cor.posicao} className="flex items-center justify-between gap-gutter-sm">
                  <span className="font-body text-body-md truncate">{cor.corFornecedor}</span>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={ocupado}
                    onClick={() => aoConfirmar([cor.posicao], false)}
                  >
                    Desfazer
                  </Button>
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
          onClick={() => aoConfirmar(marcadas, true)}
          className="bg-coral-container text-on-coral-container hover:bg-coral-container"
        >
          Reprovar {marcadas.length === 0 ? "" : marcadas.length}
        </Button>
      </div>
    </dialog>
  );
}
