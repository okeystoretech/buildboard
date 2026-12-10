import {
  BadgeCheck,
  BarChart3,
  ClipboardList,
  Factory,
  LayoutDashboard,
  Package,
  Scissors,
  Settings,
  type LucideIcon,
} from "lucide-react";

export type ItemNav = { href: string; rotulo: string; icone: LucideIcon; contador?: number };
export type GrupoNav = { grupo: string; itens: ItemNav[] };

// Agrupado pelo fluxo real da confeccao, nao por tipo de tela.
// Fonte: docs/referencias/atelierflow_guia_de_design_e_cores.md secao 2.
export const NAVEGACAO: GrupoNav[] = [
  {
    grupo: "Visão geral",
    itens: [{ href: "/painel", rotulo: "Painel geral", icone: LayoutDashboard }],
  },
  {
    grupo: "Produção",
    itens: [
      { href: "/ordens", rotulo: "Ordens de produção", icone: ClipboardList },
      { href: "/ficha-tecnica", rotulo: "Ficha técnica e modelagem", icone: Scissors },
      { href: "/oficinas", rotulo: "Oficinas e terceirizados", icone: Factory },
    ],
  },
  {
    grupo: "Planejamento e insumos",
    itens: [
      { href: "/estoque", rotulo: "Tecidos e aviamentos", icone: Package },
      { href: "/qualidade", rotulo: "Qualidade e revisão", icone: BadgeCheck },
    ],
  },
  {
    grupo: "Sistema",
    itens: [
      { href: "/relatorios", rotulo: "Relatórios e custos", icone: BarChart3 },
      { href: "/configuracoes", rotulo: "Configurações e equipe", icone: Settings },
    ],
  },
];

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
