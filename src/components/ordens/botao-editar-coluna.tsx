"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Pencil, Trash2 } from "lucide-react";
import { useSessao } from "@/components/shell/contexto-sessao";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { apagarEtapa, editarEtapa, moverEtapa } from "@/lib/acoes-ordens";
import { Paleta } from "@/components/ordens/paleta";
import { type EtapaOrdem } from "@/lib/ordens";
import { cn } from "@/lib/utils";

// Mesma forma de pilula dos outros dialogos do quadro. Repetida aqui como ja
// estava repetida em botao-tags: sao tres telas com a mesma marca, e um
// modulo so para uma linha de classes custaria mais do que a copia.
const PILULA = "flex items-center gap-2 rounded-sm px-3 py-1.5 font-body text-label-sm";

/**
 * Editar UMA coluna, pelo lapis no cabecalho dela.
 *
 * Mora no proprio cabecalho e nao numa lista dentro do "Nova coluna": a
 * coluna que se quer mudar esta na tela, e escolhe-la de novo numa lista era
 * um passo a mais para dizer o que o dedo ja apontou. "Nova coluna" ficou so
 * com o criar.
 *
 * Tres regras da tela, todas vindas do servidor e repetidas aqui so para nao
 * oferecer caminho que termina em erro:
 *  - quem encerra o lote e a coluna marcada, e a marca so muda de lugar;
 *  - a que encerra nao se apaga, senao o quadro fica sem fim de fluxo;
 *  - apagar pede para onde vao os lotes, e cada um deixa evento no historico.
 *
 * As setas de posicao vivem aqui e nao so no arraste do quadro de proposito:
 * arrastar e o caminho do mouse, e sem elas quem navega por teclado nao teria
 * caminho nenhum para reordenar.
 */
