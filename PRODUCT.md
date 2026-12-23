# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Definida pelo usuário em `docs/referencias/stack-base.md`, não delegada: Node 20, Next.js 16 (App Router), React 19, TypeScript 5.9 em modo estrito ampliado, PostgreSQL 18 + Prisma 5, Tailwind 3.4, shadcn/ui + Radix, `lucide-react` no sistema inteiro, barra lateral incluída (confirmado pelo usuário em 22/12/2026, depois de testar Phosphor e Fluent), ESLint 10 flat config. Sessão escrita à mão com `jose` + cookie (sem NextAuth), tema por classe `dark` (sem `next-themes`), verificações como scripts `.ts` em `scripts/checks/` (sem Jest/Vitest). Fontes auto-hospedadas; `next/font/google` proibido.

## Users

- **Modelista e coordenação de estilo** (usuário primário da Ficha Técnica): no escritório, sentados, em **desktop e tablet**. Criam e editam a especificação da peça.
- **Gerentes e coordenadores de produção**: acompanham lotes, capacidade e prazos.
- **Líderes de oficina** (corte, costura, acabamento) e **compradores de insumos**: consomem a informação que a ficha produz.

Não confirmado: uso em chão de fábrica ou por facção externa. Nada no desenho deve assumir esse público nesta fase.

## Product Purpose

Sistema de gestão de produção para confecção de moda feminina: tira a operação de planilhas soltas e põe ordem de produção, especificação de peça, estoque de insumos e qualidade num fluxo único, com leitura imediata de prazo e gargalo. A primeira ferramenta entregue é a **Ficha Técnica** — a especificação que faz a peça existir igual em todas as etapas.

## Operating Context

- Turnos longos; a interface é olhada por horas, daí a exigência de alto contraste sem pretos absolutos e um tema noturno leve.
- Vocabulário real da confecção brasileira: Ordem de Produção (OP), Ficha Técnica, Modelagem, Enfesto, Corte, Costura, Acabamento, Revisão de Qualidade, Facção, Aviamento, Grade, Peças/lote.
- O fluxo de trabalho segue as etapas de produção (Corte → Costura → Acabamento → Revisão → Concluído); cada etapa tem cor dedicada.
- **A ficha sai em papel/PDF para a facção.** O usuário confirmou que a impressão é entregável e dará as regras junto com o arquivo de referência da ficha. Até lá: nenhuma decisão de layout pode travar a impressão A4.

## Capabilities and Constraints

- **Entrega 1 (em curso):** shell navegável (barra lateral recolhível com as ferramentas por grupo, tema claro/noturno, primitivos) + **Ficha Técnica com cadastro completo** — criar, editar e salvar: grade de tamanhos, medidas, consumo de tecido, aviamentos, fotos. Pede banco, formulário, validação e estados de erro.
- Os outros oito itens do menu existem como página placeholder nesta entrega.
- Toda mudança de schema é migration versionada; `prisma db push` proibido.
- Arquivo e imagem nunca viram blob no banco: grava-se o caminho, o arquivo mora em volume persistente servido por rota autenticada — nunca de `public/`.
- Números e datas em pt-BR (`1.240 pçs`, `94,2%`, `09/12/2026`) com `tabular-nums`.
- **Recebido (10/12/2026):** a aba 1 da Ficha Técnica, como planilha do Sheets que o usuário usava. Campos modelados em `src/lib/ficha.ts` e guardados por `scripts/checks/ficha.ts`.
- **Provisório, a substituir:** a Ficha de Protótipo é editável em todos os campos e o rascunho fica no `localStorage` do navegador (`src/lib/rascunho.ts` — único arquivo que a troca por banco precisa tocar). Marcas são lista fixa em `src/lib/marcas.ts`, com slug porque a marca é segmento de rota. O croqui entra por colagem, arraste ou arquivo e é reduzido para data URL no mesmo rascunho (`src/lib/imagem.ts`) — serve para trabalhar, não para arquivar.
- **Anotação do croqui:** quadrados e setas desenhados por arraste sobre a imagem (a forma é escolhida e depois desenhada, como no PowerPoint), com texto interno, cor e tamanho. Coordenadas em percentual para acompanharem o croqui na tela e no A4. Substituíram o campo de texto solto: a correção de prova é apontada, não descrita.
- **Impressão:** botão com seleção de abas (hoje só a Ficha de Protótipo) e saída colorida em A4 deitado, fiel à planilha de origem. O quadro do croqui é fixo em 20,9 × 13,5 cm — a caixa manda no tamanho, não a imagem, senão um croqui alto empurra a Base para a segunda folha. O gate `scripts/checks/impressao.ts` guarda grade, faixa, pauta e o vermelho do valor.
- **Base:** abre com um tecido e cresce pelo `+`. Campo em branco é pendência, então campo que ninguém pediu é pendência falsa.
- **Aberto, aguardando o usuário:** as demais abas; a página de cadastro de marcas; o banco de verdade; o armazenamento de arquivo do croqui (hoje ele vive no navegador); e as regras finas de impressão — hoje o padrão é A4 paisagem, preto no branco, por conta da proporção da planilha de referência. Não inventar campos antes disso.

