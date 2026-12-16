"use client";

import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { LogOut, Menu, Moon, Sun, X } from "lucide-react";
import { Nav, NavSemAtivo, NavTopo, NavTopoSemAtivo } from "@/components/shell/nav";
import { useBusca } from "@/components/shell/contexto-busca";
import { useSessao } from "@/components/shell/contexto-sessao";
import { sair } from "@/lib/acoes-sessao";
import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/search-input";
import { useTema } from "@/components/use-tema";
import { nomeDoPerfil } from "@/lib/usuarios";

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
        <span className="font-body text-label-sm text-on-primary-container-variant truncate">
          {nomeDoPerfil(perfil)}
        </span>
      </span>
    </span>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [aberta, setAberta] = useState(false);
  const gaveta = useRef<HTMLDialogElement>(null);
  const { tema, alternar } = useTema();
  const { termo, definirTermo } = useBusca();

  // A mesma barra em dois lugares: ao lado do perfil no desktop e numa faixa
  // propria no celular, onde nao ha largura para ela dividir a linha com o
  // logo e o menu. Uma so, escondida no celular, deixava o telefone sem busca.
  const barraBusca = (extra: string) => (
    <SearchInput
      tom="escuro"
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
      <header className="nao-imprime relative z-20 px-gutter-md lg:px-gutter-lg py-gutter-sm bg-primary-container text-on-primary-container flex items-center gap-gutter-md">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Abrir menu"
          aria-expanded={aberta}
          onClick={() => setAberta(true)}
          className="lg:hidden bg-on-primary-container/10 text-on-primary-container hover:bg-on-primary-container/20"
        >
          <Menu className="size-5" aria-hidden />
        </Button>

        <span className="flex items-center gap-gutter-sm shrink-0">
          {/* A marca traz o proprio creme de fundo e nao segue o tema: bordo e
              dourado saem iguais no claro e no noturno, como ja vale para a cor
              das marcas na ficha. Sobre o navy do topbar os dois temas leem. */}
          <Image
            src="/marca-buildboard.png"
            alt="Build.Board"
            width={36}
            height={36}
            priority
            className="size-9 rounded-md shrink-0"
          />
          {/* "Planejamento e insumos" e rotulo longo: a 1024px o nome da
              marca e a primeira coisa que sobra, porque o logo ja identifica. */}
          <span className="hidden xl:flex flex-col min-w-0">
            {/* "Board" e a marca; "Build." e prefixo e anda um tom atras. Os
                dois tons sobre primary-container estao no portao de contraste. */}
            <span className="font-headline text-title-md leading-tight" aria-hidden>
              <span className="text-on-primary-container-variant">Build.</span>
              <span className="text-on-primary-container">Board</span>
            </span>
            <span className="font-body text-label-sm text-on-primary-container-variant truncate">
              Gestão de confecção
            </span>
          </span>
        </span>

        <Suspense fallback={<NavTopoSemAtivo />}>
          <NavTopo />
        </Suspense>

        <div className="ml-auto flex items-center gap-gutter-sm lg:gap-gutter-md">
          {barraBusca("hidden md:flex w-full max-w-80")}

          <Button
            variant="ghost"
            size="icon"
            onClick={alternar}
            aria-label={tema === "claro" ? "Ativar modo noturno" : "Ativar modo claro"}
            className="bg-on-primary-container/10 text-on-primary-container hover:bg-on-primary-container/20 shrink-0"
          >
            {tema === "claro" ? <Moon className="size-5" aria-hidden /> : <Sun className="size-5" aria-hidden />}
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
              className="bg-on-primary-container/10 text-on-primary-container hover:bg-on-primary-container/20 shrink-0"
            >
              <LogOut className="size-5" aria-hidden />
            </Button>
          </form>
        </div>
      </header>

      <div className="nao-imprime md:hidden bg-primary-container px-gutter-md pb-gutter-sm">{barraBusca("w-full")}</div>

      <dialog
        ref={gaveta}
        onClose={() => setAberta(false)}
        aria-label="Menu de navegação"
        className="nao-imprime lg:hidden m-0 h-full max-h-none w-sidebar max-w-[85vw] bg-primary-container text-on-primary-container p-gutter-md backdrop:bg-inverse-surface/40 open:flex flex-col"
      >
        <Button
          variant="ghost"
          size="icon"
          aria-label="Fechar menu"
          onClick={() => setAberta(false)}
          className="self-end mb-gutter-sm text-on-primary-container hover:bg-on-primary-container/10"
        >
          <X className="size-5" aria-hidden />
        </Button>
        <Suspense fallback={<NavSemAtivo />}>
          <Nav onNavegar={() => setAberta(false)} />
        </Suspense>
      </dialog>

      <main className="flex-1 p-gutter-md lg:p-gutter-xl flex flex-col gap-gutter-lg">{children}</main>
    </div>
  );
}
