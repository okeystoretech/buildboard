"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Tag as TagIcone, Trash2 } from "lucide-react";
import { useSessao } from "@/components/shell/contexto-sessao";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { apagarTag, criarTag, renomearTag } from "@/lib/acoes-ordens";
import { CORES_ETAPA, corDaEtapa, type TagNaTela } from "@/lib/ordens";
import { cn } from "@/lib/utils";

// Mesma forma das colunas: pilula com o ponto da cor, em grade que quebra a
// linha. Duas listas da mesma natureza desenhadas de jeitos diferentes na
// mesma tela pareceriam duas coisas diferentes.
const PILULA = "flex items-center gap-2 rounded-full px-3 py-1.5 font-body text-label-sm";
const ANEL = "ring-offset-surface-container-lowest focus-visible:ring-2 focus-visible:ring-on-surface focus-visible:ring-offset-2";
const ESCOLHIDA = "ring-2 ring-primary ring-offset-2";

/**
 * As tags do quadro: criar e apagar.
 *
 * Quem aplica a etiqueta num lote e o card aberto; aqui so existe a lista.
 * Apagar e exclusao e nao edicao: a tag esta colada em lotes que nao sao de
 * quem apaga, e some de todos eles de uma vez.
 *
 * Renomear nao e apagar e criar de novo: a OP guarda o id da tag, nunca o
 * nome, entao arrumar o rotulo nao descola etiqueta de lote nenhum. E por
 * isso que renomear e edicao, enquanto apagar e exclusao.
 */
