"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useBusca } from "@/components/shell/contexto-busca";
import { BarraFiltros } from "@/components/ordens/barra-filtros";
import { BotaoColunas } from "@/components/ordens/botao-colunas";
import { BotaoEditarColuna } from "@/components/ordens/botao-editar-coluna";
import { BotaoNovaOrdem } from "@/components/ordens/botao-nova-ordem";
import { CartaoOrdem } from "@/components/ordens/cartao-ordem";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils";
import { moverEtapa, moverOrdem } from "@/lib/acoes-ordens";
import {
  CORES_ETAPA,
  corDaEtapa,
  encerraOLote,
  type EtapaOrdem,
  type TagNaTela,
} from "@/lib/ordens";
import {
  FILTRO_VAZIO,
  INTERVALO_FOLGA,
  INTERVALO_RESERVA,
  ROTA_AO_VIVO,
  avisoEhMeu,
  filtrarOrdens,
  ordenarOrdens,
  podeAtualizar,
  temFiltro,
  type FiltroOrdens,
  type Ordenacao,
} from "@/lib/quadro";
import type { QuadroNaTela } from "@/lib/ordens";
import type { ResumoOrdem } from "@/lib/ordens-db";

export function QuadroOrdens({
  ordens,
  quadros,
  quadroAtual,
  etapas,
  tags,
  agora,
}: {
  ordens: readonly ResumoOrdem[];
  // Os quadros da casa e qual deles esta na tela: a barra de acoes vive aqui
  // dentro, junto do filtro, e e ela que troca de quadro.
  quadros: readonly QuadroNaTela[];
  quadroAtual: QuadroNaTela;
  // As colunas vem do servidor na ordem do fluxo. Uma lista so para o quadro
  // inteiro: o cabecalho, o filtro dos cards e o menu de mover leem dela.
  etapas: readonly EtapaOrdem[];
  // A lista inteira de tags desce com o quadro: o card aberto marca e
  // desmarca a partir dela, e uma leitura por card seria uma consulta por
  // cartao na tela.
  tags: readonly TagNaTela[];
  agora: string;
}) {
  const { termo } = useBusca();
  const router = useRouter();
  const [arrastando, setArrastando] = useState<string | null>(null);
  // Separado do lote de proposito: a coluna ja e alvo de drop do card, e um
  // estado so nao distinguiria "soltei um lote aqui" de "soltei uma coluna
  // aqui" — arrastar coluna acabaria movendo lote.
  const [colunaArrastada, setColunaArrastada] = useState<string | null>(null);
  const [sobre, setSobre] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [cheia, setCheia] = useState(false);
  const involucro = useRef<HTMLDivElement>(null);
  // Pre-carregamento (pedido de 22/12/2026): ao abrir a ferramenta, o quadro
  // fica coberto ate todas as miniaturas carregarem ou falharem, para ninguem
  // arrastar card que ainda esta mudando de altura. So na montagem: trocar de
  // quadro e o aviso ao vivo reaproveitam este componente e nao cobrem nada.
  const [preparado, setPreparado] = useState(false);
  useEffect(() => {
    const pendentes = [...(involucro.current?.querySelectorAll("img") ?? [])]
      .filter((img) => !img.complete)
      .map(
        (img) =>
          new Promise<void>((pronto) => {
            img.addEventListener("load", () => pronto(), { once: true });
            img.addEventListener("error", () => pronto(), { once: true });
          }),
      );
    let vivo = true;
    // shortcut: servidor de imagem lento demais destrava em 15 s com o que tiver chegado; se isso virar rotina, gerar miniaturas no upload.
    const limite = setTimeout(() => vivo && setPreparado(true), 15_000);
    void Promise.all(pendentes).then(() => vivo && setPreparado(true));
    return () => {
      vivo = false;
      clearTimeout(limite);
    };
  }, []);
  // O filtro e da tela, nao da URL: o quadro ja desce inteiro, e guardar isso
  // no endereco faria cada clique numa pilula ser uma navegacao.
  const [filtro, setFiltro] = useState<FiltroOrdens>(FILTRO_VAZIO);
  // Fixa desde que o controle "Ordenar por" saiu da barra. Continua sendo a
  // entrega porque e ela que decide o que a casa olha primeiro na coluna; as
  // outras ordens seguem em `ORDENACOES`, sem tela que as escolha.
  const ordenacao: Ordenacao = "entrega";

  // Vem do servidor como texto para que a data seja a mesma nos dois lados e
  // o React nao reclame de hidratacao: "ha 3 dias" calculado no servidor e no
  // navegador em milissegundos diferentes dariam numeros diferentes.
  const momento = new Date(agora);

  // Atualizacao ao vivo: uma conexao aberta com o servidor (`/ordens/eventos`)
  // avisa esta aba quando alguem grava, e ela recarrega — o lote que a outra
  // pessoa moveu aparece aqui sem ninguem apertar F5.
  //
  // Por ref e nao pela lista de dependencias: `arrastando` muda a cada cartao
  // que o mouse pega, e com ele nas dependencias o relogio reiniciaria a cada
  // arraste — na pratica, quem arrasta bastante nunca veria uma recarga.
  const arrastandoRef = useRef(false);
  useEffect(() => {
    arrastandoRef.current = arrastando !== null;
  }, [arrastando]);

  useEffect(() => {
    // O dialogo e um <dialog> nativo aberto com showModal(): perguntar ao DOM
    // e o que evita que cada cartao tenha de avisar o quadro que abriu.
    const liberado = () =>
      podeAtualizar({
        visivel: document.visibilityState === "visible",
        cardAberto: document.querySelector("dialog[open]") !== null,
        arrastando: arrastandoRef.current,
      });

    // O aviso chega na hora; a recarga espera a vez. Guardado num sinalizador
    // e nao recarregado na hora: o aviso que chega com o card aberto nao pode
    // ser perdido — e justamente o que a outra pessoa acabou de mudar.
    let pendente = false;
    const tentar = () => {
      if (!pendente || !liberado()) return;
      pendente = false;
      router.refresh();
    };

    const fonte = new EventSource(ROTA_AO_VIVO);
    fonte.addEventListener("mudou", (e) => {
      // O aviso diz qual quadro mudou. Quem esta vendo outro nao recarrega:
      // a peneira custa uma comparacao de texto, e a recarga custa uma
      // consulta do quadro inteiro.
      if (!avisoEhMeu((e as MessageEvent<string>).data, quadroAtual.id)) return;
      pendente = true;
      tentar();
    });
    const folga = setInterval(tentar, INTERVALO_FOLGA);

    // Queda passageira o proprio EventSource reconecta. CLOSED e a queda que
    // nao volta — ai o quadro cai para a recarga por tempo, que e velha mas
    // nao e um quadro parado sem ninguem saber.
    let reserva: ReturnType<typeof setInterval> | null = null;
    fonte.onerror = () => {
      if (fonte.readyState !== EventSource.CLOSED || reserva !== null) return;
      reserva = setInterval(() => {
        pendente = true;
        tentar();
      }, INTERVALO_RESERVA);
    };

    // Voltar para a aba recarrega mesmo sem aviso pendente: a conexao pode ter
    // morrido com a maquina dormindo, e ai o aviso que faltou nunca chegou.
    const aoVoltar = () => {
      pendente = true;
      tentar();
    };
    document.addEventListener("visibilitychange", aoVoltar);

    return () => {
      fonte.close();
      clearInterval(folga);
      if (reserva !== null) clearInterval(reserva);
      document.removeEventListener("visibilitychange", aoVoltar);
    };
    // quadroAtual.id nas dependencias: trocar de quadro e a mesma tela com
    // outro id, e sem isto a aba continuaria peneirando pelo quadro antigo.
  }, [router, quadroAtual.id]);
  // A busca mora na topbar e o resto do filtro aqui: as duas entram na mesma
  // peneira, senao uma esconderia o que a outra mostrou.
  const comBusca = { ...filtro, termo };
  const encontradas = ordenarOrdens(filtrarOrdens(ordens, comBusca, etapas, momento), ordenacao);

  const marcaFiltrada = (slug: string) => filtro.marcas.includes(slug);
  const alternarMarca = (slug: string) =>
    setFiltro((f) => ({ ...f, marcas: f.marcas.includes(slug) ? f.marcas.filter((m) => m !== slug) : [...f.marcas, slug] }));

  // Sem estado otimista de proposito: o card so anda depois que o servidor
  // gravou. Mover na tela antes e ter que desfazer quando a acao recusa e
  // pior do que esperar os milissegundos.
  const mover = async (numero: string, destino: string) => {
    setArrastando(null);
    setSobre(null);
    const r = await moverOrdem(numero, destino);
    if (!r.ok) {
      setErro(r.erros.join(" "));
      return;
    }
    setErro(null);
    router.refresh();
  };

  // Reordenar a coluna nao move lote nenhum: o lote continua onde estava, e e
  // a fila que muda de ordem. Por isso nao passa por `mover` nem escreve
  // evento no historico.
  const reordenar = async (id: string, destino: string) => {
    setColunaArrastada(null);
    setSobre(null);
    if (id === destino) return;
    const r = await moverEtapa(id, destino);
    if (!r.ok) {
      setErro(r.erros.join(" "));
      return;
    }
    setErro(null);
    router.refresh();
  };

  // Tela cheia pelo proprio navegador, nao por um z-index que finge: assim o
  // Esc devolve a tela sem que a pagina trate tecla, e o quadro ganha a altura
  // da barra do navegador junto. O elemento que entra em cheia e o involucro
  // inteiro — com a barra de acoes dentro, senao quem esta em cheia nao
  // filtra, nao troca de quadro e nao cria coluna.
  useEffect(() => {
    // O Esc e o F11 saem de cheia sem passar pelo botao: so o evento sabe.
    const aoTrocar = () => setCheia(document.fullscreenElement !== null);
    document.addEventListener("fullscreenchange", aoTrocar);
    return () => document.removeEventListener("fullscreenchange", aoTrocar);
  }, []);

  const alternarCheia = () => {
    if (document.fullscreenElement !== null) {
      void document.exitFullscreen();
      return;
    }
    const el = involucro.current;
    if (el === null) return;
    // requestFullscreen recusa fora de gesto do usuario e em iframe sem
    // permissao: sem o catch a recusa vira promessa solta no console.
    void el.requestFullscreen().catch(() => setErro("O navegador não permitiu abrir em tela cheia."));
  };

  const barra = (
    <BarraFiltros
      cheia={cheia}
      aoAlternarCheia={alternarCheia}
      filtro={comBusca}
      aoFiltrar={(f) => setFiltro(f)}
      quadros={quadros}
      quadroAtual={quadroAtual}
      tags={tags}
      mostrando={encontradas.length}
      total={ordens.length}
    />
  );

  // Um involucro so para os dois estados do quadro — com lote e vazio por
  // filtro. Antes eram dois return com a barra repetida; agora e um, porque a
  // tela cheia prende o navegador a este elemento: trocar de arvore no meio
  // (filtrar ate zerar) derrubaria a cheia.
  const corpo =
    encontradas.length === 0 && temFiltro(comBusca) ? (
      // Vazio por filtro nao e vazio: a barra fica na tela, senao quem
      // escondeu tudo perde o caminho de voltar.
      <Card>
        <EmptyState
          titulo="Nenhuma ordem encontrada"
          descricao={
            termo.trim() === ""
              ? "Nenhum lote passa pelos filtros marcados. Limpe-os para ver o quadro inteiro."
              : `Nada corresponde a "${termo}". A busca procura pelo número da OP, pela peça, pela oficina e pela referência.`
          }
        />
      </Card>
    ) : (
      /* Rolagem horizontal: as colunas nao cabem num telefone, e espremer
         card ate caber e o que faz quadro virar lista ilegivel.
         items-start para a coluna ter a altura do que tem dentro. Esticadas
         todas ate a mais cheia, as etapas vazias viravam caixas de cor com
         uma frase no topo e meia tela de vazio embaixo. A etapa vazia continua
         recebendo arraste: o alvo e a secao inteira, cabecalho junto. */
      <div className="flex min-h-0 flex-1 items-start gap-gutter-md overflow-x-auto ">
        {etapas.map((etapa) => (
          <Coluna
            key={etapa.id}
            etapa={etapa}
            quadros={quadros}
            quadroAtual={quadroAtual}
            etapas={etapas}
            tags={tags}
            ordens={encontradas.filter((o) => o.etapa === etapa.id)}
            agora={momento}
            alvo={
              sobre === etapa.id &&
              (arrastando !== null || (colunaArrastada !== null && colunaArrastada !== etapa.id))
            }
            arrastada={colunaArrastada === etapa.id}
            aoEntrar={() => setSobre(etapa.id)}
            aoSair={() => setSobre((s) => (s === etapa.id ? null : s))}
            aoSoltar={() => {
              // O lote tem precedencia: so um dos dois esta em curso, e com os
              // dois nulos nao ha o que soltar.
              if (arrastando !== null) void mover(arrastando, etapa.id);
              else if (colunaArrastada !== null) void reordenar(colunaArrastada, etapa.id);
            }}
            aoArrastar={setArrastando}
            aoArrastarColuna={setColunaArrastada}
            aoMover={mover}
            marcaFiltrada={marcaFiltrada}
            aoFiltrarMarca={alternarMarca}
          />
        ))}
        {/* No meio da altura do quadro, e nao no topo (22/12/2026): a faixa e
            items-start para as colunas, e o + sai disso so para ele. */}
        <div className="self-center">
          <BotaoColunas quadroId={quadroAtual.id} />
        </div>
      </div>
    );

  return (
    <div
      ref={involucro}
      aria-busy={!preparado}
      className={cn(
        "relative flex min-h-0 flex-col gap-gutter-md",
        // Quem rola e a coluna, nunca a pagina: o quadro cabe na tela e cada
        // coluna rola os cards dela. Para isso o involucro distribui o que
        // sobra. Sem isso a coluna mais cheia estica a pagina e leva o cabecalho
        // das outras para fora da tela.
        // 5rem e o que a tela gasta fora do quadro: a barra superior (3rem)
        // e 1rem de folga em cima e embaixo. As margens negativas comem metade
        // dos 2rem que o main reserva em volta de toda pagina: aqui a area util
        // vale mais que o respiro (29/12/2026).
        // flex-1 nao serve aqui — o shell e min-h-screen, de altura automatica,
        // e num pai assim nao ha espaco livre para distribuir: o quadro
        // cresceria e a pagina voltaria a rolar.
        // Abaixo de lg entram a barra do celular e as fileiras de controles, e a
        // conta nao fecha: o quadro ganha a tela inteira, a pagina rola ate ele
        // e cada coluna rola por dentro.
        cheia ? "h-screen overflow-hidden bg-surface p-gutter-md" : "-mb-gutter-md h-[calc(100vh-5rem)] max-lg:h-dvh lg:-mx-gutter-md lg:-mt-gutter-md",
      )}
    >
      {/* `contents`: o embrulho nao entra no flex, so leva o inert — teclado
          e leitor de tela tambem esperam, nao so o mouse. */}
      <div inert={!preparado} className="contents">
        {barra}

        {/* A faixa da direita e do botao "Filtros": sem ela ele cobriria card. */}
        <div className="mr-9 flex min-h-0 min-w-0 flex-1 flex-col gap-gutter-sm">
          {erro === null ? null : (
            <p
              role="alert"
              className="shrink-0 rounded-md bg-error-container px-gutter-md py-gutter-sm font-body text-body-md text-on-error-container"
            >
              {erro}
            </p>
          )}

          {corpo}
        </div>
      </div>

      {preparado ? null : (
        <div
          role="status"
          className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-gutter-sm rounded-lg bg-surface/90 font-body text-body-md text-on-surface-variant"
        >
          <Loader2 className="size-6 animate-spin motion-reduce:animate-none" aria-hidden />
          Carregando as imagens do quadro…
        </div>
      )}
    </div>
  );
}

