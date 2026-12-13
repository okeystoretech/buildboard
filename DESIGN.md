---
name: Build.Board
description: Sistema operacional de produção de moda feminina em Índigo & Sálvia, com cor funcional por etapa e leveza para turno de oito horas.
colors:
  primary: "#1A3A5C"
  on-primary: "#FFFFFF"
  primary-container: "#102840"
  on-primary-container: "#CFDEEA"
  on-primary-container-variant: "#9DB0C2"
  secondary: "#3D6B85"
  on-secondary: "#FFFFFF"
  secondary-container: "#DCE8EF"
  on-secondary-container: "#16303F"
  tertiary: "#2D4A3E"
  on-tertiary: "#FFFFFF"
  tertiary-container: "#DDEAE2"
  on-tertiary-container: "#16261E"
  error: "#B4271F"
  on-error: "#FFFFFF"
  error-container: "#FFDAD5"
  on-error-container: "#690003"
  surface: "#F5F8FA"
  on-surface: "#0F212F"
  on-surface-variant: "#3C5365"
  surface-dim: "#DCE5EB"
  surface-bright: "#FFFFFF"
  surface-container-lowest: "#FFFFFF"
  surface-container-low: "#EFF4F8"
  surface-container: "#E8EFF4"
  surface-container-high: "#DFE8EF"
  surface-container-highest: "#C9D4DC"
  outline: "#5C7285"
  outline-variant: "#C9D4DC"
  preenchido: "#CC0000"
  inverse-surface: "#0F212F"
  inverse-on-surface: "#F5F8FA"
  modelagem: "#5C5470"
  on-modelagem: "#FFFFFF"
  modelagem-container: "#E6E2EE"
  on-modelagem-container: "#241F30"
  em-corte: "#45758F"
  on-em-corte: "#FFFFFF"
  em-corte-container: "#DDE9F0"
  on-em-corte-container: "#16303F"
  em-costura: "#1A3A5C"
  on-em-costura: "#FFFFFF"
  em-costura-container: "#D7E2EC"
  on-em-costura-container: "#0F2334"
  acabamento: "#1F5B5E"
  on-acabamento: "#FFFFFF"
  acabamento-container: "#D8EBEB"
  on-acabamento-container: "#0E2C2E"
  concluido: "#2D4A3E"
  on-concluido: "#FFFFFF"
  concluido-container: "#DDEAE2"
  on-concluido-container: "#16261E"
  atrasado: "#8B4513"
  on-atrasado: "#FFFFFF"
  atrasado-container: "#F5E8DD"
  on-atrasado-container: "#4A2C17"
  coral: "#FF595E"
  on-coral: "#3B1618"
  coral-container: "#F8E2E3"
  on-coral-container: "#4F1719"
  laranja: "#FF8C42"
  on-laranja: "#3B2516"
  laranja-container: "#F8EBE2"
  on-laranja-container: "#4F2D17"
  ambar: "#FFCA3A"
  on-ambar: "#3B3116"
  ambar-container: "#F8F2E2"
  on-ambar-container: "#4F4017"
  limao: "#8AC926"
  on-limao: "#2D3B16"
  limao-container: "#F0F8E2"
  on-limao-container: "#394F17"
  verde: "#2A9D4A"
  on-verde: "#0E2514"
  verde-container: "#E3F7E9"
  on-verde-container: "#174F27"
  turquesa: "#06B6A4"
  on-turquesa: "#163B37"
  turquesa-container: "#E2F8F6"
  on-turquesa-container: "#174F49"
  azul: "#1982C4"
  on-azul: "#081116"
  azul-container: "#E2F0F8"
  on-azul-container: "#17394F"
  indigo: "#3F51B5"
  on-indigo: "#FFFFFF"
  indigo-container: "#E5E7F6"
  on-indigo-container: "#1A224C"
  roxo: "#6A4C93"
  on-roxo: "#FFFFFF"
  roxo-container: "#ECE7F3"
  on-roxo-container: "#302343"
  rosa: "#D6336C"
  on-rosa: "#FFFFFF"
  rosa-container: "#F8E2EA"
  on-rosa-container: "#4F172B"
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

# Design System: Build.Board

## Overview

**Creative North Star: "A Mesa de Corte Bem Iluminada"**

Build.Board se parece com a mesa de corte de um ateliê sério: superfície clara de algodão cru sob luz do norte, ferramentas no lugar, nada brilhando sem motivo. A referência material é a oficina — linho lavado, giz de alfaiate, índigo de brim e folha de eucalipto — traduzida em neutros frios e um azul profundo que só aparece onde há decisão a tomar. É um sistema **Operate**: a pessoa está executando uma tarefa, e a interface ganha quando desaparece dentro dela.