export function BotaoTags({ tags }: { tags: readonly TagNaTela[] }) {
  const router = useRouter();
  const { podeExcluir } = useSessao();
  const dialogo = useRef<HTMLDialogElement>(null);
  const [aberto, setAberto] = useState(false);
  const [erros, setErros] = useState<string[]>([]);
  const [ocupado, setOcupado] = useState(false);

  // Qual pilula esta aberta, e o que a tela oferece fazer com ela.
  const [escolhida, setEscolhida] = useState<string | null>(null);
  const [nova, setNova] = useState("");
  // O nome em edicao da pilula aberta. Nasce com o nome que esta la, para
  // quem so quer arrumar um acento nao ter de digitar tudo de novo.
  const [renome, setRenome] = useState("");
  const [cor, setCor] = useState<string>(CORES_ETAPA[0].id);

  // Mesmo <dialog> nativo do resto do sistema: Esc, prisao de foco e inert do
  // fundo vem do navegador.
  useEffect(() => {
    const el = dialogo.current;
    if (!el) return;
    if (aberto && !el.open) el.showModal();
    if (!aberto && el.open) el.close();
  }, [aberto]);

  const abrir = () => {
    setEscolhida(null);
    setErros([]);
    setNova("");
    setCor(CORES_ETAPA[0].id);
    setAberto(true);
  };

  const executar = async (acao: () => Promise<{ ok: boolean; erros?: string[] }>, depois?: () => void) => {
    setOcupado(true);
    const r = await acao();
    setOcupado(false);
    if (!r.ok) {
      setErros(r.erros ?? ["Não foi possível salvar."]);
      return;
    }
    setErros([]);
    setEscolhida(null);
    depois?.();
    router.refresh();
  };

  const emFoco = tags.find((t) => t.id === escolhida) ?? null;

  return (
    <>
      <Button variant="secondary" onClick={abrir}>
        <TagIcone className="size-[18px]" aria-hidden />
        Tags
      </Button>

      <dialog
        ref={dialogo}
        onClose={() => setAberto(false)}
        aria-label="Tags do quadro"
        className="m-auto w-full max-w-md flex-col gap-gutter-md rounded-lg bg-surface-container-lowest p-gutter-lg text-on-surface backdrop:bg-inverse-surface/40 open:flex"
      >
        <div className="flex flex-col gap-gutter-xs">
          <h2 className="font-headline text-title-md">Tags do quadro</h2>
          <p className="font-body text-body-sm text-on-surface-variant">
            O rótulo livre que se cola no lote — &ldquo;urgente&rdquo;, &ldquo;refazer&rdquo;. Quem aplica num lote é o
            próprio card. A dificuldade é outra coisa: escala fechada, uma por lote.
          </p>
        </div>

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

        {tags.length === 0 ? (
          <p className="font-body text-body-sm text-on-surface-variant">Nenhuma tag ainda.</p>
        ) : (
          <div className="flex flex-wrap gap-gutter-xs">
            {tags.map((tag) => (
              <button
                key={tag.id}
                type="button"
                aria-expanded={escolhida === tag.id}
                onClick={() => {
                  setErros([]);
                  setRenome(tag.nome);
                  setEscolhida((atual) => (atual === tag.id ? null : tag.id));
                }}
                className={cn(PILULA, ANEL, corDaEtapa(tag.cor).pilula, escolhida === tag.id && ESCOLHIDA)}
              >
                <span aria-hidden className={cn("size-2 rounded-full", corDaEtapa(tag.cor).ponto)} />
                {tag.nome}
              </button>
            ))}
          </div>
        )}

        {emFoco === null ? null : (
          <div className="flex flex-col gap-gutter-sm rounded-sm bg-surface-container-low p-gutter-sm">
            <div className="flex items-end gap-gutter-xs">
              <Field label={`Nome de "${emFoco.nome}"`} className="flex-1">
                {(props) => (
                  <Input
                    {...props}
                    value={renome}
                    maxLength={24}
                    autoFocus
                    onChange={(e) => setRenome(e.target.value)}
                  />
                )}
              </Field>
              <Button
                disabled={ocupado || renome.trim() === "" || renome === emFoco.nome}
                onClick={() => void executar(() => renomearTag(emFoco.id, renome))}
              >
                Salvar
              </Button>
            </div>
            <p className="font-body text-body-sm text-on-surface-variant">
              Renomear não descola a etiqueta de ninguém: os lotes guardam a tag, não o nome dela.
            </p>

            <p className="border-t border-outline-variant pt-gutter-sm font-body text-body-sm text-on-surface-variant">
              Apagar <strong className="text-on-surface">{emFoco.nome}</strong> tira a etiqueta de todos os lotes que a
              têm. Os lotes ficam; cada um deixa a linha no seu histórico.
            </p>
            {podeExcluir ? (
              <Button
                variant="secondary"
                className="mr-auto text-error hover:bg-error-container hover:text-on-error-container"
                aria-label={`Excluir ${emFoco.nome}`}
                disabled={ocupado}
                onClick={() => void executar(() => apagarTag(emFoco.id))}
              >
                <Trash2 className="size-[16px]" aria-hidden />
                Excluir tag
              </Button>
            ) : (
              <p className="font-body text-body-sm text-on-surface-variant">
                Apagar tag é exclusão, e o seu perfil não exclui.
              </p>
            )}
          </div>
        )}

        <div className="flex flex-col gap-gutter-sm border-t border-outline-variant pt-gutter-md">
          <h3 className="font-headline text-title-sm">Nova tag</h3>
          <div className="flex items-end gap-gutter-sm">
            <Field label="Nome" className="flex-1">
              {(props) => (
                <Input
                  {...props}
                  value={nova}
                  maxLength={24}
                  placeholder="Ex.: urgente"
                  onChange={(e) => setNova(e.target.value)}
                />
              )}
            </Field>
            <Button
              disabled={ocupado || nova.trim() === ""}
              onClick={() =>
                void executar(
                  () => criarTag({ nome: nova, cor }),
                  () => {
                    setNova("");
                    setCor(CORES_ETAPA[0].id);
                  },
                )
              }
            >
              Criar tag
            </Button>
          </div>

          <fieldset className="flex flex-col gap-gutter-xs">
            <legend className="font-body text-label-lg text-on-surface-variant">Cor</legend>
            {/* A mesma paleta das colunas: cada tom ja tem par claro/noturno e
                ja passou em AA no portao de contraste. */}
            <div className="flex flex-wrap gap-gutter-xs">
              {CORES_ETAPA.map((c) => (
                <label
                  key={c.id}
                  className={cn(
                    PILULA,
                    "cursor-pointer",
                    c.pilula,
                    "ring-offset-surface-container-lowest focus-within:ring-2 focus-within:ring-on-surface focus-within:ring-offset-2",
                    cor === c.id && ESCOLHIDA,
                  )}
                >
                  <input
                    type="radio"
                    name="cor-da-tag"
                    value={c.id}
                    checked={cor === c.id}
                    onChange={() => setCor(c.id)}
                    className="sr-only"
                  />
                  <span aria-hidden className={cn("size-2 rounded-full", c.ponto)} />
                  {c.nome}
                </label>
              ))}
            </div>
          </fieldset>
        </div>

        <Button variant="secondary" onClick={() => setAberto(false)}>
          Fechar
        </Button>
      </dialog>
    </>
  );
}
