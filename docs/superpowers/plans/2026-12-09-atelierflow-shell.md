# AtelierFlow — Interface Base (shell + tokens) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

## Status: executado em 09/12/2026, branch `feat/shell-atelierflow`

Tarefas 1 a 5 entregues, nada em aberto. `npx tsc --noEmit`, `npm run lint`, `npm run check` (6 checagens) e `npm run build` (10 rotas) passam.

Desvios conscientes do plano como escrito:

1. **`shadcn init` não foi rodado.** Ele reescreve `globals.css` com os tokens dele (`--background`, `--border`) e briga com os nossos e com o check de paridade. Os primitivos foram escritos à mão com `cva`; `components.json` ficou pronto para `shadcn add <componente>` pontual.
2. **Sem `ThemeProvider`.** O tema é lido do `<html>` com `useSyncExternalStore` em `src/components/use-tema.ts`; não há segunda cópia do estado nem contexto. O ESLint 10 do Next 16 reprova `setState` dentro de efeito, que era o desenho original.
3. **Duas checagens além das planejadas.** `fontes.ts` (arquivo local presente e válido, nada de terceiro em runtime) e `contraste.ts` (WCAG AA dos 60 pares superfície/texto nos dois temas — todos passam).
4. **Fontes na fatia `latin` (U+0000-00FF)**, que cobre todo acento do pt-BR. Está anotado como `shortcut` em `src/lib/fonts.ts`: se algum dia um nome precisar de caractere fora dela, baixar também `latin-ext` e declarar com `@font-face` + `unicode-range`, porque `next/font/local` não expõe `unicode-range`.
5. **`tsconfig` exclui `.next/dev/types`.** Os tipos que o Next gera têm variável não usada e reprovavam no `noUnusedLocals` do stack-base. Não é nosso código.

Também: `.dockerignore` não foi criado (não existe Dockerfile ainda), e a gaveta mobile é um `<dialog>` nativo — `Esc`, prisão de foco e `inert` do fundo vêm do navegador em vez de código.

---

**Goal:** Entregar o esqueleto navegável do AtelierFlow (tokens de cor nos dois temas, tipografia, shell com sidebar + topbar, primitivos de UI e formatação pt-BR), pronto para receber a primeira ferramenta — Ficha Técnica — como uma página dentro do shell.

**Architecture:** Next.js 16 App Router com um único `layout.tsx` de grupo `(app)` que monta Sidebar + Topbar; todo o resto é página. As cores saem de **variáveis CSS semânticas** (`--surface`, `--on-surface`, `--primary`, `--em-corte-container`…) declaradas duas vezes em `globals.css` (`:root` e `.dark`), e o Tailwind expõe os nomes **sem prefixo de tema** (`bg-surface`, `text-on-surface`). Isso é a divergência deliberada em relação aos mockups, que usam `light-*`/`dark-*` como duas paletas paralelas e exigiriam `dark:` em cada elemento — mesmo resultado visual, metade da marcação, e troca de tema sem reescrever componente.

**Tech Stack:** Next.js 16 (App Router) · React 18.3 · TypeScript 5.6 · Tailwind 3.4 · shadcn/ui + Radix · lucide-react · `tsx` para os checks. Sem banco, sem sessão, sem Prisma nesta fase — entram com a primeira ferramenta que persiste dado.

**Spec:**
- `PRODUCT.md` — verdade do produto: usuários, contexto, capacidades, princípios, acessibilidade
- `DESIGN.md` + `.impeccable/design.json` — **a autoridade visual em nomes de código**: tokens claros no frontmatter, pares noturnos no sidecar, regras nomeadas e os sete estados por componente. Em caso de divergência com os arquivos abaixo, `DESIGN.md` vence (ele já é a tradução dos mockups)
- `docs/referencias/atelierflow_sistema_de_design.md` — tokens, tipografia, espaçamento, movimento (fonte original dos valores)
- `docs/referencias/atelierflow_guia_de_design_e_cores.md` — arquitetura da sidebar, cores por etapa, regras de contraste
- `docs/referencias/mockups/*.html` — marcação aprovada (Painel Geral, OPs, Noturno Leve)
- `docs/referencias/stack-base.md` — stack, configurações e portões (copiar o anexo para cá antes de começar)