A densidade é alta e deliberada: quem usa isso olha muitos números. Por isso a hierarquia não vem de tamanho exagerado nem de sombra, e sim de **camada tonal** — `surface` sustenta o cartão branco. A tela é plana: nada de moldura ou painel flutuando sobre outro. Borda de 1px fica para divisor de tabela, topbar e contorno de campo, não para separar cartão de fundo. A ausência de sombra é identidade, não economia. O turno de oito horas é o critério: nenhum preto absoluto, nenhum branco estourado, nenhuma animação em loop, nenhuma saturação alta em estado inativo.

A cor obedece a uma divisão rígida: **tokens funcionais contam a etapa da produção, e nada mais tem permissão de competir com eles**. Um gráfico decorativo em azul, um gradiente de marca, um ícone colorido em estado de repouso — tudo isso rouba a leitura instantânea de "o que está atrasado" e está fora.

**Key Characteristics:**
- Superfície clara em neutro frio (`#F5F8FA`) com cartões brancos; noturno em ardósia azulada (`#121A21`), nunca preto
- Índigo profundo (`#1A3A5C`) reservado a ação principal e item ativo; verde (`#2D4A3E`) só para o que foi concluído
- Cinco pares de cor funcional, um por etapa de produção, idênticos em significado nos dois temas
- Profundidade por camada tonal; zero sombra e zero borda em cartão
- Mulish nos títulos e métricas, Instrument Sans na interface, Source Code Pro nos códigos
- `tabular-nums` em todo número que entra em coluna
- Transições de 120ms em estado, 220ms em superfície; nada além disso

## Colors

A casca é fria e dessaturada — giz, índigo, aço e folha — e **toda a cor viva do sistema está nas colunas do quadro**: dez tons (`coral`, `laranja`, `ambar`, `limao`, `verde`, `turquesa`, `azul`, `indigo`, `roxo`, `rosa`) que a casa escolhe por coluna. Cada tom existe em dois pesos: o saturado (`coral`) só no pingo do cabeçalho, e o claro (`coral-container`) no fundo da coluna inteira. O frontmatter é normativo e traz o tema **claro** (Índigo & Sálvia); o par noturno (Ardósia & Aço) de cada token vive em `.impeccable/design.json` → `extensions.themes.dark` e, no código, na declaração `.dark` de `globals.css`. **O nome do token não carrega o tema** — é `surface`, não `light-surface`: o mesmo nome resolve para o valor claro ou noturno conforme a classe no `<html>`. Essa é a tradução deliberada dos mockups, que usavam duas paletas paralelas `light-*`/`dark-*`.

### Primary
- **Índigo Profundo** (`#1A3A5C`): botão principal e item ativo. No noturno vira **Aço Claro** (`#5A8FAA`) porque o índigo não tem contraste suficiente sobre ardósia.
- **Índigo Noturno** (`#102840`): topbar nos dois temas e `hover` do botão principal. É a única superfície de cor cheia do layout.
- **Giz** (`#CFDEEA`) e **Giz Apagado** (`#9DB0C2`): texto sobre a topbar. O segundo é o nível baixo — módulo em repouso e rótulo de grupo na gaveta. Nível de valor por token, nunca por opacidade: alfa ali reprova AA no noturno.

### Secondary
- **Aço Sóbrio** (`#3D6B85`): ação secundária e indicador de apoio.
- **Aço Lavado** (`#DCE8EF`): fundo de chip, filtro e realce leve.

### Tertiary
- **Folha de Eucalipto** (`#2D4A3E`): o verde da paleta, reservado ao que fechou — meta cumprida, lote concluído.
- **Folha Lavada** (`#DDEAE2`): fundo de confirmação suave.

### Neutral
- **Giz Claro** (`#F5F8FA`): base da aplicação.
- **Branco de Cartão** (`#FFFFFF`): cartão de KPI, tabela, coluna de Kanban, campo de formulário.
- **Giz Lavado** (`#EFF4F8`): áreas agrupadas secundárias.
- **Giz Elevado** (`#E8EFF4`): cabeçalho de tabela e barra de ferramenta interna.
- **Tinta Profunda** (`#0F212F`): título, valor de KPI, dado principal.
- **Tinta Média** (`#3C5365`): subtítulo, rótulo, metadado.
- **Borda Fantasma** (`#C9D4DC`): borda de 1px e divisor de tabela.

