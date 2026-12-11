"use client";

import { useId, useState } from "react";
import { ArrowUpRight, CirclePlus, Plus, X } from "lucide-react";
import { Croqui } from "@/components/ficha/croqui";
import { CabecalhoFolha, CampoTexto, Faixa, GRADE_FIO } from "@/components/ficha/folha";
import { Button } from "@/components/ui/button";
import { HEX_MARCACAO, type FichaTecnica, type ParteMolde } from "@/lib/ficha";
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

// A chamada mede em % da caixa, nao em pixels. Raio fixo acompanharia a tela e
// nao a imagem: no A4 a caixa tem quase metade da largura que tem no monitor,
// e os circulos sairiam do papel com o dobro do tamanho relativo — fora de
// escala com as chamadas que ja vem desenhadas no CAD.
// 209/135 e a proporcao de .croqui-caixa, fixada no globals.css; e dela que
// sai a altura, para o circulo nao virar elipse.
const PROPORCAO = 209 / 135;
const LADO = 7;

type Ferramenta = "circulo" | "seta" | null;

export function FolhaDescritivo({
  f,
  mudar,
}: {
  f: FichaTecnica;
  mudar: <K extends keyof FichaTecnica>(campo: K, valor: FichaTecnica[K]) => void;
}) {
  // Id proprio: dois desenhos na mesma pagina com o mesmo id de marker
  // fariam um deles perder a ponta da seta.
  const idPonta = `ponta-chamada-${useId().replace(/:/g, "")}`;
  const [ferramenta, setFerramenta] = useState<Ferramenta>(null);
  const [selecionada, setSelecionada] = useState<number | null>(null);

  const trocar = (numero: number, mudanca: Partial<ParteMolde>) =>
    mudar(
      "partesMolde",
      f.partesMolde.map((p) => (p.numero === numero ? { ...p, ...mudanca } : p)),
    );

  // O numero novo continua de onde o desenho parou, em vez de ser o tamanho da
  // lista: tirar a parte 7 nao pode fazer a proxima nascer 7 de novo e passar
  // a apontar para o recorte errado.
  const proximoNumero = () => Math.max(0, ...f.partesMolde.map((p) => p.numero)) + 1;

  const adicionar = (circulo: ParteMolde["circulo"] = null) => {
    const numero = proximoNumero();
    mudar("partesMolde", [...f.partesMolde, { numero, nome: "", circulo, seta: null }]);
    setSelecionada(numero);
    return numero;
  };

  const remover = (numero: number) => {
    mudar(
      "partesMolde",
      f.partesMolde.filter((p) => p.numero !== numero),
    );
    if (selecionada === numero) setSelecionada(null);
  };

  // Um clique no desenho faz uma coisa de cada vez, conforme a ferramenta
  // armada. Sem ferramenta o clique nao faz nada: anotar por engano ao tentar
  // olhar a imagem de perto seria pior que precisar de dois cliques.
  const clicar = (ponto: { x: number; y: number }) => {
    if (ferramenta === "circulo") {
      adicionar(ponto);
      setFerramenta(null);
      return;
    }
    if (ferramenta === "seta" && selecionada !== null) {
      trocar(selecionada, { seta: ponto });
      setFerramenta(null);
    }
  };

  const daSelecionada = f.partesMolde.find((p) => p.numero === selecionada) ?? null;
  const comCirculo = f.partesMolde.filter((p) => p.circulo !== null);

  const chamadas = (
    <g>
      <defs>
        <marker
          id={idPonta}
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
        const marcada = parte.numero === selecionada;
        return (
          <g key={parte.numero}>
            {/* A seta primeiro: o circulo entra por cima e cobre a ponta de
                tras dela, que e como a chamada sai do CAD. */}
            {parte.seta === null ? null : (
              <line
                x1={`${c.x}%`}
                y1={`${c.y}%`}
                x2={`${parte.seta.x}%`}
                y2={`${parte.seta.y}%`}
                stroke={TINTA}
                strokeWidth="0.55%"
                markerEnd={`url(#${idPonta})`}
              />
            )}
            {/* svg aninhado com viewBox proprio: dentro dele tudo e medida
                fixa, e o conjunto inteiro escala com a caixa. */}
            <svg
              x={`${c.x - LADO / 2}%`}
              y={`${c.y - (LADO * PROPORCAO) / 2}%`}
              width={`${LADO}%`}
              height={`${LADO * PROPORCAO}%`}
              viewBox="0 0 100 100"
              overflow="visible"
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

  return (
    <>
      <CabecalhoFolha
        marca={f.marca}
        aba="Descritivo do Molde"
        descricao={f.descricao}
        referencia={f.referencia}
        identificaNoPapel
      />

      {/* Mesma divisao da planilha: a legenda estreita a esquerda e o desenho
          ocupando o resto da folha. */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(16rem,22rem)_1fr] print:grid-cols-[18rem_1fr] gap-gutter-md print:gap-px items-start print:items-stretch print:flex-1 print:min-h-0">
        <section className="flex flex-col border border-outline-variant">
          <Faixa>Partes</Faixa>
          {f.partesMolde.length === 0 ? (
            <p className="border-t border-outline-variant px-gutter-sm py-gutter-md font-body text-body-md text-on-surface-variant">
              Nenhuma parte listada. Cada linha vira uma chamada numerada no desenho.
            </p>
          ) : (
            <ol className={cn("grid grid-cols-1", GRADE_FIO, "border-t border-outline-variant")}>
              {f.partesMolde.map((parte) => (
                <li
                  key={parte.numero}
                  // Clicar na linha acende a chamada dela no desenho, e vice-
                  // versa: com vinte e cinco numeros, achar qual e qual no olho
                  // e o trabalho todo.
                  onFocusCapture={() => setSelecionada(parte.numero)}
                  className={cn(
                    "relative bg-surface-container-lowest",
                    parte.numero === selecionada && "ring-2 ring-inset ring-primary",
                  )}
                >
                  <CampoTexto
                    rotulo={String(parte.numero)}
                    rotuloEstreito
                    valor={parte.nome}
                    placeholder="BUSTO CENTRAL 4X"
                    aoMudar={(v) => trocar(parte.numero, { nome: v })}
                  />
                  <Button
                    variant="icon"
                    size="icon"
                    className="nao-imprime absolute right-1 top-1/2 -translate-y-1/2 w-8 h-8"
                    onClick={() => remover(parte.numero)}
                    aria-label={`Remover a parte ${parte.numero}${parte.nome === "" ? "" : `, ${parte.nome}`}`}
                  >
                    <X className="size-[16px]" aria-hidden />
                  </Button>
                </li>
              ))}
            </ol>
          )}
          <div className="nao-imprime border-t border-outline-variant bg-surface-container-low px-gutter-sm py-gutter-sm">
            <Button variant="secondary" size="sm" onClick={() => adicionar()}>
              <Plus className="size-[18px]" aria-hidden />
              Parte
            </Button>
          </div>
        </section>

        <section className="flex flex-col border border-outline-variant">
          <Faixa>Desenho do molde</Faixa>
          <div className="flex-1 border-t border-outline-variant print:grid print:min-h-0">
            {/* Sem aoMudarMarcacoes: o quadrado e a seta livres do croqui nao
                servem aqui. O que esta folha anota sao as chamadas, que sao as
                proprias partes — o envio da imagem e o mesmo. */}
            <Croqui
              croqui={f.molde}
              rotulo="desenho do molde"
              aoTrocarImagem={(c) => mudar("molde", c)}
              chamadas={chamadas}
              aoClicarNaImagem={ferramenta === null ? undefined : clicar}
            />
          </div>
          <div className="nao-imprime flex flex-wrap items-center gap-gutter-sm border-t border-outline-variant bg-surface-container-low px-gutter-sm py-gutter-sm">
            <Button
              variant={ferramenta === "circulo" ? "primary" : "secondary"}
              size="sm"
              aria-pressed={ferramenta === "circulo"}
              disabled={f.molde === null}
              onClick={() => setFerramenta(ferramenta === "circulo" ? null : "circulo")}
            >
              <CirclePlus className="size-[18px]" aria-hidden />
              Adicionar descrição
            </Button>
            <Button
              variant={ferramenta === "seta" ? "primary" : "secondary"}
              size="sm"
              aria-pressed={ferramenta === "seta"}
              disabled={f.molde === null || daSelecionada?.circulo == null}
              onClick={() => setFerramenta(ferramenta === "seta" ? null : "seta")}
            >
              <ArrowUpRight className="size-[18px]" aria-hidden />
              Seta
            </Button>
            {daSelecionada?.seta == null ? null : (
              <Button variant="secondary" size="sm" onClick={() => trocar(daSelecionada.numero, { seta: null })}>
                Remover seta {daSelecionada.numero}
              </Button>
            )}
            <p role="status" className="font-body text-label-sm text-on-surface-variant">
              {f.molde === null
                ? "Anexe o desenho para numerar as partes sobre ele."
                : ferramenta === "circulo"
                  ? "Clique sobre a peça para criar a chamada. O número sai sozinho e o texto vai na lista ao lado."
                  : ferramenta === "seta"
                    ? `Clique onde a seta da chamada ${selecionada} deve apontar.`
                    : daSelecionada === null
                      ? "Escolha uma parte na lista para ligar uma seta a ela."
                      : `Parte ${daSelecionada.numero} selecionada.`}
            </p>
          </div>
        </section>
      </div>
    </>
  );
}