## Global Constraints

- Node 20, Next.js 16.x App Router, React 18.3, TypeScript 5.6, Tailwind 3.4, ESLint 9 flat config.
- `tsconfig.json`: `strict`, `noUnusedLocals`, `noUnusedParameters`, `noImplicitReturns`, `noFallthroughCasesInSwitch` — ligados no dia um. Alias `"@/*": ["./src/*"]`.
- `next.config.mjs`: `output: 'standalone'`, `reactStrictMode`, `poweredByHeader: false`, os quatro headers de segurança do stack-base.
- Middleware, se existir, é `src/proxy.ts` — não `middleware.ts`.
- **Nenhuma fonte de terceiro em runtime:** `next/font/local` a partir de `public/fonts`. Proibido `next/font/google`, `@import` de CSS e o `<link>` do Google Fonts que está nos mockups.
- **Nenhum ícone por webfont:** os mockups usam Material Symbols; aqui é `lucide-react` (mapa de equivalência na Task 4).
- Todo token de cor novo exige a variável CSS declarada **nos dois temas** — `:root` e `.dark`. Classe sem variável compila e sai sem cor. (`DESIGN.md` → A Regra dos Dois Temas.)
- **Zero `box-shadow` no sistema.** Profundidade é camada tonal + borda de 1px em `outline-variant`. (`DESIGN.md` → A Regra Sem Sombra.)
- Cor saturada só nas cinco etapas, na ação principal e no erro. (`DESIGN.md` → A Regra da Cor Funcional.)
- Sem `clamp()` em tipografia de interface: escala fixa, responsividade estrutural.
- **Alvo de toque mínimo de 44px** em controle de formulário — a Ficha Técnica é usada em tablet de escritório.
- **Nada no layout pode travar a impressão A4.** A ficha sai em PDF para a facção; as regras vêm com o arquivo de referência. Concretamente: nenhuma altura fixa de viewport, nenhum scroll interno em contêiner de conteúdo da ficha, nenhum dado que exista só em `::before`/ícone.
- Contraste mínimo WCAG AA: 4,5:1 texto normal, 3:1 ícone/elemento grande. Cada superfície pareada com seu `on-*`.
- Formatação pt-BR em toda a interface: `DD/MM/AAAA`, `1.240 pçs`, `94,2%`, `font-variant-numeric: tabular-nums` em qualquer número alinhado em coluna.
- Copy em sentence case; código de OP em maiúsculas com prefixo (`OP-2048`); rótulo de ação em verbo direto (`Nova ordem`, `Filtrar por etapa`).
- Sem Jest/Vitest. Cada verificação é um `.ts` solto em `scripts/checks/`, rodado pelo portão `npm run check`.
- Portões antes de PR, nesta ordem: `npx tsc --noEmit` → `npm run check` → `npm run build` → abrir o navegador e ver a tela.

## Review Focus

Classes de entrada que a spec implica e que nenhuma tela de mockup exerce:

1. **Token declarado em um tema só** — a classe existe, o build passa, o elemento sai sem cor no outro tema. Coberto pelo check de paridade na Task 2.
2. **Nome longo sem espaço** (razão social de facção, referência de peça colada) estourando a largura da sidebar ou da célula. Esperado: truncar com `…` e manter o layout. Coberto na Task 4 (check de `break-words`/`truncate` nos primitivos) e na Task 3.
3. **Zero e vazio** — contador em `0`, lista sem item, KPI sem dado. Esperado: `0 pçs` e um estado vazio com texto, nunca `NaN`, `null` ou um cartão em branco. Coberto na Task 5.
4. **Viewport abaixo de 1024px** — a spec manda colapsar a sidebar em gaveta; o mockup é fixo em 1280px. Esperado: topbar com botão de menu, gaveta com foco preso e fechamento por `Esc`. Coberto na Task 3.
5. **Navegação por teclado e foco visível** — os mockups não trazem `:focus-visible`. Esperado: anel de foco em todo item de menu, botão e campo, e `aria-current` no item ativo. Coberto na Task 3 e Task 4.

---

## File Structure

