"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DataTable, type Coluna } from "@/components/ui/data-table";
import { Field, Input, Select } from "@/components/ui/field";
import { SearchInput } from "@/components/ui/search-input";
import { salvarDevolucao } from "@/lib/acoes-devolucao";
import { formatarNumeroCompra } from "@/lib/compras";
import {
  CODIGOS_OPERACIONAIS,
  MAXIMO_LINHA_DEVOLUCAO,
  STATUS_DEVOLUCAO,
  detalheDoStatusDevolucao,
  faltaParaFinalizar,
  saldoDeCredito,
  valorTotalDevolvido,
  type DevolucaoNaTela,
  type StatusDevolucao,
} from "@/lib/devolucao";
import { SEM_VALOR, deInputData, formatarData, formatarMetros, formatarReais, paraInputData } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * Devolução de pedidos: o que volta para o fornecedor.
 *
 * A LISTA É A DAS CORES REPROVADAS, não a de uma tabela de devoluções. Reprovou
 * na Conferência, aparece aqui no mesmo instante, com a avaria já escrita —
 * sem ninguém precisar cadastrar nada. O que falta é a papelada: nota, datas,
 * valores e com quem se falou, preenchidos clicando na linha.
 *
 * Por isso não existe botão "nova devolução". Uma devolução que nascesse aqui
 * seria papel contra um pedido que ninguém recusou.
 */
/**
 * A segunda linha da coluna "Cor do material": de que pedido e aquela avaria.
 *
 * Uma funcao e nao duas escritas: o texto visivel e o `title` tem de dizer o
 * mesmo, e o `title` so existe porque o visivel esta cortado.
 */
function subtitulo(d: DevolucaoNaTela): string {
  return `${d.corAlpha === "" ? "" : `${d.corAlpha} · `}${formatarNumeroCompra(d.numeroPedido)} · ${d.artigo}`;
}

