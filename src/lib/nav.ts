import {
  ClipboardList,
  Layers,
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
};
export type GrupoNav = { grupo: string; itens: ItemNav[] };

// Agrupado pelo fluxo real da confeccao, nao por tipo de tela.
// Fonte: docs/referencias/atelierflow_guia_de_design_e_cores.md secao 2.
// So ferramenta construida entra: as quatro "em breve" (Painel, Oficinas,
// Qualidade, Relatorios) sairam em 22/12/2026 por nao terem uso ainda.
export const NAVEGACAO: GrupoNav[] = [
  {
    grupo: "Produção",
    itens: [
      {
        href: "/ordens",
        rotulo: "Quadro de produção",
        icone: ClipboardList,
        descricao: "O quadro por etapa: onde cada lote esta e o que passou do prazo.",
      },
      {
        href: "/ficha-tecnica",
        rotulo: "Ficha técnica e modelagem",
        icone: Scissors,
        descricao: "A especificação da peça: grade, medidas, consumo, aviamento e croqui.",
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
    ],
  },
  {
    grupo: "Sistema",
    itens: [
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

// A primeira da navegacao. Quem nao a alcanca e mandado pela porta da pagina
// para a primeira que alcanca (primeiraRota).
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