export function BotaoEditarColuna({ etapa, etapas }: { etapa: EtapaOrdem; etapas: readonly EtapaOrdem[] }) {
  const router = useRouter();
  const { podeExcluir } = useSessao();
  const dialogo = useRef<HTMLDialogElement>(null);
  const [aberto, setAberto] = useState(false);
  const [erros, setErros] = useState<string[]>([]);
  const [ocupado, setOcupado] = useState(false);

  const [rotulo, setRotulo] = useState(etapa.rotulo);
  const [cor, setCor] = useState<string>(etapa.cor);
  const [recebe, setRecebe] = useState(etapa.recebeFicha);
  const [encerra, setEncerra] = useState(etapa.encerra);
  // O passo de apagar, dentro do mesmo dialogo: para onde vao os lotes.
  const [apagando, setApagando] = useState(false);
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
    setApagando(false);
    setDestino("");
    setErros([]);
    setAberto(true);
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
        className={cn(
          "flex size-7 shrink-0 items-center justify-center rounded-full text-on-surface-variant",
          "hover:bg-surface-container-lowest/60 hover:text-on-surface",
          "ring-offset-surface-container-lowest focus-visible:ring-2 focus-visible:ring-on-surface focus-visible:ring-offset-2",
        )}
      >
        <Pencil className="size-[16px]" aria-hidden />
      </button>

      <dialog
        ref={dialogo}
        onClose={() => setAberto(false)}
        aria-label={`Coluna ${etapa.rotulo}`}
        className="m-auto w-full max-w-md flex-col gap-gutter-md rounded-lg bg-surface-container-lowest p-gutter-lg text-on-surface backdrop:bg-inverse-surface/40 open:flex"
      >
        <div className="flex flex-col gap-gutter-xs">
          <h2 className="font-headline text-title-md">Coluna &ldquo;{etapa.rotulo}&rdquo;</h2>
          <p className="font-body text-body-sm text-on-surface-variant">
            O nome, a cor, o lugar no fluxo e o que esta coluna faz. A que encerra o lote é a marcada, não a última:
            nela nada aparece como atrasado, porque o lote já saiu.
          </p>
        </div>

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

        {apagando ? (
          <>
            <p className="font-body text-body-sm text-on-surface-variant">
              Apagar <strong className="text-on-surface">{etapa.rotulo}</strong>. Para qual coluna vão os lotes que
              estiverem nela?
            </p>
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
                onClick={() => void executar(() => apagarEtapa(etapa.id, destino))}
              >
                Apagar coluna
              </Button>
              <Button variant="secondary" onClick={() => setApagando(false)}>
                Cancelar
              </Button>
            </div>
          </>
        ) : (
          <>
            <Field label="Nome">
              {(props) => (
                <Input {...props} value={rotulo} maxLength={40} autoFocus onChange={(e) => setRotulo(e.target.value)} />
              )}
            </Field>

            <Paleta nome={`cor-da-coluna-${etapa.id}`} valor={cor} aoEscolher={setCor} />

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
              <span aria-live="polite" className="font-body text-body-sm text-on-surface-variant">
                {ondeEstou + 1}ª de {etapas.length}
              </span>
            </div>

            {/* Pilula e nao caixinha solta: e a mesma forma do "So atrasadas"
                da barra, e fica claro quando esta ligada. */}
            <label
              className={cn(
                PILULA,
                "mr-auto cursor-pointer border",
                "ring-offset-surface-container-lowest focus-within:ring-2 focus-within:ring-on-surface focus-within:ring-offset-2",
                recebe
                  ? "border-transparent bg-primary-container text-on-primary-container"
                  : "border-outline-variant text-on-surface-variant",
              )}
            >
              <input type="checkbox" checked={recebe} onChange={(e) => setRecebe(e.target.checked)} className="sr-only" />
              Ficha nova entra aqui
            </label>
            <p className="font-body text-body-sm text-on-surface-variant">
              Uma coluna só em todo o sistema recebe a ficha nova. Ligar esta desliga a que estiver ligada hoje, em
              qualquer quadro — a ficha nasce num lugar só. Sem nenhuma ligada, a ficha é salva e nenhum lote nasce.
            </p>

            <label
              className={cn(
                PILULA,
                "mr-auto cursor-pointer border",
                "ring-offset-surface-container-lowest focus-within:ring-2 focus-within:ring-on-surface focus-within:ring-offset-2",
                encerra
                  ? "border-transparent bg-primary-container text-on-primary-container"
                  : "border-outline-variant text-on-surface-variant",
                // Desligar a unica que encerra deixaria o quadro sem fim de
                // fluxo: o servidor recusa, e aqui a pilula nem se deixa
                // apagar — oferecer o clique seria oferecer um erro.
                etapa.encerra && "cursor-not-allowed opacity-60",
              )}
            >
              <input
                type="checkbox"
                checked={encerra}
                disabled={etapa.encerra}
                onChange={(e) => setEncerra(e.target.checked)}
                className="sr-only"
              />
              Encerra o lote aqui
            </label>
            <p className="font-body text-body-sm text-on-surface-variant">
              {etapa.encerra
                ? "É esta coluna que encerra o lote hoje: nela nada aparece como atrasado, porque já saiu da fábrica. Para mudar o fim do fluxo, marque outra coluna — ela passa a encerrar e esta deixa de encerrar."
                : "Uma coluna por quadro encerra o lote: nela nada aparece como atrasado. Marcar esta tira a marca da que encerra hoje, neste quadro."}
            </p>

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

            {etapa.encerra ? (
              <p className="font-body text-body-sm text-on-surface-variant">
                A coluna que encerra o lote não se apaga. Sem ela o quadro ficaria sem fim de fluxo e tudo que já saiu
                da fábrica voltaria a poder atrasar. Marque outra como final e esta se apaga.
              </p>
            ) : etapas.length <= 2 ? (
              <p className="font-body text-body-sm text-on-surface-variant">
                O quadro precisa de pelo menos duas colunas: uma de trabalho e a que encerra.
              </p>
            ) : podeExcluir ? (
              <Button
                variant="secondary"
                className="mr-auto text-error hover:bg-error-container hover:text-on-error-container"
                aria-label={`Excluir ${etapa.rotulo}`}
                onClick={() => {
                  setErros([]);
                  setApagando(true);
                }}
              >
                <Trash2 className="size-[16px]" aria-hidden />
                Excluir coluna
              </Button>
            ) : null}
          </>
        )}
      </dialog>
    </>
  );
}
