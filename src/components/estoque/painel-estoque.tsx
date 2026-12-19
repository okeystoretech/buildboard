"use client";

import { useState, type KeyboardEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Paperclip } from "lucide-react";
import { DialogoNotaFiscal } from "@/components/compras/dialogo-nota-fiscal";
import { Devolucoes } from "@/components/estoque/devolucoes";
import { ListaRolos } from "@/components/estoque/rolos/lista-rolos";
import { PainelBalanco } from "@/components/estoque/rolos/painel-balanco";
import { Button } from "@/components/ui/button";
import { Card, CardLabel, CardValue } from "@/components/ui/card";
import { DataTable, type Coluna } from "@/components/ui/data-table";
import { SearchInput } from "@/components/ui/search-input";
import { Badge } from "@/components/ui/badge";
import { filtrarCompras } from "@/lib/busca";
import {
  STATUS,
  contarPorStatus,
  corDoSetor,
  detalheDoStatus,
  divergenciaDaDoca,
  etapaDoPedido,
  filtrarPorStatus,
  multilancamentos,
  quantidadeParaEstoque,
  semNotaFiscal,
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
import {
  ehRoloAtivo,
  type ResumoCompraParaEntrada,
  type ResumoOrdemParaBaixa,
  type RoloNaTela,
} from "@/lib/rolos";
import { formatarData } from "@/lib/format";
import { cn } from "@/lib/utils";

const ABAS = [
  { id: "pedidos", nome: "Pedidos" },
  { id: "devolucoes", nome: "Devolução de pedidos" },
  { id: "rolos", nome: "Rolos de tecido" },
  { id: "balanco", nome: "Balanço" },
] as const;

type Aba = (typeof ABAS)[number]["id"];

/**
 * O estoque e a revisao de tecido: em que pe esta cada pedido depois da
 * negociacao, e por onde o rolo passa ate ter saldo liberado.
 *
 * A tabela e a mesma do Registro de compras de proposito — mesmo DataTable,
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
  rolos = [],
  comprasParaEntrada = [],
  ordensParaBaixa = [],
  proximoCpf = 1,
  anoBalanco,
}: {
  compras: readonly CompraNaTela[];
  // As colunas do fluxo descem junto: o kanban do pedido escolhido le desta
  // lista, e uma leitura por pedido seria uma consulta por linha da tabela.
  etapas: readonly EtapaRevisaoNaTela[];
  // As cores reprovadas, com a papelada da devolucao quando ja existe. Descem
  // com o resto porque a aba troca sem ida ao banco — e o que faz a aba
  // parecer aba, e nao outra pagina.
  devolucoes: readonly DevolucaoNaTela[];
  agora: string;
  rolos?: readonly RoloNaTela[];
  comprasParaEntrada?: readonly ResumoCompraParaEntrada[];
  ordensParaBaixa?: readonly ResumoOrdemParaBaixa[];
  proximoCpf?: number;
  anoBalanco?: number;
}) {
  const [termo, setTermo] = useState("");
  // Null e "todos". Na tela e nao na URL, como o filtro do quadro: a lista ja
  // desce inteira, e guardar isso no endereco faria cada clique numa pilula
  // ser uma navegacao.
  const [status, setStatus] = useState<StatusDoPedido | null>(null);
  // O pedido cuja nota esta aberta. Null e "nenhum dialogo": e o MESMO dialogo
  // do Registro de compras, nao uma segunda tela de receber — duas telas que
  // marcam chegada acabariam discordando sobre o que conta como recebido.
  const [recebendo, setRecebendo] = useState<CompraNaTela | null>(null);
  const [aba, setAba] = useState<Aba>("pedidos");
  const router = useRouter();

  const momento = new Date(agora);
  const anoAtualBalanco = anoBalanco ?? momento.getFullYear();
  const contas = contarPorStatus(compras, momento);
  const contagemAba: Record<Aba, number> = {
    pedidos: compras.length,
    devolucoes: devolucoes.length,
    rolos: rolos.length,
    balanco: rolos.filter(ehRoloAtivo).length,
  };

  // Setas andam entre as abas e o foco segue a selecao, como nas abas da ficha
  // e nas do Registro de compras: e o que um tablist promete ao leitor de tela.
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
  const achados = filtrarCompras(filtrarPorStatus(compras, status, momento), termo);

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
        // title — apagado sem explicacao vira defeito aos olhos de quem usa.
        if (!pedidoRecebido(c)) {
          return (
            <span
              className="flex flex-col text-left opacity-60"
              title="A conferência abre quando o pedido é recebido. Marque as cores que chegaram ao anexar a nota fiscal, no Registro de compras."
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
            className="flex flex-col text-left rounded-sm hover:underline focus-visible:outline-2 focus-visible:outline-primary"
          >
            {corpo}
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
          // desta lista — ele continua na aba ao lado, Devolucao de pedidos,
          // mas quem olha os pedidos nao deveria ter de ir la para saber.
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
          </span>
        );
      },
    },
    {
      chave: "quantidade",
      titulo: "Quantidade",
      numerica: true,
      // A MESMA regra do card da conferencia, pela mesma funcao: contada
      // manda sobre pedida. Esta lista e o card olham para o mesmo pedido, e
      // dois numeros diferentes para a mesma coisa mandam conferir qual dos
      // dois mente. O title traz o do pedido, para a divergencia nao esconder
      // o combinado com o fornecedor.
      celula: (c) => {
        const pedida = quantidadeTotal(c.cores);
        const divergencia = divergenciaDaDoca(c, pedida);
        return (
          <span
            className={cn(
              divergencia === "a-mais" ? "text-secondary" : "",
              divergencia === "a-menos" ? "text-error" : "",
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
      titulo: "Receber",
      celula: (c) => {
        // Recebido ja nao se recebe: o clipe continua abrindo para corrigir o
        // numero da nota, mas o que ele diz muda — senao a coluna convidaria a
        // "receber" o que ja entrou.
        const entrou = pedidoRecebido(c);
        return (
          <Button
            variant="icon"
            size="icon"
            onClick={() => setRecebendo(c)}
            aria-label={
              entrou
                ? `Rever a nota fiscal do pedido ${formatarNumeroCompra(c.numero)}`
                : `Receber o pedido ${formatarNumeroCompra(c.numero)}: anexar a nota e marcar o que chegou`
            }
            title={entrou ? "Rever a nota e o que chegou" : "Anexar a nota e marcar o que chegou"}
          >
            <Paperclip className={cn("size-[18px]", entrou && "opacity-60")} aria-hidden />
          </Button>
        );
      },
    },
  ];

  return (
    <>
      {/* Receber por aqui e o mesmo dialogo do Registro de compras: ele pede a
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

      {/* Mesma ferramenta e mesma porta, como no Registro de compras: o que se
          devolve ao fornecedor so se le onde se confere o que chegou dele. A
          lista da devolucao desce junto com os pedidos — e pequena, e trocar
          de aba sem ida ao banco e o que faz a aba parecer aba. */}
      <div
        role="tablist"
        aria-label="Abas do controle de entrada e avarias"
        onKeyDown={teclado}
        className="nao-imprime flex flex-wrap gap-1 border-b border-outline-variant"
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
              <span className="font-body text-label-sm text-on-surface-variant">
                {contagemAba[a.id]}
              </span>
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

      {/* Os indicadores. Os estados vem sempre, mesmo zerados: um "Atrasados"
          que some no dia tranquilo se le como "ninguem sabe", e faria a faixa
          trocar de forma justamente quando esta tudo em ordem.
          CANCELADO NAO TEM CARTAO desde 18/12/2026 — a casa trocou o indicador
          pelo de multilancamentos. A pilula de cancelado fica logo abaixo, nos
          filtros: deixar de destacar o numero nao e deixar de poder acha-lo. */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-gutter-md">
        {STATUS.filter((s) => s.id !== "cancelado").map((s) => {
          const escolhido = status === s.id;
          return (
            <Card
              key={s.id}
              // O indicador tambem filtra: o numero que a pessoa quer entender
              // e o caminho mais curto para a lista por tras dele.
              // ring e nao outline: `outline` e `outline-2` caem no mesmo
              // grupo do tailwind-merge e so o ultimo sobrevive, entao o
              // estilo ficava em `none` e o cartao escolhido nunca mostrou
              // contorno. Mesma troca do seletor-quadro.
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
                {/* text-headline-md e nao display-lg: sao seis cartoes numa
                    faixa, e o numero gigante empurrava a descricao para fora. */}
                <CardValue className="font-headline text-headline-md">{contas[s.id]}</CardValue>
                <span className="font-body text-label-sm text-on-surface-variant">{s.descricao}</span>
              </button>
            </Card>
          );
        })}

        {/* Nao filtra, como o "Sem nota fiscal" ao lado: multilancamento nao e
            estado do pedido, e uma pilula a mais no grupo de filtros faria o
            leitor de tela anunciar "filtrar por status" sobre algo que nao e
            status. Quem quiser a lista acha pela coluna "Cores". */}
        <Card className="p-gutter-md flex flex-col items-start gap-gutter-xs">
          <CardLabel>Multilançamentos</CardLabel>
          <CardValue className="font-headline text-headline-md">{multilancamentos(compras)}</CardValue>
          <span className="font-body text-label-sm text-on-surface-variant">
            Pedidos com mais de um material: chegam e conferem por partes.
          </span>
        </Card>

        <Card className="p-gutter-md flex flex-col items-start gap-gutter-xs">
          <CardLabel>Sem nota fiscal</CardLabel>
          <CardValue className="font-headline text-headline-md">{semNotaFiscal(compras, momento)}</CardValue>
          <span className="font-body text-label-sm text-on-surface-variant">
            Pedidos ativos sem o arquivo da nota anexado.
          </span>
        </Card>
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
            <span className="font-body text-label-sm tabular">{compras.length}</span>
          </Pilula>
          {STATUS.map((s) => (
            <Pilula key={s.id} ligada={status === s.id} aoClicar={() => setStatus(status === s.id ? null : s.id)}>
              <span className={cn("size-1.5 rounded-full", s.ponto)} aria-hidden />
              {s.nome}
              <span className="font-body text-label-sm tabular">{contas[s.id]}</span>
            </Pilula>
          ))}
        </div>
      </div>

      <Card>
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
                    "Os pedidos aparecem aqui assim que forem lançados no Registro de compras. É de lá que eles nascem.",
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
      </Card>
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

      <div
        id="painel-estoque-rolos"
        role="tabpanel"
        aria-labelledby="aba-estoque-rolos"
        hidden={aba !== "rolos"}
        className={cn("flex-col gap-gutter-md", aba === "rolos" ? "flex" : "hidden")}
      >
        <ListaRolos
          rolos={rolos}
          compras={comprasParaEntrada}
          ordens={ordensParaBaixa}
          proximoCpf={proximoCpf}
        />
      </div>

      <div
        id="painel-estoque-balanco"
        role="tabpanel"
        aria-labelledby="aba-estoque-balanco"
        hidden={aba !== "balanco"}
        className={cn("flex-col gap-gutter-md", aba === "balanco" ? "flex" : "hidden")}
      >
        <PainelBalanco rolos={rolos} anoBalanco={anoAtualBalanco} />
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
        ligada
          ? "bg-secondary-container text-on-secondary-container border-transparent"
          : "bg-surface-container-lowest text-on-surface-variant border-outline-variant hover:bg-surface-container-low",
      )}
    >
      {children}
    </button>
  );
}
