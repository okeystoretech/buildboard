import {
  BadgeCheck,
  BarChart3,
  ClipboardList,
  Factory,
  Layers,
  LayoutDashboard,
  Package,
  Scissors,
  Settings,
  ShoppingCart,
  type LucideIcon,
} from "lucide-react";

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
  /**
   * A pagina existe e abre, mas ainda e placeholder. O menu diz isso antes do
   * clique — descrever a finalidade de uma tela que abre em "Em construcao" e
   * o menu mentindo, e quem procura a ferramenta perde a viagem.
   */
  emBreve?: boolean;
};
export type GrupoNav = { grupo: string; itens: ItemNav[] };

// Agrupado pelo fluxo real da confeccao, nao por tipo de tela.
// Fonte: docs/referencias/atelierflow_guia_de_design_e_cores.md secao 2.
export const NAVEGACAO: GrupoNav[] = [
  {
    grupo: "Visão geral",
    itens: [{
        href: "/painel",
        rotulo: "Painel geral",
        icone: LayoutDashboard,
        descricao: "A semana numa tela: lotes ativos, prazos e onde esta o gargalo.",
        emBreve: true,
      }],
  },
  {
    grupo: "Produção",
    itens: [
      {
        href: "/ordens",
        rotulo: "Ordens de produção",
        icone: ClipboardList,
        descricao: "O quadro por etapa: onde cada lote esta e o que passou do prazo.",
      },
      {
        href: "/ficha-tecnica",
        rotulo: "Ficha técnica e modelagem",
        icone: Scissors,
        descricao: "A especificação da peça: grade, medidas, consumo, aviamento e croqui.",
      },
      {
        href: "/oficinas",
        rotulo: "Oficinas e terceirizados",
        icone: Factory,
        descricao: "As facções, a capacidade de cada uma e os lotes que saíram da casa.",
        emBreve: true,
      },
    ],
  },
  {
    grupo: "Planejamento e insumos",
    itens: [
      {
        href: "/compras",
        rotulo: "Registro de compras",
        icone: ShoppingCart,
        descricao: "Pedidos de tecido e aviamento, com fornecedor, nota e previsão.",
      },
      // O href nao muda com o rotulo: ele E a chave de permissao (FERRAMENTAS
      // sai desta lista, e Usuario.ferramentas guarda hrefs), entao trocar o
      // endereco orfanaria o acesso ja concedido a cada pessoa.
      {
        href: "/estoque",
        rotulo: "Controle de Entrada e Avarias",
        icone: Package,
        descricao: "Revisão do rolo que chegou: metragem conferida e avaria apontada.",
      },
      {
        href: "/estoque-tecidos",
        rotulo: "Gestão de Estoque de Tecidos",
        icone: Layers,
        descricao: "Estoque de rolos por CPF, movimentação por setor no Kanban e balanço anual.",
      },
      {
        href: "/qualidade",
        rotulo: "Qualidade e revisão",
        icone: BadgeCheck,
        descricao: "A peça pronta conferida antes de sair da casa.",
        emBreve: true,
      },
    ],
  },
  {
    grupo: "Sistema",
    itens: [
      {
        href: "/relatorios",
        rotulo: "Relatórios e custos",
        icone: BarChart3,
        descricao: "Pré-custo, custo real e o que cada lote consumiu de verdade.",
        emBreve: true,
      },
      {
        href: "/configuracoes",
        rotulo: "Configurações e equipe",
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

/** Para onde mandar quem caiu numa ferramenta que nao alcanca. */
export function primeiraRota(ferramentas: readonly string[]): string {
  const todas = NAVEGACAO.flatMap((g) => g.itens.map((i) => i.href));
  return todas.find((href) => ferramentas.includes(href)) ?? ROTA_INICIAL;
}

export const ROTA_INICIAL = "/painel";

// A topbar decide por grupo: qual modulo esta ativo e que numero mostrar na
// pilula. Vivem aqui, e nao no componente, para scripts/checks/nav.ts conferir.
export function ativoNoGrupo(grupo: GrupoNav, pathname: string): boolean {
  return grupo.itens.some((i) => pathname === i.href || pathname.startsWith(`${i.href}/`));
}

export function somaContadores(grupo: GrupoNav): number | undefined {
  const comContador = grupo.itens.filter((i) => i.contador !== undefined);
  return comContador.length === 0 ? undefined : comContador.reduce((t, i) => t + (i.contador ?? 0), 0);
}