## Brand Commitments

- Nome: **Build.Board**, sem espaço, com `Build.` um tom atrás e `Board` em destaque (regra em DESIGN.md → Marca). Os documentos em `docs/referencias/` são anteriores ao rename e guardam o nome antigo, AtelierFlow, como registro.
- Paleta vigente **Névoa**, ditada pela casa em 22/12/2026 (referência `stitch_topbar_redesign_concepts (5)`): tinta `#0D1A26`, marinho `#1A3A5C` (ação principal), aço `#3D6B8A` (secundário), fio `#8AB4C4` (bordas) e névoa `#C9DCE8` (o item ativo da barra), com a mesa num azul quase branco `#EFF5F9` (cansa menos no turno sem pesar atrás das tabelas). A barra lateral é branca, com cada ferramenta num ladrilho de ícone; o noturno é derivado. Normativa em `DESIGN.md` (claro) e em `.impeccable/design.json` (noturno), conferidos juntos pelo portão `tokens`. O atraso é **vermelho** (`#B42318`) e exclusivo. Substitui Marinho & Pó (vigente só em 22/12/2026), que substituiu Terra & Sálvia e Papel & Ferrugem.
- Tipografia vinculante: a do Build.Connect (decisão de 22/12/2026), Outfit em toda a interface com a hierarquia feita pelo peso (400, 500, 600, 700) e JetBrains Mono só em identificador (CPF, NF, pedido, login); valores e quantidades na Outfit com algarismos tabulares.
- Copy em sentence case; código de OP em maiúsculas com prefixo (`OP-2048`); rótulo de ação em verbo direto.

## Evidence on Hand

- `docs/referencias/atelierflow_sistema_de_design.md` — tokens, tipografia, espaçamento, movimento (normativo).
- `docs/referencias/atelierflow_guia_de_design_e_cores.md` — arquitetura da sidebar, cores por etapa, contraste.
- `docs/referencias/mockups/` — quatro telas aprovadas: Painel Geral, Ordens de Produção, Painel Noturno Leve, Concept Terra & Sálvia.
- `docs/referencias/stack-base.md` — stack, configurações e portões.
- **Não existe ainda:** dado real de produção, cliente, foto de peça, logotipo em arquivo, métrica de eficiência. Nada disso deve ser fabricado; números em tela são de exemplo e devem ser rotulados como tal enquanto não houver banco.

## Product Principles

1. **O prazo é a informação principal.** Em qualquer tela, o que está atrasado aparece antes do que está em dia.
2. **A etapa tem cor, o resto não.** Cor funcional identifica fase de produção; decoração colorida compete com ela e perde.
3. **A ficha é contrato.** O que a Ficha Técnica diz é o que a facção executa: campo ambíguo ou vazio é defeito, não detalhe.
4. **Turno longo manda no contraste.** Nada de preto absoluto, nada de animação em loop, nada que cause fadiga em oito horas de uso.
5. **Vocabulário da fábrica, não do software.** "Enfesto", não "etapa 1". "Facção", não "fornecedor".

## Accessibility & Inclusion

- WCAG AA obrigatório: 4,5:1 para texto normal, 3:1 para ícone e elemento grande. Cada superfície pareada com seu token `on-*`.
- Teclado completo: foco visível em todo controle, `aria-current` no item de navegação ativo, gaveta mobile com foco preso e fechamento por `Esc`.
- Cor nunca é o único portador de significado: toda pílula de etapa leva rótulo em texto além do ponto colorido.
- Alvos de toque adequados a tablet (mínimo 44px) nos controles da Ficha Técnica, já que ela é usada em tablet de escritório.
