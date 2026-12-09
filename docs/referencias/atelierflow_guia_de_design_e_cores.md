# AtelierFlow — Guia de Design, Cores e Arquitetura de Interface

Guia de referência completo do sistema de gestão de produção de vestuário feminino **AtelierFlow**, consolidando a direção visual aprovada (**Terra & Sálvia — Claro** e **Modo Noturno Leve — Ardósia & Sálvia**), tokens de cor, tipografia, organização de ferramentas, componentes e instruções para uso dos esboços.

---

## 1. Visão Geral e Direção Estética

O **AtelierFlow** foi projetado para ambientes corporativos de confecção e ateliês de moda feminina que operam em turnos longos. A interface prioriza **sobriedade, leveza visual e alto contraste**, evitando fadiga ocular e garantindo leitura imediata de métricas, prazos e gargalos.

- **Tema Principal (Diurno):** **Terra & Sálvia (Claro)** — fundos neutros em pedra clara (`#F7F5F2`) e cartões brancos (`#FFFFFF`) combinados com verde floresta (`#2d5a3d`), sálvia (`#3B5E42` / `#6b8e6b`) e tons terrosos (`#8b4513`, `#4a2c17`, `#1a0f0a`).
- **Tema Noturno (Leve):** **Ardósia & Sálvia (Noturno Leve)** — pensado para turnos estendidos sem o peso de pretos absolutos ou marrons escuros. Usa ardósia suave (`#222524`, `#2B2F2D`, `#323735`), sálvia luminosa (`#8FB896`) e terracota suave (`#E0B999`).
- **Público-alvo:** Gerentes de produção, coordenadores de estilo, líderes de oficina (corte, costura, acabamento) e compradores de insumos.

---

## 2. Organização das Ferramentas (Arquitetura da Barra Lateral)

A navegação fixa lateral (`248px` em desktop `1280px+`, recolhível em telas menores) agrupa as ferramentas por fluxo de trabalho real da confecção:

1. **Visão Geral**
   - **Painel Geral:** Resumo executivo, KPIs de capacidade, fluxo de etapas e ordens prioritárias.
2. **Produção**
   - **Ordens de Produção (OPs):** Quadro Kanban e acompanhamento por etapa (Corte, Costura, Acabamento, Revisão).
   - **Ficha Técnica & Modelagem:** Especificações de peças, grades, medidas e consumo de tecido.
   - **Oficinas & Terceirizados:** Capacidade por facção, cargas de trabalho e prazos de retorno.
3. **Planejamento & Insumos**
   - **Estoque de Tecidos & Aviamentos:** Rolo, metragem, reservas por OP e alertas de reposição.
   - **Qualidade & Revisão:** Registro de não conformidades, retrabalho e liberação de lote.
4. **Sistema**
   - **Relatórios & Custos:** Custo por peça, eficiência por oficina e cumprimento de prazo.
   - **Configurações & Equipe:** Perfis de acesso, turnos e preferências de tema (Claro / Noturno Leve).

---

## 3. Paletas de Cores e Regras de Contraste (WCAG AA)

Todos os pares fundo/texto seguem contraste mínimo **WCAG AA (4,5:1 para texto normal e 3:1 para elementos grandes/ícones)**. Sempre utilize o token `on-*` correspondente à superfície onde o conteúdo é aplicado.

### 3.1 Tema Claro Oficial — Terra & Sálvia

