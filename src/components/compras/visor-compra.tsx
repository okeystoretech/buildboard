"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  CAMPOS_DA_COR,
  CAMPOS_DA_NEGOCIACAO,
  CAMPOS_DO_ARTIGO,
  campoEhLargo,
  chegadaDoPedido,
  formatarNumeroCompra,
  formatarQuantidadeDoPedido,
  quantidadeTotal,
  rotuloDoCampo,
  totalDoPedido,
  type CompraNaTela,
} from "@/lib/compras";
import { formatarReais } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * Um dado do pedido: rotulo em cima, valor embaixo. So leitura.
 *
 * Cada um no seu contorno, e nao solto na grade: sem a moldura, "Valor por m"
 * e o numero da linha de baixo se liam como se fossem do mesmo campo, e o
 * olho tinha de adivinhar onde um dado acaba e o outro comeca.
 */
function Dado({ rotulo, largo, children }: { rotulo: string; largo?: boolean; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        "flex flex-col gap-gutter-xs min-w-0 rounded-sm border border-outline-variant px-gutter-sm py-gutter-xs",
        largo && "sm:col-span-2",
      )}
    >
      <dt className="font-body text-label-sm text-on-surface-variant">{rotulo}</dt>
      <dd className="font-body text-body-md text-on-surface break-words">{children}</dd>
    </div>
  );
}

function Faixa({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-gutter-sm">
      <h3 className="font-body text-label-lg text-on-surface-variant">{titulo}</h3>
      {children}
    </section>
  );
}

/**
 * O pedido inteiro numa folha so, sem nada para editar.
 *
 * O formulario mostra o pedido em tres passos porque esta preenchendo; quem so
 * quer conferir o que foi comprado nao deve atravessar passo nenhum. Por isso
 * sao dois dialogos e nao um com modo de leitura: um lapis desligado ainda
 * parece um campo, e campo desligado convida a tentar digitar.
 */
export function VisorCompra({
  compra,
  aoEditar,
  aoFechar,
  rodape,
}: {
  compra: CompraNaTela;
  /**
   * Abre a folha de edicao. Opcional: no Estoque nao se edita o pedido, so se
   * anda com ele pelo fluxo — e um botao "Editar" ali levaria o conferente da
   * doca a reescrever a negociacao do comprador. Sem ele o botao nao aparece.
   */
  aoEditar?: () => void;
  aoFechar: () => void;
  /**
   * O que entra embaixo das informacoes do pedido, dentro da mesma rolagem.
   *
   * Existe para o kanban da revisao: o Estoque mostra o pedido e, logo abaixo,
   * por onde ele esta passando. Um segundo visor so para isso repetiria os
   * tres blocos de campos e os dois sairiam do ar no dia em que um campo novo
   * entrasse num deles.
   */
  rodape?: React.ReactNode;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = dialogo.current;
    if (el && !el.open) el.showModal();
  }, []);

  const { completo } = chegadaDoPedido(compra.cores);

  return (
    <dialog
      ref={dialogo}
      onClose={aoFechar}
      aria-labelledby="visor-compra-titulo"
      className="m-auto w-[min(52rem,92vw)] max-h-[90vh] bg-surface-container-lowest text-on-surface rounded-md p-0 backdrop:bg-inverse-surface/40 open:flex flex-col"
    >
      <div className="flex items-center justify-between gap-gutter-md border-b border-outline-variant px-gutter-lg py-gutter-md">
        <div className="flex items-baseline gap-gutter-sm min-w-0">
          <h2 id="visor-compra-titulo" className="font-headline text-headline-md truncate">
            {compra.artigo}
          </h2>
          <span className="font-mono text-mono-sm text-on-surface-variant shrink-0">
            {formatarNumeroCompra(compra.numero)}
          </span>
        </div>
        <div className="flex items-center gap-gutter-sm shrink-0">
          {aoEditar === undefined ? null : (
            <Button variant="secondary" size="sm" onClick={aoEditar}>
              Editar
            </Button>
          )}
          <Button variant="icon" size="icon" onClick={() => dialogo.current?.close()} aria-label="Fechar">
            <X className="size-[18px]" aria-hidden />
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-gutter-lg py-gutter-md flex flex-col gap-gutter-lg">
        <CorpoCompra compra={compra} />

        {rodape}
      </div>

      <div className="flex items-center justify-between gap-gutter-md flex-wrap border-t border-outline-variant px-gutter-lg py-gutter-md">
        <p className="font-body text-body-md text-on-surface-variant">
          {formatarQuantidadeDoPedido(compra.tipo, quantidadeTotal(compra.cores))} ·{" "}
          <strong className="text-label-sm tabular-nums text-on-surface">{formatarReais(totalDoPedido(compra))}</strong>
          {completo ? " · pedido completo" : ""}
        </p>
        <Button variant="ghost" onClick={() => dialogo.current?.close()}>
          Fechar
        </Button>
      </div>
    </dialog>
  );
}

