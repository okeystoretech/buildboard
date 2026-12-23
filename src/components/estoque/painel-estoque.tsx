"use client";

import { useState, type KeyboardEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, SquareArrowDownEnter } from "lucide-react";
import { DialogoNotaFiscal } from "@/components/compras/dialogo-nota-fiscal";
import { Devolucoes } from "@/components/estoque/devolucoes";
import { Button, estiloBotao } from "@/components/ui/button";
import { Card, CardLabel, CardValue } from "@/components/ui/card";
import { DataTable, type Coluna } from "@/components/ui/data-table";
import { SearchInput } from "@/components/ui/search-input";
import { Badge, BadgeNumeric } from "@/components/ui/badge";
import { filtrarCompras } from "@/lib/busca";
import {
  STATUS,
  abaDoControleDeEntrada,
  contarPorStatus,
  corDoSetor,
  detalheDoStatus,
  divergenciaDaDoca,
  faltasDaDoca,
  etapaDoPedido,
  filtrarPorStatus,
  multilancamentos,
  quantidadeParaEstoque,
  statusDe,
  statusDoPedido,
  type EtapaRevisaoNaTela,
  type StatusDoPedido,
} from "@/lib/estoque";
import {
  chegadaDoPedido,
  coresReprovadas,
  pedidoRecebido,
  formatarNumeroCompra,
  formatarQuantidadeDoPedido,
  quantidadeTotal,
  textoDoFornecedor,
  type CompraNaTela,
} from "@/lib/compras";
import type { DevolucaoNaTela } from "@/lib/devolucao";
import { formatarData } from "@/lib/format";
import { cn } from "@/lib/utils";

const ABAS = [
  { id: "pedidos", nome: "Pedidos" },
  { id: "historico", nome: "Histórico" },
  { id: "devolucoes", nome: "Devoluções" },
] as const;

type Aba = (typeof ABAS)[number]["id"];

// A ordem dos cartoes: o fluxo do pedido primeiro, as excecoes depois.
const INDICADORES = ["a-caminho", "a-receber", "recebido", "atrasado", "reprovado", "multilancamentos"] as const;

/**
 * O estoque e a revisao de tecido: em que pe esta cada pedido depois da
 * negociacao, e por onde o rolo passa ate ter saldo liberado.
 *
 * A tabela e a mesma do Registro de Compras de proposito — mesmo DataTable,
 * mesmas colunas de pedido, mesma letra. Quem confere o rolo na doca e quem
 * lancou a compra olham a mesma lista; duas tabelas diferentes para os mesmos
 * nove pedidos fariam cada um aprender uma.
 *
 * O "agora" desce como texto do servidor: o estado do pedido depende de que
 * dia e hoje, e calculado nos dois lados daria um resultado no servidor e
 * outro na hidratacao.
 */
