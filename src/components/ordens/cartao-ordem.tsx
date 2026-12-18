"use client";

import { useState } from "react";
import { Clock, Layers, MessageSquare, Paperclip } from "lucide-react";
import { DialogoOrdem } from "@/components/ordens/dialogo-ordem";
import { Card } from "@/components/ui/card";
import { StatusPill } from "@/components/ui/status-pill";
import { marcaPorNome } from "@/lib/marcas";
import { atrasada, corDaEtapa, diaDaEntrega, dificuldadeDe, diasNaEtapa, type EtapaOrdem, type QuadroNaTela, type TagNaTela } from "@/lib/ordens";
import type { ResumoOrdem } from "@/lib/ordens-db";
import { cn } from "@/lib/utils";

function tempoNaEtapa(dias: number): string {
  if (dias === 0) return "hoje";
  return dias === 1 ? "1 dia" : `${dias} dias`;
}

export function CartaoOrdem({
  ordem: o,
  quadros,
  quadroAtual,
  etapas,
  tags,
  ehFinal,
  agora,
  aoMover,
}: {
  ordem: ResumoOrdem;
  // Todos os quadros da casa e aquele em que este card esta: o card aberto
  // move o lote para qualquer um deles, e nao so para outra coluna deste.
  quadros: readonly QuadroNaTela[];
  quadroAtual: QuadroNaTela;
  etapas: readonly EtapaOrdem[];
  // Todas as tags do quadro: o card so desenha as suas, mas o dialogo que ele
  // abre precisa da lista inteira para marcar e desmarcar.
  tags: readonly TagNaTela[];
  // Se a OP esta na coluna que encerra o lote. Vem pronto do quadro, que ja
  // tem a lista na ordem: o card sozinho nao sabe qual e a ultima coluna.
  ehFinal: boolean;
  agora: Date;
  aoMover: (destino: string) => void;
}) {
  const [aberto, setAberto] = useState(false);
  const dificuldade = dificuldadeDe(o.dificuldade);
  const cor = marcaPorNome(o.marca);
  const atrasou = atrasada(o.entregaEm, ehFinal, agora);

  return (
    <Card className="relative flex flex-col gap-gutter-xs p-gutter-sm">
      {/* Corpo do card: a miniatura a esquerda e a informacao a direita, a
          pedido da casa. items-start para a coluna de texto comecar na altura
          do topo da imagem, e min-w-0 na coluna porque sem ele o texto longo
          empurra a largura do flex em vez de quebrar. */}
      <div className="flex items-start gap-gutter-sm">
        {/* A miniatura do croqui: no quadro se procura peca pelo desenho antes
            de ler o texto, e a 56px de antes nao dava para reconhecer foto
            nenhuma. Sem caixa de proporcao fixa: a
            miniatura toma a proporcao da propria imagem, so com largura
            mandada e um teto de altura. Caixa fixa obrigava a escolher entre
            barra e corte — foto deitada numa caixa em pe virava um fiapo entre
            duas faixas brancas, e cortar a peca pela metade tira justamente o
            que se quer reconhecer. Lote sem ficha ou ficha sem desenho nao ganha moldura
            vazia — o texto toma a largura toda.
            bg-white cru, e nao um token: o croqui e desenho sobre branco
            opaco (sem alpha), e esse branco e do arquivo, nao do tema. Com
            fundo pareado, o tema escuro punha barras escuras em volta de um
            retangulo branco aceso; branco em cima de branco faz uma lamina so,
            e o fio de ring-outline-variant da a borda que o tema claro precisa
            para ela nao sumir no card.
            shortcut: o navegador baixa o croqui inteiro para desenhar 96px, e
            o quadro pede um por card; se quadro cheio ficar lento, gerar uma
            miniatura no upload (o salvarCroqui ja reescreve a imagem). */}
        {o.croquiUrl === null ? null : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={o.croquiUrl}
            alt={o.croquiAlt ?? "Croqui da referência"}
            loading="lazy"
            decoding="async"
            className="h-auto max-h-36 w-24 shrink-0 rounded-sm bg-white object-contain ring-1 ring-outline-variant"
          />
        )}

        <div className="flex min-w-0 flex-1 flex-col gap-gutter-xs">
          {/* A dificuldade e as tags na mesma linha, a pedido da casa — tudo
              que classifica o lote se le de uma vez, seja qual for o tipo de
              etiqueta. Em texto e cor, nunca so cor: duas etiquetas de tons
              parecidos nao se distinguiriam. A dificuldade vem primeiro porque
              sempre existe: ancorada na esquerda, ela nao danca conforme o
              numero de tags, que e lista de tamanho livre e quebra para a
              linha de baixo quando nao cabe. A fila comeca na coluna de texto,
              nao na borda do card: alinhada com a referencia e logo acima do
              relogio, ela fica presa a informacao em vez de flutuar sobre a
              miniatura. */}
          <ul className="flex flex-wrap items-center gap-1">
            <li className={cn("rounded-sm px-2 py-0.5 font-body text-label-sm", dificuldade.pilula)}>
              {dificuldade.nome}
            </li>
            {o.tags.map((t) => (
              <li
                key={t.id}
                style={corDaEtapa(t.cor).style}
                className={cn("rounded-sm px-2 py-0.5 font-body text-label-sm", corDaEtapa(t.cor).pilula)}
              >
                {t.nome}
              </li>
            ))}
          </ul>

          {/* A referencia e o que a casa procura no card, e desde que o lote
              passou a nascer da ficha ela e a unica chamada dele: o numero da
              OP continua sendo a chave no banco e no historico, mas saiu da
              vista. Por isso ela leva o maior corpo do card — um degrau acima
              do nome da peca. Lote sem ficha — carga antiga ou de teste — diz
              isso em vez de mostrar o numero, que ninguem usa para procurar
              peca. Os tres medidores dividem a linha com ela, encostados na
              direita: sao numero pequeno, e linha propria para eles gastaria
              altura que a miniatura agora pede. */}
          <div className="flex items-center gap-gutter-xs">
            <p className="font-headline text-title-md tabular-nums text-on-surface">
              {o.referencia === null ? (
                <span className="font-body text-label-sm text-on-surface-variant">Sem referência</span>
              ) : (
                `Ref. ${o.referencia}`
              )}
            </p>
            <span className="ml-auto flex shrink-0 items-center gap-gutter-xs font-body text-label-sm text-on-surface-variant">
            {o.anexos === 0 ? null : (
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Paperclip className="size-[14px]" aria-hidden />
                {o.anexos}
                <span className="sr-only"> {o.anexos === 1 ? "anexo" : "anexos"}</span>
              </span>
            )}
            {o.recados === 0 ? null : (
              <span className="inline-flex items-center gap-1 tabular-nums">
                <MessageSquare className="size-[14px]" aria-hidden />
                {o.recados}
                <span className="sr-only"> {o.recados === 1 ? "recado" : "recados"}</span>
              </span>
            )}
            <span className="inline-flex items-center gap-1">
              <Clock className="size-[14px]" aria-hidden />
              {tempoNaEtapa(diasNaEtapa(o.entrouNaEtapaEm, agora))}
            </span>
            </span>
          </div>

          {/* A grade logo abaixo da referencia, com a contagem de pecas junto:
              as duas dizem o tamanho do lote, e a contagem e digitada ao criar
              a OP — nada a calcula a partir da grade. */}
          <p className="font-body text-body-sm text-on-surface-variant tabular-nums">
            {[o.grade.length === 0 ? null : `Grade ${o.grade.join("/")}`, `${o.pecas.toLocaleString("pt-BR")} pç`]
              .filter(Boolean)
              .join(" · ")}
          </p>

          <h3 className="flex items-start gap-gutter-xs font-headline text-label-lg text-balance text-on-surface">
            {cor === null ? null : (
              <span aria-hidden className="mt-1 h-3 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: cor.faixa }} />
            )}
            {/* O gatilho e um botao so, com a sobreposicao cobrindo o cartao
                inteiro: clicar em qualquer canto abre, e mesmo assim nao ha
                botao dentro de botao nem um segundo ponto de parada no Tab. */}
            <button
              type="button"
              onClick={() => setAberto(true)}
              aria-label={`${o.peca ?? "Ordem"} — abrir ${o.numero}`}
              className="text-left after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-primary"
            >
              {o.peca ?? (o.primeiraLinha || "Sem peça")}
            </button>
          </h3>

          <p className="flex items-center gap-gutter-xs font-body text-body-sm text-on-surface-variant">
            {o.oficina === "" ? null : (
              <>
                <Layers className="size-[14px] shrink-0" aria-hidden />
                <span className="truncate">{o.oficina}</span>
              </>
            )}
            {o.entregaEm === null ? null : (
              // Atraso e texto, nao so cor vermelha: a pilula leva o rotulo.
              <span className="ml-auto inline-flex items-center gap-gutter-xs whitespace-nowrap tabular-nums">
                {atrasou ? <StatusPill etapa="atrasado" /> : null}
                {diaDaEntrega(o.entregaEm)}
              </span>
            )}
          </p>
        </div>
      </div>

      {/* Montado so quando abre: os campos nascem do que esta gravado, sem
          efeito nenhum para devolve-los ao lugar depois de um Esc. */}
      {aberto ? (
        <DialogoOrdem
          ordem={o}
          quadros={quadros}
          quadroAtual={quadroAtual}
          etapas={etapas}
          tags={tags}
          agora={agora}
          aoMover={aoMover}
          aoFechar={() => setAberto(false)}
        />
      ) : null}
    </Card>
  );
}
