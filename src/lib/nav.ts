// Um icone por ferramenta, o mais literal possivel: o quadro e um kanban, a ficha e
// a peca de roupa, compra e carrinho, a entrada e o escudo com a seta de entrar, o
// estoque e o banco com a engrenagem (pedidos da casa, 23/12/2026). O Lucide nao
// tem agulha; a camiseta diz "peca" sem ambiguidade.
import { DatabaseCog, type LucideIcon, Settings, Shirt, ShoppingCart, SquareKanban } from "lucide-react";
import { ShieldArrowRightEnter } from "@/components/ui/icones";

export type ItemNav = {
  href: string;
  rotulo: string;
  icone: LucideIcon;
  contador?: number;
  /**
   * Uma linha do que a ferramenta faz, no vocabulario da fabrica. Aparece no
   * menu da topbar; na gaveta do celular nao, porque la a largura e do dedo.
   * Descreve a FINALIDADE, nunca um numero nem uma promessa de resultado: o
   * que muda com o dado do dia nao cabe num texto fixo.
   */
  descricao: string;
};
export type GrupoNav = { grupo: string; itens: ItemNav[] };

// Agrupado pelo fluxo real da confeccao, nao por tipo de tela.
// Fonte: docs/referencias/atelierflow_guia_de_design_e_cores.md secao 2.
// O rotulo e o nome curto, numa linha so na barra (pedido da casa, 22/12/2026);
// o titulo dentro de cada tela segue com o nome inteiro.
// So ferramenta construida entra: as quatro "em breve" (Painel, Oficinas,
// Qualidade, Relatorios) sairam em 22/12/2026 por nao terem uso ainda.
export const NAVEGACAO: GrupoNav[] = [
  {
    grupo: "Produção",
    itens: [
      {
        href: "/ficha-tecnica",
        rotulo: "Ficha Técnica",
        icone: Shirt,
        descricao: "A especificação da peça: grade, medidas, consumo, aviamento e croqui.",
      },
      {
        href: "/ordens",
        rotulo: "Build.it",
        icone: SquareKanban,
        descricao: "O quadro por etapa: onde cada lote esta e o que passou do prazo.",
      },
    ],
  },
  {
    grupo: "Planejamento e insumos",
    itens: [
      {
        href: "/compras",
        rotulo: "Registro de Compras",
        icone: ShoppingCart,
        descricao: "Pedidos de tecido e aviamento, com fornecedor, nota e previsão.",
      },
      // O href nao muda com o rotulo: ele E a chave de permissao (FERRAMENTAS
      // sai desta lista, e Usuario.ferramentas guarda hrefs), entao trocar o
      // endereco orfanaria o acesso ja concedido a cada pessoa.
      {
        href: "/estoque",
        rotulo: "Controle de Entrada",
        icone: ShieldArrowRightEnter,
        descricao: "Revisão do rolo que chegou: metragem conferida e avaria apontada.",
      },
      {
        href: "/estoque-tecidos",
        rotulo: "Gestão de Estoque",
        icone: DatabaseCog,
        descricao: "Estoque de rolos por CPF, movimentação por setor no Kanban e balanço anual.",
      },
    ],
  },
  {
    grupo: "Sistema",
    itens: [
      {
        href: "/configuracoes",
        rotulo: "Configurações",
        icone: Settings,
        descricao: "Quem entra, o que cada pessoa alcança e os padrões da casa.",
      },
    ],
  },
];

/**
 * A navegacao de quem so alcanca algumas ferramentas.
 *
 * Grupo que fica sem item nenhum sai junto: um titulo de grupo vazio na
 * topbar abriria um menu em branco.
 *
 * Isto e o que a pessoa VE. O que ela PODE e decidido no servidor, em
 * sessao.ts: esconder o link nao tranca a porta.
 */
export function navegacaoPara(ferramentas: readonly string[]): GrupoNav[] {
  return NAVEGACAO.map((g) => ({ ...g, itens: g.itens.filter((i) => ferramentas.includes(i.href)) })).filter(
    (g) => g.itens.length > 0,
  );
}

/**
 * Para onde mandar quem caiu numa ferramenta que nao alcanca, e quem acabou de
 * entrar. O quadro primeiro, para quem o alcanca: desde 22/12/2026 a Ficha
 * Tecnica abre o menu, e a ordem do menu nao e a porta de entrada.
 */
