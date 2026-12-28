"use client";

import { Suspense, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
// Import estatico e nao caminho em public/: a URL leva o hash do conteudo, e
// trocar a logo invalida o cache do navegador sozinho. Pelo caminho fixo a
// marca antiga ficava presa no navegador depois da troca.
import { ArrowRightFromLine, ChevronsLeft, Menu, Moon, Sun, X } from "lucide-react";
import { BarraLocalizacao, BarraLocalizacaoFallback } from "@/components/shell/barra-localizacao";
import { Nav, NavSemAtivo } from "@/components/shell/nav";
import { useSessao } from "@/components/shell/contexto-sessao";
import { sair } from "@/lib/acoes-sessao";
import { useTema } from "@/components/use-tema";
import { nomeDoPerfil } from "@/lib/usuarios";
import { cn } from "@/lib/utils";

// Com cacheComponents o Next nao desmonta a pagina que se deixa: esconde-a num
// <Activity> (node_modules/next/dist/docs/app/guides/preserving-ui-state.md).
// Um <dialog> aberto com showModal() continua modal escondido e deixa a pagina
// nova inteira inerte, sem clique nem tecla ate o F5 — foi o "Ir à ficha" do
// card do lote, em 22/12/2026. Modal que ninguem ve nunca deve ficar aberto:
// a cada troca de rota ele fecha, o onClose de cada dialogo arruma o resto.
function FecharDialogosEscondidos() {
  const caminho = usePathname();
  useLayoutEffect(() => {
    for (const d of document.querySelectorAll("dialog")) if (d.open && !d.checkVisibility()) d.close();
  }, [caminho]);
  return null;
}

// "Board" e a marca e "Build." e prefixo, os dois em negrito: a distancia e so
// de COR, como nas irmas da casa (Build.Connect, Build.Flow): a tinta da barra
// e o aco dela (`on-trilho-variant`, 5,7:1 na barra branca). O subtitulo
// voltou em 22/12/2026, a pedido da casa. Nome em linha de 20px e subtitulo em
// 16px somam 36px, a altura do bloco: ele nao cresce ao abrir a barra, e nada
// abaixo dele desce (Regra do Icone Parado).
function Marca() {
  return (
    // Sem logo por ora (22/12/2026): so o nome e o subtitulo. h-9 guarda os 36px
    // nos dois estados, e por isso nenhum icone sobe ou desce ao abrir. O nome
    // para o leitor de tela vem inteiro do sr-only: os dois spans pintados
    // seriam lidos como "Build. Board".
    // Os dois desenhos se cruzam no esmaecer, junto com a largura (28/12/2026):
    // trocados por display, o nome sumia de uma vez ao fechar e a sigla surgia
    // na barra ainda larga. A sigla fica na coluna de 40px da barra fechada.
    <span className="relative flex h-9 min-w-0 items-center">
      <span className="sr-only">Build.Board</span>
      <span className="flex flex-col min-w-0 transition-opacity duration-surface-enter ease-surface-enter motion-reduce:transition-none lg:recolhido:opacity-0">
        <span className="font-headline text-headline-md leading-5" aria-hidden>
          <span className="font-bold text-on-trilho">Build.</span>
          <span className="font-bold text-on-trilho-variant">Board</span>
        </span>
        <span className="whitespace-nowrap font-body text-label-sm leading-4 text-on-trilho-variant">Gestão de confecção</span>
      </span>
      {/* Recolhida, o nome nao cabe: fica a sigla, com a mesma regra de dois
          tons (22/12/2026, a pedido da casa). */}
      <span className="pointer-events-none absolute left-0 w-10 text-center font-headline text-headline-md leading-5 opacity-0 transition-opacity duration-surface-enter ease-surface-enter motion-reduce:transition-none lg:recolhido:opacity-100" aria-hidden>
        <span className="font-bold text-on-trilho">B.</span>
        <span className="font-bold text-on-trilho-variant">B</span>
      </span>
    </span>
  );
}

// Quem entrou, as iniciais e o perfil, logo abaixo da marca (28/12/2026).
// Componente proprio porque e a unica parte da barra que depende da sessao.
function Perfil() {
  const { nome, sobrenome, perfil } = useSessao();
  return (
    <span className="flex min-w-0 items-center gap-3 px-1">
      <span
        className="size-8 shrink-0 rounded-full bg-primary text-on-primary flex items-center justify-center font-headline text-label-sm"
        title={`${nome} ${sobrenome}`}
      >
        {`${nome[0] ?? ""}${sobrenome[0] ?? ""}`.toUpperCase()}
      </span>
      {/* So o perfil, e o nome quebra em vez de cortar: na gaveta do celular os
          dois botoes ao lado deixam pouco espaco. Na barra do desktop ele corta
          (lg:truncate): quebrado enquanto a barra abre, o rodape cresceria e o
          avatar subiria. O login (MarcosLucas#BB) saiu
          daqui a pedido: quem esta dentro ja entrou; quem administra ve os dois
          em Configuracoes. */}
      <span className="flex flex-col min-w-0 transition-opacity duration-surface-enter ease-surface-enter motion-reduce:transition-none lg:recolhido:opacity-0">
        <span className="font-body text-label-lg leading-tight text-on-trilho break-words lg:truncate">
          {nome} {sobrenome}
        </span>
        <span className="font-body text-label-sm text-on-trilho-variant truncate">{nomeDoPerfil(perfil)}</span>
      </span>
    </span>
  );
}

// O rodape da barra: tema, Sair e (so no desktop) recolher, em linhas como as
// do menu — icone na mesma coluna dos ladrilhos e o nome ao lado. Linha, e nao
// botoes lado a lado: recolhida a barra so tem 56px, os tres empilham, e se
// aberta eles virassem uma fileira cada botao fugiria do mouse ao abrir.
// Sem justify-center nem sr-only na barra fechada: o icone ja cai no mesmo x
// nos dois estados, e o rotulo fica no lugar e so esmaece. Trocados na hora,
// ao fechar o icone pulava para o meio da barra ainda larga e voltava
// deslizando, e o rotulo sumia antes de a largura encolher.
const ACAO_ICONE =
  "flex min-h-10 w-full items-center gap-3 rounded-lg px-1 font-body text-label-lg text-on-trilho-variant transition-colors duration-state-change ease-state-change motion-reduce:transition-none hover:bg-surface-container hover:text-on-trilho [@media(pointer:coarse)]:min-h-11";
const ICONE_ACAO = "flex size-8 shrink-0 items-center justify-center";
const ROTULO_ACAO =
  "whitespace-nowrap transition-opacity duration-surface-enter ease-surface-enter motion-reduce:transition-none lg:recolhido:opacity-0";

function RodapeTrilho({ children }: { children?: ReactNode }) {
  const { alternar } = useTema();
  return (
    <div className="traco-trilho flex flex-col gap-gutter-xs bg-top pt-gutter-sm">
      {/* Dois botoes trocados por CSS, e nao um que escolhe o icone pelo
          estado: o tema mora no localStorage, que o servidor nao le, entao o
          botao unico descia do servidor com o icone e o rotulo errados ate a
          hidratacao. `display: none` tira o escondido da arvore de
          acessibilidade, e quem ouve a tela encontra um botao so. */}
      <button
        type="button"
        onClick={alternar}
        title="Modo noturno"
        className={cn(ACAO_ICONE, "dark:hidden")}
      >
        <span className={ICONE_ACAO}>
          <Moon className="size-5" />
        </span>
        <span className={ROTULO_ACAO}>Modo noturno</span>
      </button>
      <button
        type="button"
        onClick={alternar}
        title="Modo claro"
        className={cn(ACAO_ICONE, "hidden dark:flex")}
      >
        <span className={ICONE_ACAO}>
          <Sun className="size-5" />
        </span>
        <span className={ROTULO_ACAO}>Modo claro</span>
      </button>
      <form action={sair}>
        <button type="submit" title="Sair" className={ACAO_ICONE}>
          <span className={ICONE_ACAO}>
            <ArrowRightFromLine className="size-5" />
          </span>
          <span className={ROTULO_ACAO}>Sair</span>
        </button>
      </form>
      {children}
    </div>
  );
}

const PERFIL = (
  <Suspense fallback={<span className="block h-9" aria-hidden />}>
    <Perfil />
  </Suspense>
);

export function AppShell({ children, atrasadas }: { children: ReactNode; atrasadas: Promise<number | null> }) {
  const [aberta, setAberta] = useState(false);
  const [recolhida, setRecolhida] = useState(false);
  const gaveta = useRef<HTMLDialogElement>(null);

  // <dialog> nativo: o Esc, a prisao de foco e o inert do fundo vem do
  // navegador. Uma gaveta a mao precisaria reimplementar os tres.
  useEffect(() => {
    const el = gaveta.current;
    if (!el) return;
    if (aberta && !el.open) el.showModal();
    if (!aberta && el.open) el.close();
  }, [aberta]);

  return (
    <div className="textura-mesa min-h-dvh lg:flex bg-surface text-on-surface">
      {/* O primeiro Tab da pagina: sem ele, quem usa teclado atravessa a barra
          inteira a cada tela antes de chegar ao trabalho. */}
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:left-gutter-md focus:top-gutter-md focus:z-50 focus:rounded-md focus:bg-surface-container-lowest focus:px-gutter-md focus:py-gutter-sm focus:font-body focus:text-label-lg focus:text-on-surface carimbo"
      >
        Pular para o conteúdo
      </a>
      {/* A BARRA LATERAL (>= lg). Folha branca com fio azul na borda, sobre a
          mesa em nevoa (paleta Nevoa, referencia stitch 5); no noturno, um
          degrau acima da mesa. Fica presa a altura da tela; quem rola e so o
          conteudo. Nasce expandida (`w-sidebar`) e recolhe para `w-16` pelo
          botao de alternancia, sem deslocar icones verticalmente. */}
      <aside
        aria-label="Barra lateral"
        data-recolhido={recolhida ? "true" : "false"}
        className={cn(
          "trilho trilho-recolhivel textura-trilho nao-imprime hidden lg:flex sticky top-0 z-30 h-dvh shrink-0 flex-col border-r border-outline-variant bg-trilho text-on-trilho transition-[width] duration-surface-enter ease-surface-enter motion-reduce:transition-none",
          recolhida ? "w-16" : "w-sidebar",
        )}
      >
        {/* O miolo rola se a tela for baixa. overflow-x-hidden: enquanto a
            folha alterna de largura, os rotulos nao vazam da borda.
            12px de lado (22/12/2026): com 8px o destaque da linha encostava
            no pesponto da borda direita. Cada linha la dentro perdeu os
            mesmos 4px de recuo, e o icone nao saiu do lugar. */}
        {/* Fechada, os vaos caem de 16px para 8px (28/12/2026): a coluna de
            icones ficava espacada demais. O vao anda junto com a largura. */}
        <div className="flex min-h-0 flex-1 flex-col gap-gutter-md overflow-y-auto overflow-x-hidden overscroll-contain px-3 py-gutter-md transition-[gap] duration-surface-enter ease-surface-enter motion-reduce:transition-none lg:recolhido:gap-gutter-sm">
          {/* A marca e, logo abaixo, quem entrou (28/12/2026): altura fixa nos
              dois estados para preservar a Regra do Icone Parado. */}
          <div className="flex flex-col gap-gutter-sm">
            <Marca />
            {PERFIL}
          </div>
          {/* O traco entre a logo e as ferramentas (22/12/2026). Existe nos dois
              estados da barra, entao nao desloca icone nenhum ao abrir. */}
          <div aria-hidden className="traco-trilho h-px shrink-0" />

          {/* A busca saiu daqui em 22/12/2026: cada tela que filtra tem a sua
              caixa no proprio corpo (o quadro na barra dele, a Ficha Tecnica
              acima das pastas e das fichas), com o mesmo termo (useBusca). */}

          <div id="barra-lateral-nav" className="flex-1">
            <Suspense fallback={<NavSemAtivo />}>
              <Nav atrasadas={atrasadas} />
            </Suspense>
          </div>

          {/* Recolher/expandir no pe da barra (28/12/2026), depois de Sair. */}
          <RodapeTrilho>
            <button
              type="button"
              onClick={() => setRecolhida((atual) => !atual)}
              aria-expanded={!recolhida}
              aria-controls="barra-lateral-nav"
              aria-label={recolhida ? "Expandir barra lateral" : "Recolher barra lateral"}
              title={recolhida ? "Expandir barra lateral" : "Recolher barra lateral"}
              className={ACAO_ICONE}
            >
              <span className={ICONE_ACAO} aria-hidden>
                {/* A seta gira junto com a largura: aponta para onde a barra vai. */}
                <ChevronsLeft
                  className={cn(
                    "size-5 transition-transform duration-surface-enter ease-surface-enter motion-reduce:transition-none",
                    recolhida && "rotate-180",
                  )}
                />
              </span>
              <span aria-hidden className={ROTULO_ACAO}>
                Recolher menu
              </span>
            </button>
          </RodapeTrilho>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* A barra do celular (< lg): a mesma folha da barra lateral, com a
            marca e o botao da gaveta. */}
        <header className="trilho nao-imprime lg:hidden flex items-center gap-gutter-md bg-trilho px-gutter-md py-gutter-sm text-on-trilho">
          <button
            type="button"
            aria-label="Abrir menu"
            aria-expanded={aberta}
            onClick={() => setAberta(true)}
            className="flex size-11 shrink-0 items-center justify-center rounded-md border border-on-trilho-variant/40 text-on-trilho transition-colors duration-state-change hover:bg-trilho-container/50"
          >
            <Menu className="size-5" aria-hidden />
          </button>
          <Marca />
        </header>

        {/* A gaveta do celular e a barra lateral de pe: mesma folha, mesmo
            conteudo, sempre aberta (o recolher e so do desktop). */}
        <dialog
          ref={gaveta}
          onClose={() => setAberta(false)}
          aria-label="Menu de navegação"
          className="trilho textura-trilho nao-imprime lg:hidden m-0 h-full max-h-none w-sidebar max-w-[85vw] rounded-r-xl bg-trilho p-gutter-md text-on-trilho backdrop:bg-inverse-surface/40 open:flex flex-col gap-gutter-md"
        >
          <div className="flex items-center justify-between gap-gutter-sm">
            <Marca />
            <button
              type="button"
              aria-label="Fechar menu"
              onClick={() => setAberta(false)}
              className="flex size-11 shrink-0 items-center justify-center rounded-md border border-on-trilho-variant/40 text-on-trilho transition-colors duration-state-change hover:bg-trilho-container/50"
            >
              <X className="size-5" aria-hidden />
            </button>
          </div>
          {PERFIL}
          <div aria-hidden className="traco-trilho h-px shrink-0" />
          <div className="flex-1 overflow-y-auto">
            <Suspense fallback={<NavSemAtivo />}>
              <Nav atrasadas={atrasadas} onNavegar={() => setAberta(false)} />
            </Suspense>
          </div>
          <RodapeTrilho />
        </dialog>

        <Suspense fallback={null}>
          <FecharDialogosEscondidos />
        </Suspense>

        <Suspense fallback={<BarraLocalizacaoFallback />}>
          <BarraLocalizacao />
        </Suspense>

        <main id="conteudo" tabIndex={-1} className="flex-1 p-gutter-md lg:p-gutter-xl flex flex-col gap-gutter-lg focus:outline-none">
          {children}
        </main>
      </div>
    </div>
  );
}
