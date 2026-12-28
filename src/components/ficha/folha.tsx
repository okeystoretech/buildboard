"use client";

import { useId, type MouseEventHandler, type ReactNode } from "react";
import { X } from "lucide-react";
import { formatarData, paraInputData, deInputData, textoOuTraco } from "@/lib/format";
import type { FichaTecnica } from "@/lib/ficha";
import { marcaPorNome } from "@/lib/marcas";
import { cn } from "@/lib/utils";

// A folha usa o truque de grade com gap de 1px: o fundo do container aparece
// entre as celulas e vira o fio. Borda por celula daria fio duplo nos encontros.
// A classe "fio" nao e do Tailwind: e o gancho que o @media print usa para
// devolver a cor do fio, que a regra de fundo branco da impressao apagaria.
export const GRADE_FIO = "fio gap-px bg-outline-variant";

export const ENTRADA =
  // O valor preenchido e vermelho, como na planilha de origem: separa na hora o
// que a pessoa escreveu do que a folha ja trazia impresso.
"w-full min-w-0 bg-surface-container-lowest px-gutter-sm py-2 min-h-touch font-body text-body-md text-preenchido " +
  "placeholder:text-on-surface-variant/70 border-0 " +
  // O anel em `focus:` e por extenso. `focus-visible:` nao pega o campo de
  // data, onde o Chrome foca o pedaco de dentro (dia, mes, ano), e ele ficava
  // sem anel pelo Tab. E `outline-2 outline-primary` nao bastam: o twMerge
  // desta versao le `outline` como largura e joga fora o estilo solido.
  "focus:[outline:2px_solid_hsl(var(--primary))] focus:[outline-offset:-2px]";

// A tinta dos valores da folha. Na planilha de origem o vermelho marca o que
// identifica a peca — referencia, descricao, colecao, os tecidos, as partes do
// molde —, e nao "campo preenchido": medida e custo sao pretos la. Aqui a
// identificacao vive na faixa da marca, entao a folha que so tem numero de
// trabalho fica preta inteira.
export const VALOR = "text-on-surface";

// Valor que a folha calcula e ninguem digita: a diferenca do molde, o total da
// linha, o total da peca. Negrito porque e o numero que a pessoa veio ler — na
// planilha a Diferenca e o Piloto, que sao as duas colunas derivadas da folha
// do molde, tambem saem em negrito, e a coluna digitada ao lado delas nao.
export const RESULTADO = "font-semibold";

export function Faixa({
  children,
  className,
  nivel = "h2",
}: {
  children: ReactNode;
  className?: string;
  nivel?: "h1" | "h2" | "h3";
}) {
  const Tag = nivel;
  return (
    <Tag
      className={cn(
        "faixa bg-surface-container-high text-on-surface font-headline text-title-md text-center px-gutter-sm py-1.5",
        className,
      )}
    >
      {children}
    </Tag>
  );
}

function Celula({
  id,
  rotulo,
  children,
  rotuloEstreito = false,
  className,
}: {
  // Sem id a celula nao tem campo dentro: o rotulo vira <div>, porque <label>
  // apontando para nada e anunciado solto pelo leitor de tela.
  id?: string;
  rotulo: string;
  children: ReactNode;
  rotuloEstreito?: boolean;
  className?: string;
}) {
  const Rotulo = id === undefined ? "div" : "label";
  return (
    <div
      className={cn(
        "grid",
        // 6,5rem e a medida do rotulo por extenso ("Ticket de produção"). Onde
        // o rotulo e so o numero da chamada, isso rouba largura do texto, que
        // e o que a pessoa precisa ler.
        rotuloEstreito ? "grid-cols-[minmax(2.25rem,auto)_1fr]" : "grid-cols-[minmax(6.5rem,auto)_1fr]",
        GRADE_FIO,
        className,
      )}
    >
      {/* `rotulo-celula` porque este elemento nem sempre e um <label>: sem id
          dentro, ele sai como <div> (CampoLido), e a regra de impressao, que
          lista `label`, nao o alcancava — cada fileira do cabecalho levava os
          16px de respiro de tela para o papel. Classe, e nao a tag, porque a
          tag muda conforme a celula tem campo ou nao. */}
      <Rotulo
        htmlFor={id}
        className="rotulo-celula flex items-center bg-surface-container px-gutter-sm py-2 font-body text-label-lg text-on-surface"
      >
        {rotulo}
      </Rotulo>
      {children}
    </div>
  );
}

/**
 * Rotulo e valor, sem campo: o valor vem de outra aba e so se le aqui.
 *
 * Nao e <input disabled>: campo desabilitado parece algo que se destrava, e
 * sai do caminho do teclado. Texto puro diz o que e — para editar, a aba dona.
 */