export function primeiraRota(ferramentas: readonly string[]): string {
  if (ferramentas.includes(ROTA_INICIAL)) return ROTA_INICIAL;
  const todas = NAVEGACAO.flatMap((g) => g.itens.map((i) => i.href));
  return todas.find((href) => ferramentas.includes(href)) ?? ROTA_INICIAL;
}

// A porta de entrada da casa, o quadro (foi a primeira da navegacao ate
// 22/12/2026). Quem nao a alcanca e mandado para a primeira que alcanca.
export const ROTA_INICIAL = "/ordens";

// A topbar decide por grupo: qual modulo esta ativo e que numero mostrar na
// pilula. Vivem aqui, e nao no componente, para scripts/checks/nav.ts conferir.
export function ativoNoGrupo(grupo: GrupoNav, pathname: string): boolean {
  return grupo.itens.some((i) => pathname === i.href || pathname.startsWith(`${i.href}/`));
}

export function somaContadores(grupo: GrupoNav): number | undefined {
  const comContador = grupo.itens.filter((i) => i.contador !== undefined);
  return comContador.length === 0 ? undefined : comContador.reduce((t, i) => t + (i.contador ?? 0), 0);
}

export type ItemLocalizacao = {
  rotulo: string;
  href?: string;
  mono?: boolean;
};

export type LocalizacaoRota = {
  grupo: string | null;
  ferramenta: ItemNav | null;
  trilha: ItemLocalizacao[];
};

function decodificarSegmento(segmento: string): string {
  try {
    return decodeURIComponent(segmento);
  } catch {
    return segmento;
  }
}

function formatarSegmentoGenerico(segmento: string): string {
  const texto = decodificarSegmento(segmento).replace(/[-_]+/g, " ").trim();
  if (texto.length === 0) return segmento;
  return texto[0].toUpperCase() + texto.slice(1);
}

/**
 * Resolve o pathname atual para o grupo, a ferramenta oficial de NAVEGACAO e
 * a trilha hierarquica exibida na barra superior de localizacao.
 */
export function resolverLocalizacao(pathnameBruto: string): LocalizacaoRota {
  const semQuery = pathnameBruto.split(/[?#]/)[0] ?? "/";
  const pathname = semQuery.length > 1 && semQuery.endsWith("/") ? semQuery.slice(0, -1) : semQuery || "/";

  for (const grupo of NAVEGACAO) {
    for (const item of grupo.itens) {
      if (pathname !== item.href && !pathname.startsWith(`${item.href}/`)) continue;

      const trilha: ItemLocalizacao[] = [{ rotulo: grupo.grupo }];
      if (pathname === item.href) {
        trilha.push({ rotulo: item.rotulo });
        return { grupo: grupo.grupo, ferramenta: item, trilha };
      }

      trilha.push({ rotulo: item.rotulo, href: item.href });
      const segmentos = pathname
        .slice(item.href.length + 1)
        .split("/")
        .filter(Boolean);

      if (item.href === "/ficha-tecnica") {
        if (segmentos[0] === "pasta" && segmentos[1]) {
          if (segmentos[2] === "nova") {
            trilha.push({ rotulo: "Pasta", href: `/ficha-tecnica/pasta/${segmentos[1]}` });
            trilha.push({ rotulo: "Nova ficha" });
          } else {
            trilha.push({ rotulo: "Pasta" });
          }
        } else if (segmentos[0]) {
          trilha.push({ rotulo: decodificarSegmento(segmentos[0]), mono: true });
        }
      } else if (item.href === "/ordens") {
        if (segmentos[0] === "ficha" && segmentos[1]) {
          trilha.push({ rotulo: "Ficha" });
          trilha.push({ rotulo: decodificarSegmento(segmentos[1]), mono: true });
        } else {
          for (const seg of segmentos) trilha.push({ rotulo: formatarSegmentoGenerico(seg) });
        }
      } else if (item.href === "/estoque") {
        if (segmentos.length === 1) {
          trilha.push({ rotulo: "Conferência do pedido" });
        } else {
          for (const seg of segmentos) trilha.push({ rotulo: formatarSegmentoGenerico(seg) });
        }
      } else {
        for (const seg of segmentos) trilha.push({ rotulo: formatarSegmentoGenerico(seg) });
      }

      return { grupo: grupo.grupo, ferramenta: item, trilha };
    }
  }

  const segmentos = pathname.split("/").filter(Boolean);
  return {
    grupo: null,
    ferramenta: null,
    trilha: segmentos.map((seg) => ({ rotulo: formatarSegmentoGenerico(seg) })),
  };
}