### Named Rules

**A Regra da Cor Funcional.** Cor pertence à etapa da produção, ao atraso, à ação principal e ao erro — a nada mais. As etapas não são mais uma lista fechada no código: a casa cria, renomeia e apaga coluna, e escolhe o tom de cada uma na paleta de dez. O que continua fechado é **onde** a cor entra: o tom claro veste o fundo da coluna, o saturado aparece só no pingo do cabeçalho, e o cartão de lote segue branco por cima. Qualquer outro uso — gráfico decorativo, ícone de repouso, fundo de seção, gradiente — é defeito. Teste: tire as colunas da tela; se ainda houver mancha de cor, apague-a.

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
- **Title MD** (600, 16px/24px): título de bloco interno e marca na topbar.
- **Body MD** (400, 14px/20px): texto de interface, célula de tabela, rótulo de item de menu. Prosa longa fica em 65–75ch; tabela pode passar de 120ch.
- **Body SM** (400, 13px/18px): célula densa e metadado.
- **Label LG** (600, 14px/20px): botão e item de menu ativo.
- **Label SM** (500, 12px/16px, caixa alta nos rótulos de grupo da gaveta): rótulo de grupo, cabeçalho de tabela, pílula de etapa.
- **Mono SM** (500, 12px/16px): código de OP, SKU, referência de peça, metragem de rolo.

### Named Rules

**A Regra da Escala Fixa.** Os tamanhos são `rem`/`px` fixos, nunca `clamp()` fluido. Isto é interface de produto vista em DPI consistente; um título que encolhe dentro de um painel estreito fica pior, não melhor. A responsividade aqui é estrutural (colapsar coluna, recolher a navegação em gaveta), não tipográfica.

**A Regra do Número Alinhado.** Todo número que aparece em coluna, contador, data ou percentual recebe `font-variant-numeric: tabular-nums` e alinhamento à direita quando é quantidade. Número proporcional em coluna faz o olho perder a linha.

**A Regra do Mono Escasso.** Source Code Pro só em identificador técnico. Mono em rótulo, botão ou prosa é ruído.

## Layout

**Topbar, não sidebar.** A tela central é Kanban por etapa, que come espaço horizontal; a topbar cobra ~64px verticais uma vez, numa página que rola de qualquer jeito. A barra é `primary-container`, de borda a borda, e traz marca, módulos, busca e conta. A largura inteira fica para o conteúdo: 12 colunas, `gap: 24px`, margem externa de 24px. Abaixo de **1024px** a grade colapsa para coluna única e os módulos recolhem em gaveta aberta pelo botão da topbar — com foco preso e fechamento por `Esc`.

**A Regra dos Dois Gatilhos.** O menu de um módulo abre no hover **e** no clique, e fecha no `Esc`, no toque fora e ao sair com o mouse. Hover sozinho não existe em toque, e tablet de escritório é aparelho confirmado — menu só-hover simplesmente não abre lá. Módulo com uma única ferramenta não vira menu: vira link direto, porque menu de uma linha é atrito fingindo de estrutura. O contador de um módulo é a soma dos contadores das suas ferramentas. A escala de espaçamento é múltiplo de 4px e 8px: `4 / 8 / 16 / 24 / 32`.

Em tablet de escritório (o segundo aparelho confirmado da Ficha Técnica), alvo de toque mínimo de 44px nos controles de formulário, mesmo que o mouse também esteja disponível.

**A Regra da Densidade Honesta.** Tabela com muitas linhas e painel com muitos rótulos são bem-vindos: o usuário precisa do dado. O que não se admite é espaçamento inconsistente entre blocos equivalentes — dois cartões lado a lado com respiro diferente é defeito, densidade alta não é.

## Elevation & Depth

**Este sistema não usa sombra.** A profundidade vem só de camada tonal, em dois degraus e nunca mais: `surface` (`#F5F8FA`) é a tela, e o cartão sobe para `surface-container-lowest` (`#FFFFFF`). No noturno, de `#121A21` para `#161F27`. A topbar sai da escada: ela é `primary-container`, âncora escura e única superfície de cor cheia do layout. O menu que ela abre é a exceção prevista aqui — fundo opaco `surface-container-lowest` + borda, nunca sombra.

**A Regra Sem Sombra.** `box-shadow` não entra no sistema, nem em `hover`, nem em dropdown, nem em modal. Camada acima = superfície de tom diferente da de baixo. Exceção única e explícita: overlay que precisa se separar do conteúdo rolando atrás usa fundo opaco de `surface-container-lowest` + borda, não sombra.