export function PainelEstoque({
  compras,
  etapas,
  devolucoes,
  agora,
}: {
  compras: readonly CompraNaTela[];
  // As colunas do fluxo descem junto: o kanban do pedido escolhido le desta
  // lista, e uma leitura por pedido seria uma consulta por linha da tabela.
  etapas: readonly EtapaRevisaoNaTela[];
  // As cores reprovadas, com a papelada da devolucao: e o status delas que diz
  // se um pedido reprovado inteiro ja saiu para o Historico.
  devolucoes: readonly DevolucaoNaTela[];
  agora: string;
}) {
  const [termo, setTermo] = useState("");
  // Null e "todos". Na tela e nao na URL, como o filtro do quadro: a lista ja
  // desce inteira, e guardar isso no endereco faria cada clique numa pilula
  // ser uma navegacao.
  const [status, setStatus] = useState<StatusDoPedido | null>(null);
  // O pedido cuja nota esta aberta. Null e "nenhum dialogo": e o MESMO dialogo
  // do Registro de Compras, nao uma segunda tela de receber — duas telas que
  // marcam chegada acabariam discordando sobre o que conta como recebido.
  const [recebendo, setRecebendo] = useState<CompraNaTela | null>(null);
  const [aba, setAba] = useState<Aba>("pedidos");
  const router = useRouter();

  const momento = new Date(agora);
  // So o Aprovado entra (23/12/2026): Pedidos e o que a doca espera, e o
  // Historico e a conferencia encerrada ou o pedido cancelado. Em espera e em
  // negociacao ainda nao sao assunto daqui.
  const abaDe = (c: CompraNaTela) =>
    abaDoControleDeEntrada(
      c,
      devolucoes.filter((d) => d.compraId === c.id),
    );
  const abertos = compras.filter((c) => abaDe(c) === "pedidos");
  const historico = compras.filter((c) => abaDe(c) === "historico");
  const contas = contarPorStatus(abertos, momento);
  // O recebido ja deu entrada no estoque e mora no Historico: e la que se conta.
  const recebidos = filtrarPorStatus(historico, "recebido", momento).length;

  // Setas andam entre as abas e o foco segue a selecao, como nas abas da ficha
  // e nas do Registro de Compras: e o que um tablist promete ao leitor de tela.
  const teclado = (e: KeyboardEvent<HTMLDivElement>) => {
    const passo = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (passo === 0) return;
    e.preventDefault();
    const atual = ABAS.findIndex((a) => a.id === aba);
    const proxima = ABAS[(atual + passo + ABAS.length) % ABAS.length];
    setAba(proxima.id);
    document.getElementById(`aba-estoque-${proxima.id}`)?.focus();
  };

  // As duas peneiras na mesma passagem: o estado primeiro porque corta mais.
  const achados = filtrarCompras(filtrarPorStatus(abertos, status, momento), termo);

  const colunas: Coluna<CompraNaTela>[] = [
    { chave: "numero", titulo: "Pedido", celula: (c) => formatarNumeroCompra(c.numero) },
    {
      chave: "artigo",
      titulo: "Artigo",
      celula: (c) => {
        const corpo = (
          <>
            <span>{c.artigo}</span>
            <span className="font-body text-label-sm text-on-surface-variant">
              {textoDoFornecedor(c)}
              {c.colecao === "" ? "" : ` · ${c.colecao}`}
            </span>
          </>
        );
        // So pedido recebido abre a conferencia: a revisao e do rolo que
        // chegou, e a tela de etapas sobre mercadoria que ainda esta com o
        // fornecedor convida a andar com um pedido que nao existe na doca.
        // Quem ainda nao chegou fica escrito, sem link e com a razao no
        // title. Em contraste cheio: esmaecido (opacity-60) ele caia a 4,1:1
        // e 3,2:1, e como a maioria dos pedidos esta a caminho o "apagado"
        // virou o normal da lista (critica de 22/12/2026). Quem diz que ainda
        // nao da para conferir e a falta do sublinhado do link, ao lado.
        if (!pedidoRecebido(c)) {
          return (
            <span
              className="flex flex-col text-left"
              title="A conferência abre quando o pedido é recebido. Marque as cores que chegaram ao anexar a nota fiscal, no Registro de Compras."
            >
              {corpo}
            </span>
          );
        }
        return (
          // Link e nao botao: a conferencia virou pagina propria, com endereco
          // que se copia, se abre noutra guia e sobrevive ao F5.
          <Link
            href={`/estoque/${c.id}`}
            aria-label={`Conferir o pedido ${formatarNumeroCompra(c.numero)}, ${c.artigo}`}
            className="group/conferir flex flex-col justify-center text-left rounded-sm focus-visible:outline-2 focus-visible:outline-primary [@media(pointer:coarse)]:min-h-touch"
          >
            {/* O sublinhado fica sempre, e nao so no hover: e ele que separa o
                pedido que abre a conferencia do que ainda nao chegou. */}
            <span className="font-semibold underline decoration-outline decoration-1 underline-offset-4 group-hover/conferir:decoration-primary">
              {c.artigo}
            </span>
            <span className="font-body text-label-sm text-on-surface-variant">
              {textoDoFornecedor(c)}
              {c.colecao === "" ? "" : ` · ${c.colecao}`}
            </span>
          </Link>
        );
      },
    },
    {
      chave: "status",
      titulo: "Status",
      celula: (c) => {
        const s = statusDe(statusDoPedido(c, momento));
        return (
          <span className="flex flex-col gap-gutter-xs items-start">
            {/* O rotulo vai escrito dentro da pilula: cor sozinha nunca carrega
                o significado, aqui como no StatusPill e nas colunas do quadro. */}
            <span
              className={cn(
                "inline-flex items-center gap-1.5 px-2 py-0.5 rounded-sm font-body text-label-sm whitespace-nowrap",
                s.pilula,
              )}
            >
              <span className={cn("size-1.5 rounded-full", s.ponto)} aria-hidden />
              {s.nome}
            </span>
            {/* O detalhe e o que a pilula nao cabe: "Atrasado" sozinho nao diz
                se venceu ontem ou ha tres semanas. */}
            <span className="font-body text-label-sm text-on-surface-variant">{detalheDoStatus(c, momento)}</span>
          </span>
        );
      },
    },
    {
      chave: "revisao",
      titulo: "Etapa da revisão",
      celula: (c) => {
        const etapa = etapaDoPedido(etapas, c);
        if (etapa === null) {
          // Fora do fluxo nao e falta de dado: e pedido que o almoxarifado
          // ainda nao registrou, que e o trabalho da primeira coluna.
          return <span className="font-body text-label-sm text-on-surface-variant">Não registrado</span>;
        }
        const cor = corDoSetor(etapa.setor);
        return (
          <span className="flex flex-col gap-gutter-xs items-start">
            <Badge className={cor.pilula}>{etapa.rotulo}</Badge>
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
          // A reprovada vai escrita ao lado e nao somada na contagem: ela saiu
          // do pedido. Sem esta segunda etiqueta o rolo reprovado sumiria
          // desta lista — a papelada dele mora na Devolucao da conferencia,
          // mas quem olha os pedidos nao deveria ter de abrir o card para saber.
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
              <Badge className="bg-roxo-container text-on-roxo-container">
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
      // A MESMA regra do card da conferencia, pela mesma funcao: contada
      // manda sobre pedida. Esta lista e o card olham para o mesmo pedido, e
      // dois numeros diferentes para a mesma coisa mandam conferir qual dos
      // dois mente. O title traz o do pedido, para a divergencia nao esconder
      // o combinado com o fornecedor.
      celula: (c) => {
        // Cores de pe so, e a falta cor por cor: a mesma conta do card.
        const pedida = quantidadeTotal(c.cores.filter((cor) => cor.reprovadaEm === null));
        const divergencia = divergenciaDaDoca(c, pedida);
        const faltou = faltasDaDoca(c).length > 0;
        return (
          <span
            className={cn(
              divergencia === "a-mais" && !faltou ? "text-primary" : "",
              faltou ? "text-error" : "",
            )}
            title={
              divergencia === null || divergencia === "confere"
                ? undefined
                : `A doca contou ${formatarQuantidadeDoPedido(c.tipo, quantidadeParaEstoque(c, pedida))}; o pedido era de ${formatarQuantidadeDoPedido(c.tipo, pedida)}.`
            }
          >
            {formatarQuantidadeDoPedido(c.tipo, quantidadeParaEstoque(c, pedida))}
          </span>
        );
      },
    },
    { chave: "chegada", titulo: "Previsão de chegada", celula: (c) => formatarData(c.chegadaEm) },
    {
      chave: "receber",
      titulo: "Ações",
      celula: (c) => {
        // Recebido ja nao se recebe: o botao continua abrindo para corrigir o
        // numero da nota, mas o que ele diz muda — senao a coluna convidaria a
        // "receber" o que ja entrou.
        const entrou = pedidoRecebido(c);
        const numero = formatarNumeroCompra(c.numero);
        return (
          <span className="flex items-center gap-gutter-xs">
            <Button
              variant="icon"
              size="icon"
              onClick={() => setRecebendo(c)}
              aria-label={
                entrou
                  ? `Rever a nota fiscal do pedido ${numero}`
                  : `Receber o pedido ${numero}: anexar a nota e marcar o que chegou`
              }
              title={entrou ? "Rever a nota e o que chegou" : "Receber: anexar a nota e marcar o que chegou"}
            >
              <SquareArrowDownEnter className={cn("size-[18px]", entrou && "opacity-60")} aria-hidden />
            </Button>
            {/* Visualizar abre o kanban da conferencia, que so existe para o
                pedido que chegou: antes disso o botao fica apagado e diz por que. */}
            {entrou ? (
              <Link
                href={`/estoque/${c.id}`}
                aria-label={`Visualizar a conferência do pedido ${numero}`}
                title="Visualizar a conferência do pedido"
                className={estiloBotao({ variant: "icon", size: "icon" })}
              >
                <Eye className="size-[18px]" aria-hidden />
              </Link>
            ) : (
              <Button
                variant="icon"
                size="icon"
                disabled
                aria-label={`Visualizar a conferência do pedido ${numero}: abre quando o pedido for recebido`}
                title="A conferência abre quando o pedido é recebido"
              >
                <Eye className="size-[18px]" aria-hidden />
              </Button>
            )}
          </span>
        );
      },
    },
  ];

  return (
    <>
      {/* Receber por aqui e o mesmo dialogo do Registro de Compras: ele pede a
          nota e marca o que chegou cor por cor, que e o que faz o pedido virar
          recebido e, so entao, abrir a conferencia. */}
      {recebendo === null ? null : (
        <DialogoNotaFiscal
          compra={recebendo}
          aoFechar={() => setRecebendo(null)}
          aoGravar={() => {
            setRecebendo(null);
            router.refresh();
          }}
        />
      )}

      {/* Pedidos e Historico: a mesma tabela, partida pela conferencia
          encerrada. Trocar de aba nao vai ao banco. */}
      <div
        role="tablist"
        aria-label="Abas do controle de entrada"
        onKeyDown={teclado}
        className="flex flex-wrap gap-1 border-b border-outline-variant"
      >
        {ABAS.map((a) => {
          const selecionada = a.id === aba;
          return (
            <button
              key={a.id}
              id={`aba-estoque-${a.id}`}
              type="button"
              role="tab"
              aria-selected={selecionada}
              aria-controls={`painel-estoque-${a.id}`}
              // Uma parada de Tab para o grupo inteiro: dentro dele quem anda
              // sao as setas.
              tabIndex={selecionada ? 0 : -1}
              onClick={() => setAba(a.id)}
              className={cn(
                "flex items-center gap-gutter-sm px-gutter-md py-2 -mb-px min-h-touch",
                "font-body text-label-lg border-b-2 rounded-t-md transition-colors duration-state-change ease-state-change",
                selecionada
                  ? "border-primary text-on-surface bg-surface-container-lowest"
                  : "border-transparent text-on-surface-variant hover:bg-surface-container-low",
              )}
            >
              {a.nome}
              <BadgeNumeric
                valor={a.id === "pedidos" ? abertos.length : a.id === "historico" ? historico.length : devolucoes.length}
                ativo={selecionada}
              />
            </button>
          );
        })}
      </div>

      <div
        id="painel-estoque-pedidos"
        role="tabpanel"
        aria-labelledby="aba-estoque-pedidos"
        hidden={aba !== "pedidos"}
        // A classe decide junto com o atributo: `flex` do Tailwind ganha do
        // display:none que o navegador da ao [hidden], e so com o atributo as
        // duas abas apareciam uma embaixo da outra.
        className={cn("flex-col gap-gutter-md", aba === "pedidos" ? "flex" : "hidden")}
      >

      {/* Os indicadores, na ordem do fluxo (23/12/2026): a caminho, a
          receber, recebido, e depois as excecoes (atrasado, reprovado) e o
          multilancamento. Os estados vem sempre, mesmo zerados: um "Atrasados"
          que some no dia tranquilo se le como "ninguem sabe". Cancelado nao tem
          cartao: ele mora no Historico. */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-gutter-md">
        {INDICADORES.map((id) => {
          if (id === "recebido") {
            // Nao filtra: o recebido saiu da lista de Pedidos e foi ao
            // Historico, entao filtrar Pedidos por ele daria sempre vazio.
            const s = statusDe(id);
            return (
              <Card key={id} className="p-gutter-md flex flex-col items-start gap-gutter-xs">
                <CardLabel className="flex items-center gap-1.5">
                  <span className={cn("size-2 rounded-full", s.ponto)} aria-hidden />
                  {s.nome}
                </CardLabel>
                <CardValue className="font-headline text-headline-lg font-bold">{recebidos}</CardValue>
                <span className="font-body text-label-sm text-on-surface-variant">{s.descricao}</span>
              </Card>
            );
          }
          if (id === "multilancamentos") {
            // Tambem nao filtra: quem quiser a lista acha pela coluna "Cores".
            return (
              <Card key={id} className="p-gutter-md flex flex-col items-start gap-gutter-xs">
                <CardLabel>Multilançamentos</CardLabel>
                <CardValue className="font-headline text-headline-lg font-bold">{multilancamentos(abertos)}</CardValue>
                <span className="font-body text-label-sm text-on-surface-variant">
                  Pedidos com mais de um material: chegam e conferem por partes.
                </span>
              </Card>
            );
          }
          const s = statusDe(id);
          const escolhido = status === s.id;
          return (
            <Card
              key={s.id}
              // O indicador tambem filtra: o numero que a pessoa quer entender
              // e o caminho mais curto para a lista por tras dele.
              // ring e nao outline: `outline` e `outline-2` caem no mesmo
              // grupo do tailwind-merge e so o ultimo sobrevive.
              className={cn("p-gutter-md", escolhido && "ring-2 ring-inset ring-primary")}
            >
              <button
                type="button"
                aria-pressed={escolhido}
                onClick={() => setStatus(escolhido ? null : s.id)}
                className="flex w-full flex-col items-start gap-gutter-xs text-left rounded-sm focus-visible:outline-2 focus-visible:outline-primary"
              >
                <CardLabel className="flex items-center gap-1.5">
                  <span className={cn("size-2 rounded-full", s.ponto)} aria-hidden />
                  {s.nome}
                </CardLabel>
                <CardValue className="font-headline text-headline-lg font-bold">{contas[s.id]}</CardValue>
                <span className="font-body text-label-sm text-on-surface-variant">{s.descricao}</span>
              </button>
            </Card>
          );
        })}
      </div>


      {/* A busca a esquerda dos filtros, na mesma linha: as duas peneiras sao
          um gesto so. A largura sai da dica e nao do olho — "Artigo,
          fornecedor, cor, coleção, nota ou nº" mede 270px na fonte do campo, e
          22rem deixam 290px uteis. Abaixo disso a dica sai cortada, que era o
          que acontecia com as w-72 (288px de caixa) de antes. */}
      <div className="flex items-center gap-gutter-md flex-wrap">
        <SearchInput
          rotulo="Buscar pedido"
          placeholder="Artigo, fornecedor, cor, coleção, nota ou nº"
          value={termo}
          onChange={(e) => setTermo(e.target.value)}
          className="w-full sm:w-[22rem]"
        />

        {/* O filtro por estado, em pilula. "Todos" e uma pilula como as outras e
            nao um X escondido: sem ela, quem filtrou pelo indicador nao acha o
            caminho de volta. */}
        <div className="flex items-center gap-gutter-xs flex-wrap" role="group" aria-label="Filtrar por status">
          <Pilula ligada={status === null} aoClicar={() => setStatus(null)}>
            Todos
            <span className="font-body text-label-sm tabular">{abertos.length}</span>
          </Pilula>
          {STATUS.filter((s) => s.id !== "cancelado" && s.id !== "recebido").map((s) => (
            <Pilula key={s.id} ligada={status === s.id} aoClicar={() => setStatus(status === s.id ? null : s.id)}>
              <span className={cn("size-1.5 rounded-full", s.ponto)} aria-hidden />
              {s.nome}
              <span className="font-body text-label-sm tabular">{contas[s.id]}</span>
            </Pilula>
          ))}
        </div>
      </div>

      <DataTable
        legenda="Pedidos de compra e a revisão de cada um"
        colunas={colunas}
        linhas={[...achados]}
        chaveDe={(c) => c.id}
        vazio={
          termo.trim() === "" && status === null
            ? {
                titulo: "Nenhum pedido registrado",
                descricao:
                  "Os pedidos aparecem aqui assim que forem lançados no Registro de Compras. É de lá que eles nascem.",
              }
            : {
                titulo: "Nenhum pedido encontrado",
                descricao:
                  status === null
                    ? `Nada combina com “${termo.trim()}”. A busca procura pelo artigo, pelo fornecedor, pela cor, pela coleção, pelos códigos do sistema, pela nota fiscal e pelo número do pedido.`
                    : `Nenhum pedido ${statusDe(status).nome.toLowerCase()}${termo.trim() === "" ? "" : ` combina com “${termo.trim()}”`}. Use “Todos” para ver a lista inteira.`,
              }
        }
      />
      </div>

      <div
        id="painel-estoque-historico"
        role="tabpanel"
        aria-labelledby="aba-estoque-historico"
        hidden={aba !== "historico"}
        className={cn("flex-col gap-gutter-md", aba === "historico" ? "flex" : "hidden")}
      >
        <SearchInput
          rotulo="Buscar no histórico"
          placeholder="Artigo, fornecedor, cor, coleção, nota ou nº"
          value={termo}
          onChange={(e) => setTermo(e.target.value)}
          className="w-full sm:w-[22rem]"
        />
        <DataTable
          legenda="Pedidos com a conferência encerrada"
          colunas={colunas}
          linhas={[...filtrarCompras(historico, termo)]}
          chaveDe={(c) => c.id}
          vazio={
            termo.trim() === ""
              ? {
                  titulo: "Nenhuma conferência encerrada",
                  descricao:
                    "O pedido vem para cá quando a conferência é concluída na etapa final, quando foi reprovado inteiro e todas as devoluções estão finalizadas, ou quando é cancelado.",
                }
              : {
                  titulo: "Nada encontrado no histórico",
                  descricao: `Nada combina com “${termo.trim()}”.`,
                }
          }
        />
      </div>

      <div
        id="painel-estoque-devolucoes"
        role="tabpanel"
        aria-labelledby="aba-estoque-devolucoes"
        hidden={aba !== "devolucoes"}
        className={cn("flex-col gap-gutter-md", aba === "devolucoes" ? "flex" : "hidden")}
      >
        <Devolucoes devolucoes={devolucoes} />
      </div>
    </>
  );
}

/** A pilula do filtro. Uma forma so para "Todos" e para cada estado. */
function Pilula({
  ligada,
  aoClicar,
  children,
}: {
  ligada: boolean;
  aoClicar: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={ligada}
      onClick={aoClicar}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-sm px-3 py-1.5 min-h-touch",
        "font-body text-label-lg border transition-colors duration-state-change ease-state-change",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
        // Ligada em marinho cheio: o `secondary-container` de antes e a mesma
        // nevoa da mesa (#C9DCE8), e "Todos" ligado se lia como texto solto.
        // Desligada com fio `outline`, como os filtros do quadro: o
        // `outline-variant` sobre a mesa dava 1,2:1.
        ligada
          ? "bg-primary text-on-primary border-primary"
          : "bg-surface-container-lowest text-on-surface border-outline hover:bg-surface-container-low",
      )}
    >
      {children}
    </button>
  );
}
