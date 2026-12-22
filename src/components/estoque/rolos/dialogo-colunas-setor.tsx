"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, Pencil, Plus, Trash2, X } from "lucide-react";
import { useSenhaDeAdmin } from "@/components/shell/contexto-senha-admin";
import { useSessao } from "@/components/shell/contexto-sessao";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import {
  criarSetorEstoque,
  excluirSetorEstoque,
  moverPosicaoSetorEstoque,
  renomearSetorEstoque,
} from "@/lib/acoes-rolos";
import { CORES_ETAPA, corDaEtapa } from "@/lib/ordens";
import type { SetorEstoqueNaTela } from "@/lib/rolos";
import { cn } from "@/lib/utils";

function SeletorCorSetor({
  nome,
  valor,
  aoEscolher,
}: {
  nome: string;
  valor: string;
  aoEscolher: (cor: string) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-gutter-xs">
      <legend className="font-body text-label-lg text-on-surface-variant">Cor da coluna</legend>
      <div className="flex flex-wrap items-center gap-gutter-sm">
        {CORES_ETAPA.map((c) => (
          <label
            key={c.id}
            title={c.nome}
            className={cn(
              "size-9 cursor-pointer rounded-full sm:size-8",
              c.ponto,
              "ring-offset-surface-container-lowest focus-within:ring-2 focus-within:ring-on-surface focus-within:ring-offset-2",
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

/**
 * Dialogo completo de gerenciamento de colunas/setores do Kanban de estoque:
 * criar novo setor, editar nome e cor dos existentes, reordenar e excluir
 * (exceto o estoque principal).
 */
export function DialogoColunasSetor({
  aberto,
  setores,
  aoFechar,
}: {
  aberto: boolean;
  setores: readonly SetorEstoqueNaTela[];
  aoFechar: () => void;
}) {
  const router = useRouter();
  const { podeExcluir } = useSessao();
  const pedirSenha = useSenhaDeAdmin();
  const dialogo = useRef<HTMLDialogElement>(null);

  const [novoRotulo, setNovoRotulo] = useState("");
  const [novaCor, setNovaCor] = useState<string>(CORES_ETAPA[6].id);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [editRotulo, setEditRotulo] = useState("");
  const [editCor, setEditCor] = useState<string>(CORES_ETAPA[0].id);
  const [confirmandoExclusaoId, setConfirmandoExclusaoId] = useState<string | null>(null);

  const [erros, setErros] = useState<string[]>([]);
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    const el = dialogo.current;
    if (!el) return;
    if (aberto && !el.open) el.showModal();
    if (!aberto && el.open) el.close();
  }, [aberto]);

  const fechar = () => {
    setNovoRotulo("");
    setNovaCor(CORES_ETAPA[6].id);
    setEditandoId(null);
    setConfirmandoExclusaoId(null);
    setErros([]);
    aoFechar();
  };

  const criar = async () => {
    if (novoRotulo.trim() === "") return;
    setOcupado(true);
    setErros([]);
    const r = await criarSetorEstoque({ rotulo: novoRotulo, cor: novaCor });
    setOcupado(false);
    if (!r.ok) {
      setErros(r.erros ?? ["Não foi possível criar o setor."]);
      return;
    }
    setNovoRotulo("");
    setNovaCor(CORES_ETAPA[6].id);
    router.refresh();
  };

  const iniciarEdicao = (setor: SetorEstoqueNaTela) => {
    setConfirmandoExclusaoId(null);
    setErros([]);
    setEditandoId(setor.id);
    setEditRotulo(setor.rotulo);
    setEditCor(setor.cor);
  };

  const salvarEdicao = async () => {
    if (!editandoId || editRotulo.trim() === "") return;
    setOcupado(true);
    setErros([]);
    const r = await renomearSetorEstoque(editandoId, { rotulo: editRotulo, cor: editCor });
    setOcupado(false);
    if (!r.ok) {
      setErros(r.erros ?? ["Não foi possível salvar o setor."]);
      return;
    }
    setEditandoId(null);
    router.refresh();
  };

  const excluir = async (id: string) => {
    setOcupado(true);
    setErros([]);
    const r = await pedirSenha({
      descricao: "O setor sai do estoque.",
      executar: (senha) => excluirSetorEstoque(id, senha),
    });
    setOcupado(false);
    if (r === null) return;
    if (!r.ok) {
      setErros(r.erros ?? ["Não foi possível excluir o setor."]);
      return;
    }
    setConfirmandoExclusaoId(null);
    if (editandoId === id) setEditandoId(null);
    router.refresh();
  };

  const moverPosicao = async (id: string, destinoId: string) => {
    setOcupado(true);
    setErros([]);
    const r = await moverPosicaoSetorEstoque(id, destinoId);
    setOcupado(false);
    if (!r.ok) {
      setErros(r.erros ?? ["Não foi possível reordenar o setor."]);
      return;
    }
    router.refresh();
  };

  return (
    <dialog
      ref={dialogo}
      onClose={fechar}
      aria-label="Colunas e setores do estoque"
      className="m-auto w-[min(36rem,95vw)] max-h-[92dvh] flex-col gap-gutter-md overflow-y-auto rounded-lg bg-surface-container-lowest p-gutter-md text-on-surface backdrop:bg-inverse-surface/40 open:flex sm:p-gutter-lg"
    >
      <div className="flex items-start justify-between gap-gutter-sm">
        <div className="flex min-w-0 flex-col gap-gutter-xs">
          <h2 className="font-headline text-title-md">Nova coluna e setores</h2>
          <p className="font-body text-body-sm text-on-surface-variant">
            Crie ou gerencie colunas para acompanhar onde cada rolo está fisicamente (ex.: Almoxarifado, PCP, Corte, Oficina).
          </p>
        </div>
        <Button variant="icon" size="icon" onClick={fechar} aria-label="Fechar">
          <X className="size-[18px]" aria-hidden />
        </Button>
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

      {/* Criar nova coluna / setor */}
      <div className="flex flex-col gap-gutter-sm rounded-md border border-outline-variant bg-surface-container-low p-gutter-sm sm:p-gutter-md">
        <h3 className="font-headline text-title-md text-on-surface">Nova coluna</h3>
        <Field label="Nome da coluna">
          {(props) => (
            <Input
              {...props}
              value={novoRotulo}
              maxLength={60}
              placeholder="Ex.: Corte, Oficina, Expedição"
              onChange={(e) => setNovoRotulo(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !ocupado && novoRotulo.trim() !== "") {
                  e.preventDefault();
                  void criar();
                }
              }}
            />
          )}
        </Field>
        <SeletorCorSetor nome="cor-setor-novo" valor={novaCor} aoEscolher={setNovaCor} />
        <div className="flex items-center gap-gutter-xs pt-gutter-xs">
          <Button disabled={ocupado || novoRotulo.trim() === ""} onClick={() => void criar()}>
            <Plus className="size-[18px]" aria-hidden />
            Criar coluna
          </Button>
        </div>
      </div>

      {/* Lista de setores existentes */}
      <div className="flex flex-col gap-gutter-xs">
        <h3 className="font-headline text-title-md text-on-surface">Setores cadastrados ({setores.length})</h3>
        <ul className="flex max-h-72 flex-col gap-gutter-xs overflow-y-auto pr-1">
          {setores.map((setor, indice) => {
            const cor = corDaEtapa(setor.cor);
            const editando = editandoId === setor.id;
            const confirmando = confirmandoExclusaoId === setor.id;
            const anterior = indice > 0 ? setores[indice - 1] : null;
            const seguinte = indice < setores.length - 1 ? setores[indice + 1] : null;

            return (
              <li
                key={setor.id}
                className="flex flex-col gap-gutter-sm rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-sm"
              >
                {editando ? (
                  <div className="flex flex-col gap-gutter-sm">
                    <Field label="Nome do setor">
                      {(props) => (
                        <Input
                          {...props}
                          value={editRotulo}
                          maxLength={60}
                          autoFocus
                          onChange={(e) => setEditRotulo(e.target.value)}
                        />
                      )}
                    </Field>
                    <SeletorCorSetor
                      nome={`cor-setor-edit-${setor.id}`}
                      valor={editCor}
                      aoEscolher={setEditCor}
                    />
                    <div className="flex flex-wrap items-center gap-gutter-xs">
                      <Button
                        size="sm"
                        disabled={
                          ocupado ||
                          editRotulo.trim() === "" ||
                          (editRotulo.trim() === setor.rotulo && editCor === setor.cor)
                        }
                        onClick={() => void salvarEdicao()}
                      >
                        <Check className="size-4" aria-hidden />
                        Salvar
                      </Button>
                      <Button size="sm" variant="secondary" onClick={() => setEditandoId(null)}>
                        Cancelar
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-gutter-xs">
                    <span
                      style={cor.style}
                      className={cn(
                        "inline-flex items-center gap-2 rounded-sm px-2.5 py-1 font-body text-label-lg",
                        cor.pilula,
                      )}
                    >
                      <span aria-hidden className={cn("size-2.5 shrink-0 rounded-full", cor.ponto)} />
                      {setor.rotulo}
                    </span>

                    {setor.estoquePrincipal ? (
                      <span className="rounded-sm bg-primary-container px-2 py-0.5 font-body text-label-sm text-on-primary-container">
                        Principal
                      </span>
                    ) : null}

                    <div className="ml-auto flex items-center gap-1">
                      <Button
                        variant="icon"
                        size="icon"
                        disabled={ocupado || anterior === null}
                        aria-label={`Mover ${setor.rotulo} para a esquerda`}
                        title="Mover para a esquerda"
                        onClick={() => {
                          if (anterior !== null) void moverPosicao(setor.id, anterior.id);
                        }}
                      >
                        <ArrowLeft className="size-4" aria-hidden />
                      </Button>
                      <Button
                        variant="icon"
                        size="icon"
                        disabled={ocupado || seguinte === null}
                        aria-label={`Mover ${setor.rotulo} para a direita`}
                        title="Mover para a direita"
                        onClick={() => {
                          if (seguinte !== null) void moverPosicao(setor.id, seguinte.id);
                        }}
                      >
                        <ArrowRight className="size-4" aria-hidden />
                      </Button>
                      <Button
                        variant="edit"
                        size="icon"
                        disabled={ocupado}
                        aria-label={`Editar setor ${setor.rotulo}`}
                        title={`Editar ${setor.rotulo}`}
                        onClick={() => iniciarEdicao(setor)}
                      >
                        <Pencil className="size-4" aria-hidden />
                      </Button>
                      {!setor.estoquePrincipal && podeExcluir ? (
                        <Button
                          variant="danger"
                          size="icon"
                          disabled={ocupado}
                          className="text-error hover:bg-error-container hover:text-on-error-container"
                          aria-label={`Excluir setor ${setor.rotulo}`}
                          title={`Excluir ${setor.rotulo}`}
                          onClick={() => {
                            setErros([]);
                            setConfirmandoExclusaoId(confirmando ? null : setor.id);
                          }}
                        >
                          <Trash2 className="size-4" aria-hidden />
                        </Button>
                      ) : null}
                    </div>
                  </div>
                )}

                {confirmando ? (
                  <div className="flex flex-wrap items-center justify-between gap-gutter-xs rounded-sm bg-error-container/40 px-gutter-sm py-gutter-xs">
                    <p className="font-body text-body-sm text-on-surface">
                      Excluir <strong>{setor.rotulo}</strong>? Os rolos dele voltam para{" "}
                      {setores.find((s) => s.estoquePrincipal)?.rotulo ?? "o estoque principal"}.
                    </p>
                    <div className="flex flex-wrap items-center gap-gutter-xs">
                      <Button
                        size="sm"
                        variant="secondary"
                        className="text-error hover:bg-error-container hover:text-on-error-container"
                        disabled={ocupado}
                        onClick={() => void excluir(setor.id)}
                      >
                        Confirmar exclusão
                      </Button>
                      <Button size="sm" variant="secondary" onClick={() => setConfirmandoExclusaoId(null)}>
                        Cancelar
                      </Button>
                    </div>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      </div>

      <div className="flex flex-wrap justify-end gap-gutter-xs">
        <Button variant="secondary" onClick={fechar}>
          Fechar
        </Button>
      </div>
    </dialog>
  );
}

/**
 * Botao de lapis no cabecalho de cada coluna do Kanban de setores,
 * espelhando `BotaoEditarColuna` das ordens de producao.
 */
export function BotaoEditarColunaSetor({
  setor,
  setores,
}: {
  setor: SetorEstoqueNaTela;
  setores: readonly SetorEstoqueNaTela[];
}) {
  const router = useRouter();
  const { podeExcluir } = useSessao();
  const pedirSenha = useSenhaDeAdmin();
  const dialogo = useRef<HTMLDialogElement>(null);
  const [aberto, setAberto] = useState(false);
  const [erros, setErros] = useState<string[]>([]);
  const [ocupado, setOcupado] = useState(false);

  const [rotulo, setRotulo] = useState(setor.rotulo);
  const [cor, setCor] = useState<string>(setor.cor);
  const [confirmandoExclusao, setConfirmandoExclusao] = useState(false);

  useEffect(() => {
    const el = dialogo.current;
    if (!el) return;
    if (aberto && !el.open) el.showModal();
    if (!aberto && el.open) el.close();
  }, [aberto]);

  const abrir = () => {
    setRotulo(setor.rotulo);
    setCor(setor.cor);
    setConfirmandoExclusao(false);
    setErros([]);
    setAberto(true);
  };

  const salvar = async () => {
    setOcupado(true);
    setErros([]);
    const r = await renomearSetorEstoque(setor.id, { rotulo, cor });
    setOcupado(false);
    if (!r.ok) {
      setErros(r.erros ?? ["Não foi possível salvar a coluna."]);
      return;
    }
    setAberto(false);
    router.refresh();
  };

  const mover = async (destinoId: string) => {
    setOcupado(true);
    setErros([]);
    const r = await moverPosicaoSetorEstoque(setor.id, destinoId);
    setOcupado(false);
    if (!r.ok) {
      setErros(r.erros ?? ["Não foi possível mover a coluna."]);
      return;
    }
    router.refresh();
  };

  const excluir = async () => {
    setOcupado(true);
    setErros([]);
    const r = await pedirSenha({
      descricao: `A coluna "${setor.rotulo}" sai do estoque.`,
      executar: (senha) => excluirSetorEstoque(setor.id, senha),
    });
    setOcupado(false);
    if (r === null) return;
    if (!r.ok) {
      setErros(r.erros ?? ["Não foi possível excluir a coluna."]);
      return;
    }
    setAberto(false);
    router.refresh();
  };

  const semMudanca = rotulo.trim() === setor.rotulo && cor === setor.cor;
  const ondeEstou = setores.findIndex((s) => s.id === setor.id);
  const anterior = ondeEstou > 0 ? setores[ondeEstou - 1] : null;
  const seguinte = ondeEstou >= 0 && ondeEstou < setores.length - 1 ? setores[ondeEstou + 1] : null;

  return (
    <>
      <button
        type="button"
        onClick={abrir}
        aria-label={`Editar a coluna ${setor.rotulo}`}
        title={`Editar a coluna ${setor.rotulo}`}
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-full text-on-surface-variant sm:size-7",
          "hover:bg-surface-container-lowest/60 hover:text-on-surface",
          "ring-offset-surface-container-lowest focus-visible:ring-2 focus-visible:ring-on-surface focus-visible:ring-offset-2",
        )}
      >
        <Pencil className="size-[16px]" aria-hidden />
      </button>

      <dialog
        ref={dialogo}
        onClose={() => setAberto(false)}
        aria-label={`Coluna ${setor.rotulo}`}
        className="m-auto w-[min(28rem,95vw)] max-h-[92dvh] flex-col gap-gutter-md overflow-y-auto rounded-lg bg-surface-container-lowest p-gutter-md text-on-surface backdrop:bg-inverse-surface/40 open:flex sm:p-gutter-lg"
      >
        <div className="flex flex-col gap-gutter-xs">
          <div className="flex items-center gap-gutter-xs">
            <h2 className="font-headline text-title-md">Setor &ldquo;{setor.rotulo}&rdquo;</h2>
            {setor.estoquePrincipal ? (
              <span className="rounded-sm bg-primary-container px-2 py-0.5 font-body text-label-sm text-on-primary-container">
                Principal
              </span>
            ) : null}
          </div>
          <p className="font-body text-body-sm text-on-surface-variant">
            Altere o nome, a cor ou a posição desta coluna no quadro de localização.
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

        {confirmandoExclusao ? (
          <div className="flex flex-col gap-gutter-sm">
            <p className="font-body text-body-sm text-on-surface-variant">
              Excluir <strong className="text-on-surface">{setor.rotulo}</strong>? Todos os rolos que estiverem neste
              setor serão movidos automaticamente para{" "}
              {setores.find((s) => s.estoquePrincipal)?.rotulo ?? "o estoque principal"}.
            </p>
            <div className="flex flex-wrap items-center gap-gutter-xs">
              <Button
                variant="secondary"
                className="text-error hover:bg-error-container hover:text-on-error-container"
                disabled={ocupado}
                onClick={() => void excluir()}
              >
                Excluir coluna
              </Button>
              <Button variant="secondary" onClick={() => setConfirmandoExclusao(false)}>
                Cancelar
              </Button>
            </div>
          </div>
        ) : (
          <>
            <Field label="Nome">
              {(props) => (
                <Input
                  {...props}
                  value={rotulo}
                  maxLength={60}
                  autoFocus
                  onChange={(e) => setRotulo(e.target.value)}
                />
              )}
            </Field>

            <SeletorCorSetor nome={`cor-coluna-setor-${setor.id}`} valor={cor} aoEscolher={setCor} />

            <div className="flex flex-wrap items-center gap-gutter-xs">
              <span className="font-body text-label-lg text-on-surface-variant">Posição</span>
              <Button
                variant="secondary"
                size="sm"
                disabled={ocupado || anterior === null}
                aria-label={`Mover ${setor.rotulo} uma posição para a esquerda`}
                onClick={() => {
                  if (anterior !== null) void mover(anterior.id);
                }}
              >
                <ArrowLeft className="size-[16px]" aria-hidden />
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={ocupado || seguinte === null}
                aria-label={`Mover ${setor.rotulo} uma posição para a direita`}
                onClick={() => {
                  if (seguinte !== null) void mover(seguinte.id);
                }}
              >
                <ArrowRight className="size-[16px]" aria-hidden />
              </Button>
              <span aria-live="polite" className="font-body text-body-sm text-on-surface-variant">
                {ondeEstou + 1}ª de {setores.length}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-gutter-xs">
              <Button disabled={ocupado || rotulo.trim() === "" || semMudanca} onClick={() => void salvar()}>
                Salvar
              </Button>
              <Button variant="secondary" onClick={() => setAberto(false)}>
                Cancelar
              </Button>
            </div>

            {setor.estoquePrincipal ? (
              <p className="font-body text-body-sm text-on-surface-variant">
                {setor.rotulo} recebe os rolos novos e não pode ser excluído.
              </p>
            ) : podeExcluir ? (
              <Button
                variant="secondary"
                className="mr-auto text-error hover:bg-error-container hover:text-on-error-container"
                aria-label={`Excluir ${setor.rotulo}`}
                onClick={() => {
                  setErros([]);
                  setConfirmandoExclusao(true);
                }}
              >
                <Trash2 className="size-[16px]" aria-hidden />
                Excluir coluna
              </Button>
            ) : null}
          </>
        )}
      </dialog>
    </>
  );
}
