"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  FRETES,
  TIPOS,
  chegadaDoPedido,
  formatarNumeroCompra,
  formatarQuantidadeDoPedido,
  quantidadeTotal,
  totalDoPedido,
  type CompraNaTela,
} from "@/lib/compras";
import { formatarData, formatarReais, textoOuTraco } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Um dado do pedido: rotulo em cima, valor embaixo. So leitura. */
function Dado({ rotulo, children, className }: { rotulo: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col gap-gutter-xs min-w-0", className)}>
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
}: {
  compra: CompraNaTela;
  aoEditar: () => void;
  aoFechar: () => void;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  // Qual amostra esta ampliada. Uma de cada vez: duas abertas na mesma lista
  // empurram o resto do pedido para fora da tela.
  const [ampliada, setAmpliada] = useState<number | null>(null);

  useEffect(() => {
    const el = dialogo.current;
    if (el && !el.open) el.showModal();
  }, []);

  const { chegaram, total: quantasCores, completo } = chegadaDoPedido(compra.cores);
  const frete = FRETES.find((f) => f.id === compra.freteModo);
  const tipo = TIPOS.find((t) => t.id === compra.tipo);
  const quantidade = (n: number | null) => formatarQuantidadeDoPedido(compra.tipo, n);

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
          <Button variant="secondary" size="sm" onClick={aoEditar}>
            Editar
          </Button>
          <Button variant="icon" size="icon" onClick={() => dialogo.current?.close()} aria-label="Fechar">
            <X className="size-[18px]" aria-hidden />
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-gutter-lg py-gutter-md flex flex-col gap-gutter-lg">
        <Faixa titulo="Artigo">
          <dl className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
            <Dado rotulo="O que é">{tipo?.nome ?? compra.tipo}</Dado>
            <Dado rotulo="Fornecedor">{textoOuTraco(compra.fornecedor)}</Dado>
            <Dado rotulo="Coleção">{textoOuTraco(compra.colecao)}</Dado>
            <Dado rotulo={`Valor por ${tipo?.unidade ?? "m"}`}>{formatarReais(compra.valor)}</Dado>
            {compra.tipo !== "tecido" ? null : (
              <>
                <Dado rotulo="Composições">
                  {compra.composicoes.length === 0 ? textoOuTraco("") : compra.composicoes.join(" · ")}
                </Dado>
                <Dado rotulo="Gramaturas">
                  {compra.gramaturas.length === 0 ? textoOuTraco("") : compra.gramaturas.join(" · ")}
                </Dado>
              </>
            )}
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

                <dl className="flex-1 min-w-40 grid grid-cols-2 sm:grid-cols-4 gap-gutter-md">
                  <Dado rotulo="Cor do fornecedor">{textoOuTraco(cor.corFornecedor)}</Dado>
                  <Dado rotulo="Cor no Alpha">{textoOuTraco(cor.corAlpha)}</Dado>
                  <Dado rotulo="Quantidade">{quantidade(cor.quantidade)}</Dado>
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
          <dl className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
            <Dado rotulo="Frete">{frete === undefined ? "A negociar" : frete.nome}</Dado>
            <Dado rotulo="Valor do frete">{formatarReais(compra.freteValor)}</Dado>
            <Dado rotulo="Prazo">{textoOuTraco(compra.prazo)}</Dado>
            <Dado rotulo="Forma de pagamento">{textoOuTraco(compra.formaPagamento)}</Dado>
            <Dado rotulo="Condições de pagamento" className="sm:col-span-2">
              {textoOuTraco(compra.condicoesPagamento)}
            </Dado>
            <Dado rotulo="Data de chegada">{formatarData(compra.chegadaEm)}</Dado>
            <Dado rotulo="Nº do pedido no Alpha">{textoOuTraco(compra.pedidoAlpha)}</Dado>
            <Dado rotulo="Nota fiscal">{textoOuTraco(compra.notaFiscal)}</Dado>
          </dl>
        </Faixa>
      </div>

      <div className="flex items-center justify-between gap-gutter-md flex-wrap border-t border-outline-variant px-gutter-lg py-gutter-md">
        <p className="font-body text-body-md text-on-surface-variant">
          {quantidade(quantidadeTotal(compra.cores))} ·{" "}
          <strong className="font-mono text-mono-sm text-on-surface">{formatarReais(totalDoPedido(compra))}</strong>
          {completo ? " · pedido completo" : ""}
        </p>
        <Button variant="ghost" onClick={() => dialogo.current?.close()}>
          Fechar
        </Button>
      </div>
    </dialog>
  );
}
