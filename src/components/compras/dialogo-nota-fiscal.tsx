"use client";

import { useEffect, useRef, useState } from "react";
import { FileText, Paperclip, X } from "lucide-react";
import { Button, estiloBotao } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { anexarNotaFiscal, enviarNota } from "@/lib/acoes-compras";
import {
  formatarNumeroCompra,
  formatarQuantidadeDoPedido,
  rotuloDoCampo,
  type CompraNaTela,
} from "@/lib/compras";
import { cn } from "@/lib/utils";

/**
 * O papel da nota fiscal, grampeado ao pedido.
 *
 * Dialogo proprio e nao mais um passo da folha: a nota chega semanas depois
 * do pedido, por quem recebe a mercadoria, e atravessar artigo, cores e
 * negociacao para digitar um numero faria o conferente abrir o que nao quer
 * mexer. Por isso ele tambem grava sozinho (anexarNotaFiscal), sem passar
 * pelo editarCompra, que apaga e recria as cores.
 *
 * O arquivo sobe antes da gravacao, como a amostra da cor: quem escolhe o
 * papel ve na hora se o cofre aceitou, em vez de descobrir no "Salvar".
 */
export function DialogoNotaFiscal({
  compra,
  aoFechar,
  aoGravar,
}: {
  compra: CompraNaTela;
  aoFechar: () => void;
  aoGravar: () => void;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [numero, setNumero] = useState(compra.notaFiscal);
  const [url, setUrl] = useState(compra.notaFiscalUrl);
  // As posicoes que a doca marcou. Comeca no que o banco ja tem, e nao vazio:
  // reabrir o modal para corrigir o numero da nota nao pode desmarcar o que
  // ja foi conferido.
  const [chegaram, setChegaram] = useState<number[]>(() =>
    compra.cores.filter((c) => c.chegou).map((c) => c.posicao),
  );
  const [enviando, setEnviando] = useState(false);
  const [gravando, setGravando] = useState(false);
  const [erros, setErros] = useState<string[]>([]);

  useEffect(() => {
    const el = dialogo.current;
    if (el && !el.open) el.showModal();
  }, []);

  const subir = async (arquivo: File) => {
    setEnviando(true);
    setErros([]);
    const dados = new FormData();
    dados.set("nota", arquivo);
    const r = await enviarNota(dados);
    setEnviando(false);
    // Só o endereço devolvido pelo cofre entra no estado: o nome que veio do
    // disco de quem anexou não é endereço de coisa nenhuma aqui dentro.
    if (r.ok) setUrl(r.url);
    else setErros([r.erro]);
  };

  const gravar = async () => {
    setGravando(true);
    setErros([]);
    const r = await anexarNotaFiscal(compra.id, { notaFiscal: numero, notaFiscalUrl: url, chegaram });
    setGravando(false);
    if (r.ok) {
      aoGravar();
      dialogo.current?.close();
    } else setErros(r.erros);
  };

  return (
    <dialog
      ref={dialogo}
      onClose={aoFechar}
      aria-labelledby="nota-fiscal-titulo"
      className="m-auto w-[min(32rem,92vw)] bg-surface-container-lowest text-on-surface rounded-md p-0 backdrop:bg-inverse-surface/40 open:flex flex-col"
    >
      <div className="flex items-center justify-between gap-gutter-md border-b border-outline-variant px-gutter-lg py-gutter-md">
        <div className="flex items-baseline gap-gutter-sm min-w-0">
          <h2 id="nota-fiscal-titulo" className="font-headline text-headline-md truncate">
            Nota fiscal
          </h2>
          <span className="font-mono text-mono-sm text-on-surface-variant shrink-0">
            {formatarNumeroCompra(compra.numero)}
          </span>
        </div>
        <Button variant="icon" size="icon" onClick={() => dialogo.current?.close()} aria-label="Fechar">
          <X className="size-[18px]" aria-hidden />
        </Button>
      </div>

      <div className="px-gutter-lg py-gutter-md flex flex-col gap-gutter-md">
        <Field label={rotuloDoCampo("notaFiscal", compra.tipo)}>
          {(props) => <Input {...props} value={numero} onChange={(e) => setNumero(e.target.value)} />}
        </Field>

        <div className="flex flex-col gap-gutter-sm">
          <p className="font-body text-label-sm text-on-surface-variant">Arquivo da nota</p>
          {url === "" ? (
            <p className="font-body text-body-md text-on-surface-variant">Nenhum arquivo anexado.</p>
          ) : (
            // Abre em aba própria: o PDF do cofre baixa em vez de desenhar, e
            // trocar a aba do sistema por um download perderia o que está
            // digitado aqui.
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-gutter-xs font-body text-body-md text-primary hover:underline w-fit"
            >
              <FileText className="size-[16px]" aria-hidden />
              Abrir a nota anexada
            </a>
          )}
          {/* <label> e não <Button>: o seletor de arquivo só abre a partir do
              próprio input, como a amostra da cor e a planilha fazem. */}
          <label className={cn(estiloBotao({ variant: "secondary", size: "sm" }), "cursor-pointer w-fit")}>
            <Paperclip className="size-[16px]" aria-hidden />
            {enviando ? "Enviando…" : url === "" ? "Escolher arquivo" : "Trocar arquivo"}
            <input
              type="file"
              accept="image/*,application/pdf,.pdf"
              className="sr-only"
              disabled={enviando}
              onChange={(e) => {
                const a = e.target.files?.[0];
                if (a) void subir(a);
                // Sem isto, o mesmo arquivo escolhido de novo não dispara
                // change nenhum — e quem errou e corrigiu não consegue repetir.
                e.target.value = "";
              }}
            />
          </label>
          {url === "" ? null : (
            // Trocar cobre quem anexou o arquivo errado; isto cobre quem
            // anexou no PEDIDO errado, que nao tinha saida nenhuma. So solta
            // a referencia: o arquivo fica no cofre, endereçado pelo conteudo
            // como o croqui, e apaga-lo daqui derrubaria a nota de qualquer
            // outro pedido que tenha subido o mesmo documento.
            <Button
              variant="ghost"
              size="sm"
              className="w-fit text-error"
              disabled={enviando}
              onClick={() => setUrl("")}
            >
              Tirar o arquivo
            </Button>
          )}
          <p className="font-body text-label-sm text-on-surface-variant">Imagem ou PDF, até 12 MB.</p>
        </div>

        {/* O que chegou de fato, marcado item a item.
            Anexar a nota e receber a mercadoria sao o mesmo momento na doca, e
            antes disto nao havia onde dizer que chegaram 2 das 3 cores: o
            pedido so virava recebido pela folha de edicao, que apaga e recria
            as cores. Vale para tecido e para aviamento — a mesma linha, o que
            muda e so a unidade. */}
        <fieldset className="flex flex-col gap-gutter-sm">
          <legend className="font-body text-label-sm text-on-surface-variant">
            {compra.tipo === "aviamento" ? "Aviamentos que chegaram" : "Cores que chegaram"}
          </legend>
          {compra.cores.length === 0 ? (
            <p className="font-body text-body-md text-on-surface-variant">Este pedido não tem linhas.</p>
          ) : (
            <ul className="flex flex-col gap-gutter-xs">
              {compra.cores.map((cor) => {
                const marcada = chegaram.includes(cor.posicao);
                return (
                  <li key={cor.posicao}>
                    <label className="flex items-center gap-gutter-sm min-h-touch cursor-pointer rounded-md border border-outline-variant px-gutter-sm py-gutter-xs hover:bg-surface-container-low">
                      <input
                        type="checkbox"
                        checked={marcada}
                        onChange={() =>
                          setChegaram((atual) =>
                            marcada ? atual.filter((p) => p !== cor.posicao) : [...atual, cor.posicao],
                          )
                        }
                        className="size-4 shrink-0 accent-primary"
                      />
                      <span className="flex flex-col min-w-0">
                        <span className="font-body text-body-md truncate">{cor.corFornecedor}</span>
                        <span className="font-body text-label-sm text-on-surface-variant truncate">
                          {cor.corAlpha === "" ? "sem cor no sistema" : cor.corAlpha} ·{" "}
                          {formatarQuantidadeDoPedido(compra.tipo, cor.quantidade ?? 0)}
                        </span>
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="font-body text-label-sm text-on-surface-variant">
            {chegaram.length} de {compra.cores.length} marcadas. O pedido vira recebido quando todas estiverem.
          </p>
        </fieldset>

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
      </div>

      <div className="flex items-center justify-end gap-gutter-sm border-t border-outline-variant px-gutter-lg py-gutter-md">
        <Button variant="ghost" onClick={() => dialogo.current?.close()}>
          Cancelar
        </Button>
        <Button onClick={() => void gravar()} carregando={gravando} disabled={enviando}>
          Salvar
        </Button>
      </div>
    </dialog>
  );
}
