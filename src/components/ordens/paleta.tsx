"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { ehHex } from "@/lib/cor-livre";
import { CORES_ETAPA, corDaEtapa } from "@/lib/ordens";
import { cn } from "@/lib/utils";

/**
 * A paleta, a mesma para a coluna e para a tag.
 *
 * So a bolinha: o nome escrito ao lado nao dizia nada que o olho nao visse, e
 * dez pilulas com texto tomavam a largura do dialogo inteiro. O nome fica no
 * sr-only e no title — quem usa leitor de tela nao ve a cor, e cor sozinha
 * nunca e rotulo.
 *
 * `nome` vem de fora porque duas paletas aparecem juntas na tela de colunas:
 * com um `name` so, os radios virariam um grupo unico e escolher numa
 * desmarcaria a outra.
 *
 * Os dez tons continuam sendo o caminho normal, e nao por capricho: cada um
 * ja esta afinado a mao nos dois temas e conferido pelo portao de contraste.
 * O "+" e a saida para a cor da marca, e so existe porque `derivarCor` refaz
 * o par de temas a partir do hex e confere 4.5:1 — nao e o hex indo cru para
 * a tela.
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
  const livre = ehHex(valor);
  const [abrindo, setAbrindo] = useState(false);
  const [texto, setTexto] = useState(livre ? valor : "#");

  // O proprio "+" mostra a cor enquanto se digita: o par derivado e sempre
  // legivel, mas qual cor saiu dali so se sabe vendo.
  const previa = abrindo && ehHex(texto) ? texto : livre ? valor : null;

  return (
    <fieldset className="flex flex-col gap-gutter-xs">
      <legend className="font-body text-label-lg text-on-surface-variant">Cor</legend>
      {/* Os tons fixos ja tem par claro/noturno e ja passaram em AA; o hex
          passa por `derivarCor`, que monta o par e confere o contraste. */}
      <div className="flex flex-wrap items-center gap-gutter-sm">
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

        {/* Botao e nao radio: ele abre um campo em vez de escolher na hora, e
            um radio que nao escolhe ao ser marcado mente para quem usa
            teclado. Quem escolhe de fato e o "Usar". */}
        <button
          type="button"
          aria-expanded={abrindo}
          title={livre ? `Cor em hex: ${valor.toUpperCase()}` : "Outra cor, em hex"}
          onClick={() => setAbrindo((a) => !a)}
          style={previa === null ? undefined : corDaEtapa(previa).style}
          className={cn(
            "flex size-8 items-center justify-center rounded-full",
            "ring-offset-surface-container-lowest focus-visible:ring-2 focus-visible:ring-on-surface focus-visible:ring-offset-2",
            // Tracejado enquanto nao ha cor: a bolinha vazia tem de parecer
            // um lugar onde se poe alguma coisa, e nao um tom cinzento a mais
            // na fileira.
            previa === null
              ? "border border-dashed border-outline text-on-surface-variant"
              : "cor-livre-ponto text-on-surface",
            livre && "ring-2 ring-primary ring-offset-2",
          )}
        >
          <Plus className="size-4" aria-hidden />
          <span className="sr-only">{livre ? `Cor em hex ${valor.toUpperCase()}, mudar` : "Outra cor, em hex"}</span>
        </button>
      </div>

      {abrindo ? (
        <div className="flex items-end gap-gutter-xs rounded-sm bg-surface-container-low p-gutter-sm">
          <Field label="Cor em hex" className="flex-1">
            {(props) => (
              <Input
                {...props}
                value={texto}
                maxLength={7}
                autoFocus
                spellCheck={false}
                placeholder="#2E7D32"
                onChange={(e) => setTexto(e.target.value)}
              />
            )}
          </Field>
          <Button
            size="sm"
            disabled={!ehHex(texto)}
            onClick={() => {
              aoEscolher(texto.toUpperCase());
              setAbrindo(false);
            }}
          >
            Usar
          </Button>
        </div>
      ) : null}
    </fieldset>
  );
}
