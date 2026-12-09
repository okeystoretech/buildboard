---
name: AtelierFlow
description: Sistema operacional de produção de moda feminina em Terra & Sálvia, com cor funcional por etapa e leveza para turno de oito horas.
colors:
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
  surface: "#F7F5F2"
  on-surface: "#1a0f0a"
  on-surface-variant: "#4a2c17"
  surface-dim: "#E5E0D8"
  surface-bright: "#FFFFFF"
  surface-container-lowest: "#FFFFFF"
  surface-container-low: "#F1EEE9"
  surface-container: "#EDEAE4"
  surface-container-high: "#E6E2DC"
  surface-container-highest: "#DDD6CE"
  outline: "#73655C"
  outline-variant: "#DDD6CE"
  inverse-surface: "#1a0f0a"
  inverse-on-surface: "#F7F5F2"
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
  concluido: "#2d5a3d"
  on-concluido: "#FFFFFF"
  concluido-container: "#D9EEDF"
  on-concluido-container: "#12381F"
  atrasado: "#8b4513"
  on-atrasado: "#FFFFFF"
  atrasado-container: "#F5EAE2"
  on-atrasado-container: "#4a2c17"
typography:
  display-lg:
    fontFamily: "Mulish, system-ui, sans-serif"
    fontSize: "36px"
    fontWeight: 700
    lineHeight: "44px"
    letterSpacing: "-0.5px"
    fontFeature: "tabular-nums"
  headline-lg:
    fontFamily: "Mulish, system-ui, sans-serif"
    fontSize: "28px"
    fontWeight: 700
    lineHeight: "34px"
    letterSpacing: "-0.25px"
  headline-md:
    fontFamily: "Mulish, system-ui, sans-serif"
    fontSize: "20px"
    fontWeight: 700
    lineHeight: "28px"
    letterSpacing: "-0.15px"
  title-md:
    fontFamily: "Mulish, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 600
    lineHeight: "24px"
    letterSpacing: "0px"
  body-md:
    fontFamily: "Instrument Sans, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: "20px"
    letterSpacing: "0px"
  body-sm:
    fontFamily: "Instrument Sans, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: "18px"
    letterSpacing: "0px"
  label-lg:
    fontFamily: "Instrument Sans, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 600
    lineHeight: "20px"
    letterSpacing: "0.1px"
  label-sm:
    fontFamily: "Instrument Sans, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 500
    lineHeight: "16px"
    letterSpacing: "0.25px"
  mono-sm:
    fontFamily: "Source Code Pro, ui-monospace, monospace"
    fontSize: "12px"
    fontWeight: 500
    lineHeight: "16px"
    letterSpacing: "0px"
rounded:
  sm: "6px"
  DEFAULT: "10px"
  md: "12px"
  lg: "16px"
  xl: "20px"
  full: "9999px"
spacing:
  gutter-xs: "4px"
  gutter-sm: "8px"
  gutter-md: "16px"
  gutter-lg: "24px"
  gutter-xl: "32px"
  section: "24px"
  page-margin: "24px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.full}"
    padding: "10px 16px"
  button-primary-hover:
    backgroundColor: "{colors.primary-container}"
    textColor: "{colors.on-primary}"
  button-secondary:
    backgroundColor: "{colors.surface-container-lowest}"
    textColor: "{colors.on-surface}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.full}"
    padding: "10px 16px"
  button-secondary-hover:
    backgroundColor: "{colors.surface-container-low}"
    textColor: "{colors.on-surface}"
  button-icon:
    backgroundColor: "{colors.surface-container-lowest}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.full}"
    height: "40px"
    width: "40px"
  card:
    backgroundColor: "{colors.surface-container-lowest}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.lg}"
    padding: "16px"
  input-field:
    backgroundColor: "{colors.surface-container-lowest}"
    textColor: "{colors.on-surface}"
    typography: "{typography.body-md}"
    rounded: "{rounded.sm}"
    padding: "8px 12px"
  searchbar:
    backgroundColor: "{colors.surface-container-low}"
    textColor: "{colors.on-surface}"
    typography: "{typography.body-md}"
    rounded: "{rounded.full}"
    padding: "8px 16px"
  nav-item:
    backgroundColor: "{colors.surface-container-low}"
    textColor: "{colors.on-surface}"
    typography: "{typography.body-md}"
    rounded: "{rounded.md}"
    padding: "10px 8px"
  nav-item-active:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.md}"
    padding: "10px 8px"
  status-pill:
    backgroundColor: "{colors.em-costura-container}"
    textColor: "{colors.on-em-costura-container}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.full}"
    padding: "2px 8px"
  table-header:
    backgroundColor: "{colors.surface-container}"
    textColor: "{colors.on-surface-variant}"
    typography: "{typography.label-sm}"
    padding: "8px 16px"