| Arquivo | Responsabilidade |
|---|---|
| `src/app/globals.css` | As duas declarações de variáveis de cor (`:root`, `.dark`) + base tipográfica |
| `tailwind.config.ts` | Mapeia as variáveis para nomes de classe semânticos; raios, espaçamento, tipos, movimento |
| `src/lib/fonts.ts` | `next/font/local` das três famílias, exportando as variáveis CSS |
| `src/lib/format.ts` | Formatação pt-BR: data, quantidade, percentual, código de OP |
| `src/lib/nav.ts` | A árvore de navegação da spec (grupo → item → ícone → href) como dado |
| `src/components/theme-provider.tsx` | Alterna a classe `dark` no `<html>`, persiste a escolha, respeita `prefers-color-scheme` |
| `src/components/shell/sidebar.tsx` | Sidebar 248px, grupos, item ativo, gaveta no mobile |
| `src/components/shell/topbar.tsx` | Busca, ações, alternador de tema, identidade do usuário |
| `src/components/ui/*` | Primitivos: `button`, `card`, `badge`, `status-pill`, `data-table`, `search-input`, `empty-state` |
| `src/app/(app)/layout.tsx` | Compõe Sidebar + Topbar + `<main>` |
| `src/app/(app)/<ferramenta>/page.tsx` | Uma página por item do menu; nesta fase, todas placeholder exceto a que vier depois |
| `scripts/check.ts` + `scripts/checks/*.ts` | O portão e as verificações |

---

### Task 1: Projeto, configurações e portão vazio

**Files:**
- Create: projeto via `create-next-app`, `next.config.mjs`, `eslint.config.mjs`, `tsconfig.json` (ajuste), `scripts/check.ts`, `scripts/checks/smoke.ts`, `.gitignore`, `.dockerignore`
- Modify: `package.json` (scripts)

**Interfaces:**
- Produces: `npm run check` (portão), alias `@/*`, `npm run lint`, `npm run build`.

- [ ] **Step 1: Criar o projeto**

```bash
npx create-next-app@latest . --ts --tailwind --eslint --app --src-dir --import-alias "@/*"
npm i zod clsx tailwind-merge class-variance-authority lucide-react
npm i -D tsx
npx shadcn@latest init   # style default, baseColor slate, CSS variables
```

Sem Prisma, `jose`, `bcryptjs`, `sharp` nesta fase.

- [ ] **Step 2: Aplicar as quatro opções de `tsconfig.json`, o `next.config.mjs` e o `eslint.config.mjs` do stack-base**

Valores exatos em `docs/referencias/stack-base.md` §4. Não usar `FlatCompat`.

- [ ] **Step 3: Escrever `scripts/check.ts`**

Cópia literal do portão em `docs/referencias/stack-base.md` §8 (um processo por check, `shell: true`, aborta na primeira falha).

- [ ] **Step 4: Escrever `scripts/checks/smoke.ts` — prova que o portão reprova**

```ts
// Falha de propósito até o Step 6, para provar que o portão não passa vazio.
import { formatarQuantidade } from "@/lib/format";
process.exit(typeof formatarQuantidade === "function" ? 0 : 1);
```

- [ ] **Step 5: Rodar o portão e ver reprovar**

Run: `npm run check`
Expected: FAIL — `@/lib/format` não existe.

- [ ] **Step 6: Apagar `scripts/checks/smoke.ts`; adicionar os scripts (`dev`, `build`, `start`, `lint`, `check`) ao `package.json`**

- [ ] **Step 7: `npx tsc --noEmit` e `npm run build`**

Expected: PASS nos dois. `npm run check` reprova com "nenhuma checagem" — correto, a Task 5 enche a pasta.

- [ ] **Step 8: Commit**

```bash
git init && git add -A
git commit -m "chore: projeto base Next 16 com configuracoes e portao de checks"
```

---

### Task 2: Tokens de cor nos dois temas + paridade verificada

**Files:**
- Create: `scripts/checks/tokens.ts`
- Modify: `src/app/globals.css`, `tailwind.config.ts`

