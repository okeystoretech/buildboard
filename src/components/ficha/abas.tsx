"use client";

import type { KeyboardEvent } from "react";
import { type AbaFicha, type Completude } from "@/lib/ficha";
import { cn } from "@/lib/utils";

// O ponto diz a situacao, e desde 29/12/2026 a pilula tambem (pedido da casa).
// Vazia fica oca e sem cor de proposito: numa ficha nova todas estariam
// vazias, e aviso em toda aba nao avisa nada.
// Verde e `concluido` e amarelo e o dourado `tertiary`, os tokens que o sistema
// ja tem (`atrasado` virou vermelho no redesign de 22/12/2026 e e do prazo);
// vermelho ficou de fora porque em Build.Board vermelho ja quer dizer
// "preenchido" — e a cor dos valores escritos, que sai assim no papel.
const PONTO: Record<Completude, string> = {
  vazia: "border border-outline-variant",
  parcial: "bg-tertiary",
  completa: "bg-concluido",
};

// A mesma situacao na pilula, no tom claro do par: o ponto continua sendo o
// mais forte, e o texto passa em AA nos dois temas (portao contraste).
const PILULA: Record<Completude, string> = {
  vazia: "text-on-surface-variant border-outline-variant",
  parcial: "bg-tertiary-container text-on-tertiary-container border-tertiary",
  completa: "bg-concluido-container text-on-concluido-container border-concluido/60",
};

// A cor nao pode ser o unico sinal: o estado vai junto no nome acessivel.
const ESTADO: Record<Completude, string> = {
  vazia: "sem preenchimento",
  parcial: "preenchimento incompleto",
  completa: "preenchimento concluído",
};

export function AbasFicha({
  ativa,
  aoTrocar,
  completudes,
  abas,
}: {
  ativa: AbaFicha;
  aoTrocar: (aba: AbaFicha) => void;
  completudes: Record<AbaFicha, Completude>;
  // So as abas que esta pessoa alcanca. A lista vem de fora porque quem sabe
  // disso e a sessao, no servidor — a tela so desenha o que recebeu.
  abas: readonly { readonly id: AbaFicha; readonly nome: string }[];
}) {
  // Setas andam entre as abas e o foco segue a selecao: e o que um tablist
  // promete ao leitor de tela, e sem isso o Tab so alcanca a aba ativa.
  const teclado = (e: KeyboardEvent<HTMLDivElement>) => {
    const passo = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (passo === 0) return;
    e.preventDefault();
    const atual = abas.findIndex((a) => a.id === ativa);
    const proxima = abas[(atual + passo + abas.length) % abas.length];
    aoTrocar(proxima.id);
    document.getElementById(`aba-${proxima.id}`)?.focus();
  };

  return (
    <div
      role="tablist"
      aria-label="Abas da ficha"
      onKeyDown={teclado}
      // No celular as abas correm de lado numa linha so: empilhadas tomavam seis
      // linhas antes do primeiro campo. O -m/p abre espaco para o contorno do foco.
      className="nao-imprime flex flex-wrap gap-1.5 max-sm:-mx-gutter-md max-sm:flex-nowrap max-sm:overflow-x-auto max-sm:[scrollbar-width:none] max-sm:px-gutter-md max-sm:py-1"
    >
      {abas.map((aba) => {
        const completude = completudes[aba.id];
        const selecionada = aba.id === ativa;
        return (
          <button
            key={aba.id}
            id={`aba-${aba.id}`}
            type="button"
            role="tab"
            aria-selected={selecionada}
            aria-controls={`painel-${aba.id}`}
            // Uma parada de Tab para o grupo inteiro, nao uma por aba: dentro
            // dele quem anda sao as setas.
            tabIndex={selecionada ? 0 : -1}
            onClick={() => aoTrocar(aba.id)}
            className={cn(
              "flex shrink-0 items-center gap-1.5 whitespace-nowrap px-3 py-1.5 min-h-9 [@media(pointer:coarse)]:min-h-touch",
              "font-body text-label-lg border rounded-full transition-colors duration-state-change ease-state-change",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
              PILULA[completude],
              completude === "vazia" && (selecionada ? "bg-secondary-container text-on-secondary-container" : "bg-surface-container-lowest hover:bg-surface-container-low hover:text-on-surface"),
              // O fundo agora e da situacao: a aba aberta se le pelo contorno
              // dobrado e pelo peso da letra.
              selecionada ? "border-primary ring-1 ring-primary font-semibold" : "hover:border-outline",
            )}
          >
            <span
              aria-hidden
              className={cn(
                "size-2 rounded-full shrink-0",
                PONTO[completude],
                selecionada && completude === "vazia" && "border-outline",
                selecionada && completude !== "vazia" && "ring-1 ring-on-secondary-container/25",
              )}
            />
            {aba.nome}
            <span className="sr-only"> — {ESTADO[completude]}</span>
          </button>
        );
      })}
    </div>
  );
}