| Papel | Token | Hex | Uso Recomendado |
| :--- | :--- | :--- | :--- |
| **Primária** | `light-primary` | `#2d5a3d` | Botão principal, item ativo na navegação, meta no prazo |
| **Texto sobre Primária** | `light-on-primary` | `#FFFFFF` | Texto e ícones dentro de botões/badges primários |
| **Contêiner Primário** | `light-primary-container` | `#1E422B` | Destaques de alta ênfase |
| **Secundária (Sálvia)** | `light-secondary` | `#3B5E42` | Ações secundárias, indicadores de apoio |
| **Contêiner Secundário** | `light-secondary-container` | `#E6EFE7` | Fundos sutis de filtro, chips e realces leves |
| **Terciária (Terra)** | `light-tertiary` | `#8b4513` | Alertas operacionais, destaques de atenção |
| **Contêiner Terciário** | `light-tertiary-container` | `#F5EAE2` | Fundo de avisos suaves e tags de atenção |
| **Erro Crítico** | `light-error` | `#B4271F` | Falhas críticas, bloqueios e exclusões |
| **Fundo da Página** | `light-surface` | `#F7F5F2` | Base geral da aplicação (pedra clara neutra) |
| **Cartão Principal** | `light-surface-container-lowest` | `#FFFFFF` | Cartões de KPI, tabelas e colunas Kanban |
| **Barra Lateral / Blocos** | `light-surface-container-low` | `#F1EEE9` | Sidebar fixa e áreas agrupadas secundárias |
| **Superfície Elevada** | `light-surface-container` | `#EDEAE4` | Cabeçalhos de tabela, barras de ferramenta internas |
| **Texto Principal** | `light-on-surface` | `#1a0f0a` | Títulos, valores de KPI e dados principais |
| **Texto Secundário** | `light-on-surface-variant` | `#4a2c17` | Subtítulos, rótulos e metadados |
| **Borda / Divisor** | `light-outline-variant` | `#DDD6CE` | Bordas de `1px` nos cartões e divisores de tabela |

### 3.2 Tema Noturno Leve Oficial — Ardósia & Sálvia

| Papel | Token | Hex | Uso Recomendado |
| :--- | :--- | :--- | :--- |
| **Primária** | `dark-primary` | `#8FB896` | Ações principais e destaque ativo (sálvia luminosa) |
| **Texto sobre Primária** | `dark-on-primary` | `#0F2918` | Texto escuro de alto contraste sobre `#8FB896` |
| **Secundária** | `dark-secondary` | `#A5C4AA` | Indicadores auxiliares e ícones de apoio |
| **Terciária (Terra Suave)** | `dark-tertiary` | `#E0B999` | Alertas operacionais e prazos em atenção |
| **Fundo da Página** | `dark-surface` | `#222524` | Base em ardósia suave (sem preto absoluto) |
| **Cartão Principal** | `dark-surface-container-lowest` | `#2B2F2D` | Cartões, tabelas e painéis principais |
| **Blocos Internos** | `dark-surface-container` | `#323735` | Cabeçalhos de tabela e chips de filtro |
| **Texto Principal** | `dark-on-surface` | `#F2F4F3` | Títulos e leitura principal |
| **Texto Secundário** | `dark-on-surface-variant` | `#C2C9C5` | Metadados e legendas |
| **Borda / Divisor** | `dark-outline-variant` | `#464D4A` | Contornos sutis de separação |

---

## 4. Cores Semânticas por Atividade de Produção

Cada etapa da confecção possui um par dedicado de cores (fundo em pílula `*-container` + texto `on-*-container` + ponto indicador) para leitura instantânea em tabelas e quadros Kanban:

| Etapa / Status | Modo Claro (Fundo / Texto / Sólido) | Modo Noturno Leve (Fundo / Texto / Sólido) | Significado Operacional |
| :--- | :--- | :--- | :--- |
| **Em Corte** | `#EFE8E2` / `#1a0f0a` / `#4a2c17` | `#4A3A2E` / `#F5EAE2` / `#D7B89E` | Enfesto, risco e corte das peças |
| **Em Costura** | `#E6EFE7` / `#1A3822` / `#2d5a3d` | `#2D4A36` / `#E6EFE7` / `#8FB896` | Montagem em linha ou facção |
| **Acabamento** | `#DDF0DF` / `#143018` / `#3B5E42` | `#334A38` / `#E6EFE7` / `#A5C4AA` | Passadoria, caseado, revisão e tagueamento |
| **Concluído** | `#D9EEDF` / `#12381F` / `#2d5a3d` | `#2D4A36` / `#E6EFE7` / `#8FB896` | Lote liberado para expedição |
| **Atrasado** | `#F5EAE2` / `#4a2c17` / `#8b4513` | `#664022` / `#F5EAE2` / `#E0B999` | OP fora do prazo previsto (requer ação) |

---

## 5. Tipografia, Escala e Dados Tabulares

A hierarquia combina **Mulish** (geométrica moderna) para títulos e grandes métricas, **Instrument Sans** para interface e tabelas, e **Source Code Pro** para códigos técnicos.