**Interfaces:**
- Produces: classes `bg-surface`, `bg-surface-container-lowest|low|high|highest`, `text-on-surface`, `text-on-surface-variant`, `border-outline-variant`, `bg-primary`/`text-on-primary`, `secondary`, `tertiary`, `error`, e os cinco pares de etapa (`em-corte`, `em-costura`, `acabamento`, `concluido`, `atrasado`) com `*-container` e `on-*-container`. Raios `sm|DEFAULT|md|lg|xl|full`, espaçamento `gutter-*`, `section`, `page-margin`, tamanhos `display-lg`…`mono-sm`, durações/curvas `state-change`, `surface-enter`, `surface-exit`.

- [ ] **Step 1: Escrever o check de paridade — `scripts/checks/tokens.ts`**

```ts
// Lê globals.css, extrai os nomes de variável declarados em :root e em .dark,
// e compara os dois conjuntos.
// Asserts:
//  - os dois conjuntos sao identicos (lista a diferenca nos dois sentidos)
//  - todo token referenciado em tailwind.config.ts via var(--x) existe em :root
//  - nenhuma classe `light-` ou `dark-` sobrou em src/ (grep)
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `npm run check`
Expected: FAIL — `globals.css` ainda não tem os blocos.

- [ ] **Step 3: Declarar as variáveis em `src/app/globals.css`**

`:root` recebe os valores de `colors.light` e `.dark` os de `colors.dark`, ambos de `atelierflow_sistema_de_design.md`, **com os mesmos nomes de variável nos dois blocos** (o nome perde o prefixo de tema: `light-surface` e `dark-surface` viram `--surface`). Formato HSL ou hex cru, desde que consistente.

- [ ] **Step 4: Mapear em `tailwind.config.ts`**

`darkMode: ["class"]`, `content` nos três caminhos de `src/`, cada cor como `var(--token)`. Raios, `spacing`, `fontSize`, `fontFamily` (apontando para as variáveis da Task 3), `transitionDuration`/`TimingFunction` com os valores da spec.

- [ ] **Step 5: Rodar o check e o build**

Run: `npm run check && npm run build`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/app/globals.css tailwind.config.ts scripts/checks/tokens.ts
git commit -m "feat: tokens de cor semanticos nos dois temas com check de paridade"
```

---

### Task 3: Fontes locais, provider de tema e shell navegável

**Files:**
- Create: `src/lib/fonts.ts`, `src/lib/nav.ts`, `src/components/theme-provider.tsx`, `src/components/shell/sidebar.tsx`, `src/components/shell/topbar.tsx`, `src/app/(app)/layout.tsx`, `src/app/(app)/painel/page.tsx` e um `page.tsx` placeholder por item do menu, `public/fonts/*`
- Modify: `src/app/layout.tsx`
- Create: `scripts/checks/nav.ts`

**Interfaces:**
- Consumes: as classes da Task 2.
- Produces:
  - `src/lib/nav.ts`: `type ItemNav = { href: string; rotulo: string; icone: LucideIcon; contador?: number }` e `export const NAVEGACAO: { grupo: string; itens: ItemNav[] }[]`
  - `src/components/theme-provider.tsx`: `<ThemeProvider>` + `useTema(): { tema: "claro" | "noturno"; alternar: () => void }`
  - Shell pronto: toda página sob `src/app/(app)/` já nasce com sidebar e topbar.

- [ ] **Step 1: Baixar as três famílias para `public/fonts/`**

Mulish (600/700/800), Instrument Sans (400/500/600/700), Source Code Pro (500/600), em `.woff2`. **Bloqueia esta task** — sem os arquivos, `next/font/local` não compila.

- [ ] **Step 2: `src/lib/fonts.ts` com `localFont` por família**

Cada uma exporta `variable` (`--font-display`, `--font-body`, `--font-mono`) e `display: "swap"`. `src/app/layout.tsx` aplica as três variáveis no `<html>` e envolve em `<ThemeProvider>`; `lang="pt-BR"`.

- [ ] **Step 3: Escrever o check de navegação — `scripts/checks/nav.ts`**

```ts
// Asserts sobre NAVEGACAO:
//  - os grupos sao exatamente ["Visao Geral","Producao","Planejamento & Insumos","Sistema"]
//  - todo href e unico e comeca com "/"
//  - existe um arquivo src/app/(app)<href>/page.tsx para cada href  (menu que leva a 404 e bug)
//  - todo rotulo esta em sentence case (primeira maiuscula, resto nao todo-maiusculo)
```

- [ ] **Step 4: Rodar e ver falhar**