---

# Design System: AtelierFlow

## Overview

**Creative North Star: "A Mesa de Corte Bem Iluminada"**

AtelierFlow se parece com a mesa de corte de um ateliê sério: superfície clara de papel kraft e algodão crú, ferramentas no lugar, nada brilhando sem motivo. A referência material é a oficina — pedra clara, linho, couro, folha de eucalipto — traduzida em superfícies neutras e um verde floresta que só aparece onde há decisão a tomar. É um sistema **Operate**: a pessoa está executando uma tarefa, e a interface ganha quando desaparece dentro dela.

A densidade é alta e deliberada: quem usa isso olha muitos números. Por isso a hierarquia não vem de tamanho exagerado nem de sombra, e sim de **camada tonal** — `surface` sustenta `surface-container-low` que sustenta o cartão branco — com borda de 1px em baixo contraste. A ausência de sombra é identidade, não economia. O turno de oito horas é o critério: nenhum preto absoluto, nenhum branco estourado, nenhuma animação em loop, nenhuma saturação alta em estado inativo.

A cor obedece a uma divisão rígida: **tokens funcionais contam a etapa da produção, e nada mais tem permissão de competir com eles**. Um gráfico decorativo em azul, um gradiente de marca, um ícone colorido em estado de repouso — tudo isso rouba a leitura instantânea de "o que está atrasado" e está fora.

**Key Characteristics:**
- Superfície clara em pedra neutra (`#F7F5F2`) com cartões brancos; noturno em ardósia (`#222524`), nunca preto
- Verde floresta (`#2d5a3d`) reservado a ação principal, item ativo e meta no prazo
- Cinco pares de cor funcional, um por etapa de produção, idênticos em significado nos dois temas
- Profundidade por camada tonal + borda de 1px; zero sombra
- Mulish nos títulos e métricas, Instrument Sans na interface, Source Code Pro nos códigos
- `tabular-nums` em todo número que entra em coluna
- Transições de 120ms em estado, 220ms em superfície; nada além disso

## Colors

A paleta é terrosa e dessaturada: pedra, café profundo, folha e couro. O frontmatter é normativo e traz o tema **claro** (Terra & Sálvia); o par noturno (Ardósia & Sálvia) de cada token vive em `.impeccable/design.json` → `extensions.themes.dark` e, no código, na declaração `.dark` de `globals.css`. **O nome do token não carrega o tema** — é `surface`, não `light-surface`: o mesmo nome resolve para o valor claro ou noturno conforme a classe no `<html>`. Essa é a tradução deliberada dos mockups, que usavam duas paletas paralelas `light-*`/`dark-*`.

### Primary
- **Verde Floresta** (`#2d5a3d`): botão principal, item ativo da navegação, indicador de meta cumprida no prazo. No noturno vira **Sálvia Luminosa** (`#8FB896`) porque o floresta não tem contraste suficiente sobre ardósia.
- **Floresta Profundo** (`#1E422B`): estado `hover` do botão principal e realce de alta ênfase.

### Secondary
- **Sálvia Sóbria** (`#3B5E42`): ação secundária e indicador de apoio.
- **Sálvia Lavada** (`#E6EFE7`): fundo de chip, filtro e realce leve.

