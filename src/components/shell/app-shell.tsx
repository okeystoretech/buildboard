"use client";

import { Suspense, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import Image from "next/image";
// Import estatico e nao caminho em public/: a URL leva o hash do conteudo, e
// trocar a logo invalida o cache do navegador sozinho. Pelo caminho fixo a
// marca antiga ficava presa no navegador depois da troca.
import marca from "@/components/shell/marca-buildboard.png";
import { LogOut, Menu, Moon, Sun, X } from "lucide-react";
import { Nav, NavSemAtivo, NavTopo, NavTopoSemAtivo } from "@/components/shell/nav";
import { useBusca } from "@/components/shell/contexto-busca";
import { useSessao } from "@/components/shell/contexto-sessao";
import { sair } from "@/lib/acoes-sessao";
import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/search-input";
import { useTema } from "@/components/use-tema";
import { nomeDoPerfil } from "@/lib/usuarios";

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

// Quem entrou, as iniciais e o que pode. Componente proprio porque e a unica
// parte da barra que depende da sessao.
function Perfil() {
  const { nome, sobrenome, perfil } = useSessao();
  return (
    <span className="hidden sm:flex items-center gap-gutter-sm shrink-0">
      <span className="size-10 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0 font-headline text-label-lg">
        {`${nome[0] ?? ""}${sobrenome[0] ?? ""}`.toUpperCase()}
      </span>
      <span className="hidden xl:flex flex-col min-w-0">
        <span className="font-body text-label-lg truncate">
          {nome} {sobrenome}
        </span>
        {/* So o perfil. O login (MarcosLucas#BB) e o resumo da permissao
            saiam daqui a pedido: quem esta dentro ja entrou, e nao precisa
            do proprio login na tela o dia inteiro. Quem administra continua
            vendo os dois em Configuracoes e equipe. */}
        <span className="font-body text-label-sm text-on-surface-variant truncate">
          {nomeDoPerfil(perfil)}
        </span>
      </span>
    </span>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [aberta, setAberta] = useState(false);
  const gaveta = useRef<HTMLDialogElement>(null);
  const { alternar } = useTema();
  const { termo, definirTermo } = useBusca();

  // A mesma barra em dois lugares: ao lado do perfil no desktop e numa faixa
  // propria no celular, onde nao ha largura para ela dividir a linha com o
  // logo e o menu. Uma so, escondida no celular, deixava o telefone sem busca.
  const barraBusca = (extra: string) => (
    <SearchInput
      rotulo="Buscar referência ou nome da ficha"
      placeholder="Buscar referência ou ficha..."
      value={termo}
      onChange={(e) => definirTermo(e.target.value)}
      className={extra}
    />
  );

  // <dialog> nativo: o Esc, a prisao de foco e o inert do fundo vem do
  // navegador. Uma gaveta a mao precisaria reimplementar os tres.
  useEffect(() => {
    const el = gaveta.current;
    if (!el) return;
    if (aberta && !el.open) el.showModal();
    if (!aberta && el.open) el.close();
  }, [aberta]);

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface">
      {/* z-20: os menus da topbar abrem por cima do conteudo. */}
      {/* A barra nao e banda de cor: e a FOLHA, e o fio de tinta de 2px e a
          borda dela. O que separa a casca do trabalho aqui e o corte do papel,
          nao um bloco escuro por cima. (z-20: os menus abrem sobre o conteudo.) */}
      <header className="nao-imprime relative z-20 px-gutter-md lg:px-gutter-lg py-gutter-sm bg-surface-container-lowest text-on-surface borda-folha flex items-center gap-gutter-md">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Abrir menu"
          aria-expanded={aberta}
          onClick={() => setAberta(true)}
          className="lg:hidden border border-outline text-on-surface hover:bg-surface-container"
        >
          <Menu className="size-5" aria-hidden />
        </Button>

        <span className="flex items-center gap-gutter-sm shrink-0">
          {/* A marca traz o proprio fundo escuro e nao segue o tema: a tinta e
              o verde saem iguais no claro e no noturno, como ja vale para a cor
              das marcas na ficha. O carimbo e o primeiro dos tres: a marca
              fica POUSADA na folha, nao impressa nela. Sem arredondamento: o
              PNG e quadrado, e o raio cortava as quinas deixando a folha
              aparecer por baixo. */}
          <Image
            src={marca}
            alt="Build.Board"
            width={36}
            height={36}
            priority
            className="carimbo-marca size-9 border border-on-surface shrink-0"
          />
          {/* "Planejamento e insumos" e rotulo longo: a 1024px o nome da
              marca e a primeira coisa que sobra, porque o logo ja identifica. */}
          <span className="hidden xl:flex flex-col min-w-0">
            {/* "Board" e a marca; "Build." e prefixo, e os dois sao negrito:
                a distancia e so de COR, como nas marcas irmas da casa
                (Build.Connect, Build.Flow), onde o prefixo e o neutro escuro e
                a segunda palavra leva a cor do produto. Aqui ela e o verde da
                marca, `primary`.

                Nao e `secondary`, o verde do preenchimento do botao: ele nao
                inverte com o tema e, como TEXTO sobre a folha do noturno, da
                2,11:1 — reprova. `primary` passa nos dois (7,31:1 no claro,
                6,97:1 no noturno) e no claro e o mesmo verde escuro a olho.
                Os dois tons estao no portao de contraste. */}
            <span className="font-headline text-headline-md leading-tight" aria-hidden>
              <span className="font-bold text-on-surface">Build.</span>
              <span className="font-bold text-primary">Board</span>
            </span>
            <span className="font-body text-label-sm text-on-surface-variant truncate">
              Gestão de confecção
            </span>
          </span>
        </span>

        {/* O pesponto: a costura que une duas partes da mesma folha. O fio
            cheio fica para a BORDA do papel (o 2px do cabecalho); aqui, onde
            e divisa interna, a linha e tracejada. Em pe, entao o gradiente
            gira — o costura comum corre na horizontal. */}
        <span
          aria-hidden
          className="hidden lg:block self-stretch w-px my-gutter-xs shrink-0 bg-[repeating-linear-gradient(to_bottom,hsl(var(--outline))_0_2px,transparent_2px_4px)]"
        />

        <Suspense fallback={<NavTopoSemAtivo />}>
          <NavTopo />
        </Suspense>

        <div className="ml-auto flex items-center gap-gutter-sm lg:gap-gutter-md">
          {barraBusca("hidden md:flex w-full max-w-80")}

          {/* Dois botoes trocados por CSS, e nao um que escolhe o icone pelo
              estado: o tema mora no localStorage, que o servidor nao le, entao
              o botao unico descia do servidor com a lua e "Ativar modo
              noturno" por cima de uma tela que o script anti-flash ja ia
              pintar NOTURNA — icone e rotulo errados ate a hidratacao, e
              errados para sempre se o JS nao subir. `display: none` tira o
              escondido da arvore de acessibilidade, entao quem ouve a tela
              continua encontrando um botao so. */}
          <Button
            variant="ghost"
            size="icon"
            onClick={alternar}
            aria-label="Ativar modo noturno"
            className="border border-outline text-on-surface hover:bg-surface-container shrink-0 dark:hidden"
          >
            <Moon className="size-5" aria-hidden />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={alternar}
            aria-label="Ativar modo claro"
            className="border border-outline text-on-surface hover:bg-surface-container shrink-0 hidden dark:inline-flex"
          >
            <Sun className="size-5" aria-hidden />
          </Button>

          {/* O perfil espera a sessao, entao mora atras de sua propria
              fronteira: o resto da barra — logo, busca, tema, sair — nao
              precisa saber quem entrou para aparecer. */}
          <Suspense fallback={<span className="hidden sm:block size-10 shrink-0" aria-hidden />}>
            <Perfil />
          </Suspense>

          <form action={sair}>
            <Button
              type="submit"
              variant="ghost"
              size="icon"
              aria-label="Sair"
              className="border border-outline text-on-surface hover:bg-surface-container shrink-0"
            >
              <LogOut className="size-5" aria-hidden />
            </Button>
          </form>
        </div>
      </header>

      <div className="nao-imprime md:hidden bg-surface-container-lowest borda-folha px-gutter-md pb-gutter-sm">
        {barraBusca("w-full")}
      </div>

      {/* A gaveta e a folha de pe: mesmo papel e mesmo corte de 2px da barra.
          O carimbo nao serve aqui — ele inverte com o tema, e um painel de
          altura cheia que muda de claro para escuro seria outra gaveta. */}
      <dialog
        ref={gaveta}
        onClose={() => setAberta(false)}
        aria-label="Menu de navegação"
        className="nao-imprime lg:hidden m-0 h-full max-h-none w-sidebar max-w-[85vw] border-r-2 border-on-surface bg-surface-container-lowest text-on-surface p-gutter-md backdrop:bg-inverse-surface/40 open:flex flex-col"
      >
        <Button
          variant="ghost"
          size="icon"
          aria-label="Fechar menu"
          onClick={() => setAberta(false)}
          className="self-end mb-gutter-sm border border-outline text-on-surface hover:bg-surface-container"
        >
          <X className="size-5" aria-hidden />
        </Button>
        <Suspense fallback={<NavSemAtivo />}>
          <Nav onNavegar={() => setAberta(false)} />
        </Suspense>
      </dialog>

      <Suspense fallback={null}>
        <FecharDialogosEscondidos />
      </Suspense>

      <main className="flex-1 p-gutter-md lg:p-gutter-xl flex flex-col gap-gutter-lg">{children}</main>
    </div>
  );
}
