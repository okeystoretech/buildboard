"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Paperclip, Pencil, Trash2 } from "lucide-react";
import { DialogoCompra } from "@/components/compras/dialogo-compra";
import { DialogoNotaFiscal } from "@/components/compras/dialogo-nota-fiscal";
import { VisorCompra } from "@/components/compras/visor-compra";
import { useSessao } from "@/components/shell/contexto-sessao";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DataTable, type Coluna } from "@/components/ui/data-table";
import { SearchInput } from "@/components/ui/search-input";
import { Badge } from "@/components/ui/badge";
import { filtrarCompras } from "@/lib/busca";
import { excluirCompra } from "@/lib/acoes-compras";
import {
  chegadaDoPedido,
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
    const r = await excluirCompra(c.id);
    setApagando(null);
    setConfirmando(null);
    // A recusa do servidor manda: a tela so desenha. Sem o refresh a linha
    // some do olho e volta no proximo carregamento, que e pior que nao sumir.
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
        return (
          // Verde so quando tudo chegou: parcial em verde faria a lista dizer
          // "resolvido" sobre pedido que ainda falta conferir. O numero vai
          // escrito, nao so a cor — cor sozinha nao e rotulo.
          <Badge className={completo ? "bg-verde-container text-on-verde-container" : "bg-ambar-container text-on-ambar-container"}>
            {chegaram} de {total} chegaram
          </Badge>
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
          <Button variant="icon" size="icon" onClick={() => setEditando(c)} aria-label={`Abrir o pedido ${formatarNumeroCompra(c.numero)}, ${c.artigo}`}>
            <Pencil className="size-[16px]" aria-hidden />
          </Button>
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
          {!podeExcluir ? null : confirmando === c.id ? (
            <>
              {/* O aviso vai escrito, nao so na cor do botao: cor sozinha nao
                  diz que o proximo clique nao tem volta. */}
              <Button
                variant="icon"
                size="icon"
                carregando={apagando === c.id}
                onClick={() => apagar(c)}
                aria-label={`Confirmar a exclusão do pedido ${formatarNumeroCompra(c.numero)}, sem volta`}
                className="bg-error-container text-on-error-container hover:bg-error-container"
              >
                <Trash2 className="size-[16px]" aria-hidden />
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setConfirmando(null)}>
                Cancelar
              </Button>
            </>
          ) : (
            <Button
              variant="icon"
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
      <div className="flex items-center justify-between gap-gutter-md flex-wrap">
        {/* Conta o que esta na tela e nao a lista toda, como na aba de
            fornecedores: com a busca ligada, "9 pedidos" sobre duas linhas
            visiveis so confunde. */}
        <p className="font-body text-body-md text-on-surface-variant">
          {achados.length === 1 ? "1 pedido" : `${achados.length} pedidos`}
          {termo.trim() === "" ? "" : ` de ${compras.length}`}
        </p>
        <div className="flex items-center gap-gutter-sm flex-wrap">
          <SearchInput
            rotulo="Buscar pedido"
            placeholder="Artigo, fornecedor ou nº do pedido"
            value={termo}
            onChange={(e) => setTermo(e.target.value)}
            className="w-full sm:w-64"
          />
          <DialogoCompra
            fornecedores={fornecedores}
            proximoNumero={proximoNumero}
            aoGravar={() => router.refresh()}
          />
        </div>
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
                  titulo: "Nenhum pedido registrado",
                  descricao: "Use “Novo pedido” para registrar o que foi comprado: o artigo, o fornecedor e as cores.",
                }
              : {
                  // Busca sem achado nao e cadastro vazio: o convite a criar
                  // pedido ali faria quem procurou achar que nao ha nenhum.
                  titulo: "Nenhum pedido encontrado",
                  descricao: `Nada combina com “${termo.trim()}”. Procure pelo artigo, pelo fornecedor ou pelo número do pedido.`,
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