Run: `npm run check`
Expected: FAIL — `src/lib/nav.ts` não existe.

- [ ] **Step 5: `src/lib/nav.ts` com a árvore da spec**

Os quatro grupos e os nove itens de `atelierflow_guia_de_design_e_cores.md` §2. Ícones lucide no lugar dos Material Symbols: `LayoutDashboard`, `ClipboardList`, `Scissors`, `Factory`, `Package`, `BadgeCheck`, `BarChart3`, `Settings`, `HelpCircle`. **Ficha Técnica & Modelagem** aponta para `/ficha-tecnica` — é o item que a próxima fase preenche.

- [ ] **Step 6: `theme-provider.tsx`**

Client component: lê `localStorage` → `prefers-color-scheme` como fallback, aplica/remove `dark` em `document.documentElement`, persiste na troca. Sem `next-themes`. Evitar o flash de tema errado com um `<script>` inline curto no `<head>`.

- [ ] **Step 7: `sidebar.tsx`**

248px (`w-62`/`w-[248px]`), `bg-surface-container-low`, borda à direita em `outline-variant`. Marca no topo, grupos com rótulo `label-sm` em maiúsculas, item ativo em `bg-primary text-on-primary` com `aria-current="page"` (ativo = `usePathname()`), `focus-visible` em todos. Rótulo longo com `truncate`. Abaixo de `lg`, vira gaveta: fechada por padrão, aberta pelo botão da topbar, foco preso dentro, `Esc` fecha, clique no backdrop fecha. Cartão de meta no pé é opcional nesta fase — deixar fora até existir dado real.

- [ ] **Step 8: `topbar.tsx` e `(app)/layout.tsx`**

Topbar: botão de menu (só abaixo de `lg`), campo de busca pílula (apenas visual nesta fase), botão de tema com o ícone do tema alvo e `aria-label`, identidade do usuário com iniciais. Layout: `flex`, sidebar + coluna com topbar e `<main className="p-page-margin">{children}</main>`.

- [ ] **Step 9: Páginas placeholder**

Uma por `href` de `NAVEGACAO`, cada uma com `<h1>` em `headline-lg` e uma linha de descrição — o suficiente para o check do Step 3 passar e para navegar o shell inteiro.

- [ ] **Step 10: Rodar portão e portão humano**

Run: `npm run check && npx tsc --noEmit && npm run build && npm run dev`
Expected: PASS; no navegador, os nove itens navegam, o tema alterna e persiste no recarregamento, e em 390px de largura a sidebar é gaveta com `Esc` funcionando.

- [ ] **Step 11: Commit**

```bash
git add -A
git commit -m "feat: shell com fontes locais, tema claro/noturno e navegacao completa"
```

---

### Task 4: Primitivos de UI

**Files:**
- Create: `src/components/ui/button.tsx`, `card.tsx`, `badge.tsx`, `status-pill.tsx`, `search-input.tsx`, `field.tsx`, `data-table.tsx`, `empty-state.tsx`, `src/lib/utils.ts` (vem do shadcn init)
- Create: `scripts/checks/status-pill.ts`

**Interfaces:**
- Consumes: tokens da Task 2.
- Produces:
  - `type Etapa = "em-corte" | "em-costura" | "acabamento" | "concluido" | "atrasado"`
  - `<StatusPill etapa={Etapa} />` — pílula com ponto sólido + rótulo pt-BR, cor por etapa nos dois temas
  - `<Button variant="primary" | "secondary" | "ghost" | "icon" size="sm" | "md">` via `cva`
  - `<Card>`, `<CardHeader>`, `<CardTitle>`, `<CardContent>` — `rounded-lg`, `bg-surface-container-lowest`, `border-outline-variant`
  - `<DataTable columns={...} rows={...} />` — cabeçalho em `bg-surface-container`, divisores `outline-variant`, numérico com `tabular-nums text-right`, `<caption>` acessível, renderiza `<EmptyState>` quando `rows` está vazio
  - `<EmptyState titulo descricao acao?>`
  - `<Field label erro? ajuda? obrigatorio?>` envolvendo `<input>`/`<select>`/`<textarea>`: rótulo acima (nunca placeholder como rótulo), `aria-describedby` para a ajuda, `aria-invalid` + mensagem em texto no erro, altura mínima de 44px. É o primitivo que a Ficha Técnica vai consumir inteiro.

