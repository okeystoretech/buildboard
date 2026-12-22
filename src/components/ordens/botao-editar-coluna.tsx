"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, ArrowRightLeft, Pencil, Trash2 } from "lucide-react";
import { useSenhaDeAdmin } from "@/components/shell/contexto-senha-admin";
import { useSessao } from "@/components/shell/contexto-sessao";
import { Button, estiloAcaoColuna } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { apagarEtapa, colunasDoQuadro, editarEtapa, moverEtapa, moverLotesDaColuna } from "@/lib/acoes-ordens";
import { Paleta } from "@/components/ordens/paleta";
import { type EtapaOrdem, type QuadroNaTela } from "@/lib/ordens";
import { cn } from "@/lib/utils";

// Mesma forma de pilula dos outros dialogos do quadro. Repetida aqui como ja
// estava repetida em botao-tags: sao tres telas com a mesma marca, e um
// modulo so para uma linha de classes custaria mais do que a copia.
const PILULA = "flex items-center gap-2 rounded-sm px-3 py-1.5 font-body text-label-sm";
const TEXTO = "font-body text-body-sm text-on-surface-variant";

/**
 * Editar UMA coluna, pelo lapis no cabecalho dela.
 *
 * Mora no proprio cabecalho e nao numa lista dentro do "Nova coluna": a
 * coluna que se quer mudar esta na tela, e escolhe-la de novo numa lista era
 * um passo a mais para dizer o que o dedo ja apontou.
 *
 * Enxugado em 22/12/2026, a pedido: sem paragrafo de abertura, os dois
 * interruptores numa linha, e a explicacao longa de cada um no `title`. As
 * regras da tela vem do servidor e se repetem aqui so para nao oferecer
 * caminho que termina em erro:
 *  - quem encerra o lote e a coluna marcada, e a marca so muda de lugar;
 *  - a que encerra nao se apaga, senao o quadro fica sem fim de fluxo;
 *  - apagar pede para onde vao os lotes, e cada um deixa evento no historico.
 *
 * "Mover lotes" leva a coluna inteira para uma coluna de qualquer quadro de
 * uma vez, sem apagar nada.
 *
 * As setas de posicao ficam, mesmo com o arraste no quadro: arrastar e o
 * caminho do mouse, e sem elas quem navega por teclado nao reordena.
 */
