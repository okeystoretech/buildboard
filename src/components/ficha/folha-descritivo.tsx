"use client";

import { useEffect, useId, useState } from "react";
import { CirclePlus, Undo2, X } from "lucide-react";
import { Croqui } from "@/components/ficha/croqui";
import { AvisoVazio, BotaoRemover, CabecalhoFolha, CampoTexto, Faixa, GRADE_FIO } from "@/components/ficha/folha";
import { Button } from "@/components/ui/button";
import {
  cliqueNoDesenho,
  HEX_MARCACAO,
  type FichaTecnica,
  type ParteMolde,
  type SelecaoChamada,
} from "@/lib/ficha";
import { FormularioDescritivo } from "@/components/ficha/formulario-descritivo";
import { cn } from "@/lib/utils";

// Aba 2 da planilha. A legenda numerada e o desenho tecnico sao uma coisa so:
// o numero da linha e a chamada escrita sobre o recorte no desenho, e e por
// ele que a costureira acha a peca. Por isso os dois ficam lado a lado, como
// na planilha, e nenhum dos dois sozinho fecha a aba.
//
// Vermelho cru e nao token do tema: a chamada fica sobre um desenho e nao pode
// trocar de cor com o modo noturno — a anotacao impressa tem que bater com a
// da tela. E a mesma regra da marcacao do croqui, e a mesma cor do CAD.
const TINTA = HEX_MARCACAO.vermelho;

// A chamada mede em % da moldura do desenho, nao em pixels. Raio fixo
// acompanharia a tela e nao a imagem: no A4 a moldura tem quase metade da
// largura que tem no monitor, e os circulos sairiam do papel com o dobro do
// tamanho relativo — fora de escala com as chamadas que ja vem desenhadas no
// CAD. A altura sai da proporcao da moldura, para o circulo nao virar elipse, e
// por isso ela chega de fora: a moldura toma a proporcao do croqui anexado, e
// um numero fixo aqui faria elipse em todo desenho que nao fosse 209/135.
const LADO = 7;

// Desfazer guarda a lista inteira de partes, nao um diario de operacoes: sao
// dezenas de itens pequenos, e copiar sai mais barato que manter a inversa
// correta de cada acao.
const PASSOS_DESFAZER = 30;

