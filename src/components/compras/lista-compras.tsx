"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Paperclip, Pencil, Trash2, X } from "lucide-react";
import { DialogoCompra } from "@/components/compras/dialogo-compra";
import { DialogoNotaFiscal } from "@/components/compras/dialogo-nota-fiscal";
import { VisorCompra } from "@/components/compras/visor-compra";
import { useSenhaDeAdmin } from "@/components/shell/contexto-senha-admin";
import { useSessao } from "@/components/shell/contexto-sessao";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DataTable, type Coluna } from "@/components/ui/data-table";
import { SearchInput } from "@/components/ui/search-input";
import { Badge } from "@/components/ui/badge";
import { filtrarCompras } from "@/lib/busca";
import { excluirCompra } from "@/lib/acoes-compras";
// Cancelar e do estoque e nao das compras, porque e la que a acao foi escrita
// e e la que ela revalida as duas rotas. Um segundo cancelarPedido aqui seria
// um segundo lugar para discordar sobre o que "cancelado" faz.
import { cancelarPedido } from "@/lib/acoes-estoque";
import {
  chegadaDoPedido,
  coresReprovadas,
  formatarNumeroCompra,
  formatarQuantidadeDoPedido,
  quantidadeTotal,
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
  historico = false,
}: {
  /** A aba Historico: mesma lista, sem a porta de criar pedido. */
  historico?: boolean;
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
  const [anexando, setAnexando] = useState<CompraNaTela | null>(null);
  // Apagar pedido nao tem volta e nao pede senha como a pasta, entao pede o
  // segundo clique: o primeiro arma a linha, o segundo apaga. Sem isto, a
  // lixeira fica a um toque de levar um pedido de verdade, e o botao vizinho
  // e o de abrir.
  const [confirmando, setConfirmando] = useState<string | null>(null);
  // Cancelar NAO pede o segundo clique da lixeira: cancelar tem volta — o
  // pedido fica na lista com o estado trocado e o mesmo botao reativa.
  const [cancelando, setCancelando] = useState<string | null>(null);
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

  const cancelar = async (c: CompraNaTela) => {
    setCancelando(c.id);
    const r = await cancelarPedido(c.id, c.canceladaEm === null);
    setCancelando(null);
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
          className="flex flex-col text-left rounded-sm hover:underline focus-visible:outline-2 focus-visible:outline-primary"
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
              className={
                completo
                  ? "bg-verde-container text-on-verde-container"
                  : chegaram > 0
                    ? "bg-limao-container text-on-limao-container"
                    : "bg-ambar-container text-on-ambar-container"
              }
            >
              {chegaram} de {total} chegaram
            </Badge>
            {reprovadas === 0 ? null : (
              <Badge className="bg-coral-container text-on-coral-container">
                {reprovadas} {reprovadas === 1 ? "reprovada" : "reprovadas"}
              </Badge>
            )}
            {c.canceladaEm === null ? null : (
              // A MESMA tinta da pilula "Cancelado" do estoque: o estado e o
              // mesmo, e duas cores para ele fariam cada tela ensinar a sua.
              <Badge className="bg-surface-container-high text-on-surface-variant">Cancelado</Badge>
            )}
          </span>
        );
      },
    },
    {
      chave: "quantidade",
      titulo: "Quantidade",
      numerica: true,
      celula: (c) => formatarQuantidadeDoPedido(c.tipo, quantidadeTotal(c.cores)),
    },
    {
      chave: "total",
      titulo: "Total do pedido",
      numerica: true,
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
        <span className="flex items-center gap-gutter-xs">
          {/* O clipe diz no rotulo se a nota ja esta anexada: a lista nao tem
              coluna para a nota, e sem isso o conferente abre pedido por
              pedido para descobrir qual ainda falta. */}
          <Button
            variant="icon"
            size="icon"
            onClick={() => setAnexando(c)}
            aria-label={`Anexar nota fiscal ao pedido ${formatarNumeroCompra(c.numero)}${c.notaFiscalUrl === "" ? "" : " (já anexada)"}`}
          >
            <Paperclip className={cn("size-[16px]", c.notaFiscalUrl === "" ? "" : "text-primary")} aria-hidden />
          </Button>
          <Button variant="edit" size="icon" onClick={() => setEditando(c)} aria-label={`Abrir o pedido ${formatarNumeroCompra(c.numero)}, ${c.artigo}`}>
            <Pencil className="size-[16px]" aria-hidden />
          </Button>
          {/* O X do cancelamento. Mora aqui desde 18/12/2026, e nao mais na
              Conferencia do Pedido: quem cancela um pedido e quem o lancou, e
              la a acao ficava a dois cliques de quem so confere rolo na doca.
              O rotulo diz qual dos dois gestos vai acontecer, porque o mesmo
              botao cancela e reativa — icone sozinho nao conta estado. */}
          <Button
            variant="icon"
            size="icon"
            carregando={cancelando === c.id}
            onClick={() => void cancelar(c)}
            aria-label={
              c.canceladaEm === null
                ? `Cancelar o pedido ${formatarNumeroCompra(c.numero)}: ele fica na lista, marcado como cancelado`
                : `Reativar o pedido ${formatarNumeroCompra(c.numero)}`
            }
            title={c.canceladaEm === null ? "Cancelar este pedido" : "Reativar este pedido"}
          >
            <X className={cn("size-[16px]", c.canceladaEm === null ? "" : "text-primary")} aria-hidden />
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
        {historico ? null : (
          <DialogoCompra fornecedores={fornecedores} proximoNumero={proximoNumero} aoGravar={() => router.refresh()} />
        )}
      </div>

      {erro === null ? null : (
        <p role="alert" className="rounded-sm bg-error-container text-on-error-container px-gutter-md py-gutter-sm font-body text-body-md">
          {erro}
        </p>
      )}

      <Card>
        <DataTable
          legenda="Pedidos de compra registrados"
          colunas={colunas}
          linhas={[...achados]}
          chaveDe={(c) => c.id}
          vazio={
            termo.trim() === ""
              ? {
                  titulo: historico ? "Nenhum pedido recebido ainda" : "Nenhum pedido registrado",
                  descricao: historico
                    ? "O pedido vem para cá sozinho quando todas as cores dele forem marcadas como chegadas."
                    : "Use “Novo pedido” para registrar o que foi comprado: o artigo, o fornecedor e as cores.",
                }
              : {
                  // Busca sem achado nao e cadastro vazio: o convite a criar
                  // pedido ali faria quem procurou achar que nao ha nenhum.
                  titulo: "Nenhum pedido encontrado",
                  descricao: `Nada combina com “${termo.trim()}”. A busca procura pelo artigo, pelo fornecedor, pela cor, pela coleção, pelos códigos do sistema, pela nota fiscal e pelo número do pedido.`,
                }
          }
        />
      </Card>

      {anexando === null ? null : (
        <DialogoNotaFiscal
          compra={anexando}
          aoFechar={() => setAnexando(null)}
          aoGravar={() => {
            setAnexando(null);
            router.refresh();
          }}
        />
      )}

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