export function CampoLido({
  rotulo,
  valor,
  className,
}: {
  rotulo: string;
  valor: string;
  className?: string;
}) {
  return (
    <Celula rotulo={rotulo} className={className}>
      {/* `valor-impresso` tambem aqui, e nao so no gemeo do CampoTexto: este
          span e o valor DE VERDADE, nao um gemeo — o campo so de leitura nao
          tem <input> para esconder. Sem a classe ele fica de fora da regra de
          impressao e leva para o papel o alvo de toque de 44px, que e o que
          inchava o cabecalho da Ficha Tecnica (10 celulas, 3 fileiras). */}
      <span className={cn(ENTRADA, "valor-impresso whitespace-pre-wrap break-words")}>{valor}</span>
    </Celula>
  );
}

/**
 * O valor como texto, so para o papel.
 *
 * <input> nunca quebra linha: o que nao cabe na largura da celula desaparece
 * para fora da borda, sem reticencia e sem aviso. Na tela isso e so rolagem
 * dentro do campo; no papel e dado que a faccao nao recebe — composicao de
 * tecido ou instrucao de costura cortada e defeito de contrato.
 *
 * Gemeo escondido e nao render condicional porque a midia e do CSS e nao do
 * React: a mesma pagina e tela e papel ao mesmo tempo, e a escolha so
 * acontece na hora de imprimir. `aria-hidden` para o leitor de tela nao
 * anunciar o valor duas vezes — o campo de verdade continua sendo o input.
 *
 * `display:none` o tira do fluxo na tela, entao ele nao ocupa celula de
 * grade nem linha de tabela enquanto ninguem imprime.
 *
 * A classe `valor-impresso` nao e do Tailwind: e o gancho que o @media print
 * usa para compactar este texto junto com label, input e textarea. Fora
 * dessa regra, cada celula ganharia o respiro de tela e o alvo de toque de
 * 44px de volta.
 */
export function ValorImpresso({ valor, className }: { valor: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(ENTRADA, "valor-impresso hidden print:block whitespace-pre-wrap break-words", className)}
    >
      {valor}
    </span>
  );
}

/**
 * O aviso de lista vazia: "Nenhum aviamento. Use “Aviamento”…".
 *
 * `nao-imprime` porque o aviso e ajuda de tela: ele manda clicar num botao que
 * no papel nao existe, e impresso le-se como conteudo da ficha — a mesma razao
 * pela qual a dica cinza dos campos sai transparente. Lista sem linha sai em
 * branco, que e a verdade.
 *
 * Componente, e nao a classe repetida em cada folha, porque repetida ela ja
 * falhou: das dez listas da ficha, cinco levavam `nao-imprime` e cinco nao, e
 * o aviso saia impresso no Descritivo, nas duas folhas de Medidas, na
 * Operacional e no Pre Custo.
 */
export function AvisoVazio({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p
      className={cn(
        "nao-imprime border-t border-outline-variant px-gutter-sm py-gutter-md font-body text-body-md text-on-surface-variant",
        className,
      )}
    >
      {children}
    </p>
  );
}

export function CampoTexto({
  rotulo,
  valor,
  aoMudar,
  placeholder,
  inputMode,
  unidade,
  rotuloEstreito,
  className,
}: {
  rotulo: string;
  valor: string;
  aoMudar: (v: string) => void;
  placeholder?: string;
  inputMode?: "text" | "decimal";
  unidade?: string;
  rotuloEstreito?: boolean;
  className?: string;
}) {
  const id = useId();
  return (
    <Celula id={id} rotulo={rotulo} rotuloEstreito={rotuloEstreito} className={className}>
      <input
        id={id}
        type="text"
        value={valor}
        placeholder={placeholder}
        inputMode={inputMode}
        aria-describedby={unidade ? `${id}-un` : undefined}
        onChange={(e) => aoMudar(e.target.value)}
        className={cn(ENTRADA, "print:hidden")}
      />
      <ValorImpresso valor={valor} />
      {unidade ? (
        <span id={`${id}-un`} className="sr-only">
          {unidade}
        </span>
      ) : null}
    </Celula>
  );
}

