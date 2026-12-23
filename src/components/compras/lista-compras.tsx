"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Eye, Pencil, Trash2 } from "lucide-react";
import { DialogoCompra } from "@/components/compras/dialogo-compra";
import { VisorCompra } from "@/components/compras/visor-compra";
import { useSenhaDeAdmin } from "@/components/shell/contexto-senha-admin";
import { useSessao } from "@/components/shell/contexto-sessao";
import { Button } from "@/components/ui/button";
import { DataTable, type Coluna } from "@/components/ui/data-table";
import { SearchInput } from "@/components/ui/search-input";
import { Badge } from "@/components/ui/badge";
import { filtrarCompras } from "@/lib/busca";
import { excluirCompra } from "@/lib/acoes-compras";
// O status mora nas acoes do estoque porque e la que se revalidam as duas
// rotas: aprovar ou cancelar aqui muda a lista do Controle de Entrada.
import { alterarSituacao } from "@/lib/acoes-estoque";
import {
  chegadaDoPedido,
  coresReprovadas,
  formatarNumeroCompra,
  formatarQuantidadeDoPedido,
  quantidadeTotal,
  SITUACOES,
  textoDoFornecedor,
  totalDoPedido,
  type CompraNaTela,
  type FornecedorNaTela,
} from "@/lib/compras";
import { formatarData, formatarReais } from "@/lib/format";
import { cn } from "@/lib/utils";

