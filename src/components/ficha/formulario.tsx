"use client";

import { useId, type ComponentProps, type CSSProperties, type MouseEvent, type ReactNode } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { FichaTecnica } from "@/lib/ficha";
import { deInputData, paraInputData } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * As pecas da ficha NA TELA (23/12/2026): cada aba e um formulario feito
 * destas pecas, e o papel continua sendo a folha dela, que so existe impressa.
 * Moram fora dos folha-*.tsx porque nao sao folha: os portoes de impressao
 * leem aqueles arquivos, e nada daqui sai no papel.
 *
 * A cor do valor segue a da folha: vermelho (text-preenchido) por padrao, como
 * na planilha de origem, e preto onde a folha o escreve preto (VALOR) — datas,
 * medidas, custos. Quem monta o formulario passa `preto` nesses campos.
 */

/** O formulario de uma aba: as secoes empilhadas sobre o fundo arredondado. */
export function Formulario({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div
      className={cn(
        "formulario flex flex-col gap-gutter-sm print:hidden",
        // A primeira e a ultima secao arredondam os cantos de fora,
        // acompanhando o fundo arredondado em volta da ficha.
        "[&>section:first-of-type]:rounded-t-lg [&>section:last-of-type]:rounded-b-lg",
      )}
    >
      {/* O h1 da aba e o cabecalho da folha, que agora so existe no papel. */}
      <h1 className="sr-only">{titulo}</h1>
      {children}
    </div>
  );
}

export function Secao({
  titulo,
  acao,
  className,
  children,
}: {
  titulo: string;
  acao?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={cn("flex min-w-0 flex-col gap-gutter-sm bg-surface-container-lowest px-gutter-lg py-gutter-md", className)}>
      <div className="flex items-center justify-between gap-gutter-sm">
        <h2 id={id} className="font-headline text-title-md text-on-surface">
          {titulo}
        </h2>
        {acao}
      </div>
      {children}
    </section>
  );
}

/** O "+ Coisa" que acrescenta uma linha, embaixo da tabela. */
export function BotaoAdicionar({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <Button variant="adicionar" className="self-start" onClick={onClick}>
      <Plus className="size-4" aria-hidden />
      {children}
    </Button>
  );
}

/** A lista vazia: ajuda de tela, como o AvisoVazio da folha. */
export function Vazio({ children }: { children: ReactNode }) {
  return <p className="font-body text-body-md text-on-surface-variant">{children}</p>;
}

// O titulo sobre a imagem, centrado sobre a caixa: o recuo e a barra lateral
// do Croqui (botao de 2,5rem, respiro e fio).
export function Imagem({ titulo, className, children }: { titulo: string; className?: string; children: ReactNode }) {
  return (
    // A largura e presa a altura da janela: a caixa em pe cresce com a
    // largura, e numa tela baixa a Frente e as Costas passavam da dobra. O
    // teto e a altura livre (a janela menos titulo, legenda e respiro da
    // secao, ~10rem) na proporcao da caixa, mais a barra lateral de icones.
    // A proporcao nao muda, entao a nota cai no mesmo ponto no papel.
    <div className={cn("mx-auto flex w-full min-w-0 max-w-[calc((100dvh_-_10rem)_*_209_/_270_+_3.25rem)] flex-col gap-gutter-xs", className)}>
      <h3 className="pl-[calc(2.5rem+9px)] text-center font-headline text-headline-md text-preenchido">{titulo}</h3>
      <div className="border border-outline-variant">{children}</div>
    </div>
  );
}

// A celula das tabelas: o campo sem moldura propria, porque a moldura e o fio
// da tabela, e o foco marca a celula inteira por dentro.
export const ROTULO_CELULA =
  "bg-surface-container px-gutter-md py-1 font-body text-label-lg font-semibold text-on-surface";
export const ENTRADA_CELULA =
  "w-full min-h-9 bg-transparent px-gutter-md py-1.5 font-body text-body-md text-preenchido placeholder:text-on-surface-variant/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary [@media(pointer:coarse)]:min-h-touch";
const PRETO = "text-on-surface";

/** A grade de celulas com fio entre elas: o cabecalho de identificacao. */
export function Grade({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("grid gap-px border border-outline-variant bg-outline-variant", className)}>{children}</div>;
}

function Celula({ rotulo, className, children }: { rotulo: string; className?: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className={cn("flex min-w-0 flex-col bg-surface-container-lowest", className)}>
      <label htmlFor={id} className={ROTULO_CELULA}>
        {rotulo}
      </label>
      {children(id)}
    </div>
  );
}

export function CelulaTexto({
  rotulo,
  valor,
  aoMudar,
  preto = false,
  className,
  ...resto
}: { rotulo: string; valor: string; aoMudar: (v: string) => void; preto?: boolean; className?: string } & Omit<
  ComponentProps<"input">,
  "value" | "onChange" | "className"
>) {
  return (
    <Celula rotulo={rotulo} className={className}>
      {(id) => (
        <input
          {...resto}
          id={id}
          value={valor}
          onChange={(e) => aoMudar(e.target.value)}
          className={cn(ENTRADA_CELULA, preto && PRETO)}
        />
      )}
    </Celula>
  );
}