function Coluna({
  etapa,
  quadros,
  quadroAtual,
  etapas,
  tags,
  ordens,
  agora,
  alvo,
  arrastada,
  aoEntrar,
  aoSair,
  aoSoltar,
  aoArrastar,
  aoArrastarColuna,
  aoMover,
  marcaFiltrada,
  aoFiltrarMarca,
}: {
  etapa: EtapaOrdem;
  quadros: readonly QuadroNaTela[];
  quadroAtual: QuadroNaTela;
  etapas: readonly EtapaOrdem[];
  tags: readonly TagNaTela[];
  ordens: readonly ResumoOrdem[];
  agora: Date;
  alvo: boolean;
  arrastada: boolean;
  aoEntrar: () => void;
  aoSair: () => void;
  aoSoltar: () => void;
  aoArrastar: (numero: string | null) => void;
  aoArrastarColuna: (id: string | null) => void;
  aoMover: (numero: string, destino: string) => void;
  marcaFiltrada: (slug: string) => boolean;
  aoFiltrarMarca: (slug: string) => void;
}) {
  return (
    <section
      aria-label={`${etapa.rotulo}, ${ordens.length} ordem(ns)`}
      // preventDefault no dragOver e o que torna a coluna um alvo valido: sem
      // ele o navegador recusa o drop e o card volta sozinho.
      onDragOver={(e) => {
        e.preventDefault();
        aoEntrar();
      }}
      onDragLeave={aoSair}
      onDrop={(e) => {
        e.preventDefault();
        aoSoltar();
      }}
      // A cor digitada em hex chega por variavel na style; a da paleta nao
      // usa nenhuma. O pingo la dentro herda daqui.
      // --barra e a cor da rolagem da coluna (22/12/2026): o tom cheio da
      // propria cor, o mesmo do pingo do cabecalho, que se le sobre o fundo
      // claro dela. A cor livre ja traz o seu em --cl-ponto (ver .cor-livre).
      style={{
        ...corDaEtapa(etapa.cor).style,
        ...(CORES_ETAPA.some((c) => c.id === etapa.cor) ? { "--barra": `hsl(var(--${etapa.cor}))` } : {}),
      }}
      className={cn(
        // Largura fixa, e nao repartida da tela: o vao que sobra a direita e
        // onde mora o "+" de nova coluna, e com muitas o quadro rola de lado.
        // Era 20rem; 24 desde 29/12/2026, a pedido da casa, para o card abrir.
        "flex max-h-full w-[min(24rem,85vw)] shrink-0 flex-col gap-gutter-sm rounded-lg p-gutter-sm",
        // A coluna inteira veste a cor da etapa em tom claro, e o cartao
        // segue branco por cima: a cor diz a etapa sem disputar com o lote.
        corDaEtapa(etapa.cor).pilula,
        "transition-colors duration-state-change",
        alvo && "outline-2 -outline-offset-2 outline-dashed outline-primary",
      )}
    >
      {/* O cabecalho e a alca: arrastar a coluna inteira pegaria tambem o
          card de dentro, que ja tem o seu proprio arraste. Quem usa teclado
          reordena pelas setas no lapis do cabecalho — arraste nunca e o
          unico caminho. */}
      <h2
        draggable
        title="Arraste para reordenar a coluna"
        onDragStart={(e) => {
          e.dataTransfer.effectAllowed = "move";
          // O rotulo vai no dataTransfer alem do estado: sem isso o Firefox
          // nao inicia o arraste. Mesma razao do card.
          e.dataTransfer.setData("text/plain", etapa.rotulo);
          aoArrastarColuna(etapa.id);
        }}
        onDragEnd={() => aoArrastarColuna(null)}
        className={cn(
          "flex shrink-0 cursor-grab items-center gap-gutter-sm px-gutter-xs font-headline text-title-md active:cursor-grabbing",
          // A coluna em viagem desbota: sem isso nada diz qual delas esta
          // presa ao cursor.
          arrastada && "opacity-50",
        )}
      >
        {/* O pingo saturado e o unico lugar onde a cor aparece em cheio: o
            fundo da coluna e so o tom claro dela. O rotulo em texto vem junto,
            porque cor nunca carrega o significado sozinha. A classe sai de
            corDaEtapa, por extenso: classe montada na hora sai sem cor. */}
        <span aria-hidden className={cn("size-2.5 shrink-0 rounded-full", corDaEtapa(etapa.cor).ponto)} />
        {etapa.rotulo}
        <span className="ml-auto font-body text-label-lg tabular-nums">{ordens.length}</span>
        {/* As duas acoes fecham o cabecalho, depois da conta: a coluna se le
            da esquerda para a direita e as acoes ficam no fim, longe do nome.
            O lapis vem antes do "+" porque mexer na coluna e raro e abrir
            ordem e o dia a dia: a acao frequente fica na ponta, que e onde a
            mao ja vai. */}
        <BotaoEditarColuna etapa={etapa} etapas={etapas} quadros={quadros} quadroAtual={quadroAtual} />
        <BotaoNovaOrdem etapa={etapa.id} rotulo={etapa.rotulo} />
      </h2>

      {ordens.length === 0 ? (
        <p className="px-gutter-xs py-gutter-md font-body text-body-sm">
          Nenhuma ordem nesta etapa.
        </p>
      ) : (
        /* A unica barra de rolagem vertical do quadro. min-h-0 e o que deixa
           a lista encolher dentro da coluna: sem ele o conteudo segura a
           altura, a coluna passa da faixa e volta a esticar a pagina.
           Quantos cards aparecem nao e numero escrito em lugar nenhum — e o
           que couber na tela, que e o que a casa pediu ao querer o quadro sem
           rolagem de pagina. Tela maior mostra mais lote.
           pr abre a distancia entre o card e a barra, que encostada nele
           parece parte do cartao. A barra e a fina da coluna, na cor dela
           (.rolagem-coluna). */
        <ul className="flex min-h-0 flex-col gap-gutter-sm overflow-y-auto pr-gutter-sm rolagem-coluna">
          {ordens.map((o) => (
            <li
              key={o.numero}
              draggable
              onDragStart={(e) => {
                e.dataTransfer.effectAllowed = "move";
                // O numero vai no dataTransfer alem do estado: sem isso o
                // Firefox nao inicia o arraste.
                e.dataTransfer.setData("text/plain", o.numero);
                aoArrastar(o.numero);
              }}
              onDragEnd={() => aoArrastar(null)}
              className="cursor-grab active:cursor-grabbing"
            >
              <CartaoOrdem
                ordem={o}
                quadros={quadros}
                quadroAtual={quadroAtual}
                etapas={etapas}
                tags={tags}
                ehFinal={encerraOLote(etapas, o.etapa)}
                agora={agora}
                aoMover={(destino) => aoMover(o.numero, destino)}
                marcaFiltrada={marcaFiltrada}
                aoFiltrarMarca={aoFiltrarMarca}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