export function Devolucoes({ devolucoes }: { devolucoes: readonly DevolucaoNaTela[] }) {
  const [termo, setTermo] = useState("");
  const [aberta, setAberta] = useState<DevolucaoNaTela | null>(null);

  const busca = termo.trim().toLowerCase();
  const achadas =
    busca === ""
      ? devolucoes
      : devolucoes.filter((d) =>
          [
            formatarNumeroCompra(d.numeroPedido),
            d.artigo,
            d.fornecedor,
            d.cor,
            d.corAlpha,
            d.notaFiscal,
            d.representante,
            d.descricaoDaAvaria,
            detalheDoStatusDevolucao(d.status).nome,
          ]
            .join(" ")
            .toLowerCase()
            .includes(busca),
        );

  // AS NOVE COLUNAS QUE A CASA PEDIU EM 18/12/2026, nesta ordem, e nenhuma
  // outra. Rolos com avaria, valor unitário, representante e saldo de crédito
  // saíram da tabela — continuam na ficha, que é onde se preenchem; o saldo
  // continua derivado lá, não virou coluna de banco por sair daqui.
  const colunas: Coluna<DevolucaoNaTela>[] = [
    {
      chave: "cor",
      titulo: "Cor do material",
      celula: (d) => (
        // A ficha abre pela cor, que é a primeira coluna desde que o Pedido
        // saiu: a linha inteira é clicável, mas só um controle de verdade
        // chega pelo teclado e se anuncia.
        // O pedido e o artigo descem como subtítulo, e não como coluna: sem
        // eles duas cores iguais de pedidos diferentes viram duas linhas
        // idênticas, e nada na tela diria de quem é cada avaria.
        <button
          type="button"
          onClick={() => setAberta(d)}
          // TETO DE LARGURA E CORTE, nao quebra de linha: medido em 18/12/2026
          // com um codigo de referencia de 120 caracteres SEM ESPACO no nome da
          // cor. Sem teto, essa linha unica esticava a coluna para 860px e
          // empurrava "Status do processo" para fora da tela — a coluna que
          // quem confere usa para triar. O valor inteiro fica no `title` e na
          // ficha, que e onde se le por extenso.
          className="flex w-full max-w-[22rem] flex-col text-left rounded-sm hover:underline focus-visible:outline-2 focus-visible:outline-primary"
        >
          <span className="w-full truncate" title={d.cor}>
            {d.cor}
          </span>
          {/* O artigo e o MESMO em todas as linhas de um pedido: inteiro, ele
              se repetia por seis linhas e enchia a coluna de ruido. Cortado, o
              caso comum ("Linho Misto") aparece todo e o patologico para de
              mandar na tabela. */}
          <span className="w-full truncate font-body text-label-sm text-on-surface-variant" title={subtitulo(d)}>
            {subtitulo(d)}
          </span>
          <span className="sr-only">— abrir a ficha da devolução</span>
        </button>
      ),
    },
    {
      chave: "notaFiscal",
      titulo: "NF de devolução",
      // Mesma regua da "Descricao da avaria", que ja cortava: a nota e um
      // identificador, o comeco distingue, e uma NF de 117 caracteres quebrava
      // em quatro linhas de mono enquanto a vizinha cortava em uma.
      celula: (d) =>
        d.notaFiscal === "" ? (
          SEM_VALOR
        ) : (
          <span className="block max-w-[14rem] truncate font-mono text-mono-sm" title={d.notaFiscal}>
            {d.notaFiscal}
          </span>
        ),
    },
    { chave: "devolvidaEm", titulo: "Data da devolução", celula: (d) => formatarData(d.devolvidaEm) },
    {
      chave: "metros",
      titulo: "Metros",
      numerica: true,
      // "99.999.999,00" numa linha e "m" sozinho na outra: a unidade seguia o
      // numero ate a metragem no teto do schema caber apertada.
      celula: (d) => <span className="whitespace-nowrap">{formatarMetros(d.metros)}</span>,
    },
    {
      chave: "total",
      titulo: "Valor total devolvido",
      numerica: true,
      // Derivado na hora, como o total do pedido: guardado, discordaria da
      // metragem no dia em que alguém corrigisse a metragem.
      celula: (d) => formatarReais(valorTotalDevolvido(d)),
    },
    { chave: "pagoEm", titulo: "Data do pagamento", celula: (d) => formatarData(d.pagoEm) },
    {
      chave: "avaria",
      titulo: "Descrição da avaria",
      celula: (d) =>
        d.descricaoDaAvaria === "" ? (
          SEM_VALOR
        ) : (
          // Escrita na Conferência, no momento da reprovação: aqui ela só se
          // lê. Editá-la daqui faria o motivo da reprovação mudar depois do
          // fato, sem rastro.
          <span className="block max-w-[18rem] truncate" title={d.descricaoDaAvaria}>
            {d.descricaoDaAvaria}
          </span>
        ),
    },
    {
      chave: "codigo",
      titulo: "Código operacional",
      numerica: true,
      celula: (d) => (d.codigoOperacional === null ? SEM_VALOR : d.codigoOperacional),
    },
    {
      chave: "status",
      titulo: "Status do processo",
      celula: (d) => {
        const s = detalheDoStatusDevolucao(d.status);
        return (
          <span
            title={s.descricao}
            className={cn("inline-flex items-center rounded-sm px-2 py-0.5 font-body text-label-sm", s.pilula)}
          >
            {s.nome}
          </span>
        );
      },
    },
  ];

  return (
    <>
      <div className="flex flex-wrap items-center gap-gutter-md">
        <SearchInput
          rotulo="Buscar devolução"
          placeholder="Pedido, artigo, fornecedor, cor, nota ou avaria"
          value={termo}
          onChange={(e) => setTermo(e.target.value)}
          // 26rem e nao as 22rem do painel ao lado: esta dica e mais longa e
          // saia cortada em "avar". Medida com a fonte da casa, ela pede 286px
          // e 22rem deixavam 290px — folga de 4px, que na tela nao e folga.
          className="w-full sm:w-[26rem]"
        />
      </div>

      <Card>
        <DataTable
          legenda="Devolução de pedidos: cores reprovadas na conferência"
          colunas={colunas}
          linhas={[...achadas]}
          chaveDe={(d) => `${d.compraId}:${d.posicao}`}
          vazio={
            busca === ""
              ? {
                  titulo: "Nenhuma devolução",
                  descricao:
                    "As linhas aparecem aqui sozinhas quando uma cor é reprovada na Conferência do Pedido. Não se cadastra devolução por aqui.",
                }
              : {
                  titulo: "Nenhuma devolução encontrada",
                  descricao: `Nada combina com “${termo.trim()}”. A busca procura pelo pedido, pelo artigo, pelo fornecedor, pela cor, pela nota, pelo representante, pela avaria e pelo status.`,
                }
          }
        />
      </Card>

      {aberta === null ? null : <FichaDaDevolucao devolucao={aberta} aoFechar={() => setAberta(null)} />}
    </>
  );
}

/** Os campos do formulário, como texto — é assim que o navegador os entrega. */
type Campos = {
  notaFiscal: string;
  devolvidaEm: string;
  rolosAvariados: string;
  metros: string;
  valorUnitario: string;
  representante: string;
  pagoEm: string;
  codigoOperacional: string;
  status: StatusDevolucao;
};

