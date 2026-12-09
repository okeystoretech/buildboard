---
name: "AtelierFlow — Sistema de Design"
description: "Sistema de design moderno e de alto contraste para gestão de produção de vestuário feminino, com cores funcionais por etapa e organização clara das ferramentas."
---

## Overview

AtelierFlow é um sistema de design operacional e corporativo para confecções e ateliês de moda feminina. Adota a direção **Terra & Sálvia (Claro)**: superfícies claras, neutras e leves (`#F7F5F2` e `#FFFFFF`) que reduzem o cansaço visual, combinadas com verde floresta sóbrio (`#2d5a3d`), sálvia (`#6b8e6b`) e tons terrosos (`#8b4513`, `#4a2c17`, `#1a0f0a`) para transmitir solidez industrial com elegância.

- **Público:** Gerentes de produção, coordenadores de estilo, líderes de oficina e compradores de insumos.
- **Personalidade:** Sóbrio, leve, organizado e corporativo.
- **Estilo:** Moderno corporativo em modo claro, com superfícies limpas, cantos suavemente arredondados, tipografia geométrica nos títulos e neo-grotesca nos dados.

## Colors

A paleta usa **Verde Floresta** (`primary`: `#2d5a3d`) como âncora de foco e ações principais, apoiado por **Sálvia** (`secondary`) e **Terra / Couro** (`tertiary`: `#8b4513`) para alertas e destaques operacionais. As superfícies claras em pedra neutra (`#F7F5F2` e `#FFFFFF`) mantêm leveza e alto contraste com a tipografia em café profundo (`#1a0f0a`), enquanto os papéis de atividade (`em-corte`, `em-costura`, `acabamento`, `concluido`, `atrasado`) identificam cada fase da produção com contraste WCAG AA garantido.

- **Primary (`#2d5a3d`):** Botões principais, item ativo do menu e indicador de meta no prazo.
- **Atividades de Produção:** Cores sóbrias e funcionais dedicadas exclusivamente aos status das ordens de produção (OPs).
- **Regras de contraste:** Sempre parear cada superfície com seu respectivo token `on-*` (`light-surface` com `light-on-surface`, `light-primary` com `light-on-primary`).

```yaml
colors:
  light:
    primary: "#2d5a3d"
    on-primary: "#FFFFFF"
    primary-container: "#1E422B"
    on-primary-container: "#D8E8DC"
    secondary: "#3B5E42"
    on-secondary: "#FFFFFF"
    secondary-container: "#E6EFE7"
    on-secondary-container: "#1A3822"
    tertiary: "#8b4513"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#F5EAE2"
    on-tertiary-container: "#4a2c17"
    error: "#B4271F"
    on-error: "#FFFFFF"
    error-container: "#FFDAD5"
    on-error-container: "#690003"
    background: "#F7F5F2"
    on-background: "#1a0f0a"
    surface: "#F7F5F2"
    surface-dim: "#E5E0D8"
    surface-bright: "#FFFFFF"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F1EEE9"
    surface-container: "#EDEAE4"
    surface-container-high: "#E6E2DC"
    surface-container-highest: "#DDD6CE"
    on-surface: "#1a0f0a"
    surface-variant: "#EDEAE4"
    on-surface-variant: "#4a2c17"
    outline: "#73655C"
    outline-variant: "#DDD6CE"
    inverse-surface: "#1a0f0a"
    inverse-on-surface: "#F7F5F2"
    inverse-primary: "#8FB896"
    em-corte: "#4a2c17"
    on-em-corte: "#FFFFFF"
    em-corte-container: "#EFE8E2"
    on-em-corte-container: "#1a0f0a"
    em-costura: "#2d5a3d"
    on-em-costura: "#FFFFFF"
    em-costura-container: "#E6EFE7"
    on-em-costura-container: "#1A3822"
    acabamento: "#3B5E42"
    on-acabamento: "#FFFFFF"
    acabamento-container: "#DDF0DF"
    on-acabamento-container: "#143018"
    atrasado: "#8b4513"
    on-atrasado: "#FFFFFF"
    atrasado-container: "#F5EAE2"
    on-atrasado-container: "#4a2c17"
    concluido: "#2d5a3d"
    on-concluido: "#FFFFFF"
    concluido-container: "#D9EEDF"
    on-concluido-container: "#12381F"
  dark:
    primary: "#8FB896"
    on-primary: "#0F2918"
    primary-container: "#2d5a3d"
    on-primary-container: "#E6EFE7"
    secondary: "#A5C4AA"
    on-secondary: "#132917"
    secondary-container: "#314736"
    on-secondary-container: "#E6EFE7"
    tertiary: "#E0B999"
    on-tertiary: "#331F0E"
    tertiary-container: "#5A3D24"
    on-tertiary-container: "#F5EAE2"
    error: "#FFB4AA"
    on-error: "#690003"
    error-container: "#910809"
    on-error-container: "#FFDAD5"
    background: "#222524"
    on-background: "#F2F4F3"
    surface: "#222524"
    surface-dim: "#1B1E1D"
    surface-bright: "#343936"
    surface-container-lowest: "#2B2F2D"
    surface-container-low: "#282C2A"
    surface-container: "#323735"
    surface-container-high: "#3B413E"
    surface-container-highest: "#454C49"
    on-surface: "#F2F4F3"
    surface-variant: "#3B413E"
    on-surface-variant: "#C2C9C5"
    outline: "#8C9691"
    outline-variant: "#464D4A"
    inverse-surface: "#F2F4F3"
    inverse-on-surface: "#222524"
    inverse-primary: "#2d5a3d"
    em-corte: "#D7B89E"
    on-em-corte: "#2B190B"
    em-corte-container: "#4A3A2E"
    on-em-corte-container: "#F5EAE2"
    em-costura: "#8FB896"
    on-em-costura: "#0F2918"
    em-costura-container: "#2D4A36"
    on-em-costura-container: "#E6EFE7"
    acabamento: "#A5C4AA"
    on-acabamento: "#132917"
    acabamento-container: "#334A38"
    on-acabamento-container: "#E6EFE7"
    atrasado: "#E0B999"
    on-atrasado: "#331F0E"
    atrasado-container: "#664022"
    on-atrasado-container: "#F5EAE2"
    concluido: "#8FB896"
    on-concluido: "#0F2918"
    concluido-container: "#2D4A36"
    on-concluido-container: "#E6EFE7"
```

