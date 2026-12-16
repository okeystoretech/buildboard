"use client";

import { CORES_ETAPA } from "@/lib/ordens";
import { cn } from "@/lib/utils";

/**
 * A paleta fechada, a mesma para a coluna e para a tag.
 *
 * So a bolinha: o nome escrito ao lado nao dizia nada que o olho nao visse, e
 * dez pilulas com texto tomavam a largura do dialogo inteiro. O nome fica no
 * sr-only e no title — quem usa leitor de tela nao ve a cor, e cor sozinha
 * nunca e rotulo.
 *
 * `nome` vem de fora porque duas paletas aparecem juntas na tela de colunas:
 * com um `name` so, os radios virariam um grupo unico e escolher numa
 * desmarcaria a outra.
 */
export function Paleta({
  nome,
  valor,
  aoEscolher,
}: {
  nome: string;
  valor: string;
  aoEscolher: (id: string) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-gutter-xs">
      <legend className="font-body text-label-lg text-on-surface-variant">Cor</legend>
      {/* Paleta fechada e nao seletor de cor: cada uma ja tem par
          claro/noturno e ja passou em AA no portao de contraste. */}
      <div className="flex flex-wrap gap-gutter-sm">
        {CORES_ETAPA.map((c) => (
          <label
            key={c.id}
            title={c.nome}
            className={cn(
              // 32px: a bolinha e o alvo do clique, e alvo menor que 24px
              // reprova no tamanho minimo da WCAG.
              "size-8 cursor-pointer rounded-full",
              c.ponto,
              // O radio e sr-only, entao o anel do teclado tem de vir para a
              // etiqueta, ou quem navega por Tab nao sabe onde esta.
              // focus-within e nao focus-visible: o foco cai no input
              // escondido, nao na etiqueta.
              "ring-offset-surface-container-lowest focus-within:ring-2 focus-within:ring-on-surface focus-within:ring-offset-2",
              // A escolhida se marca por anel, nao por tom: duas bolinhas
              // distinguidas so pela cor nao se distinguem de todo.
              valor === c.id && "ring-2 ring-primary ring-offset-2",
            )}
          >
            <input
              type="radio"
              name={nome}
              value={c.id}
              checked={valor === c.id}
              onChange={() => aoEscolher(c.id)}
              className="sr-only"
            />
            <span className="sr-only">{c.nome}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