export function FolhaDescritivo({
  f,
  mudar,
}: {
  f: FichaTecnica;
  mudar: <K extends keyof FichaTecnica>(campo: K, valor: FichaTecnica[K]) => void;
}) {
  const edicao = useEdicaoDescritivo(f, mudar);
  const { colocando, setColocando, selecao, setSelecao, anteriores, trocar, remover, desfazer, apagarSeta } = edicao;
  const { selecionada, clicar, aguardandoSeta, chamadas } = edicao;

  return (
    <>
      <FormularioDescritivo edicao={edicao} />
      <div className="hidden print:contents">
        <CabecalhoFolha marca={f.marca} ficha={f} />

        {/* Mesma divisao da planilha: a legenda estreita a esquerda e o desenho
            ocupando o resto da folha. */}
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(16rem,22rem)_1fr] papel:grid-cols-[18rem_1fr] gap-gutter-md papel:gap-px items-start papel:items-stretch papel:flex-1 papel:min-h-0">
          <section className="flex flex-col border border-outline-variant">
            <Faixa>Partes</Faixa>
            {f.partesMolde.length === 0 ? (
              <AvisoVazio>
                Nenhuma parte listada. Use “Adicionar descrição” sobre o desenho: cada chamada
                criada lá vira uma linha aqui, já numerada.
              </AvisoVazio>
            ) : (
              <ol className={cn("grid grid-cols-1", GRADE_FIO, "border-t border-outline-variant")}>
                {f.partesMolde.map((parte) => (
                  <li
                    key={parte.numero}
                    // Focar a linha acende a chamada dela no desenho, e clicar na
                    // chamada acende a linha: com vinte e cinco numeros, achar
                    // qual e qual no olho e o trabalho todo.
                    onFocusCapture={() => setSelecao({ numero: parte.numero, alvo: "circulo" })}
                    className={cn(
                      "relative bg-surface-container-lowest",
                      parte.numero === selecao?.numero && "ring-2 ring-inset ring-primary",
                    )}
                  >
                    <CampoTexto
                      rotulo={String(parte.numero)}
                      rotuloEstreito
                      valor={parte.nome}
                      placeholder="Ex.: frente central 2x"
                      aoMudar={(v) => trocar(parte.numero, { nome: v })}
                    />
                    <BotaoRemover className="absolute right-1 top-1/2 -translate-y-1/2" rotulo={`Remover a parte ${parte.numero}${parte.nome === "" ? "" : `, ${parte.nome}`}`} onClick={() => remover(parte.numero)} />
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section className="flex flex-col border border-outline-variant">
            <Faixa>Desenho do molde</Faixa>
            <div className="nao-imprime flex flex-wrap items-center gap-gutter-sm border-t border-outline-variant bg-surface-container-low px-gutter-sm py-gutter-sm">
              <Button
                variant={colocando ? "primary" : "secondary"}
                size="sm"
                aria-pressed={colocando}
                disabled={f.molde === null}
                onClick={() => {
                  setColocando(!colocando);
                  setSelecao(null);
                }}
              >
                <CirclePlus className="size-[18px]" aria-hidden />
                Adicionar descrição
              </Button>
              {/* O mesmo que a tecla Delete, para quem usa toque ou chega aqui
                  pelo teclado a partir da lista. */}
              {selecionada?.seta == null ? null : (
                <Button variant="secondary" size="sm" onClick={() => apagarSeta(selecionada.numero)}>
                  <X className="size-[18px]" aria-hidden />
                  Apagar seta {selecionada.numero}
                </Button>
              )}
              <Button
                variant="secondary"
                size="sm"
                disabled={anteriores.length === 0}
                onClick={desfazer}
                aria-keyshortcuts="Control+Z"
              >
                <Undo2 className="size-[18px]" aria-hidden />
                Desfazer
              </Button>
              <p role="status" className="font-body text-label-sm text-on-surface-variant">
                {f.molde === null
                  ? "Anexe o desenho para numerar as partes sobre ele."
                  : colocando
                    ? "Clique sobre a peça para criar a chamada: o número sai sozinho, o texto vai na lista ao lado e o próximo clique vira a seta."
                    : aguardandoSeta
                      ? `Clique onde a seta da chamada ${selecionada?.numero} deve apontar.`
                      : selecao?.alvo === "seta"
                        ? `Seta ${selecao.numero} selecionada. Delete apaga; depois é só clicar no vazio para refazê-la.`
                        : selecionada === null
                          ? "Clique numa chamada para escolhê-la. Ctrl+Z desfaz."
                          : `Chamada ${selecionada.numero} selecionada.`}
              </p>
            </div>
            <div className="flex-1 border-t border-outline-variant papel:grid papel:min-h-0">
              {/* Sem aoMudarMarcacoes: o quadrado e a seta livres do croqui nao
                  servem aqui. O que esta folha anota sao as chamadas, que sao as
                  proprias partes — o envio da imagem e o mesmo. */}
              <Croqui
                croqui={f.molde}
                rotulo="desenho do molde"
                aoTrocarImagem={(c) => mudar("molde", c)}
                chamadas={(proporcao) => chamadas("papel", proporcao)}
                aoClicarNaImagem={f.molde === null ? undefined : clicar}
              />
            </div>
          </section>
        </div>
      </div>
    </>
  );
}

// A edicao da aba, que a folha e o formulario da tela dividem: a selecao, o
// desfazer e o atalho de teclado existem uma vez so.
export function useEdicaoDescritivo(
  f: FichaTecnica,
  mudar: <K extends keyof FichaTecnica>(campo: K, valor: FichaTecnica[K]) => void,
) {
  // Id proprio: dois desenhos na mesma pagina com o mesmo id de marker fariam
  // um deles perder a ponta da seta.
  const idPonta = `ponta-chamada-${useId().replace(/:/g, "")}`;
  const [colocando, setColocando] = useState(false);
  const [selecao, setSelecao] = useState<SelecaoChamada>(null);
  // Estado e nao ref: o botao Desfazer precisa saber no render se ha o que
  // desfazer, e ler ref durante o render e leitura de valor que pode estar
  // desatualizado.
  const [anteriores, setAnteriores] = useState<(readonly ParteMolde[])[]>([]);

  // Toda mudanca nas partes passa por aqui, para nenhuma escapar do desfazer.
  const aplicar = (partes: readonly ParteMolde[]) => {
    setAnteriores((antes) => [...antes.slice(-(PASSOS_DESFAZER - 1)), f.partesMolde]);
    mudar("partesMolde", [...partes]);
  };

  const trocar = (numero: number, mudanca: Partial<ParteMolde>) =>
    aplicar(f.partesMolde.map((p) => (p.numero === numero ? { ...p, ...mudanca } : p)));

  const remover = (numero: number) => {
    aplicar(f.partesMolde.filter((p) => p.numero !== numero));
    if (selecao?.numero === numero) setSelecao(null);
  };

  const desfazer = () => {
    const anterior = anteriores.at(-1);
    if (anterior === undefined) return;
    setAnteriores((antes) => antes.slice(0, -1));
    mudar("partesMolde", [...anterior]);
    setSelecao(null);
    setColocando(false);
  };

  const apagarSeta = (numero: number) => {
    trocar(numero, { seta: null });
    // Fica com o circulo escolhido: o proximo clique no vazio ja refaz a seta.
    setSelecao({ numero, alvo: "circulo" });
  };

  const selecionada = f.partesMolde.find((p) => p.numero === selecao?.numero) ?? null;

  // Delete apaga a seta escolhida e Ctrl+Z desfaz. No documento e nao na caixa
  // da imagem porque a selecao tambem acontece pela lista ao lado, e exigir o
  // foco no desenho tornaria o atalho imprevisivel. Campo de texto fica de
  // fora: la o Delete apaga letra e o Ctrl+Z e o desfazer do navegador, que
  // nao e nosso para tomar.
  useEffect(() => {
    const aoTeclar = (e: globalThis.KeyboardEvent) => {
      const foco = document.activeElement;
      if (foco instanceof HTMLInputElement || foco instanceof HTMLTextAreaElement) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        desfazer();
        return;
      }
      if ((e.key === "Delete" || e.key === "Backspace") && selecao?.alvo === "seta") {
        e.preventDefault();
        apagarSeta(selecao.numero);
      }
    };
    document.addEventListener("keydown", aoTeclar);
    return () => document.removeEventListener("keydown", aoTeclar);
  });

  const clicar = (ponto: { x: number; y: number }) => {
    const proximo = cliqueNoDesenho({ partes: f.partesMolde, selecao, colocando }, ponto);
    if (proximo.partes !== f.partesMolde) aplicar(proximo.partes);
    setSelecao(proximo.selecao);
    setColocando(proximo.colocando);
  };

  const comCirculo = f.partesMolde.filter((p) => p.circulo !== null);
  const aguardandoSeta = selecionada?.circulo != null && selecionada.seta === null;

  // Uma marca de seta por desenho: o da tela some no papel, e um marker
  // dentro de display:none deixaria a seta impressa sem ponta.
  const chamadas = (onde: "tela" | "papel", proporcao: number) => (
    <g>
      <defs>
        <marker
          id={`${idPonta}-${onde}`}
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="5"
          markerHeight="5"
          orient="auto-start-reverse"
        >
          <path d="M 0 0 L 10 5 L 0 10 z" fill={TINTA} />
        </marker>
      </defs>
      {comCirculo.map((parte) => {
        const c = parte.circulo!;
        const marcada = parte.numero === selecao?.numero;
        return (
          <g key={parte.numero}>
            {/* A seta primeiro: o circulo entra por cima e cobre a ponta de
                tras dela, que e como a chamada sai do CAD. */}
            {parte.seta === null ? null : (
              <g
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setSelecao({ numero: parte.numero, alvo: "seta" });
                  setColocando(false);
                }}
                className="pointer-events-auto cursor-pointer"
              >
                {/* Linha larga e invisivel so para o ponteiro: acertar um traco
                    fino com o mouse e trabalho, e a seta precisa ser escolhida
                    para o Delete ter o que apagar.
                    pointerEvents="stroke" e obrigatorio: no padrao do SVG
                    (visiblePainted) um traco transparente nao e alvo de
                    clique, e a linha larga nao pegaria nada. */}
                <line
                  x1={`${c.x}%`}
                  y1={`${c.y}%`}
                  x2={`${parte.seta.x}%`}
                  y2={`${parte.seta.y}%`}
                  stroke="transparent"
                  strokeWidth="1.8%"
                  pointerEvents="stroke"
                />
                <line
                  x1={`${c.x}%`}
                  y1={`${c.y}%`}
                  x2={`${parte.seta.x}%`}
                  y2={`${parte.seta.y}%`}
                  stroke={TINTA}
                  strokeWidth={marcada && selecao?.alvo === "seta" ? "0.9%" : "0.55%"}
                  markerEnd={`url(#${idPonta}-${onde})`}
                />
              </g>
            )}
            {/* svg aninhado com viewBox proprio: dentro dele tudo e medida
                fixa, e o conjunto inteiro escala com a caixa. */}
            <svg
              x={`${c.x - LADO / 2}%`}
              y={`${c.y - (LADO * proporcao) / 2}%`}
              width={`${LADO}%`}
              height={`${LADO * proporcao}%`}
              viewBox="0 0 100 100"
              overflow="visible"
              onPointerDown={(e) => {
                e.stopPropagation();
                setSelecao({ numero: parte.numero, alvo: "circulo" });
                setColocando(false);
              }}
              className="pointer-events-auto cursor-pointer"
            >
              <circle cx={50} cy={50} r={45} fill="#FFFFFF" stroke={TINTA} strokeWidth={marcada ? 11 : 7} />
              <text
                x={50}
                y={50}
                textAnchor="middle"
                dominantBaseline="central"
                fill={TINTA}
                fontSize={52}
                fontWeight="600"
              >
                {parte.numero}
              </text>
            </svg>
          </g>
        );
      })}
    </g>
  );

  return {
    f,
    mudar,
    colocando,
    setColocando,
    selecao,
    setSelecao,
    anteriores,
    trocar,
    remover,
    desfazer,
    apagarSeta,
    selecionada,
    clicar,
    aguardandoSeta,
    chamadas,
  };
}

export type EdicaoDescritivo = ReturnType<typeof useEdicaoDescritivo>;
