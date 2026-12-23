"use client";

import { useState } from "react";
import { Check, Pencil, Plus, Trash2, X } from "lucide-react";
import { CaixaTabela } from "@/components/ui/moldura-tabela";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { LIMITE_TEXTO, type LinhaCatalogo, type VistaCatalogo } from "@/lib/catalogo";
import { SEM_VALOR } from "@/lib/format";
import { apagarLinhaCatalogo, salvarLinhaCatalogo } from "@/lib/acoes-catalogo";
import { cn } from "@/lib/utils";
import { useSenhaDeAdmin } from "@/components/shell/contexto-senha-admin";
import { useSessao } from "@/components/shell/contexto-sessao";

const LARGURA = { p: "w-24", m: "w-40", g: "min-w-56" } as const;

// "novo" e a linha que ainda nao existe no banco: ela edita como as outras,
// mas grava criando em vez de atualizando.
const NOVO = "novo";

export function TabelaCatalogo({
  vista,
  linhas,
  aoMudar,
}: {
  vista: VistaCatalogo;
  linhas: readonly LinhaCatalogo[];
  aoMudar: () => void;
}) {
  const pedirSenha = useSenhaDeAdmin();
  const { podeExcluir } = useSessao();
  const [editando, setEditando] = useState<string | null>(null);
  const [rascunho, setRascunho] = useState<Record<string, string>>({});
  const [erros, setErros] = useState<string[]>([]);
  const [ocupado, setOcupado] = useState(false);
  const [aExcluir, setAExcluir] = useState<string | null>(null);

  const comecar = (id: string, valores: Record<string, string>) => {
    setEditando(id);
    setRascunho(valores);
    setErros([]);
    setAExcluir(null);
  };

  const parar = () => {
    setEditando(null);
    setRascunho({});
    setErros([]);
  };

  const salvar = async () => {
    setOcupado(true);
    const r = await salvarLinhaCatalogo(vista.id, editando === NOVO ? null : editando, rascunho);
    setOcupado(false);
    if (!r.ok) {
      setErros(r.erros);
      return;
    }
    parar();
    aoMudar();
  };

  const excluir = async (id: string) => {
    setOcupado(true);
    const r = await pedirSenha({
      descricao: "A linha sai do catálogo.",
      executar: (senha) => apagarLinhaCatalogo(vista.id, id, senha),
    });
    setOcupado(false);
    // Desistir da senha volta ao passo de confirmar, onde a pessoa estava (e o foco, ao botao).
    if (r === null) return;
    setAExcluir(null);
    if (!r.ok) {
      setErros(r.erros);
      return;
    }
    aoMudar();
  };

  const celulas = (id: string, valores: Record<string, string>) =>
    vista.colunas.map((coluna) => (
      <td key={coluna.campo} className={cn("px-gutter-sm py-1.5 align-top", LARGURA[coluna.largura])}>
        {editando === id ? (
          <Input
            aria-label={coluna.rotulo}
            maxLength={LIMITE_TEXTO}
            value={rascunho[coluna.campo] ?? ""}
            onChange={(e) => setRascunho((r) => ({ ...r, [coluna.campo]: e.target.value }))}
            className="w-full text-body-sm py-1"
          />
        ) : (
          // Coluna numerica vazia leva travessao, como o resto do sistema: a
          // celula em branco nao distingue "nao tem preco" de "a linha nao
          // chegou". O travessao e so da celula — o campo de edicao, acima,
          // continua vazio, senao quem for digitar apaga um "—" antes.
          <span className="font-body text-body-sm text-on-surface">
            {coluna.tipo && (valores[coluna.campo] ?? "") === ""
              ? SEM_VALOR
              : valores[coluna.campo]}
          </span>
        )}
      </td>
    ));

  const acoes = (id: string, valores: Record<string, string>) => {
    if (editando === id) {
      return (
        <>
          <Button variant="confirm" size="icon" aria-label="Salvar linha" onClick={salvar} carregando={ocupado}>
            {ocupado ? null : <Check className="size-[18px]" aria-hidden />}
          </Button>
          <Button variant="icon" size="icon" aria-label="Cancelar edição" onClick={parar}>
            <X className="size-[18px]" aria-hidden />
          </Button>
        </>
      );
    }
    if (aExcluir === id) {
      return (
        <>
          <Button
            size="sm"
            aria-label="Confirmar exclusão da linha"
            onClick={() => excluir(id)}
            carregando={ocupado}
            className="bg-error text-on-error hover:bg-error-container hover:text-on-error-container"
          >
            Excluir
          </Button>
          <Button variant="icon" size="icon" aria-label="Não excluir" onClick={() => setAExcluir(null)}>
            <X className="size-[18px]" aria-hidden />
          </Button>
        </>
      );
    }
    return (
      <>
        <Button variant="edit" size="icon" aria-label="Editar linha" onClick={() => comecar(id, valores)}>
          <Pencil className="size-[18px]" aria-hidden />
        </Button>
        {/* Quem nao exclui nao recebe o botao: a Server Action recusa de
            qualquer jeito, e oferecer o caminho so entrega um erro no fim.
            Editar fica, que os tres perfis editam. */}
        {!podeExcluir ? null : (
          <Button
            variant="danger"
            size="icon"
            aria-label="Excluir linha"
            className="text-error"
            onClick={() => setAExcluir(id)}
          >
            <Trash2 className="size-[18px]" aria-hidden />
          </Button>
        )}
      </>
    );
  };

  const vazias = Object.fromEntries(vista.colunas.map((c) => [c.campo, ""]));

  return (
    <div className="flex flex-col gap-gutter-sm min-h-0">
      <div className="flex items-center justify-between gap-gutter-sm">
        <p className="font-body text-body-sm text-on-surface-variant">
          {linhas.length} linha{linhas.length === 1 ? "" : "s"}
        </p>
        <Button size="sm" variant="secondary" onClick={() => comecar(NOVO, vazias)} disabled={editando !== null}>
          <Plus className="size-[18px]" aria-hidden />
          Adicionar linha
        </Button>
      </div>

      {erros.length === 0 ? null : (
        <p
          role="alert"
          className="rounded-md bg-error-container text-on-error-container px-gutter-md py-gutter-sm font-body text-body-sm"
        >
          {erros.join(" ")}
        </p>
      )}

      <CaixaTabela>
        <table className="w-full border-collapse">
          <caption className="sr-only">{vista.nome}</caption>
          <thead className="sticky top-0 z-10 bg-surface-container">
            <tr>
              {vista.colunas.map((coluna) => (
                <th
                  key={coluna.campo}
                  scope="col"
                  className="px-gutter-sm py-2 text-left font-body text-label-sm text-on-surface-variant"
                >
                  {coluna.rotulo}
                </th>
              ))}
              <th scope="col" className="px-gutter-sm py-2 text-right font-body text-label-sm text-on-surface-variant">
                <span className="sr-only">Ações</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {editando === NOVO ? (
              <tr className="border-t border-outline-variant bg-secondary-container/40">
                {celulas(NOVO, vazias)}
                <td className="px-gutter-sm py-1.5 text-right whitespace-nowrap">{acoes(NOVO, vazias)}</td>
              </tr>
            ) : null}

            {linhas.map((linha) => (
              <tr
                key={linha.id}
                className={cn(
                  "border-t border-outline-variant",
                  editando === linha.id ? "bg-secondary-container/40" : "hover:bg-surface-container-low",
                )}
              >
                {celulas(linha.id, linha.valores)}
                <td className="px-gutter-sm py-1.5 text-right whitespace-nowrap">{acoes(linha.id, linha.valores)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </CaixaTabela>
    </div>
  );
}
