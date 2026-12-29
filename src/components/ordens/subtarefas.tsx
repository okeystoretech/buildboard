"use client";

import { useEffect, useId, useState, type FormEvent } from "react";
import { Check, Plus, Trash2 } from "lucide-react";
import { useSenhaDeAdmin } from "@/components/shell/contexto-senha-admin";
import { useSessao } from "@/components/shell/contexto-sessao";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { criarSubtarefa, lerSubtarefas, mudarSubtarefa, tirarSubtarefa } from "@/lib/acoes-ordens";
import { MAXIMO_SUBTAREFAS, MAXIMO_TEXTO_SUBTAREFA, type SubtarefaNaTela } from "@/lib/ordens";
import { cn } from "@/lib/utils";

/**
 * Os passos do lote: escreve, marca como feito, corrige no lugar.
 *
 * Estado proprio, como Recados e Anexos: cada mudanca grava sozinha, sem passar
 * pelo Salvar do rodape. Excluir pede a senha de administrador, como toda
 * exclusao do sistema; corrigir o texto nao, e e por isso que ele se edita.
 */
export function Subtarefas({ numero }: { numero: string }) {
  const pedirSenha = useSenhaDeAdmin();
  const { podeExcluir } = useSessao();
  const [lista, setLista] = useState<readonly SubtarefaNaTela[] | null>(null);
  const [nova, setNova] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");
  const campo = useId();

  useEffect(() => {
    let vivo = true;
    void lerSubtarefas(numero).then((s) => {
      if (vivo) setLista(s);
    });
    return () => {
      vivo = false;
    };
  }, [numero]);

  // Uma porta so: grava, mostra a recusa e rele a lista. A releitura vem mesmo
  // na recusa — e ela que devolve o texto que o servidor nao aceitou.
  const executar = async (acao: () => Promise<{ ok: boolean; erros?: string[] } | null>) => {
    setOcupado(true);
    const r = await acao();
    setErro(r === null || r.ok ? "" : (r.erros ?? ["Não foi possível salvar."]).join(" "));
    setLista(await lerSubtarefas(numero));
    setOcupado(false);
    return r?.ok === true;
  };

  const criar = async (e: FormEvent) => {
    e.preventDefault();
    // O foco fica no campo: quem lista passos escreve varios seguidos.
    if (nova.trim() !== "" && !ocupado && (await executar(() => criarSubtarefa(numero, nova)))) setNova("");
  };

  const feitas = lista?.filter((s) => s.feita).length ?? 0;

  return (
    <div className="flex max-w-3xl flex-col gap-gutter-md">
      {lista === null ? (
        <p className="font-body text-body-sm text-on-surface-variant">Carregando as subtarefas…</p>
      ) : lista.length === 0 ? (
        <p className="font-body text-body-sm text-on-surface-variant">
          Nenhuma subtarefa neste lote. Escreva abaixo o que falta fazer, um passo por linha.
        </p>
      ) : (
        <>
          <p aria-live="polite" className="font-body text-label-lg text-on-surface-variant tabular-nums">
            {feitas} de {lista.length} {lista.length === 1 ? "feita" : "feitas"}
          </p>
          <ul className="flex flex-col">
            {lista.map((s) => (
              <li key={s.id} className="flex items-center gap-gutter-sm border-b border-outline-variant py-1">
                <label className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary [@media(pointer:coarse)]:size-11">
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={s.feita}
                    aria-label={`${s.texto}: feita`}
                    onChange={() => {
                      // Marca na hora: a caixa parada ate o servidor responder parece clique perdido.
                      setLista((l) => l?.map((x) => (x.id === s.id ? { ...x, feita: !s.feita } : x)) ?? null);
                      void executar(() => mudarSubtarefa(s.id, { feita: !s.feita }));
                    }}
                  />
                  <span
                    aria-hidden
                    className={cn(
                      "flex size-5 items-center justify-center rounded-sm border",
                      s.feita ? "border-concluido bg-concluido text-on-concluido" : "border-outline bg-surface-container-lowest",
                    )}
                  >
                    {s.feita ? <Check className="size-4" /> : null}
                  </span>
                </label>
                <input
                  // A chave leva o texto gravado: corrigido por outra pessoa, o campo o acompanha.
                  key={s.texto}
                  type="text"
                  defaultValue={s.texto}
                  maxLength={MAXIMO_TEXTO_SUBTAREFA}
                  aria-label="Texto da subtarefa"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") e.currentTarget.blur();
                  }}
                  onBlur={(e) => {
                    const texto = e.target.value;
                    // Em branco nao e correcao: o campo volta ao que estava.
                    if (texto.trim() === "") e.target.value = s.texto;
                    else if (texto.trim() !== s.texto) void executar(() => mudarSubtarefa(s.id, { texto }));
                  }}
                  className={cn(
                    "min-h-8 min-w-0 flex-1 rounded-sm bg-transparent px-gutter-xs font-body text-body-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary [@media(pointer:coarse)]:min-h-touch",
                    s.feita ? "text-on-surface-variant line-through" : "text-on-surface",
                  )}
                />
                {podeExcluir ? (
                  <Button
                    variant="danger"
                    size="pagina"
                    className="!border-transparent !bg-transparent !text-on-surface-variant hover:!text-error"
                    aria-label={`Excluir a subtarefa ${s.texto}`}
                    title="Excluir"
                    disabled={ocupado}
                    onClick={() =>
                      void executar(() =>
                        pedirSenha({
                          descricao: `A subtarefa "${s.texto}" sai deste lote para todo mundo.`,
                          executar: (senha) => tirarSubtarefa(s.id, senha),
                        }),
                      )
                    }
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        </>
      )}

      {erro === "" ? null : (
        <p role="alert" className="font-body text-body-sm text-error">
          {erro}
        </p>
      )}

      <form onSubmit={(e) => void criar(e)} className="flex flex-col gap-gutter-xs">
        <label htmlFor={campo} className="font-body text-label-lg text-on-surface-variant">
          Nova subtarefa
        </label>
        <div className="flex gap-gutter-sm">
          <Input
            id={campo}
            value={nova}
            maxLength={MAXIMO_TEXTO_SUBTAREFA}
            onChange={(e) => setNova(e.target.value)}
            placeholder="Ex.: conferir os aviamentos antes do corte"
            className="min-w-0 flex-1"
          />
          <Button
            type="submit"
            variant="secondary"
            className="shrink-0"
            disabled={nova.trim() === "" || ocupado || lista === null || lista.length >= MAXIMO_SUBTAREFAS}
          >
            <Plus className="size-4" aria-hidden />
            Adicionar
          </Button>
        </div>
      </form>
    </div>
  );
}