- [ ] **Step 1: Escrever `scripts/checks/status-pill.ts`**

```ts
// Asserts sobre o mapa etapa -> classes (exportado de status-pill.tsx):
//  - existe entrada para as cinco etapas de Etapa (exaustividade via Record<Etapa, ...>)
//  - cada entrada tem fundo *-container E texto on-*-container (nunca so um)
//  - o rotulo pt-BR e o da spec: "Em corte","Em costura","Acabamento","Concluido","Atrasado"
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `npm run check`
Expected: FAIL — módulo não existe.

- [ ] **Step 3: Implementar os primitivos**

Copiar a marcação dos sticker sheets nos mockups (`docs/referencias/mockups/*.html`, marcadores `data-component-id`), trocando `light-*` pelo token sem prefixo e Material Symbols por lucide. Todo controle recebe `focus-visible:ring-2 ring-primary`; texto que vem de dado recebe `truncate` ou `break-words`. Transições apenas em `colors`/`opacity`, `duration-state-change`.

- [ ] **Step 4: Rodar o check**

Run: `npm run check && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: primitivos de UI a partir dos sticker sheets aprovados"
```

---

### Task 5: Formatação pt-BR

**Files:**
- Create: `src/lib/format.ts`, `scripts/checks/format.ts`

**Interfaces:**
- Produces:
  - `formatarData(d: Date): string` → `"09/12/2026"`
  - `formatarQuantidade(n: number): string` → `"1.240 pçs"`, `"0 pçs"`
  - `formatarPercentual(n: number): string` → `"94,2%"`
  - `formatarCodigoOP(n: number | string): string` → `"OP-2048"`

- [ ] **Step 1: Escrever `scripts/checks/format.ts`**

```ts
// Asserts, com os valores exatos da spec:
//  formatarData(new Date(2026,11,9))        === "09/12/2026"
//  formatarQuantidade(1240)                 === "1.240 pçs"
//  formatarQuantidade(0)                    === "0 pçs"
//  formatarPercentual(94.2)                 === "94,2%"
//  formatarPercentual(0)                    === "0%"
//  formatarCodigoOP(2048)                   === "OP-2048"
//  formatarCodigoOP("op-2048")              === "OP-2048"
// E, para cada funcao, entrada NaN/null/undefined devolve "—", nunca "NaN".
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `npm run check`
Expected: FAIL.

- [ ] **Step 3: Implementar `src/lib/format.ts`**

`Intl.NumberFormat("pt-BR")` e `Intl.DateTimeFormat("pt-BR")`. Fuso fixo em `America/Sao_Paulo` na data — não depender do fuso do processo.

- [ ] **Step 4: Rodar o portão completo**

Run: `npm run check && npx tsc --noEmit && npm run build`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: formatacao pt-BR com fuso fixo"
```

---

## Fora deste plano

### Vai para o plano da Ficha Técnica (o próximo, assim que o arquivo de referência chegar)

O usuário confirmou **cadastro completo** — criar, editar e salvar — então a persistência não é opcional e não é adiável; ela é parte da ferramenta, não deste shell:

- **Prisma + Postgres + migrations** com o schema da ficha (peça, grade, medidas, consumo de tecido, aviamentos, fotos).
- **Formulário com validação `zod`**, estados de erro por campo, salvamento e os sete estados de cada controle.
- **Upload de imagem** (`sharp`, `UPLOAD_DIR` em volume, rota autenticada) — ver stack-base §6 e §7 pelas armadilhas de tamanho de corpo com middleware.
- **Layout de impressão A4** da ficha, com as regras que o usuário vai passar.
- **Sessão (`jose` + cookie) e `src/proxy.ts`** — a partir do momento em que existe dado real, existe o que proteger.
- **CI com serviço Postgres e Docker** — o YAML do stack-base §9/§10 aplica direto; o job `prisma:deploy` só faz sentido com migrations existindo.

### Fases posteriores

- **Painel Geral, Kanban de OPs e as outras sete telas** — os mockups de duas delas já existem em `docs/referencias/mockups/`; cada uma é uma página dentro do shell desta fase.
