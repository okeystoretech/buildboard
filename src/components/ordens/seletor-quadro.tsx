"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronDown, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { criarQuadro } from "@/lib/acoes-ordens";
import type { QuadroNaTela } from "@/lib/ordens";
import { cn } from "@/lib/utils";

/**
 * Qual quadro esta na tela, e a porta para criar outro.
 *
 * Trocar de quadro e navegar (`?quadro=<id>`) e nao estado da tela, ao
 * contrario do filtro e da ordenacao: o quadro decide quais lotes o servidor
 * busca, entao a escolha tem de caber no endereco — senao recarregar a pagina
 * ou mandar o link para alguem abriria outro quadro.
 *
 * O quadro novo nasce com tres colunas (ver COLUNAS_DO_QUADRO_NOVO): quadro
 * sem coluna nao aceita OP nenhuma, e nao ha tela para consertar isso depois.
 */
export function SeletorQuadro({ quadros, atual }: { quadros: readonly QuadroNaTela[]; atual: QuadroNaTela }) {
  const router = useRouter();
  const dialogo = useRef<HTMLDialogElement>(null);
  const [aberto, setAberto] = useState(false);
  const [nome, setNome] = useState("");
  const [erros, setErros] = useState<string[]>([]);
  const [ocupado, setOcupado] = useState(false);

  // Mesmo <dialog> nativo do resto do sistema: Esc, prisao de foco e inert do
  // fundo vem do navegador.
  useEffect(() => {
    const el = dialogo.current;
    if (!el) return;
    if (aberto && !el.open) el.showModal();
    if (!aberto && el.open) el.close();
  }, [aberto]);

  const ir = (id: string) => {
    setAberto(false);
    if (id !== atual.id) router.push(`/ordens?quadro=${encodeURIComponent(id)}`);
  };

  const criar = async () => {
    setOcupado(true);
    const r = await criarQuadro(nome);
    setOcupado(false);
    if (!r.ok) {
      setErros(r.erros);
      return;
    }
    setNome("");
    setErros([]);
    setAberto(false);
    // Direto para o quadro recem-criado: criar e ficar olhando o anterior
    // faria parecer que nada aconteceu.
    router.push(`/ordens?quadro=${encodeURIComponent(r.id)}`);
    router.refresh();
  };

  return (
    <>
      <Button
        variant="secondary"
        aria-expanded={aberto}
        aria-haspopup="dialog"
        onClick={() => {
          setErros([]);
          setNome("");
          setAberto(true);
        }}
      >
        {atual.nome}
        <ChevronDown className="size-[18px]" aria-hidden />
      </Button>

      <dialog
        ref={dialogo}
        onClose={() => setAberto(false)}
        aria-label="Quadros"
        className="m-auto w-full max-w-sm flex-col gap-gutter-md rounded-lg bg-surface-container-lowest p-gutter-lg text-on-surface backdrop:bg-inverse-surface/40 open:flex"
      >
        <h2 className="font-headline text-title-md">Quadros</h2>

        {erros.length === 0 ? null : (
          <ul
            role="alert"
            className="flex flex-col gap-1 rounded-md bg-error-container px-gutter-md py-gutter-sm font-body text-body-sm text-on-error-container"
          >
            {erros.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        )}

        <ul className="flex flex-col gap-1">
          {quadros.map((q) => (
            <li key={q.id}>
              <button
                type="button"
                aria-current={q.id === atual.id ? "true" : undefined}
                onClick={() => ir(q.id)}
                className={cn(
                  "flex w-full items-center gap-gutter-xs rounded-sm px-gutter-sm py-2 text-left font-body text-body-md",
                  "ring-offset-surface-container-lowest focus-visible:ring-2 focus-visible:ring-on-surface focus-visible:ring-offset-2",
                  q.id === atual.id ? "bg-secondary-container text-on-secondary-container" : "hover:bg-surface-container",
                )}
              >
                <Check className={cn("size-[16px] shrink-0", q.id === atual.id ? "" : "invisible")} aria-hidden />
                {q.nome}
              </button>
            </li>
          ))}
        </ul>

        {/* Criar quadro e edicao, e quem decide e o servidor (exigirEdicao),
            como em "Nova coluna": a tela nao esconde o campo, ela mostra a
            recusa. */}
        <div className="flex items-end gap-gutter-sm border-t border-outline-variant pt-gutter-md">
          <Field label="Novo quadro" className="flex-1">
            {(props) => (
              <Input
                {...props}
                value={nome}
                maxLength={40}
                placeholder="Ex.: Acabamento"
                onChange={(e) => setNome(e.target.value)}
              />
            )}
          </Field>
          <Button disabled={ocupado || nome.trim() === ""} onClick={() => void criar()}>
            <Plus className="size-[18px]" aria-hidden />
            Criar
          </Button>
        </div>

        <Button variant="secondary" onClick={() => setAberto(false)}>
          Fechar
        </Button>
      </dialog>
    </>
  );
}
