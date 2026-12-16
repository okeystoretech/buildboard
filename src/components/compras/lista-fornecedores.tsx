"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import { useSessao } from "@/components/shell/contexto-sessao";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DataTable, type Coluna } from "@/components/ui/data-table";
import { Field, Input } from "@/components/ui/field";
import { SearchInput } from "@/components/ui/search-input";
import { criarFornecedor, editarFornecedor, excluirFornecedor } from "@/lib/acoes-compras";
import { filtrarFornecedores } from "@/lib/busca";
import type { FornecedorNaTela } from "@/lib/compras";
import { textoOuTraco } from "@/lib/format";

/**
 * O cadastro de quem a casa compra.
 *
 * Um pedido cria o fornecedor sozinho quando cita nome novo; esta aba e onde
 * ele ganha contato, corrige grafia e sai quando nunca foi usado.
 */
export function ListaFornecedores({ fornecedores }: { fornecedores: readonly FornecedorNaTela[] }) {
  const router = useRouter();
  const { podeExcluir } = useSessao();
  const [editando, setEditando] = useState<FornecedorNaTela | null>(null);
  const [apagando, setApagando] = useState<string | null>(null);
  // O segundo clique, como na lista de pedidos: apagar nao tem volta e a
  // lixeira fica ao lado do botao de abrir.
  const [confirmando, setConfirmando] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  // Busca local e nao ida ao banco: o cadastro inteiro ja desceu com a pagina,
  // e filtrar no cliente responde a cada tecla sem round-trip nenhum.
  const [termo, setTermo] = useState("");
  const achados = filtrarFornecedores(fornecedores, termo);

  const apagar = async (f: FornecedorNaTela) => {
    if (confirmando !== f.id) {
      setConfirmando(f.id);
      setErro(null);
      return;
    }
    setApagando(f.id);
    const r = await excluirFornecedor(f.id);
    setApagando(null);
    setConfirmando(null);
    if (r.ok) router.refresh();
    else setErro(r.erros.join(" "));
  };

  const colunas: Coluna<FornecedorNaTela>[] = [
    // Primeiro, como o numero do pedido na outra aba: e por ele que a casa
    // chama o fornecedor no outro sistema.
    { chave: "codigo", titulo: "Código", mono: true, celula: (f) => textoOuTraco(f.codigo) },
    { chave: "nome", titulo: "Fornecedor", celula: (f) => f.nome },
    { chave: "contato", titulo: "Contato", celula: (f) => textoOuTraco(f.contato) },
    {
      chave: "pedidos",
      titulo: "Pedidos",
      numerica: true,
      celula: (f) => String(f.pedidos),
    },
    {
      chave: "acoes",
      titulo: "Ações",
      celula: (f) => (
        <span className="flex items-center gap-gutter-xs">
          <Button variant="icon" size="icon" onClick={() => setEditando(f)} aria-label={`Abrir o fornecedor ${f.nome}`}>
            <Pencil className="size-[16px]" aria-hidden />
          </Button>
          {!podeExcluir ? null : confirmando === f.id ? (
            <>
              <Button
                variant="icon"
                size="icon"
                carregando={apagando === f.id}
                onClick={() => apagar(f)}
                aria-label={`Confirmar a exclusão do fornecedor ${f.nome}, sem volta`}
                className="bg-error-container text-on-error-container hover:bg-error-container"
              >
                <Trash2 className="size-[16px]" aria-hidden />
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setConfirmando(null)}>
                Cancelar
              </Button>
            </>
          ) : (
            <Button variant="icon" size="icon" onClick={() => apagar(f)} aria-label={`Excluir o fornecedor ${f.nome}`}>
              <Trash2 className="size-[16px]" aria-hidden />
            </Button>
          )}
        </span>
      ),
    },
  ];

  return (
    <>
      <div className="flex items-center justify-between gap-gutter-md flex-wrap">
        {/* Conta o que esta na tela e nao o cadastro todo: com a busca ligada,
            "12 fornecedores" sobre tres linhas visiveis so confunde. */}
        <p className="font-body text-body-md text-on-surface-variant">
          {achados.length === 1 ? "1 fornecedor" : `${achados.length} fornecedores`}
          {termo.trim() === "" ? "" : ` de ${fornecedores.length}`}
        </p>
        <div className="flex items-center gap-gutter-sm flex-wrap">
          <SearchInput
            rotulo="Buscar fornecedor"
            placeholder="Nome, código ou contato"
            value={termo}
            onChange={(e) => setTermo(e.target.value)}
            className="w-full sm:w-64"
          />
          <DialogoFornecedor aoGravar={() => router.refresh()} />
        </div>
      </div>

      {erro === null ? null : (
        <p
          role="alert"
          className="rounded-sm bg-error-container text-on-error-container px-gutter-md py-gutter-sm font-body text-body-md"
        >
          {erro}
        </p>
      )}

      <Card>
        <DataTable
          legenda="Fornecedores cadastrados"
          colunas={colunas}
          linhas={[...achados]}
          chaveDe={(f) => f.id}
          vazio={
            termo.trim() === ""
              ? {
                  titulo: "Nenhum fornecedor cadastrado",
                  descricao:
                    "Cadastre aqui, ou registre um pedido: o fornecedor citado nele entra nesta lista sozinho.",
                }
              : {
                  titulo: "Nenhum fornecedor encontrado",
                  descricao: `Nada no cadastro combina com “${termo.trim()}”.`,
                }
          }
        />
      </Card>

      {editando === null ? null : (
        <DialogoFornecedor
          fornecedor={editando}
          abrirDeImediato
          aoFechar={() => setEditando(null)}
          aoGravar={() => {
            setEditando(null);
            router.refresh();
          }}
        />
      )}
    </>
  );
}