- **Display / KPIs (`display-lg`):** `Mulish`, `36px`, peso `700`, altura de linha `44px`, `tabular-nums`.
- **Título de Página (`headline-lg`):** `Mulish`, `28px`, peso `700`, altura de linha `34px`.
- **Título de Seção / Cartão (`headline-md` / `title-md`):** `Mulish`, `20px` (`700`) / `16px` (`600`).
- **Corpo e Tabelas (`body-md` / `body-sm`):** `Instrument Sans`, `14px` / `13px`, peso `400`.
- **Rótulos e Botões (`label-lg` / `label-sm`):** `Instrument Sans`, `14px` (`600`) / `12px` (`500`).
- **Códigos de OP e SKU (`mono-sm`):** `Source Code Pro`, `12px`, peso `500` (ex.: `OP-2048`, `REF-VEST-014`).

**Padrões de formatação (pt-BR):**
- Sempre aplicar `font-variant-numeric: tabular-nums` em contadores, datas, porcentagens e colunas numéricas.
- Datas no padrão `DD/MM/AAAA`, quantidades com ponto de milhar (`1.240 pçs`) e porcentagens com vírgula (`94,2%`).

---

## 6. Layout, Espaçamento, Cantos e Elevação

- **Grid Desktop:** Barra lateral fixa (`248px`) + área de conteúdo fluida em **12 colunas** (`gap: 24px`, margem externa `24px`). Em telas menores que `1024px`, a grade colapsa para coluna única e a barra lateral recolhe em menu gaveta.
- **Escala de Espaçamento:** Múltiplos de `4px` e `8px` (`4px`, `8px`, `16px`, `24px`, `32px`).
- **Elevação sem Ruído:** Em vez de sombras pesadas, o sistema usa **camadas tonais** (`surface` → `surface-container-low` → `surface-container-lowest`) combinadas com borda de `1px` em `outline-variant`.
- **Arredondamento (`border-radius`):**
  - Cartões principais e painéis: `16px` (`lg`)
  - Botões e itens de menu: `12px` (`md`)
  - Inputs e badges compactos: `6px` (`sm`) ou `9999px` (`full` para pílulas de status e barra de busca)
- **Micro-interações:** Transições de hover/foco em `120ms ease-out`; abertura de painéis em `220ms cubic-bezier(0.2, 0, 0, 1)`. Sem animações em loop contínuo.

---

## 7. Mapa dos Esboços e Como Baixar / Utilizar

### 7.1 Artefatos Oficiais do Sistema
1. **Sistema de Design (`DESIGN.md` + `tailwind.config.js`):** Especificação completa de tokens e configuração pronta para Tailwind CSS.
2. **Kit de Componentes (`components/`):** `badge.html`, `button.html`, `card.html`, `searchbar.html` e `table.html` reutilizáveis.
3. **Painel Geral da Produção (`screens/painel-geral-producao/PainelGeralProducao.html`):** Tela principal no tema aprovado **Terra & Sálvia (Claro)** com KPIs, fluxo por etapa e tabela de OPs.
4. **Ordens de Produção (`screens/ordens-producao/OrdensProducao.html`):** Quadro Kanban operacional compartilhando exatamente a mesma barra lateral e tokens do Painel Geral.
5. **Painel Geral — Modo Noturno Leve (`screens/painel-noturno-leve/PainelNoturnoLeve.html`):** Versão noturna leve em **Ardósia & Sálvia** para uso em turnos estendidos.

### 7.2 Estudos Exploratórios Comparativos
Mantidos no quadro para referência de paletas anteriores:
- `Concept: Terra & Sálvia (Claro / Noturno)`
- `Concept: Couro & Linho (Claro / Noturno)`
- `Concept: Grafite & Carmim (Claro / Noturno)`

### 7.3 Como Baixar e Usar os Arquivos no Stitch
Todos os esboços, componentes e documentos podem ser baixados ou exportados diretamente pela barra de ferramentas do Stitch:
- **Exportar projeto completo (ZIP, Figma ou Google AI Studio):** Use **Export** (`Cmd/Ctrl + Shift + E`). A exportação em **ZIP** reúne em um único pacote todas as telas HTML, o `DESIGN.md`, o `tailwind.config.js`, os componentes e este guia em `.md`.
- **Baixar ou visualizar o código de um nó específico:** Selecione qualquer tela ou documento no quadro e use **Download** (`Shift + D`) ou **View Code** (`Shift + C`).