## Shapes

Cantos arredondados graduados pela função: cartão e painel em **16px** (`lg`), botão e item de menu em **12px** (`md`), campo e etiqueta compacta em **6px** (`sm`), pílula de etapa e barra de busca em **9999px** (`full`). Sem corte diagonal, sem borda dupla, sem silhueta decorativa — a forma é retangular arredondada e consistente.

**A Regra da Pílula Reservada.** Raio `full` pertence a três objetos: pílula de status, campo de busca e módulo da topbar. Botão em pílula é permitido na ação de topo de página (é o que os mockups aprovados fazem), mas pílula em cartão, em bloco ou em imagem é fora do sistema.

## Components

### Buttons
- **Shape:** pílula (`9999px`) nas ações de cabeçalho de página; `12px` em botão dentro de formulário e item de menu.
- **Primary:** `primary` com texto `on-primary`, padding `10px 16px`, ícone de 18px opcional à esquerda.
- **Hover / Focus:** fundo vai para `primary-container` em 120ms `ease-out`; foco é anel de 2px em `primary` com offset de 2px, **sempre** `:focus-visible`.
- **Secondary:** `surface-container-lowest` com borda `outline-variant`, texto `on-surface`; hover para `surface-container-low`.
- **Icon:** 40×40, redondo, mesma lógica de secondary.
- **Estados obrigatórios:** default, hover, focus-visible, active, disabled, loading. Disabled perde a cor saturada (vai para `surface-container-high` + `on-surface-variant` a 38%), nunca fica em primário desbotado.

### Cards / Containers
- **Corner:** 16px. **Background:** `surface-container-lowest`. **Border:** nenhuma — o degrau de tom já separa da tela. **Shadow:** nenhuma (ver Elevation).
- **Internal Padding:** 24px.

### Inputs / Fields
- **Style:** fundo `surface-container-lowest`, borda 1px `outline-variant`, raio 6px, padding `8px 12px`, texto `body-md`.
- **Focus:** borda vira `primary` + anel de 2px; sem glow, sem mudança de fundo.
- **Error:** borda e texto de ajuda em `error`, com mensagem textual abaixo — nunca só a borda vermelha.
- **Disabled / Readonly:** fundo `surface-container`, texto `on-surface-variant`; readonly mantém contraste de leitura, disabled não.
- **Folha impressa:** a ficha no papel usa as mesmas cores e o mesmo desenho da ficha do sistema — os próprios tokens, sem paleta de impressão. O que o `@media print` faz é só pedir ao navegador que imprima os fundos (`print-color-adjust: exact`), que ele descarta por padrão e levaria junto a faixa de seção e os fios da grade.
- **No papel vale sempre o tema claro.** O bloco `.dark` fica dentro de `@media screen`: imprimir do tema noturno sairia com fundo chapado escuro, ilegível e caro. Guardado por `scripts/checks/impressao.ts`.
- **O croqui não tem medida própria no papel.** Ocupa a largura da coluna e a altura vem do `aspect-ratio` da classe, o mesmo da tela; a imagem se ajusta dentro dele por `object-contain`. Medida em cm no quadro é reprovada pelo portão — ela volta a esticar a seção. A proporção é o que não pode mudar: a marcação é gravada em % do quadro, então proporção diferente entre tela e papel põe o desenho fora do lugar que marcava.
- **Os blocos da ficha levam a cor da marca.** Okey `#F0E6A8`, Lov Club `#F8B4C4`. A cor não é do tema: a mesma ficha sai no tom da marca no claro, no noturno e no papel, então a tinta do texto vem no par com ela (`tinta` em `src/lib/marcas.ts`) — `on-surface` clareia no noturno e sumiria sobre o pastel. Por isso cor própria em filho da `Faixa` é reprovada pelo portão: ela escapa da tinta da marca. Marca sem cor cai no token de sempre pela queda do `var()`, e o par faixa/tinta de cada marca passa pelo mesmo mínimo AA dos tokens (`scripts/checks/contraste.ts`).
- **O nome da marca usa Bauhaus 93, sem ser empacotada.** A família `font-marca` pede `"Bauhaus 93"` e cai na display. A fonte é proprietária (vem com o Office) e a licença não permite embuti-la num site, então ela aparece só em quem a tem instalada — a queda é obrigatória e guardada por `scripts/checks/fontes.ts`. Para a marca sair em Bauhaus na facção, a fonte precisa estar instalada na máquina que imprime.
- **Dois tecidos por folha, e o resto vai para a próxima.** A partir do terceiro tecido a Base ganha outra seção, com `print:break-before-page`. Espremer um terceiro bloco na mesma folha encolhia o croqui e as alterações para toda ficha, inclusive para a de dois tecidos, que é a maioria. Guardado por `scripts/checks/impressao.ts`.
- **O papel só mostra o que foi respondido.** `::placeholder` sai transparente na impressão: a dica cinza é ajuda de tela, mas impressa num campo vazio ela se lê como dado — "92% Poliéster 8% Elastano" vira o tecido escolhido. Campo sem resposta sai em branco.
- **Nada de controle de tela na folha.** `resize: none` no `textarea`: o canto de arrastar sai impresso como pontinhos soltos dentro do quadro da alteração. Pelo mesmo motivo o subtítulo "Ficha de Protótipo · … · …" leva `nao-imprime` — marca, descrição e referência já estão na faixa e na primeira linha de campos.
- **O quadro da alteração é flex em coluna no papel.** Em linha, o `flex-1` da textarea cresce para o lado, a altura fica nos 2px do padding e o texto digitado sai cortado da folha, sem aviso. Guardado por `scripts/checks/impressao.ts`.
- **Toda grade responsiva da ficha precisa de uma variante `print:`.** Breakpoint do Tailwind mede o viewport, e a caixa de página do A4 é mais estreita que `lg`/`xl`: sem a variante a folha inteira cai no layout mobile, uma célula por linha, e a ficha vira quatro páginas. Guardado por `scripts/checks/impressao.ts`.
- **Marca:** o nome se escreve **Build.Board**, sem espaço. `Build.` fica um tom atrás (`on-primary-container-variant` na topbar, `on-surface-variant` em superfície clara) e `Board` leva o destaque (`on-primary-container` / `on-surface`). O destaque é de `Board` em qualquer superfície e em qualquer tema; nunca o contrário, nunca os dois no mesmo tom.
- **Label:** acima do campo, `label-sm`, `on-surface-variant`. Placeholder não substitui label.
- **Na folha da ficha:** o label fica na célula à esquerda do campo, em `label-lg` sobre `surface-container` com texto `on-surface`. A folha é lida em pé, de longe, na mesa de corte: ali o peso 600 e o `on-surface` valem mais que a discrição do `label-sm`.

