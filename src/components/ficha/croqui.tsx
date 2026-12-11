"use client";

import { useId, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { ArrowUpRight, ImagePlus, Square, Trash2 } from "lucide-react";
import { Button, estiloBotao } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { EmptyState } from "@/components/ui/empty-state";
import {
  CORES_MARCACAO,
  ESCALA_MARCACAO,
  HEX_MARCACAO,
  TAMANHOS_MARCACAO,
  marcacaoDegenerada,
  marcacaoEm,
  moverMarcacao,
  type CorMarcacao,
  type Marcacao,
  type ModoArraste,
  type TamanhoMarcacao,
} from "@/lib/ficha";
import { enviarCroqui } from "@/lib/acoes-croqui";
import { altDoArquivo, primeiraImagem } from "@/lib/imagem";
import { cn } from "@/lib/utils";

type Imagem = { url: string; alt: string } | null;
type Arraste = { i: number; modo: ModoArraste; px: number; py: number; inicial: Marcacao };
type Ferramenta = Marcacao["tipo"] | null;

const NOME_TIPO: Record<Marcacao["tipo"], string> = { quadrado: "Quadrado", seta: "Seta" };
const NOME_TAMANHO: Record<TamanhoMarcacao, string> = { p: "P", m: "M", g: "G" };

// Texto colorido sobre foto precisa de auréola para continuar legível; a do
// branco e escura, senao desaparece em croqui de fundo claro.
const halo = (cor: CorMarcacao) => (cor === "branco" ? "#111111" : "#FFFFFF");

export function Croqui({
  croqui,
  marcacoes = [],
  aoTrocarImagem,
  aoMudarMarcacoes,
  rotulo = "croqui",
  chamadas,
  aoClicarNaImagem,
}: {
  croqui: Imagem;
  marcacoes?: Marcacao[];
  aoTrocarImagem: (c: Imagem) => void;
  // Sem este callback a imagem nao e anotavel e as ferramentas somem: o
  // desenho do molde usa o mesmo envio, mas quem marca nele e o CAD, nao a
  // prova. Duplicar o componente so por isso seria duplicar o upload inteiro.
  aoMudarMarcacoes?: (m: Marcacao[]) => void;
  rotulo?: string;
  // Camada propria por cima da imagem, dentro do mesmo <svg>: assim ela herda
  // a caixa e as coordenadas em %, e cai no mesmo ponto na tela e no papel.
  // E como as chamadas do Descritivo moram aqui sem este componente precisar
  // saber o que e uma parte do molde.
  chamadas?: ReactNode;
  // Clique sobre a imagem quando nao ha ferramenta de marcacao armada, em %
  // da caixa. E o que coloca o circulo e a ponta da seta la.
  aoClicarNaImagem?: (ponto: { x: number; y: number }) => void;
}) {
  const anotavel = aoMudarMarcacoes !== undefined;
  const mudarMarcacoes = aoMudarMarcacoes ?? (() => {});
  const idSeta = useId().replace(/:/g, "");
  const svgRef = useRef<SVGSVGElement>(null);
  const arraste = useRef<Arraste | null>(null);
  const [ferramenta, setFerramenta] = useState<Ferramenta>(null);
  const [selecionada, setSelecionada] = useState<number | null>(null);
  const [sobrevoando, setSobrevoando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function receber(arquivo: File | null) {
    if (arquivo === null) {
      setErro(`Só imagem entra no ${rotulo} (PNG, JPG ou WEBP).`);
      return;
    }
    // A imagem sobe inteira e o servidor devolve o caminho em disco. Sem o
    // estado de envio a pessoa nao ve nada acontecer e anexa de novo.
    setEnviando(true);
    setErro(null);
    try {
      const dados = new FormData();
      dados.append("croqui", arquivo);
      const r = await enviarCroqui(dados);
      if (!r.ok) setErro(r.erro);
      else aoTrocarImagem({ url: r.url, alt: altDoArquivo(arquivo.name, rotulo) });
    } catch {
      setErro("Não foi possível enviar a imagem para o servidor.");
    } finally {
      setEnviando(false);
    }
  }

  const trocar = (i: number, m: Marcacao) => mudarMarcacoes(marcacoes.map((o, j) => (j === i ? m : o)));

  const remover = (i: number) => {
    mudarMarcacoes(marcacoes.filter((_, j) => j !== i));
    setSelecionada(null);
  };

  // clientX/Y -> porcentagem da caixa do croqui, que e a unidade da marcacao.
  function emPorcento(e: PointerEvent): { px: number; py: number } | null {
    const r = svgRef.current?.getBoundingClientRect();
    if (!r || r.width === 0 || r.height === 0) return null;
    return { px: ((e.clientX - r.left) / r.width) * 100, py: ((e.clientY - r.top) / r.height) * 100 };
  }

  // Desenhar: a forma nasce sem tamanho onde o ponteiro desceu e cresce com o
  // arraste, como nas formas do PowerPoint.
  function comecar(e: PointerEvent) {
    const p = emPorcento(e);
    if (p === null || ferramenta === null) return;
    const nova = marcacaoEm(ferramenta, p.px, p.py);
    const i = marcacoes.length;
    mudarMarcacoes([...marcacoes, nova]);
    setSelecionada(i);
    arraste.current = { i, modo: "desenhar", ...p, inicial: nova };
    svgRef.current?.setPointerCapture(e.pointerId);
  }

  function pegar(e: PointerEvent) {
    if (ferramenta !== null) return;
    if (aoClicarNaImagem !== undefined) {
      const ponto = emPorcento(e);
      if (ponto !== null) aoClicarNaImagem({ x: ponto.px, y: ponto.py });
      return;
    }
    const alvo = (e.target as Element).closest("[data-i]");
    if (!(alvo instanceof Element)) return;
    const i = Number(alvo.getAttribute("data-i"));
    const modo = ((e.target as Element).getAttribute("data-modo") ?? "mover") as ModoArraste;
    const p = emPorcento(e);
    if (p === null || !marcacoes[i]) return;
    setSelecionada(i);
    arraste.current = { i, modo, ...p, inicial: marcacoes[i] };
    // Captura no svg: o ponteiro pode sair da forma sem perder o arraste.
    svgRef.current?.setPointerCapture(e.pointerId);
  }

  function arrastar(e: PointerEvent) {
    const a = arraste.current;
    if (a === null) return;
    const p = emPorcento(e);
    if (p === null) return;
    trocar(a.i, moverMarcacao(a.inicial, a.modo, p.px - a.px, p.py - a.py));
  }

  function soltar() {
    const a = arraste.current;
    arraste.current = null;
    if (a === null || a.modo !== "desenhar") return;
    setFerramenta(null);
    // Clique sem arrastar deixaria uma forma de tamanho zero, invisivel e
    // impossivel de selecionar para apagar depois.
    const m = marcacoes[a.i];
    if (m !== undefined && marcacaoDegenerada(m)) remover(a.i);
  }

  function teclado(i: number, e: KeyboardEvent) {
    if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      remover(i);
      return;
    }
    const passos: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    };
    const passo = passos[e.key];
    if (passo === undefined) return;
    e.preventDefault();
    const f = e.shiftKey ? 5 : 1;
    // Alt redimensiona o quadrado ou move a ponta da seta, em vez de arrastar.
    const modo: ModoArraste = e.altKey ? (marcacoes[i].tipo === "quadrado" ? "tamanho" : "p2") : "mover";
    trocar(i, moverMarcacao(marcacoes[i], modo, passo[0] * f, passo[1] * f));
  }

  // Arrastar nao existe no teclado. e.detail === 0 marca clique vindo de Enter
  // ou Espaco: ali a forma entra pronta no centro, e as setas a ajustam.
  function acionarFerramenta(tipo: Marcacao["tipo"], porTeclado: boolean) {
    if (!porTeclado) {
      setFerramenta((f) => (f === tipo ? null : tipo));
      return;
    }
    const centro =
      tipo === "quadrado"
        ? { ...marcacaoEm(tipo, 36, 40), w: 28, h: 20 }
        : { ...marcacaoEm(tipo, 30, 30), x2: 60, y2: 55 };
    mudarMarcacoes([...marcacoes, centro]);
    setSelecionada(marcacoes.length);
    setFerramenta(null);
  }

  const sel = selecionada === null ? undefined : marcacoes[selecionada];
  const desenhando = ferramenta !== null;

  return (
    <div className="flex flex-col">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setSobrevoando(true);
        }}
        onDragLeave={() => setSobrevoando(false)}
        onDrop={(e) => {
          e.preventDefault();
          setSobrevoando(false);
          void receber(primeiraImagem(e.dataTransfer.files));
        }}
        onPaste={(e) => {
          const img = primeiraImagem(e.clipboardData.files);
          if (img === null) return;
          e.preventDefault();
          void receber(img);
        }}
        tabIndex={0}
        role="group"
        aria-label={`${rotulo.charAt(0).toUpperCase() + rotulo.slice(1)}: cole, arraste ou escolha uma imagem`}
        className={cn(
          "croqui-caixa relative overflow-hidden grid bg-surface-container-lowest",
          "focus:outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary",
          sobrevoando && "outline-2 -outline-offset-2 outline-dashed outline-primary",
        )}
      >
        {croqui ? (
          // object-contain: o croqui aparece inteiro dentro do quadro, sem
          // corte e sem esticar a secao para caber.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={croqui.url} alt={croqui.alt} className="w-full h-full object-contain" />
        ) : (
          <EmptyState
            className="self-center"
            titulo={`Sem ${rotulo} anexado`}
            descricao="Arraste uma imagem para cá, clique nesta área e cole (Ctrl+V) ou use “Escolher imagem”. A imagem fica neste navegador junto com o rascunho."
          />
        )}

        {croqui === null && marcacoes.length === 0 && chamadas === undefined ? null : (
          <svg
            ref={svgRef}
            onPointerDown={pegar}
            onPointerMove={arrastar}
            onPointerUp={soltar}
            onPointerCancel={soltar}
            className={cn("absolute inset-0 w-full h-full", aoClicarNaImagem === undefined ? "pointer-events-none" : "pointer-events-auto cursor-crosshair")}
            aria-label={`${marcacoes.length} marcação(ões) sobre o ${rotulo}`}
          >
            <defs>
              {CORES_MARCACAO.map((c) => (
                <marker
                  key={c}
                  id={`seta-${c}-${idSeta}`}
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="5"
                  markerHeight="5"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 0 L 10 5 L 0 10 z" fill={HEX_MARCACAO[c]} />
                </marker>
              ))}
            </defs>

            {marcacoes.map((m, i) => {
              const hex = HEX_MARCACAO[m.cor];
              const escala = ESCALA_MARCACAO[m.tamanho];
              const ativa = selecionada === i;
              const tx = m.tipo === "quadrado" ? m.x + m.w / 2 : (m.x + m.x2) / 2;
              const ty = m.tipo === "quadrado" ? m.y + m.h / 2 : (m.y + m.y2) / 2;
              return (
                <g
                  key={i}
                  tabIndex={0}
                  role="button"
                  aria-label={`${NOME_TIPO[m.tipo]} ${i + 1}${m.texto === "" ? "" : `: ${m.texto}`}. Setas movem, Alt+setas ajustam, Delete remove.`}
                  onFocus={() => setSelecionada(i)}
                  onKeyDown={(e) => teclado(i, e)}
                  data-i={i}
                  className={cn("touch-none focus:outline-none", desenhando ? "" : "pointer-events-auto cursor-move")}
                >
                  {m.tipo === "quadrado" ? (
                    <rect
                      x={`${m.x}%`}
                      y={`${m.y}%`}
                      width={`${m.w}%`}
                      height={`${m.h}%`}
                      rx={3}
                      fill={hex}
                      fillOpacity={0.08}
                      stroke={hex}
                      strokeWidth={ativa ? escala.traco + 1 : escala.traco}
                      strokeDasharray={ativa ? "6 4" : undefined}
                    />
                  ) : (
                    <>
                      {/* Linha grossa invisivel: a seta fina e quase impossivel de pegar. */}
                      <line
                        x1={`${m.x}%`}
                        y1={`${m.y}%`}
                        x2={`${m.x2}%`}
                        y2={`${m.y2}%`}
                        stroke={hex}
                        strokeOpacity={0.001}
                        strokeWidth={16}
                      />
                      <line
                        x1={`${m.x}%`}
                        y1={`${m.y}%`}
                        x2={`${m.x2}%`}
                        y2={`${m.y2}%`}
                        stroke={hex}
                        strokeWidth={ativa ? escala.traco + 1 : escala.traco}
                        markerEnd={`url(#seta-${m.cor}-${idSeta})`}
                      />
                    </>
                  )}

                  {m.texto === "" ? null : (
                    <text
                      x={`${tx}%`}
                      y={`${ty}%`}
                      dy={m.tipo === "quadrado" ? 0 : -8}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize={escala.fonte}
                      fill={hex}
                      stroke={halo(m.cor)}
                      strokeWidth={3}
                      paintOrder="stroke"
                      className="font-body select-none"
                    >
                      {m.texto}
                    </text>
                  )}

                  {!ativa || desenhando
                    ? null
                    : (m.tipo === "quadrado"
                        ? [{ cx: m.x + m.w, cy: m.y + m.h, modo: "tamanho" as ModoArraste, rotulo: "Redimensionar" }]
                        : [
                            { cx: m.x, cy: m.y, modo: "p1" as ModoArraste, rotulo: "Início da seta" },
                            { cx: m.x2, cy: m.y2, modo: "p2" as ModoArraste, rotulo: "Ponta da seta" },
                          ]
                      ).map((p) => (
                        <circle
                          key={p.modo}
                          cx={`${p.cx}%`}
                          cy={`${p.cy}%`}
                          r={7}
                          fill={hex}
                          stroke="#fff"
                          strokeWidth={2}
                          data-modo={p.modo}
                          className="cursor-nwse-resize"
                          aria-label={p.rotulo}
                        />
                      ))}
                </g>
              );
            })}

            {/* Camada de desenho, por cima de tudo e so com a ferramenta armada:
                enquanto ela existe, o arraste cria forma em vez de mover uma. */}
            {desenhando ? (
              <rect
                x="0"
                y="0"
                width="100%"
                height="100%"
                fill="transparent"
                onPointerDown={comecar}
                className="pointer-events-auto touch-none cursor-crosshair"
              />
            ) : null}
            {chamadas}
          </svg>
        )}
      </div>

      <div className="nao-imprime flex flex-wrap items-center gap-gutter-sm border-t border-outline-variant bg-surface-container-low px-gutter-sm py-gutter-sm">
        <label className={cn(estiloBotao({ variant: "secondary", size: "sm" }), "cursor-pointer")}>
          <ImagePlus className="size-[18px]" aria-hidden />
          {croqui ? "Trocar imagem" : "Escolher imagem"}
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(e) => {
              void receber(primeiraImagem(e.target.files));
              e.target.value = "";
            }}
          />
        </label>

        {!anotavel
          ? null
          : (["quadrado", "seta"] as const).map((tipo) => (
          <Button
            key={tipo}
            variant={ferramenta === tipo ? "primary" : "secondary"}
            size="sm"
            aria-pressed={ferramenta === tipo}
            disabled={croqui === null}
            onClick={(e) => acionarFerramenta(tipo, e.detail === 0)}
          >
            {tipo === "quadrado" ? (
              <Square className="size-[18px]" aria-hidden />
            ) : (
              <ArrowUpRight className="size-[18px]" aria-hidden />
            )}
              {NOME_TIPO[tipo]}
            </Button>
          ))}

        {croqui === null ? null : (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              aoTrocarImagem(null);
              setSelecionada(null);
              setFerramenta(null);
            }}
          >
            Remover imagem
          </Button>
        )}

        <p className="font-body text-label-sm text-on-surface-variant">
          {!anotavel
            ? croqui === null
              ? `Anexe o ${rotulo}.`
              : ""
            : croqui === null
              ? `Anexe o ${rotulo} para desenhar quadrados e setas sobre ele.`
              : desenhando
                ? `Arraste sobre o ${rotulo} para desenhar ${ferramenta === "quadrado" ? "o quadrado" : "a seta"}.`
                : `Escolha uma forma e arraste sobre o ${rotulo}. Tab e as setas também movem.`}
        </p>
      </div>

      {sel === undefined || selecionada === null ? null : (
        <div className="nao-imprime flex flex-wrap items-center gap-gutter-sm border-t border-outline-variant bg-surface-container px-gutter-sm py-gutter-sm">
          <span className="font-body text-label-lg text-on-surface">
            {NOME_TIPO[sel.tipo]} {selecionada + 1}
          </span>

          <Input
            value={sel.texto}
            aria-label="Texto dentro da marcação"
            placeholder="Texto da marcação"
            maxLength={60}
            className="w-44"
            onChange={(e) => trocar(selecionada, { ...sel, texto: e.target.value })}
          />

          <span className="flex items-center gap-1" role="group" aria-label="Cor da marcação">
            {CORES_MARCACAO.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={c}
                aria-pressed={sel.cor === c}
                onClick={() => trocar(selecionada, { ...sel, cor: c })}
                style={{ background: HEX_MARCACAO[c] }}
                className={cn(
                  "size-7 rounded-full border border-outline",
                  sel.cor === c && "outline outline-2 outline-offset-2 outline-primary",
                )}
              />
            ))}
          </span>

          <span className="flex items-center gap-1" role="group" aria-label="Tamanho da marcação">
            {TAMANHOS_MARCACAO.map((t) => (
              <Button
                key={t}
                variant={sel.tamanho === t ? "primary" : "secondary"}
                size="sm"
                aria-pressed={sel.tamanho === t}
                aria-label={`Tamanho ${NOME_TAMANHO[t]}`}
                className="w-10 px-0"
                onClick={() => trocar(selecionada, { ...sel, tamanho: t })}
              >
                {NOME_TAMANHO[t]}
              </Button>
            ))}
          </span>

          <Button variant="secondary" size="sm" onClick={() => remover(selecionada)}>
            <Trash2 className="size-[18px]" aria-hidden />
            Remover
          </Button>
        </div>
      )}

      {!enviando ? null : (
        <p
          role="status"
          className="nao-imprime border-t border-outline-variant bg-secondary-container text-on-secondary-container px-gutter-sm py-2 font-body text-body-sm"
        >
          Enviando o {rotulo}…
        </p>
      )}

      {erro === null ? null : (
        <p
          role="alert"
          className="nao-imprime border-t border-outline-variant bg-error-container text-on-error-container px-gutter-sm py-2 font-body text-body-sm"
        >
          {erro}
        </p>
      )}
    </div>
  );
}
