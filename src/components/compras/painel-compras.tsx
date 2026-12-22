"use client";

import { useState, type KeyboardEvent } from "react";
import { ListaCompras } from "@/components/compras/lista-compras";
import { ListaFornecedores } from "@/components/compras/lista-fornecedores";
import { BadgeNumeric } from "@/components/ui/badge";
import { pedidoRecebido, type CompraNaTela, type FornecedorNaTela } from "@/lib/compras";
import { cn } from "@/lib/utils";

const ABAS = [
  { id: "pedidos", nome: "Pedidos" },
  { id: "historico", nome: "Histórico" },
  { id: "fornecedores", nome: "Fornecedores" },
] as const;

type Aba = (typeof ABAS)[number]["id"];

/**
 * As duas abas do Registro de Compras.
 *
 * Mesma ferramenta e mesma porta: de quem a casa compra so se cadastra onde
 * se registra o que foi comprado. As duas listas descem juntas do servidor —
 * sao pequenas, e trocar de aba sem ida ao banco e o que faz a aba parecer
 * aba, e nao outra pagina.
 */
export function PainelCompras({
  compras,
  fornecedores,
  proximoNumero,
}: {
  compras: readonly CompraNaTela[];
  fornecedores: readonly FornecedorNaTela[];
  proximoNumero: number;
}) {
  const [ativa, setAtiva] = useState<Aba>("pedidos");

  // Pedido que chegou inteiro sai da lista de andamento e passa a viver no
  // Historico. A conta vem de `pedidoRecebido`, a mesma que o Controle de
  // Entrada e Avarias usa para pintar "Recebido": duas contas iguais em dois
  // lugares acabariam tirando o pedido de uma lista sem o por na outra.
  const recebidos = compras.filter(pedidoRecebido);
  const andamento = compras.filter((c) => !pedidoRecebido(c));
  const quantas = { pedidos: andamento.length, historico: recebidos.length, fornecedores: fornecedores.length };

  // Setas andam entre as abas e o foco segue a selecao, como nas abas da
  // ficha: e o que um tablist promete ao leitor de tela.
  const teclado = (e: KeyboardEvent<HTMLDivElement>) => {
    const passo = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (passo === 0) return;
    e.preventDefault();
    const atual = ABAS.findIndex((a) => a.id === ativa);
    const proxima = ABAS[(atual + passo + ABAS.length) % ABAS.length];
    setAtiva(proxima.id);
    document.getElementById(`aba-compras-${proxima.id}`)?.focus();
  };

  return (
    <>
      <div
        role="tablist"
        aria-label="Abas do registro de compras"
        onKeyDown={teclado}
        className="flex flex-wrap gap-1 border-b border-outline-variant"
      >
        {ABAS.map((aba) => {
          const selecionada = aba.id === ativa;
          return (
            <button
              key={aba.id}
              id={`aba-compras-${aba.id}`}
              type="button"
              role="tab"
              aria-selected={selecionada}
              aria-controls={`painel-compras-${aba.id}`}
              // Uma parada de Tab para o grupo inteiro: dentro dele quem anda
              // sao as setas.
              tabIndex={selecionada ? 0 : -1}
              onClick={() => setAtiva(aba.id)}
              className={cn(
                "flex items-center gap-gutter-sm px-gutter-md py-2 -mb-px min-h-touch",
                "font-body text-label-lg border-b-2 rounded-t-md transition-colors duration-state-change ease-state-change",
                selecionada
                  ? "border-primary text-on-surface bg-surface-container-lowest"
                  : "border-transparent text-on-surface-variant hover:bg-surface-container-low",
              )}
            >
              {aba.nome}
              <BadgeNumeric valor={quantas[aba.id]} ativo={selecionada} />
            </button>
          );
        })}
      </div>

      <div
        id="painel-compras-pedidos"
        role="tabpanel"
        aria-labelledby="aba-compras-pedidos"
        hidden={ativa !== "pedidos"}
        // A classe decide junto com o atributo: `flex` do Tailwind ganha do
        // display:none que o navegador da ao [hidden], e so com o atributo as
        // duas abas apareciam uma embaixo da outra.
        className={cn("flex-col gap-gutter-md", ativa === "pedidos" ? "flex" : "hidden")}
      >
        <ListaCompras compras={andamento} fornecedores={fornecedores} proximoNumero={proximoNumero} />
      </div>

      <div
        id="painel-compras-historico"
        role="tabpanel"
        aria-labelledby="aba-compras-historico"
        hidden={ativa !== "historico"}
        className={cn("flex-col gap-gutter-md", ativa === "historico" ? "flex" : "hidden")}
      >
        {/* Mesma lista, mesma tabela, mesma busca: o historico e a lista de
            pedidos olhada mais tarde, nao outra tela. So nao nasce pedido
            aqui — pedido novo nasce em andamento. */}
        <ListaCompras compras={recebidos} fornecedores={fornecedores} proximoNumero={proximoNumero} historico />
      </div>

      <div
        id="painel-compras-fornecedores"
        role="tabpanel"
        aria-labelledby="aba-compras-fornecedores"
        hidden={ativa !== "fornecedores"}
        // A classe decide junto com o atributo: `flex` do Tailwind ganha do
        // display:none que o navegador da ao [hidden], e so com o atributo as
        // duas abas apareciam uma embaixo da outra.
        className={cn("flex-col gap-gutter-md", ativa === "fornecedores" ? "flex" : "hidden")}
      >
        <ListaFornecedores fornecedores={fornecedores} />
      </div>
    </>
  );
}
