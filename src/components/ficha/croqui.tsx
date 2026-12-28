"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type ClipboardEvent, type DragEvent, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { ImagePlus, Maximize2, Minus, Redo2, Spline, StickyNote, Trash2, Undo2, X } from "lucide-react";
import { Button, estiloBotao } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { EmptyState } from "@/components/ui/empty-state";
import {
  CORES_MARCACAO,
  DESTAQUE_TRACO,
  ESCALA_MARCACAO,
  FERRAMENTAS_CROQUI,
  HEX_MARCACAO,
  TAMANHOS_MARCACAO,
  marcacaoDegenerada,
  marcacaoEm,
  molduraDoDesenho,
  caminhoSuave,
  pontoNoRabisco,
  PROPORCAO_CAIXA,
  PROPORCAO_RETRATO,
  saidaDaSeta,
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

// O tipo no schema continua "quadrado" — e a forma desenhada. Na tela ele se
// chama nota: quem usa a ficha nao escolhe uma forma, anota um ponto da peca.
const NOME_TIPO: Record<Marcacao["tipo"], string> = {
  quadrado: "Nota",
  seta: "Seta",
  linha: "Linha",
  rabisco: "Rabisco",
};
const NOME_TAMANHO: Record<TamanhoMarcacao, string> = { p: "P", m: "M", g: "G" };

// Texto colorido sobre foto precisa de auréola para continuar legível; a do
// branco e escura, senao desaparece em croqui de fundo claro.
const halo = (cor: CorMarcacao) => (cor === "branco" ? "#111111" : "#FFFFFF");

// A proporcao da imagem anexada, lida do arquivo em si. E dela que sai a
// moldura que abraca o desenho dentro da caixa; enquanto a imagem nao chegou,
// vale a da caixa, que e a moldura do tamanho inteiro — o mesmo que havia
// antes desta medida existir.
function useProporcaoCroqui(url: string | null): number {
  const [medida, setMedida] = useState<{ url: string; proporcao: number } | null>(null);
  useEffect(() => {
    if (url === null) return;
    const img = new Image();
    let vivo = true;
    img.onload = () => {
      if (vivo && img.naturalHeight > 0) setMedida({ url, proporcao: img.naturalWidth / img.naturalHeight });
    };
    img.src = url;
    return () => {
      vivo = false;
    };
  }, [url]);
  // A url fica guardada junto da medida: medida de outra imagem simplesmente
  // nao serve, e e o que dispensa zerar o estado ao trocar de croqui — sem
  // isso a moldura ficaria no formato da imagem anterior ate a nova carregar,
  // e a marcacao junto.
  return medida !== null && medida.url === url ? medida.proporcao : PROPORCAO_CAIXA;
}

export function Croqui({
  croqui,
  marcacoes = [],
  aoTrocarImagem,
  aoMudarMarcacoes,
  rotulo = "croqui",
  chamadas,
  aoClicarNaImagem,
  ferramentas = FERRAMENTAS_CROQUI,
  retrato = false,
  ampliado = false,
  acoes,
}: {
  croqui: Imagem;
  marcacoes?: Marcacao[];
  // Sem este callback o quadro so mostra: nem barra, nem envio, nem colagem.
  // E a Ficha Tecnica, que le o croqui da aba Protótipo (24/12/2026).
  aoTrocarImagem?: (c: Imagem) => void;
  // Sem este callback a imagem nao e anotavel e as ferramentas somem: o
  // desenho do molde usa o mesmo envio, mas quem marca nele e o CAD, nao a
  // prova. Duplicar o componente so por isso seria duplicar o upload inteiro.
  aoMudarMarcacoes?: (m: Marcacao[]) => void;
  rotulo?: string;
  // Camada propria por cima da imagem, dentro do mesmo <svg>: assim ela herda
  // a moldura do desenho e as coordenadas em %, e cai no mesmo ponto na tela e
  // no papel. Recebe a proporcao porque o circulo numerado do Descritivo tira
  // dela a altura: sem isso ele vira elipse em croqui que nao seja o da caixa.
  // E como as chamadas do Descritivo moram aqui sem este componente precisar
  // saber o que e uma parte do molde.
  chamadas?: (proporcao: number) => ReactNode;
  // Clique sobre a imagem quando nao ha ferramenta de marcacao armada, em %
  // da caixa. E o que coloca o circulo e a ponta da seta la.
  aoClicarNaImagem?: (ponto: { x: number; y: number }) => void;
  // O que esta folha oferece. O croqui aponta detalhe da peca e tem seta; a
  // aba Imagens marca o caminho de uma medida sobre a foto, onde a ponta nao
  // diz nada — la a seta sai e entram a linha e o rabisco. Uma prop e nao um
  // componente proprio: separar duplicaria o envio, o arraste, a colagem e o
  // desenho da marcacao, que sao os mesmos nas duas.
  ferramentas?: readonly Marcacao["tipo"][];
  // A Frente e as Costas (23/12/2026): caixa em pe, de metade da largura. So a
  // caixa: a barra lateral de icones e de todas as abas desde 28/12/2026.
  retrato?: boolean;
  // Botoes da aba na mesma barra, depois do de imagem: o Descritivo poe ali o
  // "Adicionar descricao" e o desfazer das chamadas, que moram na aba.
  acoes?: ReactNode;
  // A copia dentro da janela ampliada: e o mesmo croqui, sem o botao de
  // ampliar de novo.
  ampliado?: boolean;
}) {
  const anotavel = aoMudarMarcacoes !== undefined;
  const [ampliar, setAmpliar] = useState(false);
  const trocavel = aoTrocarImagem !== undefined;
  const gravarMarcacoes = aoMudarMarcacoes ?? (() => {});
  // Desfazer e refazer: cada mudanca das notas guarda o estado de antes. Um
  // gesto continuo (arrastar, desenhar, digitar na mesma nota) e um passo so:
  // as mudancas do mesmo `grupo` seguidas nao empilham de novo.
  const [historico, setHistorico] = useState<{ antes: Marcacao[][]; depois: Marcacao[][] }>({ antes: [], depois: [] });
  const ultimoGrupo = useRef<string | null>(null);
  const gesto = useRef(0);
  const mudarMarcacoes = (novas: Marcacao[], grupo?: string) => {
    if (grupo === undefined || grupo !== ultimoGrupo.current) {
      const antes = marcacoes;
      setHistorico((h) => ({ antes: [...h.antes, antes].slice(-100), depois: [] }));
    }
    ultimoGrupo.current = grupo ?? null;
    gravarMarcacoes(novas);
  };
  const andarNoHistorico = (de: "antes" | "depois") => {
    const pilha = historico[de];
    const alvoDoPasso = pilha.at(-1);
    if (alvoDoPasso === undefined) return;
    const para = de === "antes" ? "depois" : "antes";
    setHistorico({ ...historico, [de]: pilha.slice(0, -1), [para]: [...historico[para], marcacoes] } as typeof historico);
    ultimoGrupo.current = null;
    gravarMarcacoes(alvoDoPasso);
    // A nota escolhida continua escolhida: desfeita a seta, o proximo clique
    // no vazio a poe de novo em outro ponto, como na primeira vez.
    setAlvo("forma");
    if (selecionada !== null && selecionada >= alvoDoPasso.length) {
      setSelecionada(null);
      setEditando(false);
    }
  };
  const desfazer = () => andarNoHistorico("antes");
  const refazer = () => andarNoHistorico("depois");
  // Ctrl+Z / Ctrl+Y (e Ctrl+Shift+Z) em qualquer ponto do croqui, menos no
  // campo de texto da nota, onde o desfazer e o do proprio texto.
  const atalho = (e: KeyboardEvent) => {
    if (!anotavel || !(e.ctrlKey || e.metaKey)) return;
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    const tecla = e.key.toLowerCase();
    if (tecla === "z" && !e.shiftKey) desfazer();
    else if (tecla === "y" || (tecla === "z" && e.shiftKey)) refazer();
    else return;
    e.preventDefault();
  };
  const idSeta = useId().replace(/:/g, "");
  const svgRef = useRef<SVGSVGElement>(null);
  const arraste = useRef<Arraste | null>(null);
  const [ferramenta, setFerramenta] = useState<Ferramenta>(null);
  const [selecionada, setSelecionada] = useState<number | null>(null);
  // Que parte da marcacao escolhida esta na mao: a forma ou a seta presa a
  // ela. Sem isto o Delete nao teria como saber se apaga a seta ou a anotacao
  // inteira.
  const [alvo, setAlvo] = useState<"forma" | "seta">("forma");
  // Escolhida nao e o mesmo que em edicao: a nota recem-desenhada ja fica
  // escolhida (e disso que o clique no vazio tira a ponta da seta), mas o
  // painel de texto so abre quando se clica nela de novo para escrever.
  const [editando, setEditando] = useState(false);
  const campoTexto = useRef<HTMLInputElement>(null);
  // A nota recem-criada, ou clicada, ja abre o painel com o cursor no texto:
  // desenhou ou clicou, digitou. flushSync monta o painel ja, e nao no quadro
  // seguinte: a espera chegava a meio segundo, e as primeiras letras se
  // perdiam. A nota criada pelo teclado ainda nao chegou da ficha nesse
  // instante, entao ali o foco espera o quadro. Sem rolar a pagina: o campo
  // fica abaixo da imagem, e rolar ate ele tiraria a nota de vista.
  const escreverNaNota = () => {
    flushSync(() => setEditando(true));
    const focar = () => campoTexto.current?.focus({ preventScroll: true });
    if (campoTexto.current === null) requestAnimationFrame(focar);
    else focar();
  };
  const [sobrevoando, setSobrevoando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  // Maiuscula na primeira letra: o rotulo chega em minuscula ("croqui") porque
  // o alt do arquivo o usa no meio de uma frase.
  const Rotulo = rotulo.charAt(0).toUpperCase() + rotulo.slice(1);

  async function receber(arquivo: File | null) {
    if (arquivo === null) {
      setErro("Só imagem entra aqui (PNG, JPG ou WEBP).");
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
      else aoTrocarImagem?.({ url: r.url, alt: altDoArquivo(arquivo.name, rotulo) });
    } catch {
      setErro("Não foi possível enviar a imagem para o servidor.");
    } finally {
      setEnviando(false);
    }
  }

  const trocar = (i: number, m: Marcacao, grupo?: string) =>
    mudarMarcacoes(
      marcacoes.map((o, j) => (j === i ? m : o)),
      grupo,
    );

  const remover = (i: number, grupo?: string) => {
    mudarMarcacoes(
      marcacoes.filter((_, j) => j !== i),
      grupo,
    );
    setSelecionada(null);
    setEditando(false);
  };

  // A nota cresce para baixo ate o texto caber nela. A altura nova e gravada,
  // e nao so desenhada, para a seta, a alca e o papel usarem a mesma caixa.
  // So cresce: texto apagado nao encolhe a nota que alguem dimensionou. A
  // letra e a caixa sao medidas em % do mesmo quadro, entao a altura em %
  // vale em qualquer tamanho de tela e no papel.
  useLayoutEffect(() => {
    const svg = svgRef.current;
    if (!anotavel || svg === null) return;
    const altura = svg.getBoundingClientRect().height;
    if (altura === 0) return;
    const novas = marcacoes.map((m, i) => {
      if (m.tipo !== "quadrado" || m.texto === "") return m;
      const texto = svg.querySelector<HTMLElement>(`[data-rotulo="${i}"]`);
      if (texto === null) return m;
      const respiro = parseFloat(getComputedStyle(texto).fontSize) * 0.6;
      const h = Math.min(100 - m.y, ((texto.offsetHeight + respiro) / altura) * 100);
      return h > m.h + 0.1 ? { ...m, h } : m;
    });
    // Crescer nao e um passo do desfazer: vem junto do texto que o pediu.
    if (novas.some((m, i) => m !== marcacoes[i])) gravarMarcacoes(novas);
  });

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
    gesto.current += 1;
    mudarMarcacoes([...marcacoes, nova], `gesto-${gesto.current}`);
    setSelecionada(i);
    setEditando(false);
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
    const naMarcacao = (e.target as Element).closest("[data-i]");
    // Clique no vazio com um quadrado escolhido e ainda sem seta: este clique
    // e a ponta dela. Mesmo gesto das chamadas do Descritivo — escolher a
    // forma e apontar, sem botao no meio.
    if (!(naMarcacao instanceof Element)) {
      const atual = selecionada === null ? undefined : marcacoes[selecionada];
      const p = emPorcento(e);
      if (atual?.tipo === "quadrado" && atual.seta === null && p !== null && alvo === "forma") {
        trocar(selecionada!, { ...atual, seta: { x: p.px, y: p.py } });
        return;
      }
      setSelecionada(null);
      setAlvo("forma");
      setEditando(false);
      return;
    }
    const i = Number(naMarcacao.getAttribute("data-i"));
    // Clique sobre a marcacao que ja existe: e aqui, e so aqui, que o painel
    // de texto abre.
    setEditando(true);
    // A seta presa nao se arrasta: escolher e o que o Delete precisa.
    if ((e.target as Element).closest('[data-alvo="seta"]') !== null) {
      setSelecionada(i);
      setAlvo("seta");
      return;
    }
    setAlvo("forma");
    const modo = ((e.target as Element).getAttribute("data-modo") ?? "mover") as ModoArraste;
    const p = emPorcento(e);
    if (p === null || !marcacoes[i]) return;
    setSelecionada(i);
    gesto.current += 1;
    arraste.current = { i, modo, ...p, inicial: marcacoes[i] };
    // Captura no svg: o ponteiro pode sair da forma sem perder o arraste.
    svgRef.current?.setPointerCapture(e.pointerId);
  }

  function arrastar(e: PointerEvent) {
    const a = arraste.current;
    if (a === null) return;
    const p = emPorcento(e);
    if (p === null) return;
    // O rabisco sendo desenhado e o unico que nao se recalcula do inicial mais
    // o deslocamento: ele e a lista do caminho andado, e cada quadro so
    // acrescenta um ponto. Depois de pronto volta a regra geral, e ele anda
    // inteiro por moverMarcacao.
    const atual = marcacoes[a.i];
    if (a.modo === "desenhar" && atual?.tipo === "rabisco") {
      trocar(a.i, pontoNoRabisco(atual, p.px, p.py), `gesto-${gesto.current}`);
      return;
    }
    trocar(a.i, moverMarcacao(a.inicial, a.modo, p.px - a.px, p.py - a.py), `gesto-${gesto.current}`);
  }

  function soltar() {
    const a = arraste.current;
    arraste.current = null;
    if (a === null) return;
    // Clicar na nota (ou arrasta-la) e para escrever nela: sem isto o foco
    // ficava na forma, e o que se digitava depois nao ia para lugar nenhum.
    // No soltar, e nao no apertar: o foco do mousedown cairia por cima.
    if (a.modo !== "desenhar") {
      if (marcacoes[a.i]?.tipo === "quadrado") escreverNaNota();
      return;
    }
    setFerramenta(null);
    // Clique sem arrastar deixaria uma forma de tamanho zero, invisivel e
    // impossivel de selecionar para apagar depois.
    const m = marcacoes[a.i];
    if (m !== undefined && marcacaoDegenerada(m)) remover(a.i, `gesto-${gesto.current}`);
    else if (m?.tipo === "quadrado") escreverNaNota();
  }

  function teclado(i: number, e: KeyboardEvent) {
    if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      const m = marcacoes[i];
      // Com a seta na mao, Delete apaga so ela e deixa o quadrado escolhido —
      // que e o estado de onde ela se refaz com um clique no vazio. Apagar a
      // anotacao inteira aqui custaria o texto junto.
      if (alvo === "seta" && m?.tipo === "quadrado") {
        trocar(i, { ...m, seta: null });
        setAlvo("forma");
        return;
      }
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
        ? { ...marcacaoEm(tipo, 40, 42), w: 20, h: 10 }
        : { ...marcacaoEm(tipo, 30, 30), x2: 60, y2: 55 };
    mudarMarcacoes([...marcacoes, centro]);
    setSelecionada(marcacoes.length);
    if (tipo === "quadrado") escreverNaNota();
    else setEditando(false);
    setFerramenta(null);
  }

  const sel = selecionada === null ? undefined : marcacoes[selecionada];
  const desenhando = ferramenta !== null;
  const proporcao = useProporcaoCroqui(croqui?.url ?? null);
  const caixa = retrato ? PROPORCAO_RETRATO : PROPORCAO_CAIXA;
  const moldura = molduraDoDesenho(proporcao, caixa);
  // A letra e o traco sao medidos na largura da caixa (cqw). Na caixa em pe,
  // de metade da largura, eles dobram para sair do tamanho que tinham.
  const fator = PROPORCAO_CAIXA / caixa;
  const escolhida = selecionada === null ? undefined : marcacoes[selecionada];
  // A nota so espera a ponta da seta onde a folha oferece seta. Na aba Imagens
  // ela nao oferece: ali o clique seguinte a uma nota nao vira flecha, que e o
  // "sem o recurso de seta" do pedido.
  const selecionadaEhQuadradoSemSeta =
    ferramentas.includes("seta") && escolhida?.tipo === "quadrado" && escolhida.seta === null && alvo === "forma";

  const textoImagem = croqui ? "Trocar imagem" : "Escolher imagem";
  const ajuda = (
    <p className="nao-imprime px-gutter-sm py-gutter-xs font-body text-label-sm text-on-surface-variant">
      {!anotavel
        ? croqui === null
          ? "Anexe uma imagem."
          : ""
        : croqui === null
          ? "Anexe uma imagem para anotar pontos dela."
          : desenhando
            ? `Arraste sobre a imagem para marcar ${ferramenta === "quadrado" ? "a nota" : `${ferramenta === "linha" ? "a" : "o"} ${NOME_TIPO[ferramenta].toLowerCase()}`}.`
            : selecionadaEhQuadradoSemSeta
              ? `Clique onde a seta da nota ${(selecionada ?? 0) + 1} deve apontar. Ela sai da borda mais perto.`
              : alvo === "seta"
                ? "Seta selecionada. Delete apaga; depois é só clicar no vazio para refazê-la."
                : "Use “Adicionar nota” e arraste sobre a imagem. Tab e as setas também movem."}
    </p>
  );
  const barra = (
    <div
      className={cn(
        "nao-imprime flex flex-col items-center gap-gutter-sm border-r border-outline-variant bg-surface-container-low p-gutter-xs",
      )}
    >
      <label
        title={textoImagem}
        className={cn(estiloBotao({ variant: "secondary", size: "icon" }), "cursor-pointer")}
      >
        <ImagePlus className="size-[18px]" aria-hidden />
        <span className="sr-only">{textoImagem}</span>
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

      {acoes}

      {!anotavel
        ? null
        : // A seta nao entra aqui mesmo quando a folha a oferece: ela deixou
          // de ser forma avulsa e virou parte da nota, saindo da borda mais
          // perto do que aponta. O que a lista decide e quais formas se
          // desenham do zero — e e por ela que a aba Imagens ganha linha e
          // rabisco e perde a seta.
          ferramentas
            .filter((tipo) => tipo !== "seta")
            .map((tipo) => (
        <Button
          key={tipo}
          variant={ferramenta === tipo ? "primary" : "secondary"}
          size="icon"
          title={`Adicionar ${NOME_TIPO[tipo].toLowerCase()}`}
          aria-pressed={ferramenta === tipo}
          disabled={croqui === null}
          onClick={(e) => acionarFerramenta(tipo, e.detail === 0)}
        >
          {tipo === "quadrado" ? (
            <StickyNote className="size-[18px]" aria-hidden />
          ) : tipo === "rabisco" ? (
            <Spline className="size-[18px]" aria-hidden />
          ) : (
            <Minus className="size-[18px]" aria-hidden />
          )}
            <span className="sr-only">Adicionar {NOME_TIPO[tipo].toLowerCase()}</span>
          </Button>
        ))}

      {!anotavel ? null : (
        <>
          <Button
            variant="secondary"
            size="icon"
            title="Desfazer (Ctrl+Z)"
            disabled={historico.antes.length === 0}
            onClick={() => desfazer()}
          >
            <Undo2 className="size-[18px]" aria-hidden />
            <span className="sr-only">Desfazer</span>
          </Button>
          <Button
            variant="secondary"
            size="icon"
            title="Refazer (Ctrl+Y)"
            disabled={historico.depois.length === 0}
            onClick={() => refazer()}
          >
            <Redo2 className="size-[18px]" aria-hidden />
            <span className="sr-only">Refazer</span>
          </Button>
        </>
      )}

      {/* Com uma marcacao escolhida, a lixeira apaga so ela (28/12/2026): era
          sempre "Remover imagem", e quem a usava para tirar uma nota perdia a
          imagem e todas as notas de uma vez. */}
      {croqui === null ? null : sel !== undefined && selecionada !== null ? (
        <Button
          variant="secondary"
          size="icon"
          title={`Remover ${NOME_TIPO[sel.tipo].toLowerCase()} ${selecionada + 1}`}
          onClick={() => remover(selecionada)}
        >
          <Trash2 className="size-[18px]" aria-hidden />
          <span className="sr-only">
            Remover {NOME_TIPO[sel.tipo].toLowerCase()} {selecionada + 1}
          </span>
        </Button>
      ) : (
        <Button
          variant="secondary"
          size="icon"
          title="Remover imagem"
          onClick={() => {
            // As notas vao junto: sem a imagem nao apontam para nada.
            aoTrocarImagem?.(null);
            gravarMarcacoes([]);
            setHistorico({ antes: [], depois: [] });
            setSelecionada(null);
            setEditando(false);
            setFerramenta(null);
          }}
        >
          <Trash2 className="size-[18px]" aria-hidden />
          <span className="sr-only">Remover imagem</span>
        </Button>
      )}

      {ampliado ? null : (
        <Button
          variant="secondary"
          size="icon"
          title="Expandir"
          aria-label={`Expandir ${rotulo}`}
          onClick={() => setAmpliar(true)}
        >
          <Maximize2 className="size-[18px]" aria-hidden />
          <span className="sr-only">Expandir</span>
        </Button>
      )}

    </div>
  );
  // A mesma imagem e as mesmas notas numa janela grande, para anotar com mais
  // precisao. As notas moram em % da caixa, que tem a mesma proporcao la e
  // aqui, entao o que se marca na janela cai no mesmo ponto do quadro e do
  // papel. So existe enquanto aberta: dois croquis montados juntos teriam
  // dois campos de arquivo e dois atalhos de teclado para o mesmo dado.
  const janela = !ampliar ? null : (
    <JanelaAmpliada titulo={Rotulo} retrato={retrato} aoFechar={() => setAmpliar(false)}>
      <Croqui
        ampliado
        croqui={croqui}
        marcacoes={marcacoes}
        aoTrocarImagem={aoTrocarImagem}
        aoMudarMarcacoes={aoMudarMarcacoes}
        rotulo={rotulo}
        chamadas={chamadas}
        aoClicarNaImagem={aoClicarNaImagem}
        ferramentas={ferramentas}
        retrato={retrato}
        acoes={acoes}
      />
    </JanelaAmpliada>
  );
  const corpo = (
    <>
      <div className="relative">
        <div
          {...(!trocavel
            ? { role: "img", "aria-label": croqui?.alt ?? `${Rotulo}: sem imagem` }
            : {
                onDragOver: (e: DragEvent<HTMLDivElement>) => {
                  e.preventDefault();
                  setSobrevoando(true);
                },
                onDragLeave: () => setSobrevoando(false),
                onDrop: (e: DragEvent<HTMLDivElement>) => {
                  e.preventDefault();
                  setSobrevoando(false);
                  void receber(primeiraImagem(e.dataTransfer.files));
                },
                onPaste: (e: ClipboardEvent<HTMLDivElement>) => {
                  const img = primeiraImagem(e.clipboardData.files);
                  if (img === null) return;
                  e.preventDefault();
                  void receber(img);
                },
                tabIndex: 0,
                role: "group",
                "aria-label": `${Rotulo}: cole, arraste ou escolha uma imagem`,
              })}
          className={cn(
            // grid-rows-[minmax(0,1fr)]: sem uma linha de altura propria, a
            // linha mede a imagem e o h-full dela nao tem contra o que
            // resolver — a imagem fica maior que o quadro e o overflow-hidden
            // corta o croqui, mesmo com object-contain.
            "croqui-caixa relative overflow-hidden grid grid-rows-[minmax(0,1fr)] bg-surface-container-lowest",
            // Com imagem a caixa inteira e papel branco, tambem no tema escuro:
            // a nota posta na faixa ao lado do desenho fica sobre o mesmo
            // branco dele, sem a moldura escura vazando em volta.
            croqui !== null && "bg-white",
            retrato && "croqui-retrato",
            "focus:outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary",
            sobrevoando && "outline-2 -outline-offset-2 outline-dashed outline-primary",
          )}
        >
          {croqui !== null ? null : (
            // nao-imprime: no papel "Arraste uma imagem para ca" se le como
            // conteudo da ficha. Quadro sem imagem sai vazio, que e a verdade
            // — a mesma regra do placeholder dos campos.
            <EmptyState
              className="nao-imprime croqui-vazio self-center"
              titulo={trocavel ? "Nada anexado" : "Sem imagem"}
              descricao={
                trocavel
                  ? "Arraste uma imagem para cá, clique nesta área e cole (Ctrl+V) ou use “Escolher imagem”. A imagem fica neste navegador junto com o rascunho."
                  : "A imagem é anexada na aba Ficha de Protótipo."
              }
            />
          )}

          {/* A moldura do desenho: a caixa acima reserva o espaco na folha e
              esta encolhe dentro dela ate a proporcao da imagem. Aqui dentro
              mora so a imagem. A camada de marcacao ficou de fora, irma dela e
              do tamanho da caixa: anotar e util tambem na faixa ao lado de um
              croqui estreito — e com a camada presa a moldura essa faixa nao
              existia no sistema de coordenadas, entao o ponteiro simplesmente
              nao chegava la. O preco e que a coordenada em % e da caixa, e nao
              do desenho: anotacao perto da borda pode cair fora da foto, o que
              e justamente o que se pediu. */}
          <div
            className="croqui-desenho"
            style={{ width: `${moldura.largura}%`, height: `${moldura.altura}%` }}
          >
            {croqui === null ? null : (
              // object-contain: o croqui aparece inteiro dentro do quadro, sem
              // corte e sem esticar a secao para caber. Quem manda no tamanho e
              // o quadro, para a ficha inteira continuar cabendo numa folha. Com
              // a moldura ja na proporcao da imagem ele nao tem mais o que
              // encaixar, e continua aqui pelo instante antes de a medida chegar
              // e pelo caso de o arquivo nao abrir.
              // eslint-disable-next-line @next/next/no-img-element
              <img src={croqui.url} alt={croqui.alt} className="w-full h-full object-contain" />
            )}
          </div>

          {croqui === null && marcacoes.length === 0 && chamadas === undefined ? null : (
            <svg
              ref={svgRef}
              onPointerDown={pegar}
              onPointerMove={arrastar}
              onPointerUp={soltar}
              onPointerCancel={soltar}
              // A camada tem que receber clique tambem no vazio, nao so sobre
              // as formas: e no vazio que se aponta a seta do quadrado e a
              // chamada do molde. Sem isto o ramo de "clique fora de qualquer
              // marcacao" vira codigo morto e nada acontece.
              className={cn(
                "absolute inset-0 w-full h-full",
                aoClicarNaImagem !== undefined || (anotavel && croqui !== null)
                  ? "pointer-events-auto"
                  : "pointer-events-none",
                (aoClicarNaImagem !== undefined || selecionadaEhQuadradoSemSeta) && "cursor-crosshair",
              )}
              aria-label={`${Rotulo}: ${marcacoes.length} marcação(ões)`}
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
                const base = ESCALA_MARCACAO[m.tamanho];
                // Na caixa em pe so a letra dobra (fator): o traco fica o da
                // escala, fino como o das notas desenhadas no proprio croqui.
                const escala = { traco: base.traco, fonte: base.fonte * fator };
                const ativa = selecionada === i;
                // Onde o texto da marcacao pousa. No rabisco e o meio do
                // caminho andado, e nao a media dos pontos: num traco com uma
                // ponta cheia de curvas a media puxa o rotulo para la.
                const centro =
                  m.tipo === "quadrado"
                    ? { x: m.x + m.w / 2, y: m.y + m.h / 2 }
                    : m.tipo === "rabisco"
                      ? m.pontos[Math.floor(m.pontos.length / 2)]
                      : { x: (m.x + m.x2) / 2, y: (m.y + m.y2) / 2 };
                const tx = centro.x;
                const ty = centro.y;
                // Onde o rotulo cabe. A largura sai de uma estimativa de
                // 0,72em por caractere: e a conta do pior caso medido na
                // 0242027 (palavra curta em caixa alta, sem espaco, deu
                // 0,70em). Estimar por cima e o lado seguro — a caixa encolhe
                // ate o texto, entao sobrar estimativa so empurra o rotulo um
                // pouco mais para dentro, enquanto faltar quebraria linha a
                // toa. Com a largura conhecida, o centro so precisa ficar a
                // meia largura de cada borda e o rotulo nunca sai do quadro:
                // perto da borda ele desliza para dentro em vez de encolher.
                const larguraRotulo = Math.min(45, m.texto.length * 0.72 * escala.fonte);
                const centroRotulo = Math.min(Math.max(tx, larguraRotulo / 2), 100 - larguraRotulo / 2);
                // A nota tem caixa propria e o rotulo mora dentro dela: a
                // largura e a do quadrado, menos o traco, e texto comprido
                // quebra linha em vez de escorrer pelos dois lados. As outras
                // marcacoes nao tem caixa, e para elas continua valendo a
                // estimativa acima, que so serve para nao sair do quadro.
                // Na nota, meia letra de respiro de cada lado do texto.
                const maxRotulo =
                  m.tipo === "quadrado" ? `calc(${m.w}% - ${escala.traco * 2 + escala.fonte}cqw)` : `${larguraRotulo}%`;
                const xRotulo = m.tipo === "quadrado" ? tx : centroRotulo;
                return (
                  <g
                    key={i}
                    tabIndex={0}
                    role="button"
                    aria-label={`${NOME_TIPO[m.tipo]} ${i + 1}${m.texto === "" ? "" : `: ${m.texto}`}. Setas movem, Alt+setas ajustam, Delete remove.`}
                    // Tab ate a marcacao e o clique do teclado: sem isto quem
                    // nao usa mouse nao teria como chegar ao campo de texto.
                    onFocus={() => {
                      setSelecionada(i);
                      setEditando(true);
                    }}
                    onKeyDown={(e) => teclado(i, e)}
                    data-i={i}
                    className={cn("touch-none focus:outline-none", desenhando ? "" : "pointer-events-auto cursor-move")}
                  >
                    {m.tipo === "quadrado" ? (
                      <>
                        {m.seta === null ? null : (
                          // Sai da borda mais perto do alvo e nao do centro: do
                          // centro o traco cruzaria a propria anotacao.
                          <g data-alvo="seta" className="pointer-events-auto cursor-pointer">
                            {/* Opacidade quase zero e nao transparente: no SVG
                                um traco sem pintura nao e alvo de ponteiro, e a
                                linha larga de acerto nao pegaria nada. */}
                            <line
                              x1={`${saidaDaSeta(m, m.seta).x}%`}
                              y1={`${saidaDaSeta(m, m.seta).y}%`}
                              x2={`${m.seta.x}%`}
                              y2={`${m.seta.y}%`}
                              stroke={hex}
                              strokeOpacity={0.001}
                              strokeWidth={16}
                            />
                            <line
                              x1={`${saidaDaSeta(m, m.seta).x}%`}
                              y1={`${saidaDaSeta(m, m.seta).y}%`}
                              x2={`${m.seta.x}%`}
                              y2={`${m.seta.y}%`}
                              stroke={hex}
                              style={{ strokeWidth: `${ativa && alvo === "seta" ? escala.traco * DESTAQUE_TRACO : escala.traco}cqw` }}
                              markerEnd={`url(#seta-${m.cor}-${idSeta})`}
                            />
                          </g>
                        )}
                        <rect
                          x={`${m.x}%`}
                          y={`${m.y}%`}
                          width={`${m.w}%`}
                          height={`${m.h}%`}
                          // Fundo cheio, como as notas desenhadas no croqui: o
                          // desenho embaixo nao vaza pelo texto. A cor e a da
                          // aureola, branca (escura so na nota de tinta branca).
                          fill={halo(m.cor)}
                          stroke={hex}
                          style={{ strokeWidth: `${ativa && alvo === "forma" ? escala.traco * DESTAQUE_TRACO : escala.traco}cqw` }}
                          strokeDasharray={ativa && alvo === "forma" ? "6 4" : undefined}
                        />
                      </>
                    ) : m.tipo === "rabisco" ? (
                      // `points` nao aceita porcentagem como x1/y1 das linhas
                      // aceitam: sao unidades do usuario. Este svg aninhado da
                      // a elas um sistema de 0 a 100 nos dois eixos, que e a
                      // unidade em que a marcacao e gravada. preserveAspect
                      // "none" porque a caixa nao e quadrada e o traco tem de
                      // acompanhar os dois lados dela; o esticao que isso
                      // causaria na espessura e desfeito por
                      // vectorEffect="non-scaling-stroke". overflow visivel
                      // para o traco encostado na borda nao ser cortado.
                      <svg
                        x="0"
                        y="0"
                        width="100%"
                        height="100%"
                        viewBox="0 0 100 100"
                        preserveAspectRatio="none"
                        overflow="visible"
                      >
                        {/* Mesma dupla da seta: um traco largo so para o
                            ponteiro ter o que pegar, e o traco de verdade por
                            cima. fill=none porque polyline fecha a figura e a
                            pintaria por dentro. O caminho e o suavizado (caminhoSuave). */}
                        <path
                          d={caminhoSuave(m.pontos)}
                          vectorEffect="non-scaling-stroke"
                          fill="none"
                          stroke={hex}
                          strokeOpacity={0.001}
                          strokeWidth={16}
                        />
                        <path
                          d={caminhoSuave(m.pontos)}
                          vectorEffect="non-scaling-stroke"
                          fill="none"
                          stroke={hex}
                          style={{ strokeWidth: `${ativa ? escala.traco * DESTAQUE_TRACO : escala.traco}cqw` }}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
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
                          style={{ strokeWidth: `${ativa ? escala.traco * DESTAQUE_TRACO : escala.traco}cqw` }}
                          strokeLinecap="round"
                          // So a seta leva ponta. A linha reta e a mesma
                          // geometria sem ela — e e por isso que ela existe.
                          markerEnd={m.tipo === "seta" ? `url(#seta-${m.cor}-${idSeta})` : undefined}
                        />
                      </>
                    )}

                    {/* Linha e rabisco nao levam texto (28/12/2026): so cor e
                        tamanho. Texto antigo neles some, sem campo para apaga-lo. */}
                    {m.texto === "" || m.tipo === "linha" || m.tipo === "rabisco" ? null : (
                      // O rotulo e HTML dentro do SVG, e nao <text>: texto de
                      // SVG nao quebra linha, e com textAnchor="middle" um
                      // rotulo perto da borda saia metade para fora e era
                      // cortado — no papel, onde o quadro e quase metade da
                      // largura da tela, isso acontecia com quase todos.
                      // O foreignObject cobre o quadro inteiro e o rotulo se
                      // posiciona dentro dele em % como as formas.
                      <foreignObject x="0" y="0" width="100%" height="100%" overflow="visible" className="pointer-events-none">
                        <div style={{ position: "relative", width: "100%", height: "100%" }}>
                          <div
                            data-rotulo={i}
                            className="font-body select-none absolute text-center"
                            style={{
                              // So o rotulo volta a receber ponteiro: o
                              // foreignObject cobre o quadro inteiro e com
                              // ponteiro nele nada mais seria clicavel. Clicar
                              // no rotulo pega a marcacao porque o data-i do
                              // <g> esta acima dele na arvore.
                              pointerEvents: "auto",
                              left: `${xRotulo}%`,
                              top: `${ty}%`,
                              // A nota escreve no meio da propria caixa; a
                              // seta, a linha e o rabisco escrevem acima do
                              // traco, para o texto nao sentar em cima dele.
                              transform: `translate(-50%, ${m.tipo === "quadrado" ? "-50%" : `calc(-50% - ${0.8 * fator}cqw)`})`,
                              // max-content antes do maxWidth: so com left,
                              // uma caixa absoluta se encolhe ao que sobra ate
                              // a borda direita, e o rotulo perto dela quebrava
                              // linha mesmo cabendo. O translate que o centra
                              // acontece depois, e nao devolve esse espaco.
                              width: "max-content",
                              maxWidth: maxRotulo,
                              fontSize: `${escala.fonte}cqw`,
                              lineHeight: 1.15,
                              // Palavra maior que a nota quebra no meio em vez
                              // de sair pela borda.
                              overflowWrap: "anywhere",
                              color: hex,
                              // A aureola do <text> era stroke + paintOrder,
                              // que nao existe em HTML. A mesma sombra curta
                              // repetida tres vezes fecha o contorno.
                              textShadow: `0 0 2px ${halo(m.cor)}, 0 0 2px ${halo(m.cor)}, 0 0 2px ${halo(m.cor)}`,
                            }}
                          >
                            {m.texto}
                          </div>
                        </div>
                      </foreignObject>
                    )}

                    {!ativa || desenhando
                      ? null
                      : (m.tipo === "quadrado"
                          ? [{ cx: m.x + m.w, cy: m.y + m.h, modo: "tamanho" as ModoArraste, rotulo: "Redimensionar" }]
                          : // O rabisco nao tem alca: nao ha canto para esticar
                            // nem ponta para puxar num traco livre. Ele anda
                            // inteiro, e para mudar o desenho se apaga e refaz.
                            m.tipo === "rabisco"
                            ? []
                            : [
                                { cx: m.x, cy: m.y, modo: "p1" as ModoArraste, rotulo: `Início da ${NOME_TIPO[m.tipo].toLowerCase()}` },
                                { cx: m.x2, cy: m.y2, modo: "p2" as ModoArraste, rotulo: `Fim da ${NOME_TIPO[m.tipo].toLowerCase()}` },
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
              {/* A chamada do molde e um circulo, e o circulo so sai redondo
                  se quem o desenha souber a proporcao da camada. Ela agora e a
                  caixa, cuja proporcao e fixa — passar a da imagem desenharia
                  elipse em todo croqui que nao fosse 209/135. */}
              {chamadas?.(caixa)}
            </svg>
          )}
        </div>
      </div>

      {!editando || sel === undefined || selecionada === null ? null : (
        // Faixa propria logo abaixo da imagem, e nao pendurada na nota por
        // cima do desenho (28/12/2026): ali o painel cobria o que se estava
        // anotando e, perto da borda, os campos da ficha embaixo. Uma linha
        // so, de icones, para ocupar o minimo.
        <div
          role="group"
          aria-label={`${NOME_TIPO[sel.tipo]} ${selecionada + 1}`}
          className="nao-imprime flex flex-wrap items-center gap-1.5 border-t border-outline-variant bg-surface-container-low px-2 py-1"
        >
          {/* Sem o rotulo "Nota 1" visivel: a nota escolhida ja aparece
              tracejada na imagem, e o grupo leva o nome para o leitor de tela. */}
          {sel.tipo === "linha" || sel.tipo === "rabisco" ? null : (
          <Input
            ref={campoTexto}
            value={sel.texto}
            onKeyDown={(e) => {
              // Delete com o cursor no fim nao teria o que apagar no texto:
              // ali ele apaga a nota, como faz com a forma escolhida.
              const fim = sel.texto.length;
              if (e.key === "Delete" && e.currentTarget.selectionStart === fim && e.currentTarget.selectionEnd === fim) {
                e.preventDefault();
                remover(selecionada);
              }
            }}
            aria-label="Texto dentro da marcação"
            placeholder="Ex.: pence"
            maxLength={60}
            className="h-8 !min-h-0 min-w-24 flex-1 basis-28 !px-2 !py-0 text-body-sm [@media(pointer:coarse)]:!min-h-touch"
            onChange={(e) => trocar(selecionada, { ...sel, texto: e.target.value }, `texto-${selecionada}`)}
          />
          )}

          <span className="flex items-center gap-1" role="group" aria-label="Cor da marcação">
            {CORES_MARCACAO.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={c}
                title={c}
                aria-pressed={sel.cor === c}
                onClick={() => trocar(selecionada, { ...sel, cor: c })}
                style={{ background: HEX_MARCACAO[c] }}
                className={cn(
                  "size-5 rounded-full border border-outline [@media(pointer:coarse)]:size-8",
                  sel.cor === c && "outline outline-2 outline-offset-1 outline-primary",
                )}
              />
            ))}
          </span>

          <span className="flex items-center" role="group" aria-label="Tamanho da marcação">
            {TAMANHOS_MARCACAO.map((t) => (
              <Button
                key={t}
                variant={sel.tamanho === t ? "primary" : "ghost"}
                size="sm"
                aria-pressed={sel.tamanho === t}
                aria-label={`Tamanho ${NOME_TAMANHO[t]}`}
                className="h-7 w-7 px-0 text-label-sm"
                onClick={() => trocar(selecionada, { ...sel, tamanho: t })}
              >
                {NOME_TAMANHO[t]}
              </Button>
            ))}
          </span>

          <Button
            variant="ghost"
            size="icon"
            title="Remover"
            aria-label={`Remover ${NOME_TIPO[sel.tipo].toLowerCase()} ${selecionada + 1}`}
            className="size-7 text-error"
            onClick={() => remover(selecionada)}
          >
            <Trash2 className="size-4" aria-hidden />
          </Button>
        </div>
      )}


      {!enviando ? null : (
        <p
          role="status"
          className="nao-imprime border-t border-outline-variant bg-secondary-container text-on-secondary-container px-gutter-sm py-2 font-body text-body-sm"
        >
          Enviando a imagem…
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
    </>
  );

  // A barra fica ao lado e a ajuda desce para baixo da imagem.
  if (!trocavel) return <div className="flex flex-col">{corpo}</div>;

  // A janela fica ao lado, e nao dentro, do div do atalho: dentro dele o
  // Ctrl+Z da janela subiria ate aqui e desfaria duas vezes.
  return (
    <>
      <div className="flex" onKeyDown={atalho}>
        {barra}
        <div className="flex min-w-0 flex-1 flex-col">
          {corpo}
          {ajuda}
        </div>
      </div>
      {janela}
    </>
  );
}

// A janela da imagem ampliada: <dialog> nativo, entao Esc, prisao de foco e o
// fundo inerte vem do navegador. Sem fechar no clique do fundo: um arraste de
// nota que termina fora da imagem fecharia a janela no meio do trabalho.
function JanelaAmpliada({
  titulo,
  retrato,
  aoFechar,
  children,
}: {
  titulo: string;
  retrato: boolean;
  aoFechar: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el !== null && !el.open) el.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={`${titulo} ampliado`}
      onClose={aoFechar}
      className="nao-imprime mx-auto mb-auto mt-[2dvh] max-h-[96dvh] max-w-[96vw] rounded-lg bg-surface-container-lowest p-gutter-sm text-on-surface backdrop:bg-inverse-surface/60 open:flex flex-col gap-gutter-xs"
    >
      <div className="flex items-center justify-between gap-gutter-sm">
        <h2 className="font-headline text-title-md">{titulo}</h2>
        <Button variant="secondary" size="sm" onClick={() => ref.current?.close()}>
          <X className="size-[18px]" aria-hidden />
          Fechar
        </Button>
      </div>
      {/* Presa no topo, e nao no meio: a faixa da nota aumenta a janela, e
          centralizada ela subiria, tirando a nota de baixo do cursor. A janela
          tem o tamanho do conteudo, e nao da tela: a largura sai da
          altura livre na proporcao da caixa (em pe ou deitada), para a imagem
          inteira caber sem rolar — a tela menos o titulo, a ajuda e a faixa da
          nota, mais a barra lateral. */}
      <div
        className={cn(
          "min-h-0 border border-outline-variant [&_.croqui-caixa]:w-full",
          retrato
            ? "w-[min(calc((96dvh_-_10rem)_*_209_/_270_+_3.25rem),calc(96vw_-_2rem))]"
            : "w-[min(calc((96dvh_-_10rem)_*_209_/_135_+_3.25rem),calc(96vw_-_2rem))]",
        )}
      >
        {children}
      </div>
    </dialog>
  );
}

/**
 * Frente e Costas no quadro deitado de sempre (23/12/2026): cada uma na sua
 * caixa em pe, de metade da largura, entao as duas juntas tem a largura e a
 * altura do quadro de antes, e o layout da folha nao muda. E o que a folha
 * impressa da Protótipo e a Ficha Tecnica mostram; as regras de largura do
 * papel valem para .croqui-par como valiam para a caixa deitada.
 *
 * Costas vazias somem do papel (a Frente fica no meio do quadro), mas na tela
 * o lugar delas fica, que e onde se anexa: campo nao muda de lugar conforme o
 * conteudo.
 */
export function ParDeCroquis({
  frente,
  marcacoesFrente,
  costas,
  marcacoesCostas,
  aoTrocarFrente,
  aoTrocarCostas,
}: {
  frente: Imagem;
  marcacoesFrente: Marcacao[];
  costas: Imagem;
  marcacoesCostas: Marcacao[];
  aoTrocarFrente?: (c: Imagem) => void;
  aoTrocarCostas?: (c: Imagem) => void;
}) {
  return (
    <div className="croqui-par flex w-full justify-center">
      <div className="w-1/2 min-w-0">
        <Croqui retrato croqui={frente} marcacoes={marcacoesFrente} rotulo="croqui da frente" aoTrocarImagem={aoTrocarFrente} />
      </div>
      <div className={cn("w-1/2 min-w-0 border-l border-outline-variant", costas === null && "print:hidden")}>
        <Croqui retrato croqui={costas} marcacoes={marcacoesCostas} rotulo="croqui das costas" aoTrocarImagem={aoTrocarCostas} />
      </div>
    </div>
  );
}