/**
 * Os campos do pedido: artigo, cores e negociacao.
 *
 * Fora do <dialog> porque sao duas telas que mostram o mesmo pedido — o modal
 * do Registro de Compras e a pagina de conferencia do Controle de Entrada e
 * Avarias. Repetir os tres blocos faria os dois sairem do ar no dia em que um
 * campo novo entrasse num deles.
 */
export function CorpoCompra({ compra }: { compra: CompraNaTela }) {
  // Qual amostra esta ampliada. Uma de cada vez: duas abertas na mesma lista
  // empurram o resto do pedido para fora da tela.
  const [ampliada, setAmpliada] = useState<number | null>(null);
  const { chegaram, total: quantasCores } = chegadaDoPedido(compra.cores);

  return (
    <>
      {/* Os campos vem da mesma lista que a folha usa para montar as
          perguntas: assim o visor nao fica dizendo o nome velho de um campo
          que a folha renomeou, nem sem um campo que ela passou a pedir. */}
      <Faixa titulo="Artigo">
        <dl className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm rounded-sm border border-outline-variant p-gutter-sm">
          {CAMPOS_DO_ARTIGO.filter((campo) => !("soTecido" in campo) || compra.tipo === "tecido").map((campo) => (
            <Dado key={campo.chave} rotulo={rotuloDoCampo(campo.chave, compra.tipo)}>
              {campo.ler(compra)}
            </Dado>
          ))}
        </dl>
      </Faixa>

      <Faixa titulo={`Cores · ${chegaram} de ${quantasCores} chegaram`}>
        <ul className="flex flex-col gap-gutter-sm">
          {compra.cores.map((cor, i) => (
            <li
              key={cor.posicao}
              className="flex flex-wrap items-start gap-gutter-md border border-outline-variant rounded-sm p-gutter-sm"
            >
              {cor.amostraUrl === null ? (
                <span className="grid place-items-center w-24 h-20 shrink-0 rounded-sm border border-dashed border-outline-variant font-body text-label-sm text-on-surface-variant">
                  Sem amostra
                </span>
              ) : (
                /* Botao e nao <img> solta: ampliar e uma acao, e quem navega
                   pelo teclado tem de chegar nela. */
                <button
                  type="button"
                  onClick={() => setAmpliada(ampliada === i ? null : i)}
                  aria-expanded={ampliada === i}
                  aria-label={
                    ampliada === i ? `Reduzir a amostra da cor ${i + 1}` : `Ampliar a amostra da cor ${i + 1}`
                  }
                  className={cn(
                    "relative block shrink-0 rounded-sm overflow-hidden cursor-zoom-in",
                    ampliada === i ? "w-full h-80 cursor-zoom-out" : "w-24 h-20",
                  )}
                >
                  {/* <img> e nao next/image: o cofre e uma rota propria
                      atras de sessao, e o otimizador do Next nao atravessa
                      essa porta. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={cor.amostraUrl}
                    alt={cor.amostraAlt === "" ? `Amostra da cor ${i + 1}` : cor.amostraAlt}
                    className={cn(
                      "absolute inset-0 w-full h-full",
                      ampliada === i ? "object-contain" : "object-cover",
                    )}
                  />
                </button>
              )}

              <dl className="flex-1 min-w-40 grid grid-cols-2 sm:grid-cols-4 gap-gutter-sm">
                {CAMPOS_DA_COR.map((campo) => (
                  <Dado key={campo.chave} rotulo={rotuloDoCampo(campo.chave, compra.tipo)}>
                    {campo.ler(cor, compra.tipo)}
                  </Dado>
                ))}
                {/* Fora da lista: na folha e uma caixa que se marca, aqui e
                    o estado da cor, e a cor sozinha nao seria rotulo. */}
                <Dado rotulo="Chegada">
                  <Badge
                    className={
                      cor.chegou
                        ? "bg-verde-container text-on-verde-container"
                        : "bg-ambar-container text-on-ambar-container"
                    }
                  >
                    {cor.chegou ? "Chegou" : "A caminho"}
                  </Badge>
                </Dado>
              </dl>
            </li>
          ))}
        </ul>
      </Faixa>

      <Faixa titulo="Negociação">
        <dl className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm rounded-sm border border-outline-variant p-gutter-sm">
          {CAMPOS_DA_NEGOCIACAO.map((campo) => (
            <Dado
              key={campo.chave}
              rotulo={rotuloDoCampo(campo.chave, compra.tipo)}
              largo={campoEhLargo(campo.chave)}
            >
              {campo.ler(compra)}
            </Dado>
          ))}
        </dl>
      </Faixa>
    </>
  );
}