### Status Pill (componente de assinatura)
Pílula de etapa: ponto sólido de 6px na cor `*` da etapa + rótulo em `label-sm` com fundo `*-container` e texto `on-*-container`. As cinco etapas e seus rótulos: **Em corte**, **Em costura**, **Acabamento**, **Concluído**, **Atrasado**. O rótulo em texto é obrigatório — o ponto colorido é reforço, não o portador do significado.

### Navigation
- Topbar em `primary-container`; módulo ativo em pílula `on-primary-container`, módulo em repouso em `on-primary-container-variant`. Na gaveta, grupos separados por 24px com rótulo `label-sm` em caixa alta e `tracking-wider`.
- Módulo em repouso: texto `on-primary-container-variant`, raio `full`, hover sobe para `on-primary-container` com fundo `on-primary-container/10`.
- Módulo ativo: pílula `on-primary-container` + texto `primary-container`. O link direto leva `aria-current="page"`; o gatilho de menu leva `aria-haspopup` e `aria-expanded`.
- Menu aberto: `surface-container-lowest` + borda `outline-variant`, raio 12px, item ativo em `secondary-container`.
- Contador usa `badge-numeric` com `tabular-nums`. Fora da topbar: fundo `surface-container-high`, texto `primary`. **Sobre a topbar ele troca para o par `on-primary-container`/`primary-container`** — o par claro dá 3,66:1 sobre `primary-container` no noturno e reprova AA.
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
- **Don't** tratar `atrasado` (terracota, `#8B4513`) como erro; erro é `error` (`#B4271F`). `atrasado` é o único token quente fora da paleta de colunas, e existe só para o atraso saltar do fundo da coluna, seja qual for o tom que ela vista.
- **Don't** vestir a coluna com o tom saturado (`bg-coral`) nem o pingo com o tom claro (`bg-coral-container`): o par só passa em AA na combinação `X-container` + `on-X-container`, e a coluna cheia de cor viva afoga o cartão branco.
- **Don't** depender só de cor para comunicar etapa ou estado — sempre com rótulo em texto.
- **Don't** abrir modal como primeira opção; esgote inline e progressivo antes.
- **Don't** animar em loop, nem orquestrar entrada de página.