function DialogoFornecedor({
  fornecedor,
  abrirDeImediato = false,
  aoGravar,
  aoFechar,
}: {
  fornecedor?: FornecedorNaTela;
  abrirDeImediato?: boolean;
  aoGravar: () => void;
  aoFechar?: () => void;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [aberto, setAberto] = useState(abrirDeImediato);
  const [nome, setNome] = useState(fornecedor?.nome ?? "");
  const [codigo, setCodigo] = useState(fornecedor?.codigo ?? "");
  const [contato, setContato] = useState(fornecedor?.contato ?? "");
  const [erros, setErros] = useState<string[]>([]);
  const [gravando, setGravando] = useState(false);

  useEffect(() => {
    const el = dialogo.current;
    if (!el) return;
    if (aberto && !el.open) el.showModal();
    if (!aberto && el.open) el.close();
  }, [aberto]);

  const fechar = () => {
    setAberto(false);
    setErros([]);
    aoFechar?.();
  };

  const gravar = async () => {
    setGravando(true);
    setErros([]);
    const r =
      fornecedor === undefined
        ? await criarFornecedor({ nome, codigo, contato })
        : await editarFornecedor(fornecedor.id, { nome, codigo, contato });
    setGravando(false);
    if (!r.ok) {
      setErros(r.erros);
      return;
    }
    if (fornecedor === undefined) {
      setNome("");
      setCodigo("");
      setContato("");
    }
    setAberto(false);
    aoGravar();
  };

  return (
    <>
      {abrirDeImediato ? null : (
        <Button onClick={() => setAberto(true)}>
          <Plus className="size-[18px]" aria-hidden />
          Novo fornecedor
        </Button>
      )}

      <dialog
        ref={dialogo}
        onClose={fechar}
        aria-labelledby="dialogo-fornecedor-titulo"
        className="m-auto w-[min(32rem,92vw)] bg-surface-container-lowest text-on-surface rounded-md p-0 backdrop:bg-inverse-surface/40 open:flex flex-col"
      >
        <div className="flex items-center justify-between gap-gutter-md border-b border-outline-variant px-gutter-lg py-gutter-md">
          <h2 id="dialogo-fornecedor-titulo" className="font-headline text-headline-md">
            {fornecedor === undefined ? "Novo fornecedor" : fornecedor.nome}
          </h2>
          <Button variant="icon" size="icon" onClick={fechar} aria-label="Fechar">
            <X className="size-[18px]" aria-hidden />
          </Button>
        </div>

        <div className="px-gutter-lg py-gutter-md flex flex-col gap-gutter-md">
          {erros.length === 0 ? null : (
            <ul
              role="alert"
              className="flex flex-col gap-gutter-xs rounded-sm bg-error-container text-on-error-container px-gutter-md py-gutter-sm font-body text-body-md"
            >
              {erros.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          )}

          <Field label="Nome" obrigatorio>
            {(props) => <Input {...props} value={nome} onChange={(e) => setNome(e.target.value)} />}
          </Field>
          <Field label="Código" ajuda="Como a casa chama este fornecedor no outro sistema.">
            {(props) => <Input {...props} value={codigo} onChange={(e) => setCodigo(e.target.value)} />}
          </Field>
          <Field label="Contato" ajuda="Telefone, e-mail ou o nome do vendedor.">
            {(props) => <Input {...props} value={contato} onChange={(e) => setContato(e.target.value)} />}
          </Field>
        </div>

        <div className="flex items-center justify-end gap-gutter-sm border-t border-outline-variant px-gutter-lg py-gutter-md">
          <Button variant="ghost" onClick={fechar}>
            Cancelar
          </Button>
          <Button onClick={gravar} carregando={gravando}>
            Salvar
          </Button>
        </div>
      </dialog>
    </>
  );
}