export function BotaoEditarColuna({
  etapa,
  etapas,
  quadros,
  quadroAtual,
}: {
  etapa: EtapaOrdem;
  etapas: readonly EtapaOrdem[];
  quadros: readonly QuadroNaTela[];
  quadroAtual: QuadroNaTela;
}) {
  const router = useRouter();
  const { podeExcluir } = useSessao();
  const pedirSenha = useSenhaDeAdmin();
  const dialogo = useRef<HTMLDialogElement>(null);
  const [aberto, setAberto] = useState(false);
  const [erros, setErros] = useState<string[]>([]);
  const [ocupado, setOcupado] = useState(false);

  const [rotulo, setRotulo] = useState(etapa.rotulo);
  const [cor, setCor] = useState<string>(etapa.cor);
  const [recebe, setRecebe] = useState(etapa.recebeFicha);
  const [encerra, setEncerra] = useState(etapa.encerra);
  // O passo em que o dialogo esta: editar, apagar ou mover os lotes.
  const [passo, setPasso] = useState<"editar" | "apagar" | "mover">("editar");
  const [destino, setDestino] = useState("");

  // Mesmo <dialog> nativo do resto do sistema: Esc, prisao de foco e inert do
  // fundo vem do navegador.
  useEffect(() => {
    const el = dialogo.current;
    if (!el) return;
    if (aberto && !el.open) el.showModal();
    if (!aberto && el.open) el.close();
  }, [aberto]);

  // Abrir recarrega os campos do que esta no banco agora: o dialogo fica
  // montado junto da coluna, e sem isto guardaria o que foi digitado e
  // abandonado da ultima vez — ou o nome velho, depois de outra pessoa
  // renomear a coluna pelo aviso ao vivo.
  const abrir = () => {
    setRotulo(etapa.rotulo);
    setCor(etapa.cor);
    setRecebe(etapa.recebeFicha);
    setEncerra(etapa.encerra);
    setPasso("editar");
    setDestino("");
    setErros([]);
    setAberto(true);
  };

  const irPara = (p: typeof passo) => {
    setErros([]);
    setDestino("");
    setPasso(p);
  };

  const executar = async (acao: () => Promise<{ ok: boolean; erros?: string[] }>) => {
    setOcupado(true);
    const r = await acao();
    setOcupado(false);
    if (!r.ok) {
      setErros(r.erros ?? ["Não foi possível salvar."]);
      return;
    }
    setAberto(false);
    router.refresh();
  };

  // Fora do `executar` de proposito: aquele fecha o dialogo ao terminar, e
  // quem reordena clica duas, tres vezes seguidas. Fechado a cada clique, a
  // coluna sumiria debaixo do cursor.
  const mover = async (id: string, para: string) => {
    setOcupado(true);
    const r = await moverEtapa(id, para);
    setOcupado(false);
    if (!r.ok) {
      setErros(r.erros ?? ["Não foi possível mover a coluna."]);
      return;
    }
    setErros([]);
    router.refresh();
  };

  const semMudanca =
    rotulo === etapa.rotulo && cor === etapa.cor && recebe === etapa.recebeFicha && encerra === etapa.encerra;
  // O vizinho de cada lado, que e para onde a seta leva. Nas pontas nao ha
  // vizinho, e a seta fica desligada em vez de sumir: botao que aparece e
  // some muda a largura da fileira a cada clique.
  const ondeEstou = etapas.findIndex((e) => e.id === etapa.id);
  const anterior = ondeEstou > 0 ? etapas[ondeEstou - 1] : null;
  const seguinte = ondeEstou >= 0 && ondeEstou < etapas.length - 1 ? etapas[ondeEstou + 1] : null;

  const interruptor = (ligado: boolean, travado = false) =>
    cn(
      PILULA,
      "cursor-pointer border",
      "ring-offset-surface-container-lowest focus-within:ring-2 focus-within:ring-on-surface focus-within:ring-offset-2",
      ligado ? "border-transparent bg-primary-container text-on-primary-container" : "border-outline-variant text-on-surface-variant",
      // Desligar a unica que encerra deixaria o quadro sem fim de fluxo: o
      // servidor recusa, e aqui a pilula nem se deixa apagar.
      travado && "cursor-not-allowed opacity-60",
    );

  // Por que esta coluna nao se apaga, em uma frase — ou null se ela se apaga.
  const naoApaga = etapa.encerra
    ? "A coluna que encerra o lote não se apaga: marque outra como final antes."
    : etapas.length <= 2
      ? "O quadro precisa de pelo menos duas colunas."
      : null;

  return (
    <>
      {/* Sem fundo nem borda: o cabecalho ja veste a cor da coluna, e um botao
          desenhado por cima dela disputaria com o nome. O rotulo nomeia a
          coluna porque ha um destes por coluna na tela. */}
      <button
        type="button"
        onClick={abrir}
        aria-label={`Editar a coluna ${etapa.rotulo}`}
        title={`Editar a coluna ${etapa.rotulo}`}
        className={estiloAcaoColuna}
      >
        <Pencil className="size-[16px]" aria-hidden />
      </button>

      <dialog
        ref={dialogo}
        onClose={() => setAberto(false)}
        aria-label={`Coluna ${etapa.rotulo}`}
        className="m-auto w-full max-w-md flex-col gap-gutter-md rounded-lg bg-surface-container-lowest p-gutter-lg text-on-surface backdrop:bg-inverse-surface/40 open:flex"
      >
        <h2 className="font-headline text-title-md">Coluna &ldquo;{etapa.rotulo}&rdquo;</h2>

        {erros.length === 0 ? null : (
          <ul
            role="alert"
            className="flex flex-col gap-1 rounded-md bg-error-container px-gutter-md py-gutter-sm font-body text-body-sm text-on-error-container"
          >
            {erros.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        )}

        {passo === "apagar" ? (
          <>
            <div className="flex items-end gap-gutter-xs">
              <Field label="Levar os lotes para" className="flex-1">
                {(props) => (
                  <Select {...props} value={destino} onChange={(e) => setDestino(e.target.value)}>
                    <option value="">Escolha a coluna</option>
                    {etapas
                      .filter((e) => e.id !== etapa.id)
                      .map((e) => (
                        <option key={e.id} value={e.id}>
                          {e.rotulo}
                        </option>
                      ))}
                  </Select>
                )}
              </Field>
              <Button
                variant="secondary"
                className="text-error hover:bg-error-container hover:text-on-error-container"
                disabled={ocupado || destino === ""}
                onClick={() =>
                  void executar(
                    // Desistir no dialogo da senha e recusa sem frase: o dialogo fica aberto.
                    async () =>
                      (await pedirSenha({
                        descricao: `A coluna "${etapa.rotulo}" sai do quadro, e os lotes dela vão para a coluna escolhida.`,
                        executar: (senha) => apagarEtapa(etapa.id, destino, senha),
                      })) ?? { ok: false, erros: [] },
                  )
                }
              >
                Apagar coluna
              </Button>
              <Button variant="secondary" onClick={() => irPara("editar")}>
                Voltar
              </Button>
            </div>
          </>
        ) : passo === "mover" ? (
          <MoverLotes
            etapa={etapa}
            etapas={etapas}
            quadros={quadros}
            quadroAtual={quadroAtual}
            ocupado={ocupado}
            aoMover={(para) => void executar(() => moverLotesDaColuna(etapa.id, para))}
            aoVoltar={() => irPara("editar")}
          />
        ) : (
          <>
            <Field label="Nome">
              {(props) => (
                <Input {...props} value={rotulo} maxLength={40} autoFocus onChange={(e) => setRotulo(e.target.value)} />
              )}
            </Field>

            <Paleta nome={`cor-da-coluna-${etapa.id}`} valor={cor} aoEscolher={setCor} />

            <div className="flex flex-wrap items-center gap-gutter-xs">
              <label
                className={interruptor(recebe)}
                title="Só uma coluna em todo o sistema recebe a ficha nova. Ligar esta desliga a que estiver ligada hoje, em qualquer quadro."
              >
                <input type="checkbox" checked={recebe} onChange={(e) => setRecebe(e.target.checked)} className="sr-only" />
                Ficha nova entra aqui
              </label>
              <label
                className={interruptor(encerra, etapa.encerra)}
                title="Uma coluna por quadro encerra o lote: nela nada aparece como atrasado. Marcar esta tira a marca da atual."
              >
                <input
                  type="checkbox"
                  checked={encerra}
                  disabled={etapa.encerra}
                  onChange={(e) => setEncerra(e.target.checked)}
                  className="sr-only"
                />
                Encerra o lote
              </label>
            </div>

            {/* O caminho por teclado para reordenar. No quadro a coluna se
                arrasta; aqui ela anda uma casa por clique, e as duas chamam a
                mesma acao. */}
            <div className="flex items-center gap-gutter-xs">
              <span className="font-body text-label-lg text-on-surface-variant">Posição</span>
              <Button
                variant="secondary"
                size="sm"
                disabled={ocupado || anterior === null}
                aria-label={`Mover ${etapa.rotulo} uma posição para a esquerda`}
                onClick={() => {
                  if (anterior !== null) void mover(etapa.id, anterior.id);
                }}
              >
                <ArrowLeft className="size-[16px]" aria-hidden />
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={ocupado || seguinte === null}
                aria-label={`Mover ${etapa.rotulo} uma posição para a direita`}
                onClick={() => {
                  if (seguinte !== null) void mover(etapa.id, seguinte.id);
                }}
              >
                <ArrowRight className="size-[16px]" aria-hidden />
              </Button>
              {/* Em texto e nao so pela ordem das colunas: quem usa leitor de
                  tela nao ve o quadro se reorganizar. */}
              <span aria-live="polite" className={TEXTO}>
                {ondeEstou + 1}ª de {etapas.length}
              </span>
            </div>

            <div className="flex items-center gap-gutter-xs">
              <Button
                disabled={ocupado || rotulo.trim() === "" || semMudanca}
                onClick={() =>
                  void executar(() => editarEtapa(etapa.id, { rotulo, cor, recebeFicha: recebe, encerra }))
                }
              >
                Salvar
              </Button>
              <Button variant="secondary" onClick={() => setAberto(false)}>
                Cancelar
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-gutter-xs border-t border-outline-variant pt-gutter-md">
              <Button variant="secondary" size="sm" onClick={() => irPara("mover")}>
                <ArrowRightLeft className="size-[16px]" aria-hidden />
                Mover lotes
              </Button>
              {naoApaga !== null ? (
                <p className={TEXTO}>{naoApaga}</p>
              ) : podeExcluir ? (
                <Button
                  variant="secondary"
                  size="sm"
                  className="text-error hover:bg-error-container hover:text-on-error-container"
                  aria-label={`Excluir ${etapa.rotulo}`}
                  onClick={() => irPara("apagar")}
                >
                  <Trash2 className="size-[16px]" aria-hidden />
                  Excluir coluna
                </Button>
              ) : null}
            </div>
          </>
        )}
      </dialog>
    </>
  );
}

/**
 * Para onde vai a coluna inteira: o quadro e, dentro dele, a coluna.
 *
 * Os dois seletores de MoverLote, do card: os quadros da casa repetem "A
 * fazer", e uma lista unica nao diria de quem e cada uma. As colunas de outro
 * quadro so sao lidas quando ele e escolhido.
 */
function MoverLotes({
  etapa,
  etapas,
  quadros,
  quadroAtual,
  ocupado,
  aoMover,
  aoVoltar,
}: {
  etapa: EtapaOrdem;
  etapas: readonly EtapaOrdem[];
  quadros: readonly QuadroNaTela[];
  quadroAtual: QuadroNaTela;
  ocupado: boolean;
  aoMover: (destino: string) => void;
  aoVoltar: () => void;
}) {
  const idQuadro = useId();
  const idColuna = useId();
  const [quadroId, setQuadroId] = useState(quadroAtual.id);
  const [colunas, setColunas] = useState<readonly EtapaOrdem[]>(etapas);
  const [buscando, setBuscando] = useState(false);
  const [destino, setDestino] = useState("");

  const trocarQuadro = async (id: string) => {
    setQuadroId(id);
    setDestino("");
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
    <>
      <p className={TEXTO}>Todos os lotes de &ldquo;{etapa.rotulo}&rdquo; vão de uma vez para a coluna escolhida.</p>
      <div className="grid grid-cols-2 gap-gutter-xs">
        <div className="flex flex-col gap-1">
          <label htmlFor={idQuadro} className="font-body text-label-lg text-on-surface-variant">
            Quadro
          </label>
          <Select id={idQuadro} value={quadroId} onChange={(e) => void trocarQuadro(e.target.value)}>
            {quadros.map((q) => (
              <option key={q.id} value={q.id}>
                {q.nome}
              </option>
            ))}
          </Select>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor={idColuna} className="font-body text-label-lg text-on-surface-variant">
            Coluna
          </label>
          <Select
            id={idColuna}
            value={destino}
            disabled={buscando || colunas.length === 0}
            onChange={(e) => setDestino(e.target.value)}
          >
            <option value="">{buscando ? "Buscando…" : "Escolha"}</option>
            {colunas.map((c) => (
              <option key={c.id} value={c.id} disabled={c.id === etapa.id}>
                {c.rotulo}
              </option>
            ))}
          </Select>
        </div>
      </div>
      <div className="flex items-center gap-gutter-xs">
        <Button disabled={ocupado || destino === ""} onClick={() => aoMover(destino)}>
          Mover todos
        </Button>
        <Button variant="secondary" onClick={aoVoltar}>
          Voltar
        </Button>
      </div>
    </>
  );
}
