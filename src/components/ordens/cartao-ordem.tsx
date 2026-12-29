"use client";

import { useState } from "react";
import { Check, ListChecks, Paperclip } from "lucide-react";
import { DialogoOrdem } from "@/components/ordens/dialogo-ordem";
import { Card } from "@/components/ui/card";
import { StatusPill } from "@/components/ui/status-pill";
import { formatarDuracao } from "@/lib/estoque";
import { corDaMarca, marcaPorNome } from "@/lib/marcas";
import { atrasada, corDaEtapa, diaDaEntrega, type EtapaOrdem, type QuadroNaTela, type TagNaTela } from "@/lib/ordens";
import type { ResumoOrdem } from "@/lib/ordens-db";
import { cn } from "@/lib/utils";

export function CartaoOrdem({
  ordem: o,
  quadros,
  quadroAtual,
  etapas,
  tags,
  ehFinal,
  agora,
  aoMover,
  marcaFiltrada,
  aoFiltrarMarca,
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
  // A tag da marca e um atalho do filtro: diz se ele esta ligado e o alterna.
  marcaFiltrada: (slug: string) => boolean;
  aoFiltrarMarca: (slug: string) => void;
}) {
  const [aberto, setAberto] = useState(false);
  const cor = marcaPorNome(o.marca);
  const atrasou = atrasada(o.entregaEm, ehFinal, agora);
  // Relogio de parede adiantado em relacao ao servidor nao vira tempo negativo.
  const naEtapaHa = Math.max(0, agora.getTime() - o.entrouNaEtapaEm.getTime());

  // Card quadrado dentro da coluna arredondada (22/12/2026): a curva fica com
  // a coluna, e o lote se le como folha empilhada nela.
  return (
    <Card className="relative flex flex-col gap-gutter-xs rounded-none p-gutter-sm">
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
            e o fio preto (22/12/2026, pedido da casa; antes outline-variant)
            fecha a lamina como moldura de desenho, nos dois temas.
            shortcut: o navegador baixa o croqui inteiro para desenhar 96px, e
            o quadro pede um por card; se quadro cheio ficar lento, gerar uma
            miniatura no upload (o salvarCroqui ja reescreve a imagem). */}
        {o.croquiUrl === null ? null : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={o.croquiUrl}
            alt={o.croquiAlt ?? "Croqui da referência"}
            // Sem carregamento preguicoso desde 22/12/2026: o quadro so se mostra
            // quando todas as miniaturas chegaram (ver QuadroOrdens), e a de
            // baixo da rolagem, preguicosa, nunca chegaria.
            decoding="async"
            className="h-auto max-h-36 w-24 shrink-0 rounded-sm bg-white object-contain ring-1 ring-black"
          />
        )}

        <div className="flex min-w-0 flex-1 flex-col gap-gutter-xs self-stretch">
          {/* A referencia e o que a casa procura no card, e desde que o lote
              passou a nascer da ficha ela e a unica chamada dele: o numero da
              OP continua sendo a chave no banco e no historico, mas saiu da
              vista. Por isso ela leva o maior corpo do card — um degrau acima
              do nome da peca. Lote sem ficha — carga antiga ou de teste — diz
              isso em vez de mostrar o numero, que ninguem usa para procurar
              peca. Os tres medidores dividem a linha com ela, encostados na
              direita: sao numero pequeno, e linha propria para eles gastaria
              altura que a miniatura agora pede. */}
          {/* "Ref." e o numero colados pelo espaco inseparavel (22/12/2026).
              Quando os dois nao cabem ao lado dos medidores, quem desce e a
              fileira dos medidores (flex-wrap), e nao metade da referencia; so
              a referencia maior que o card inteiro quebra, pelo
              overflow-wrap:anywhere. */}
          <div className="flex flex-wrap items-start gap-gutter-xs">
            <p className="max-w-full font-headline text-title-md tabular-nums text-on-surface [overflow-wrap:anywhere]">
              {o.referencia === null ? (
                <span className="font-body text-label-sm text-on-surface-variant">Sem referência</span>
              ) : (
                `Ref.\u00a0${o.referencia}`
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
            {o.subtarefas.total === 0 ? null : (
              <span className="inline-flex items-center gap-1 tabular-nums">
                <ListChecks className="size-[14px]" aria-hidden />
                <span aria-hidden>
                  {o.subtarefas.feitas}/{o.subtarefas.total}
                </span>
                <span className="sr-only">
                  {o.subtarefas.feitas} de {o.subtarefas.total} subtarefas feitas
                </span>
              </span>
            )}
            {/* O contador da Conferencia do Pedido: pingo que pulsa e a duracao
                no maior degrau que couber, no lugar do relogio com "hoje". */}
            <span className="inline-flex items-center gap-1.5 tabular-nums text-on-surface">
              <span className="pulso-etapa inline-block size-2 shrink-0 rounded-full bg-primary" aria-hidden />
              {formatarDuracao(naEtapaHa)}
              <span className="sr-only"> nesta etapa</span>
            </span>
            </span>
          </div>

          <h3 className="font-headline text-label-lg text-balance text-on-surface">
            {/* O gatilho e um botao so, com a sobreposicao cobrindo o cartao
                inteiro: clicar em qualquer canto abre, e mesmo assim nao ha
                botao dentro de botao nem um segundo ponto de parada no Tab. */}
            <button
              type="button"
              onClick={() => setAberto(true)}
              aria-label={`${o.peca ?? "Ordem"} — abrir ${o.numero}`}
              className="text-left after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-primary"
            >
              {o.peca ?? (o.primeiraLinha || "Sem peça")}
            </button>
          </h3>

          {/* A oficina, a grade e a contagem de pecas sairam do card em
              29/12/2026, a pedido da casa: as tres seguem no card aberto. */}
          {o.entregaEm === null ? null : (
            // Atraso e texto, nao so cor vermelha: a pilula leva o rotulo.
            <p className="flex items-center justify-end gap-gutter-xs whitespace-nowrap font-body text-body-sm text-on-surface-variant tabular-nums">
              {atrasou ? <StatusPill etapa="atrasado" /> : null}
              {diaDaEntrega(o.entregaEm)}
            </p>
          )}

          {/* As tags em texto e cor, nunca so cor: duas etiquetas de tons
              parecidos nao se distinguiriam. Moram sempre no canto inferior
              direito (29/12/2026): mt-auto desce ate o pe do card quando a
              miniatura e mais alta que o texto. A da marca fecha a fila: a
              ponta da direita e sempre dela, mesmo quando as outras quebram de
              linha. Ela filtra o quadro no clique, e por isso sobe acima da
              sobreposicao que abre o card. */}
          {cor === null && o.tags.length === 0 ? null : (
            <ul className="mt-auto flex flex-wrap items-center justify-end gap-1">
              {o.tags.map((t) => (
                <li
                  key={t.id}
                  style={corDaEtapa(t.cor).style}
                  className={cn("rounded-sm px-2 py-0.5 font-body text-label-sm", corDaEtapa(t.cor).pilula)}
                >
                  {t.nome}
                </li>
              ))}
              {cor === null ? null : (
                <li className="relative z-10 flex">
                  <button
                    type="button"
                    onClick={() => aoFiltrarMarca(cor.slug)}
                    aria-pressed={marcaFiltrada(cor.slug)}
                    title={marcaFiltrada(cor.slug) ? "Mostrar todas as marcas" : `Mostrar só ${cor.nome}`}
                    style={{ backgroundColor: corDaMarca(cor).faixa, color: corDaMarca(cor).tinta }}
                    className="inline-flex min-h-6 items-center gap-1 rounded-sm px-2 font-body text-label-sm hover:underline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary [@media(pointer:coarse)]:min-h-8"
                  >
                    {marcaFiltrada(cor.slug) ? <Check className="size-3" aria-hidden /> : null}
                    {cor.nome}
                  </button>
                </li>
              )}
            </ul>
          )}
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