### Tertiary
- **Couro Curtido** (`#8b4513`): alerta operacional e destaque de atenção — prazo apertado, reposição de insumo. **Não é erro**: erro é `#B4271F`.
- **Linho Tostado** (`#F5EAE2`): fundo de aviso suave e etiqueta de atenção.

### Neutral
- **Pedra Clara** (`#F7F5F2`): base da aplicação.
- **Branco de Cartão** (`#FFFFFF`): cartão de KPI, tabela, coluna de Kanban, campo de formulário.
- **Pedra Lavada** (`#F1EEE9`): sidebar fixa e áreas agrupadas secundárias.
- **Pedra Elevada** (`#EDEAE4`): cabeçalho de tabela e barra de ferramenta interna.
- **Café Profundo** (`#1a0f0a`): título, valor de KPI, dado principal.
- **Café Médio** (`#4a2c17`): subtítulo, rótulo, metadado.
- **Borda Fantasma** (`#DDD6CE`): borda de 1px e divisor de tabela.

### Named Rules

**A Regra da Cor Funcional.** Cor saturada pertence às cinco etapas de produção (`em-corte`, `em-costura`, `acabamento`, `concluido`, `atrasado`), à ação principal e ao erro. Qualquer outro uso de cor — gráfico decorativo, ícone de repouso, fundo de seção, gradiente — é defeito. Teste: tire as pílulas de etapa da tela; se ainda houver mancha de cor, apague-a.

**A Regra do Par `on-`.** Nenhum texto ou ícone recebe cor que não seja o `on-*` da superfície em que está. `bg-tertiary-container` exige `text-on-tertiary-container`, não `text-on-surface`. Teste: procure por qualquer `bg-*-container` cujo filho não use o `on-*` correspondente.

**A Regra dos Dois Temas.** Token novo nasce declarado em `:root` **e** em `.dark`, no mesmo commit. Um token declarado só no claro compila, passa no build e sai sem cor na tela noturna. É verificado mecanicamente por `scripts/checks/tokens.ts`.

## Typography

**Display/Headline Font:** Mulish (fallback `system-ui, sans-serif`) — auto-hospedada
**Body/Label Font:** Instrument Sans (fallback `system-ui, sans-serif`) — auto-hospedada
**Mono Font:** Source Code Pro (fallback `ui-monospace, monospace`) — auto-hospedada

**Character:** Mulish é geométrica e aberta: dá autoridade ao número grande sem virar display de marketing. Instrument Sans é neo-grotesca estreita o bastante para tabela densa e legível a 13px. Source Code Pro aparece só onde o caractere precisa ser inequívoco — `OP-2048`, `REF-VEST-014` — porque confundir 0 com O numa ficha técnica custa um lote.

### Hierarchy
- **Display LG** (700, 36px/44px, `tabular-nums`): valor de KPI. Um por cartão, nunca em texto corrido.
- **Headline LG** (700, 28px/34px): título de página. Um por tela.
- **Headline MD** (700, 20px/28px): título de seção e de cartão.
- **Title MD** (600, 16px/24px): título de bloco interno e nome de grupo na sidebar.
- **Body MD** (400, 14px/20px): texto de interface, célula de tabela, rótulo de item de menu. Prosa longa fica em 65–75ch; tabela pode passar de 120ch.
- **Body SM** (400, 13px/18px): célula densa e metadado.
- **Label LG** (600, 14px/20px): botão e item de menu ativo.
- **Label SM** (500, 12px/16px, caixa alta nos rótulos de grupo da sidebar): rótulo de grupo, cabeçalho de tabela, pílula de etapa.
- **Mono SM** (500, 12px/16px): código de OP, SKU, referência de peça, metragem de rolo.

### Named Rules

**A Regra da Escala Fixa.** Os tamanhos são `rem`/`px` fixos, nunca `clamp()` fluido. Isto é interface de produto vista em DPI consistente; um título que encolhe dentro de um painel estreito fica pior, não melhor. A responsividade aqui é estrutural (colapsar coluna, colapsar sidebar), não tipográfica.

**A Regra do Número Alinhado.** Todo número que aparece em coluna, contador, data ou percentual recebe `font-variant-numeric: tabular-nums` e alinhamento à direita quando é quantidade. Número proporcional em coluna faz o olho perder a linha.