const paraCampos = (d: DevolucaoNaTela): Campos => ({
  notaFiscal: d.notaFiscal,
  devolvidaEm: paraInputData(d.devolvidaEm),
  rolosAvariados: d.rolosAvariados === null ? "" : String(d.rolosAvariados),
  // Ponto vira vírgula na ida: o campo é lido por gente, e o parser de volta é
  // o mesmo pt-BR do Registro de compras.
  metros: d.metros === null ? "" : String(d.metros).replace(".", ","),
  valorUnitario: d.valorUnitario === null ? "" : String(d.valorUnitario).replace(".", ","),
  representante: d.representante,
  pagoEm: paraInputData(d.pagoEm),
  codigoOperacional: d.codigoOperacional === null ? "" : String(d.codigoOperacional),
  status: d.status,
});

/**
 * A papelada de uma devolução.
 *
 * O que a Conferência gravou (pedido, cor, avaria) aparece em cima, só de
 * leitura: o motivo da reprovação é do momento em que o rolo foi recusado, e
 * reescrevê-lo daqui mudaria o fato depois do fato.
 */
function FichaDaDevolucao({
  devolucao,
  aoFechar,
}: {
  devolucao: DevolucaoNaTela;
  aoFechar: () => void;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [campos, setCampos] = useState<Campos>(() => paraCampos(devolucao));
  const [erros, setErros] = useState<string[]>([]);
  const [gravando, comecar] = useTransition();

  useEffect(() => {
    const d = dialogo.current;
    if (d && !d.open) d.showModal();
  }, []);

  const mudar = <K extends keyof Campos>(chave: K, valor: Campos[K]) => {
    setCampos((c) => ({ ...c, [chave]: valor }));
    // O erro do servidor é sobre o que foi enviado, não sobre o que está na
    // tela agora: mantê-lo depois da correção acusaria um problema já
    // resolvido, e o usuário leria duas queixas sobre o mesmo campo.
    setErros([]);
  };

  // A mesma conta da tabela, com o que está digitado agora: quem preenche vê o
  // crédito mudar enquanto digita, em vez de descobrir depois de salvar.
  const comoFicaria = {
    metros: campos.metros.trim() === "" ? null : Number(campos.metros.replace(",", ".")),
    valorUnitario: campos.valorUnitario.trim() === "" ? null : Number(campos.valorUnitario.replace(",", ".")),
    pagoEm: deInputData(campos.pagoEm),
  };
  const falta = faltaParaFinalizar({
    notaFiscal: campos.notaFiscal,
    devolvidaEm: deInputData(campos.devolvidaEm),
    ...comoFicaria,
  });

  const salvar = () =>
    comecar(async () => {
      const r = await salvarDevolucao({
        compraId: devolucao.compraId,
        posicao: devolucao.posicao,
        notaFiscal: campos.notaFiscal,
        devolvidaEm: deInputData(campos.devolvidaEm),
        rolosAvariados: campos.rolosAvariados,
        metros: campos.metros,
        valorUnitario: campos.valorUnitario,
        representante: campos.representante,
        pagoEm: deInputData(campos.pagoEm),
        codigoOperacional: campos.codigoOperacional,
        status: campos.status,
      });
      if (r.ok) {
        dialogo.current?.close();
        return;
      }
      setErros(r.erros);
    });

  return (
    <dialog
      ref={dialogo}
      onClose={aoFechar}
      aria-labelledby="devolucao-titulo"
      className="m-auto w-[min(40rem,92vw)] bg-surface-container-lowest text-on-surface rounded-md p-0 backdrop:bg-inverse-surface/40 open:flex flex-col"
    >
      <div className="flex items-center justify-between gap-gutter-md border-b border-outline-variant px-gutter-lg py-gutter-md">
        <div className="flex items-baseline gap-gutter-sm min-w-0">
          <h2 id="devolucao-titulo" className="font-headline text-headline-md truncate">
            Devolução
          </h2>
          <span className="font-mono text-mono-sm text-on-surface-variant shrink-0">
            {formatarNumeroCompra(devolucao.numeroPedido)}
          </span>
        </div>
        <Button variant="icon" size="icon" onClick={() => dialogo.current?.close()} aria-label="Fechar">
          <X className="size-[18px]" aria-hidden />
        </Button>
      </div>

      <div className="px-gutter-lg py-gutter-md flex flex-col gap-gutter-md overflow-y-auto">
        <dl className="grid grid-cols-2 gap-gutter-sm font-body text-body-sm">
          <div>
            <dt className="text-label-sm text-on-surface-variant">Artigo</dt>
            <dd>
              {devolucao.artigo} · {devolucao.fornecedor}
            </dd>
          </div>
          <div>
            <dt className="text-label-sm text-on-surface-variant">Cor do material</dt>
            <dd>
              {devolucao.cor}
              {devolucao.corAlpha === "" ? "" : ` · ${devolucao.corAlpha}`}
            </dd>
          </div>
          <div>
            <dt className="text-label-sm text-on-surface-variant">Reprovada em</dt>
            <dd>
              {formatarData(devolucao.reprovadaEm)}
              {devolucao.etapaDaReprovacao === "" ? "" : ` · ${devolucao.etapaDaReprovacao}`}
            </dd>
          </div>
          <div>
            <dt className="text-label-sm text-on-surface-variant">Descrição da avaria</dt>
            <dd>{devolucao.descricaoDaAvaria === "" ? SEM_VALOR : devolucao.descricaoDaAvaria}</dd>
          </div>
        </dl>

        <div className="grid gap-gutter-md sm:grid-cols-2">
          <Field label="Nota fiscal de devolução">
            {(props) => (
              <Input
                {...props}
                maxLength={MAXIMO_LINHA_DEVOLUCAO}
                value={campos.notaFiscal}
                onChange={(e) => mudar("notaFiscal", e.target.value)}
              />
            )}
          </Field>
          <Field label="Data da devolução">
            {(props) => (
              <Input
                {...props}
                type="date"
                value={campos.devolvidaEm}
                onChange={(e) => mudar("devolvidaEm", e.target.value)}
              />
            )}
          </Field>
          <Field label="Quantidade de rolos com avaria">
            {(props) => (
              <Input
                {...props}
                inputMode="numeric"
                value={campos.rolosAvariados}
                onChange={(e) => mudar("rolosAvariados", e.target.value)}
              />
            )}
          </Field>
          <Field label="Quantidade em metros">
            {(props) => (
              <Input
                {...props}
                inputMode="decimal"
                value={campos.metros}
                onChange={(e) => mudar("metros", e.target.value)}
              />
            )}
          </Field>
          <Field label="Valor unitário">
            {(props) => (
              <Input
                {...props}
                inputMode="decimal"
                value={campos.valorUnitario}
                onChange={(e) => mudar("valorUnitario", e.target.value)}
              />
            )}
          </Field>
          <Field label="Representante comercial">
            {(props) => (
              <Input
                {...props}
                maxLength={MAXIMO_LINHA_DEVOLUCAO}
                value={campos.representante}
                onChange={(e) => mudar("representante", e.target.value)}
              />
            )}
          </Field>
          <Field label="Data do pagamento">
            {(props) => (
              <Input {...props} type="date" value={campos.pagoEm} onChange={(e) => mudar("pagoEm", e.target.value)} />
            )}
          </Field>
          <Field label="Código operacional">
            {(props) => (
              <Select
                {...props}
                value={campos.codigoOperacional}
                onChange={(e) => mudar("codigoOperacional", e.target.value)}
              >
                {/* Sem nome porque os quatro não têm nome na casa. O número é o
                    que o usuário conhece; o rótulo entra aqui quando existir. */}
                <option value="">—</option>
                {CODIGOS_OPERACIONAIS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Status do processo">
            {(props) => (
              <Select
                {...props}
                value={campos.status}
                onChange={(e) => mudar("status", e.target.value as StatusDevolucao)}
              >
                {STATUS_DEVOLUCAO.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nome}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>

        <dl className="flex flex-wrap gap-gutter-lg border-t border-outline-variant pt-gutter-md font-body">
          <div>
            <dt className="text-label-sm text-on-surface-variant">Valor total devolvido</dt>
            <dd className="font-headline text-title-md tabular">{formatarReais(valorTotalDevolvido(comoFicaria))}</dd>
          </div>
          <div>
            <dt className="text-label-sm text-on-surface-variant">Saldo de crédito</dt>
            <dd className="font-headline text-title-md tabular">{formatarReais(saldoDeCredito(comoFicaria))}</dd>
          </div>
        </dl>

        {/* Avisa antes de o servidor recusar: finalizar sem nota nem pagamento
            marcaria como resolvida uma conversa que não começou. Cala quando o
            servidor já falou — os dois dizem a mesma frase, e repetida ela
            parece dois problemas. */}
        {campos.status === "finalizado" && falta.length > 0 && erros.length === 0 ? (
          <p className="font-body text-body-sm text-error">Para finalizar, falta preencher {falta.join(", ")}.</p>
        ) : null}

        {erros.length === 0 ? null : (
          <ul role="alert" className="flex flex-col gap-1 font-body text-body-sm text-error">
            {erros.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex justify-end gap-gutter-sm border-t border-outline-variant px-gutter-lg py-gutter-md">
        <Button variant="ghost" onClick={() => dialogo.current?.close()}>
          Cancelar
        </Button>
        <Button onClick={salvar} disabled={gravando}>
          {gravando ? "Salvando…" : "Salvar"}
        </Button>
      </div>
    </dialog>
  );
}