## Typography

A hierarquia tipográfica combina **Mulish** para títulos e métricas principais — trazendo clareza geométrica e modernidade — com **Instrument Sans** para textos operacionais, tabelas e controles, e **Source Code Pro** para códigos de ordem de produção (OP), referências de peças e SKUs. Todos os números de métricas e tabelas utilizam `tabular-nums`.

```yaml
typography:
  display-lg:
    fontFamily: "Mulish"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Mulish"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Mulish"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Mulish"
    fontSize: 20px
    fontWeight: 700
    lineHeight: 28px
    letterSpacing: -0.15px
  title-md:
    fontFamily: "Mulish"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Instrument Sans"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.25px
  mono-sm:
    fontFamily: "Source Code Pro"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

O sistema utiliza um **Fixed Sidebar + Fluid Bento Grid** para desktop (1280px+), com barra lateral fixa de ferramentas agrupadas por domínio (Visão Geral, Produção, Ferramentas e Sistema) e área principal organizada em grade de 12 colunas com espaçamento consistente em múltiplos de 4px/8px. Em telas menores, a grade colapsa para coluna única e a barra lateral recolhe em gaveta.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 24px
  page-margin: 24px
```

## Elevation & Depth

A hierarquia visual usa **camadas tonais e bordas sutis de baixo contraste** (`light-outline-variant`) em vez de sombras pesadas. O fundo da página (`light-surface`) sustenta cartões brancos limpos (`light-surface-container-lowest`) com borda de 1px em baixa opacidade, enquanto a barra lateral e os blocos internos usam `light-surface-container-low` para separação imediata sem ruído visual.

## Shapes

Cantos arredondados equilibram acolhimento e rigor técnico: cartões principais e gráficos usam `lg` (16px), botões e itens de navegação usam `md` (12px), campos de busca e badges de etapa usam `full` (pílula) ou `sm` (6px) para tabelas e tags compactas.

```yaml
rounded:
  sm: 6px
  DEFAULT: 10px
  md: 12px
  lg: 16px
  xl: 20px
  full: 9999px
```

## Motion & Micro-interaction

As transições são rápidas e precisas, reforçando resposta imediata sem distrações. Mudanças de estado em botões e abas ocorrem em 120ms; painéis e menus entram com desaceleração suave em 220ms. Nenhuma animação decorativa em loop é permitida.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tom:** Claro, objetivo e profissional, usando o vocabulário real da confecção brasileira (Ordem de Produção / OP, Ficha Técnica, Modelagem, Corte, Costura, Acabamento, Revisão de Qualidade, Peças/lote).
- **Capitalização:** Sentence case em títulos, menus, botões e etiquetas; códigos de OP sempre em maiúsculas com prefixo `#OP-` (ex.: `OP-2048`).
- **Rótulos de ação:** Verbos diretos indicando o resultado (`Nova Ordem`, `Filtrar por etapa`, `Exportar lote`).
- **Números e datas:** Formato brasileiro (`1.240 pçs`, `94,2%`, `09/12/2026`), sempre com `tabular-nums`.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Searchbar** → `@components/searchbar.html` — `searchbar-standard`, `searchbar-with-suggestions`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