**A Regra do Mono Escasso.** Source Code Pro só em identificador técnico. Mono em rótulo, botão ou prosa é ruído.

## Layout

Sidebar fixa de **248px** à esquerda em `surface-container-low`, com borda direita de 1px; área de conteúdo fluida em 12 colunas, `gap: 24px`, margem externa de 24px. Abaixo de **1024px** a grade colapsa para coluna única e a sidebar recolhe em gaveta aberta pelo botão da topbar — com foco preso e fechamento por `Esc`. A escala de espaçamento é múltiplo de 4px e 8px: `4 / 8 / 16 / 24 / 32`.

Em tablet de escritório (o segundo aparelho confirmado da Ficha Técnica), alvo de toque mínimo de 44px nos controles de formulário, mesmo que o mouse também esteja disponível.

**A Regra da Densidade Honesta.** Tabela com muitas linhas e painel com muitos rótulos são bem-vindos: o usuário precisa do dado. O que não se admite é espaçamento inconsistente entre blocos equivalentes — dois cartões lado a lado com respiro diferente é defeito, densidade alta não é.

## Elevation & Depth

**Este sistema não usa sombra.** A profundidade vem de camada tonal mais borda de 1px: `surface` (`#F7F5F2`) sustenta a sidebar e os blocos agrupados em `surface-container-low` (`#F1EEE9`), que sustentam o cartão em `surface-container-lowest` (`#FFFFFF`), com contorno em `outline-variant` (`#DDD6CE`). No noturno a mesma escada sobe de `#222524` para `#2B2F2D` e `#323735`, com contorno `#464D4A`.

**A Regra Sem Sombra.** `box-shadow` não entra no sistema, nem em `hover`, nem em dropdown, nem em modal. Camada acima = superfície mais clara (no claro) ou mais clara/elevada (no noturno) + borda. Exceção única e explícita: overlay que precisa se separar do conteúdo rolando atrás usa fundo opaco de `surface-container-lowest` + borda, não sombra.

## Shapes

Cantos arredondados graduados pela função: cartão e painel em **16px** (`lg`), botão e item de menu em **12px** (`md`), campo e etiqueta compacta em **6px** (`sm`), pílula de etapa e barra de busca em **9999px** (`full`). Sem corte diagonal, sem borda dupla, sem silhueta decorativa — a forma é retangular arredondada e consistente.

**A Regra da Pílula Reservada.** Raio `full` pertence a dois objetos: pílula de status e campo de busca. Botão em pílula é permitido na ação de topo de página (é o que os mockups aprovados fazem), mas pílula em cartão, em bloco ou em imagem é fora do sistema.

## Components

### Buttons
- **Shape:** pílula (`9999px`) nas ações de cabeçalho de página; `12px` em botão dentro de formulário e item de menu.
- **Primary:** `primary` com texto `on-primary`, padding `10px 16px`, ícone de 18px opcional à esquerda.
- **Hover / Focus:** fundo vai para `primary-container` em 120ms `ease-out`; foco é anel de 2px em `primary` com offset de 2px, **sempre** `:focus-visible`.
- **Secondary:** `surface-container-lowest` com borda `outline-variant`, texto `on-surface`; hover para `surface-container-low`.
- **Icon:** 40×40, redondo, mesma lógica de secondary.
- **Estados obrigatórios:** default, hover, focus-visible, active, disabled, loading. Disabled perde a cor saturada (vai para `surface-container-high` + `on-surface-variant` a 38%), nunca fica em primário desbotado.

### Cards / Containers
- **Corner:** 16px. **Background:** `surface-container-lowest`. **Border:** 1px `outline-variant`. **Shadow:** nenhuma (ver Elevation).
- **Internal Padding:** 16px, ou 24px em cartão de seção que contém sub-blocos.