export function CelulaData({
  rotulo,
  valor,
  aoMudar,
  className,
}: {
  rotulo: string;
  valor: Date | null;
  aoMudar: (v: Date | null) => void;
  className?: string;
}) {
  return (
    <Celula rotulo={rotulo} className={className}>
      {(id) => (
        <input
          id={id}
          type="date"
          value={paraInputData(valor)}
          onChange={(e) => aoMudar(deInputData(e.target.value))}
          className={cn(ENTRADA_CELULA, PRETO)}
        />
      )}
    </Celula>
  );
}

/** O texto longo: o textarea ocupa a celula, sem alca de redimensionar. */
export function CelulaArea({
  rotulo,
  valor,
  aoMudar,
  linhas = 4,
  maximo,
  preto = false,
  cresce = false,
  placeholder,
  className,
}: {
  rotulo: string;
  valor: string;
  aoMudar: (v: string) => void;
  linhas?: number;
  maximo?: number;
  preto?: boolean;
  // A caixa nasce com `linhas` e cresce com o texto, em vez de reservar de
  // saida a altura do texto mais longo: bloco curto vazio, e nada cortado.
  cresce?: boolean;
  placeholder?: string;
  className?: string;
}) {
  return (
    <Celula rotulo={rotulo} className={className}>
      {(id) => (
        <>
          <textarea
            id={id}
            rows={linhas}
            value={valor}
            maxLength={maximo}
            placeholder={placeholder}
            onChange={(e) => aoMudar(e.target.value)}
            style={cresce ? { minHeight: `calc(${linhas}lh + 0.75rem)` } : undefined}
            className={cn(ENTRADA_CELULA, "flex-1 resize-none", cresce && "[field-sizing:content]", preto && PRETO)}
          />
          {maximo === undefined ? null : (
            <span className="self-end px-gutter-md pb-gutter-xs font-body text-label-sm text-on-surface-variant">
              {valor.length} de {maximo} caracteres
            </span>
          )}
        </>
      )}
    </Celula>
  );
}

/** Valor que vem de outra aba: le-se aqui, edita-se na aba dona. */
export function CelulaLida({ rotulo, valor, preto = false, className }: { rotulo: string; valor: string; preto?: boolean; className?: string }) {
  return (
    <div className={cn("flex min-w-0 flex-col bg-surface-container-lowest", className)}>
      <span className={ROTULO_CELULA}>{rotulo}</span>
      <span className={cn(ENTRADA_CELULA, "flex items-center", preto && PRETO)}>{valor === "" ? "—" : valor}</span>
    </div>
  );
}

/**
 * Cabecalho minimo de identificacao nas abas que nao tem cabecalho proprio:
 * so Referencia e Descricao (pedido de 28/12/2026). O resto e da Protótipo.
 */
export function CabecalhoResumo({ ficha: f }: { ficha: FichaTecnica }) {
  return (
    <Secao titulo="Cabeçalho">
      <Grade className="grid-cols-1 sm:grid-cols-[minmax(10rem,14rem)_1fr]">
        <CelulaLida rotulo="Referência" valor={f.referencia} />
        <CelulaLida rotulo="Descrição" valor={f.descricao} />
      </Grade>
    </Secao>
  );
}

/**
 * Tabela de linhas: os rotulos uma vez so, na faixa de cima, e uma linha por
 * item. `colunas` e o grid-template-columns. No celular rola de lado em vez de
 * virar uma pilha de campos.
 */
export function Tabela({
  rotulo,
  colunas,
  titulos,
  minimo = "40rem",
  children,
}: {
  rotulo: string;
  colunas: string;
  titulos: readonly string[];
  minimo?: string;
  children: ReactNode;
}) {
  const estilo: CSSProperties = { gridTemplateColumns: colunas, minWidth: minimo };
  return (
    <div className="overflow-x-auto">
      <div role="group" aria-label={rotulo} style={estilo} className="grid gap-px border border-outline-variant bg-outline-variant">
        {titulos.map((t, i) => (
          <span key={i} aria-hidden className={ROTULO_CELULA}>
            {t}
          </span>
        ))}
        {children}
      </div>
    </div>
  );
}

/** O campo de uma celula da Tabela: o rotulo acessivel vem por aria-label. */
export function Entrada({
  preto = false,
  className,
  ...resto
}: { preto?: boolean; className?: string } & Omit<ComponentProps<"input">, "className">) {
  return <input {...resto} className={cn(ENTRADA_CELULA, "bg-surface-container-lowest", preto && PRETO, className)} />;
}

/** Celula da Tabela sem campo: um total, um botao, um texto. */
export function Fixa({ className, children }: { className?: string; children?: ReactNode }) {
  return (
    <span className={cn("flex min-h-9 items-center bg-surface-container-lowest [@media(pointer:coarse)]:min-h-touch px-gutter-md font-body text-body-md text-on-surface", className)}>
      {children}
    </span>
  );
}

/**
 * Depois de tirar uma linha da Tabela: o botao some com ela, e o foco iria
 * para a pagina. Vai para o campo pedido (em geral o da linha de cima).
 */
export function focarDepois(e: MouseEvent<HTMLElement>, seletor: string) {
  const tabela = e.currentTarget.closest("[role=group]");
  requestAnimationFrame(() => tabela?.querySelector<HTMLElement>(seletor)?.focus());
}