export function CampoData({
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
  const id = useId();
  return (
    <Celula id={id} rotulo={rotulo} className={className}>
      <input
        id={id}
        type="date"
        value={paraInputData(valor)}
        onChange={(e) => aoMudar(deInputData(e.target.value))}
        className={cn(ENTRADA, "print:hidden")}
      />
      {/* O <input type="date"> vazio desenha "dd/mm/aaaa" sozinho. Nao e
          placeholder, entao a regra que apaga a dica no papel nao o alcanca, e
          impresso ele se le como a data de liberacao. Gemeo de texto, como no
          CampoTexto: sem data o campo sai em branco, que e a verdade. */}
      <ValorImpresso valor={valor === null ? "" : formatarData(valor)} />
    </Celula>
  );
}

export function CampoArea({
  rotulo,
  valor,
  aoMudar,
  linhas = 7,
  maximo,
  className,
}: {
  rotulo: string;
  valor: string;
  aoMudar: (v: string) => void;
  linhas?: number;
  // Teto de caracteres. So vale onde o papel corta: o <textarea> impresso nao
  // rola, entao o que passa das `linhas` some da folha sem aviso nenhum.
  maximo?: number;
  className?: string;
}) {
  const id = useId();
  return (
    <>
      <label htmlFor={id} className="sr-only">
        {rotulo}
      </label>
      <textarea
        id={id}
        rows={linhas}
        maxLength={maximo}
        value={valor}
        onChange={(e) => aoMudar(e.target.value)}
        className={cn(ENTRADA, "resize-y", className)}
      />
    </>
  );
}

// Toda aba imprime o logotipo da marca no topo, o mesmo do alto da ficha na
// tela, numa barra branca no lugar da faixa colorida (pedido de 23/12/2026,
// que tirou dali tambem o nome da aba, a descricao e a referencia). Marca sem
// logotipo (desconhecida) sai com o nome escrito na fonte da marca.
//
// Com `ficha`, a identificacao da peca vem logo abaixo, a mesma do Cabecalho
// da tela, Referencia e Descricao (pedido de 28/12/2026): folha solta na
// producao tem de dizer de que peca e. Prototipo e Tecnica tem cabecalho completo proprio e nao a passam.
export function CabecalhoFolha({ marca, ficha: f }: { marca: string; ficha?: FichaTecnica }) {
  const daMarca = marcaPorNome(marca);
  const logo = (
    <h1 className="flex items-center justify-center border border-outline-variant bg-surface-container-lowest px-gutter-sm py-1.5 text-on-surface">
      {daMarca === null ? (
        <span className="font-marca text-headline-md papel:text-title-md leading-tight">{textoOuTraco(marca)}</span>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- mesmo <img> do alto da ficha: arquivo estatico pequeno, sem otimizacao a ganhar
        <img src={`/marcas/${daMarca.slug}.png`} alt={daMarca.nome} className="h-8 w-auto print:h-[7mm]" />
      )}
    </h1>
  );
  if (f === undefined) return logo;
  return (
    <>
      {logo}
      <div className={cn("grid grid-cols-1 md:grid-cols-[1fr_3fr] papel:grid-cols-[1fr_3fr]", GRADE_FIO, "border border-outline-variant")}>
        <CampoLido rotulo="Referência" valor={f.referencia} />
        <CampoLido rotulo="Descrição" valor={f.descricao} />
      </div>
    </>
  );
}

// Valor que a folha mostra mas nao edita: o total de uma linha do pre-custo e
// quantidade vezes valor, e um <input> ali convidaria a digitar por cima de
// uma conta.
export function CampoCalculado({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className={cn("grid grid-cols-[minmax(6.5rem,auto)_1fr]", GRADE_FIO)}>
      <span className="flex items-center bg-surface-container px-gutter-sm py-2 font-body text-label-lg text-on-surface">
        {rotulo}
      </span>
      <output
        className={cn(
          "flex items-center bg-surface-container-lowest px-gutter-sm py-2 font-body text-body-md tabular-nums",
          VALOR,
          RESULTADO,
        )}
      >
        {valor}
      </output>
    </div>
  );
}

/**
 * O "x" de tirar uma linha: so o caractere, sem caixa nem fundo, no meio da
 * celula. Numa tabela de 20 linhas a caixa vermelha de cada uma pesava mais
 * que o que estava escrito nelas (23/12/2026). O anel de foco fica: e por ele
 * que quem anda de Tab sabe onde esta. Nunca sai no papel.
 */
export function BotaoRemover({
  rotulo,
  onClick,
  className,
}: {
  rotulo: string;
  onClick: MouseEventHandler<HTMLButtonElement>;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={rotulo}
      title={rotulo}
      className={cn(
        "nao-imprime inline-flex size-8 shrink-0 items-center justify-center rounded-sm align-middle text-error transition-colors",
        "hover:text-on-error-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-error",
        "disabled:pointer-events-none disabled:opacity-40 [@media(pointer:coarse)]:size-11",
        className,
      )}
    >
      <X className="size-[18px]" aria-hidden />
    </button>
  );
}