### Inputs / Fields
- **Style:** fundo `surface-container-lowest`, borda 1px `outline-variant`, raio 6px, padding `8px 12px`, texto `body-md`.
- **Focus:** borda vira `primary` + anel de 2px; sem glow, sem mudança de fundo.
- **Error:** borda e texto de ajuda em `error`, com mensagem textual abaixo — nunca só a borda vermelha.
- **Disabled / Readonly:** fundo `surface-container`, texto `on-surface-variant`; readonly mantém contraste de leitura, disabled não.
- **Label:** acima do campo, `label-sm`, `on-surface-variant`. Placeholder não substitui label.

### Status Pill (componente de assinatura)
Pílula de etapa: ponto sólido de 6px na cor `*` da etapa + rótulo em `label-sm` com fundo `*-container` e texto `on-*-container`. As cinco etapas e seus rótulos: **Em corte**, **Em costura**, **Acabamento**, **Concluído**, **Atrasado**. O rótulo em texto é obrigatório — o ponto colorido é reforço, não o portador do significado.

### Navigation
- Sidebar em `surface-container-low`, grupos separados por 24px com rótulo `label-sm` em caixa alta e `tracking-wider` em `on-surface-variant`.
- Item em repouso: texto `on-surface`, ícone `on-surface-variant`, raio 12px, hover para `surface-container`.
- Item ativo: `primary` + `on-primary`, com `aria-current="page"`.
- Contador numérico no item usa `badge-numeric`: fundo `surface-container-high`, texto `primary`, `tabular-nums`.
- Abaixo de 1024px: gaveta sobre backdrop, foco preso, `Esc` fecha.

### Tables
- Cabeçalho em `surface-container` com `label-sm` em `on-surface-variant`; divisores de 1px em `outline-variant`; sem listras zebradas.
- Coluna numérica alinhada à direita com `tabular-nums`; coluna de código em `mono-sm`.
- Linha com hover em `surface-container-low`; linha clicável inteira é alvo, com foco visível.
- `<caption>` descritiva presente mesmo quando visualmente oculta.
- Tabela vazia renderiza estado vazio que ensina a interface, nunca uma moldura em branco nem "nenhum resultado" solto.

## Do's and Don'ts

### Do:
- **Do** nomear o token sem prefixo de tema (`bg-surface`, `text-on-surface`) e declarar o par em `:root` e `.dark` no mesmo commit.
- **Do** parear cada superfície com seu `on-*` correspondente.
- **Do** aplicar `tabular-nums` em todo número de coluna, contador, data e percentual.
- **Do** formatar em pt-BR: `09/12/2026`, `1.240 pçs`, `94,2%`.
- **Do** usar o vocabulário da confecção nos rótulos: enfesto, facção, aviamento, grade, lote.
- **Do** entregar os sete estados de todo controle interativo: default, hover, focus-visible, active, disabled, loading, error.
- **Do** usar skeleton para carregamento de conteúdo, não spinner centralizado.
- **Do** escrever estado vazio que ensina o próximo passo, com a ação principal dentro dele.
- **Do** manter a transição em 120ms para estado e 220ms para entrada de superfície, só em `colors`, `opacity` e `transform`.

### Don't:
- **Don't** usar `box-shadow` em lugar nenhum — camada tonal e borda de 1px fazem o trabalho.
- **Don't** usar preto absoluto (`#000`) nem branco puro como fundo de página em tema noturno.
- **Don't** usar `clamp()` em tipografia de interface.
- **Don't** usar cor saturada fora das cinco etapas, da ação principal e do erro.
- **Don't** usar Mulish em rótulo, botão ou célula de tabela — ali é Instrument Sans.
- **Don't** usar Source Code Pro em prosa ou rótulo.
- **Don't** carregar fonte ou ícone de terceiro em runtime: fonte é `next/font/local`, ícone é `lucide-react`. Os `<link>` do Google Fonts e os Material Symbols dos mockups não vão para o código.
- **Don't** tratar `tertiary` (couro, `#8b4513`) como erro; erro é `error` (`#B4271F`).
- **Don't** depender só de cor para comunicar etapa ou estado — sempre com rótulo em texto.
- **Don't** abrir modal como primeira opção; esgote inline e progressivo antes.
- **Don't** animar em loop, nem orquestrar entrada de página.