export function ListaCompras({
  compras,
  fornecedores,
  proximoNumero,
}: {
  compras: readonly CompraNaTela[];
  // Para o campo de fornecedor sugerir quem ja esta cadastrado. Desce do
  // servidor com a lista: buscar a cada tecla seria ida ao banco para
  // escrever um nome que quase sempre ja esta na tela.
  fornecedores: readonly FornecedorNaTela[];
  proximoNumero: number;
}) {
  const router = useRouter();
  const { podeExcluir } = useSessao();
  const pedirSenha = useSenhaDeAdmin();
  const [editando, setEditando] = useState<CompraNaTela | null>(null);
  // Quem clica no pedido quer conferir o que comprou, nao mexer: a folha de
  // edicao fica atras do lapis e do botao "Editar" de dentro do visor.
  const [vendo, setVendo] = useState<CompraNaTela | null>(null);
  const [apagando, setApagando] = useState<string | null>(null);
  // Apagar pedido nao tem volta e nao pede senha como a pasta, entao pede o
  // segundo clique: o primeiro arma a linha, o segundo apaga. Sem isto, a
  // lixeira fica a um toque de levar um pedido de verdade, e o botao vizinho
  // e o de abrir.
  const [confirmando, setConfirmando] = useState<string | null>(null);
  // Trocar o status NAO pede o segundo clique da lixeira: tem volta — o
  // pedido fica na lista com o status trocado, e o mesmo controle o desfaz.
  const [mudando, setMudando] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [termo, setTermo] = useState("");
  const achados = filtrarCompras(compras, termo);

  const apagar = async (c: CompraNaTela) => {
    if (confirmando !== c.id) {
      setConfirmando(c.id);
      setErro(null);
      return;
    }
    setApagando(c.id);
    const r = await pedirSenha({
      descricao: "O pedido e as cores dele saem do registro de compras.",
      executar: (senha) => excluirCompra(c.id, senha),
    });
    setApagando(null);
    // Desistir da senha volta ao passo de confirmar, onde a pessoa estava (e o foco, ao botao).
    if (r === null) return;
    setConfirmando(null);
    // A recusa do servidor manda: a tela so desenha. Sem o refresh a linha
    // some do olho e volta no proximo carregamento, que e pior que nao sumir.
    if (r.ok) router.refresh();
    else setErro(r.erros.join(" "));
  };

  const mudarSituacao = async (c: CompraNaTela, situacao: string) => {
    setMudando(c.id);
    setErro(null);
    const r = await alterarSituacao(c.id, situacao);
    setMudando(null);
    // A recusa do servidor manda, como no apagar: a tela so desenha.
    if (r.ok) router.refresh();
    else setErro(r.erros.join(" "));
  };

  const colunas: Coluna<CompraNaTela>[] = [
    {
      chave: "numero",
      titulo: "Pedido",
      celula: (c) => formatarNumeroCompra(c.numero),
    },
    {
      chave: "artigo",
      titulo: "Artigo",
      celula: (c) => (
        <button
          type="button"
          onClick={() => setVendo(c)}
          className="flex flex-col justify-center text-left rounded-sm hover:underline focus-visible:outline-2 focus-visible:outline-primary [@media(pointer:coarse)]:min-h-touch"
        >
          <span>{c.artigo}</span>
          <span className="font-body text-label-sm text-on-surface-variant">
            {textoDoFornecedor(c)}
            {c.colecao === "" ? "" : ` · ${c.colecao}`}
          </span>
        </button>
      ),
    },
    {
      chave: "situacao",
      titulo: "Status",
      celula: (c) => {
        const atual = SITUACOES.find((s) => s.id === c.situacao) ?? SITUACOES[0];
        return (
          // Um <select> vestido de pilula: abre as quatro opcoes num clique,
          // anda pelas setas do teclado e o leitor de tela anuncia o valor. O
          // nome vai escrito na pilula, a cor so acompanha.
          <span className="relative inline-flex items-center">
            <select
              value={c.situacao}
              disabled={mudando === c.id}
              onChange={(e) => void mudarSituacao(c, e.target.value)}
              aria-label={`Status do pedido ${formatarNumeroCompra(c.numero)}, ${c.artigo}`}
              title="Trocar o status do pedido"
              className={cn(
                "appearance-none cursor-pointer rounded-sm py-1 pl-2 pr-7 font-body text-label-lg whitespace-nowrap",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                "disabled:cursor-wait disabled:opacity-60 [@media(pointer:coarse)]:min-h-touch",
                atual.pilula,
              )}
            >
              {SITUACOES.map((s) => (
                <option key={s.id} value={s.id} className="bg-surface-container-lowest text-on-surface">
                  {s.nome}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2 size-4" aria-hidden />
          </span>
        );
      },
    },
    {
      chave: "cores",
      titulo: "Cores",
      celula: (c) => {
        const { chegaram, total, completo } = chegadaDoPedido(c.cores);
        const reprovadas = coresReprovadas(c.cores);
        return (
          // Tres estados e nao dois: verde so quando tudo chegou — parcial em
          // verde faria a lista dizer "resolvido" sobre pedido que ainda falta
          // conferir. Limao e a chegada parcial, a meio caminho do verde;
          // ambar e o pedido de que nada chegou. O numero vai escrito, nao so
          // a cor — cor sozinha nao e rotulo. A reprovada vai ao lado e fora
          // da contagem: ela saiu do pedido, e esta etiqueta diz aqui o que a
          // aba Devolucao de pedidos trata por extenso.
          <span className="flex items-center gap-gutter-xs flex-wrap">
            <Badge
              className={cn(
                "text-label-lg",
                completo
                  ? "bg-verde-container text-on-verde-container"
                  : chegaram > 0
                    ? "bg-limao-container text-on-limao-container"
                    : "bg-ambar-container text-on-ambar-container",
              )}
            >
              {chegaram} de {total} chegaram
            </Badge>
            {reprovadas === 0 ? null : (
              <Badge className="bg-roxo-container text-on-roxo-container text-label-lg">
                {reprovadas} {reprovadas === 1 ? "reprovada" : "reprovadas"}
              </Badge>
            )}
          </span>
        );
      },
    },
    {
      chave: "quantidade",
      titulo: "Quantidade",
      celula: (c) => formatarQuantidadeDoPedido(c.tipo, quantidadeTotal(c.cores)),
    },
    {
      chave: "total",
      titulo: "Total",
      celula: (c) => formatarReais(totalDoPedido(c)),
    },
    // O titulo repete a letra do rotulo de `chegadaEm` no catalogo de campos:
    // a coluna mostra a data combinada na negociacao, nao a chegada de fato,
    // e "Chegada" fazia a tabela prometer o que a casa ainda nao sabe. O
    // portao confere que as duas letras continuam iguais.
    { chave: "chegada", titulo: "Previsão de chegada", celula: (c) => formatarData(c.chegadaEm) },
    {
      chave: "acoes",
      titulo: "Ações",
      celula: (c) => (
        <span className="flex flex-wrap items-center gap-gutter-xs">
          {/* Dar entrada saiu daqui (23/12/2026): quem recebe e o Controle de
              Entrada. No lugar, Visualizar abre o registro completo do pedido. */}
          <Button
            variant="icon"
            size="icon"
            onClick={() => setVendo(c)}
            aria-label={`Visualizar o pedido ${formatarNumeroCompra(c.numero)}, ${c.artigo}`}
            title="Visualizar o registro completo do pedido"
          >
            <Eye className="size-[16px]" aria-hidden />
          </Button>
          <Button variant="edit" size="icon" onClick={() => setEditando(c)} aria-label={`Abrir o pedido ${formatarNumeroCompra(c.numero)}, ${c.artigo}`}>
            <Pencil className="size-[16px]" aria-hidden />
          </Button>
          {!podeExcluir ? null : confirmando === c.id ? (
            <>
              {/* O aviso vai escrito, nao so na cor do botao: cor sozinha nao
                  diz que o proximo clique nao tem volta. */}
              <Button
                variant="danger"
                size="icon"
                carregando={apagando === c.id}
                onClick={() => apagar(c)}
                aria-label={`Confirmar a exclusão do pedido ${formatarNumeroCompra(c.numero)}, sem volta`}
              >
                <Trash2 className="size-[16px]" aria-hidden />
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setConfirmando(null)}>
                Cancelar
              </Button>
            </>
          ) : (
            <Button
              variant="danger"
              size="icon"
              onClick={() => apagar(c)}
              aria-label={`Excluir o pedido ${formatarNumeroCompra(c.numero)}`}
            >
              <Trash2 className="size-[16px]" aria-hidden />
            </Button>
          )}
        </span>
      ),
    },
  ];

  return (
    <>
      {/* Busca e "Novo pedido" a esquerda, na mesma linha e na mesma altura:
          sao o inicio do trabalho da tela, e a borda esquerda e por onde se
          le. A contagem saiu — o numero de linhas ja esta na propria tabela e
          na aba. */}
      <div className="flex items-center gap-gutter-sm flex-wrap">
        <SearchInput
          rotulo="Buscar pedido"
          placeholder="Artigo, fornecedor, cor, coleção, nota ou nº"
          value={termo}
          onChange={(e) => setTermo(e.target.value)}
          className="w-full sm:w-[22rem]"
        />
        <DialogoCompra fornecedores={fornecedores} proximoNumero={proximoNumero} aoGravar={() => router.refresh()} />
      </div>

      {erro === null ? null : (
        <p role="alert" className="rounded-sm bg-error-container text-on-error-container px-gutter-md py-gutter-sm font-body text-body-md">
          {erro}
        </p>
      )}

      <DataTable
        legenda="Pedidos de compra registrados"
        colunas={colunas}
        linhas={[...achados]}
        chaveDe={(c) => c.id}
        vazio={
          termo.trim() === ""
            ? {
                titulo: "Nenhum pedido registrado",
                descricao: "Use “Novo pedido” para registrar o que foi comprado: o artigo, o fornecedor e as cores.",
              }
            : {
                // Busca sem achado nao e cadastro vazio: o convite a criar
                // pedido ali faria quem procurou achar que nao ha nenhum.
                titulo: "Nenhum pedido encontrado",
                descricao: `Nada combina com “${termo.trim()}”. A busca procura pelo artigo, pelo fornecedor, pela cor, pela coleção, pelos códigos do sistema, pela nota fiscal e pelo número do pedido.`,
              }
        }
      />

      {vendo === null ? null : (
        <VisorCompra
          compra={vendo}
          aoEditar={() => {
            setVendo(null);
            setEditando(vendo);
          }}
          aoFechar={() => setVendo(null)}
        />
      )}

      {/* O de editar e um segundo dialogo, montado so com o pedido escolhido:
          um dialogo so, reaproveitado, carregaria o estado do pedido anterior
          nos campos ao abrir o seguinte. */}
      {editando === null ? null : (
        <DialogoCompra
          compra={editando}
          fornecedores={fornecedores}
          proximoNumero={proximoNumero}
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
