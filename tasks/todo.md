# Tasks: Estoque de Tecidos (P12) — V1

Source plan: [tasks/plan.md](./plan.md)  
Source spec: [SPEC-estoque-p12.md](../SPEC-estoque-p12.md)

---

## Phase 1: Foundation

### Task 1: Adicionar models do P12 ao Prisma schema e gerar migration versionada

**Description:** Modelar `RoloTecido`, `MovimentacaoRolo` e `ContagemBalanco` em `prisma/schema.prisma`, adicionando as relações inversas opcionais em `Compra`, `Fornecedor`, `OrdemProducao` e `Usuario`, e gerar a migration versionada com `npm run prisma:migrate`.

**Acceptance criteria:**
- [ ] `RoloTecido`, `MovimentacaoRolo` e `ContagemBalanco` seguem exatamente os tipos `Decimal(12, 4)` / `Decimal(8, 3)`, chaves únicas (`cpf`, `[roloId, referenciaAno]`) e índices definidos na SPEC.
- [ ] Relações com `Compra`, `Fornecedor`, `OrdemProducao` e `Usuario` usam `onDelete: SetNull` para nunca apagar histórico de estoque se um registro pai for removido.
- [ ] Migration gerada via `npm run prisma:migrate` (sem `prisma db push`) e `prisma generate` compila sem erros.

**Verification:**
- [ ] Build succeeds: `npm run build`
- [ ] Checks pass: `npm run check`
- [ ] Manual check: inspecionar o SQL da migration em `prisma/migrations/` confirmando índices e constraints.

**Dependencies:** None

**Files likely touched:**
- `prisma/schema.prisma`
- `prisma/migrations/<timestamp>_estoque_p12/migration.sql`

**Estimated scope:** Small (2 files)

---

### Task 2: Implementar regras puras de domínio (`src/lib/estoque.ts`), busca e checks puros

**Description:** Criar `src/lib/estoque.ts` contendo as listas fechadas (disponibilidade, qualidade, localização, códigos de avaria `01..06`, tipos de movimentação), schemas Zod (entrada em lote, revisão, baixa, desmembramento, balanço) e funções puras derivadas (`saldoDoRolo`, `diferencaMetragem`, `valorDoSaldo`, `valorDaCompra`, `proximoCpfFilho`). Adicionar `filtrarRolos` em `src/lib/busca.ts` e iniciar `scripts/checks/estoque.ts` cobrindo toda a lógica pura.

**Acceptance criteria:**
- [ ] `src/lib/estoque.ts` não importa Prisma nem Next.js e exporta todos os schemas, tipos e cálculos derivados.
- [ ] `saldoDoRolo` usa `metragemRevisaoM ?? metragemFornecedorM` menos soma das movimentações, retornando número exato (nunca string `"ZERO"`).
- [ ] `filtrarRolos` busca sem acento/caixa por CPF, NF, fornecedor, artigo, descrição, cor, lote e endereço.

**Verification:**
- [ ] Tests pass: `npx tsx --env-file-if-exists=.env scripts/checks/estoque.ts`
- [ ] Lint passes: `npm run lint`

**Dependencies:** Task 1

**Files likely touched:**
- `src/lib/estoque.ts`
- `src/lib/busca.ts`
- `scripts/checks/estoque.ts`

**Estimated scope:** Medium (3 files)

---

### Task 3: Implementar camada de banco (`estoque-db.ts`) e Server Actions (`acoes-estoque.ts`) para listagem e entrada em lote

**Description:** Criar `src/lib/estoque-db.ts` com `listarRolos`, `proximoNumeroCpf`, `criarRolosEmLote` (transacional, gerando CPFs sequenciais e herdando dados de `Compra` quando `compraId` for informado) e `excluirRolo` (bloqueando exclusão se houver movimentações). Criar a fronteira fina `src/lib/acoes-estoque.ts` com guardas de sessão fora de `try/catch` e expandir `scripts/checks/estoque.ts` com testes de banco reais (com limpeza).

**Acceptance criteria:**
- [ ] `criarRolosEmLote` cria N rolos numa única transação com CPFs sequenciais únicos e retorna `{ ok: true, ids } | { ok: false, erros }`.
- [ ] Quando `compraId` é informado, Fornecedor, Artigo, Composição, NF e Preço Unitário são herdados sem exigir redigitação.
- [ ] Guardas `exigirFerramenta("/estoque")`, `exigirEdicao("/estoque")` e `exigirExclusao("/estoque")` estão fora de `try/catch`.

**Verification:**
- [ ] Tests pass: `npx tsx --env-file-if-exists=.env scripts/checks/estoque.ts`
- [ ] Full checks pass: `npm run check`
- [ ] Build succeeds: `npm run build`

**Dependencies:** Task 2

**Files likely touched:**
- `src/lib/estoque-db.ts`
- `src/lib/acoes-estoque.ts`
- `scripts/checks/estoque.ts`

**Estimated scope:** Medium (3 files)

---

### Checkpoint 1: Foundation
- [ ] `npm run check` passa 100% (incluindo todos os portões existentes do Marcos + `estoque.ts`)
- [ ] `npm run lint` e `npm run build` sem erros
- [ ] Migration aplicada limpa e reversível em ambiente local

---

## Phase 2: Core Vertical Slices

### Task 4: Construir página `/estoque`, `PainelEstoque` com abas e `ListaRolos`

**Description:** Substituir o placeholder de `src/app/(app)/estoque/page.tsx` pelo Server Component real com `<Suspense>` e `exigirFerramentaNaPagina("/estoque")`. Criar `PainelEstoque` (abas `Rolos` e `Balanço`, navegação por setas no teclado seguindo `PainelCompras`) e `ListaRolos` com busca, filtros pelos 3 eixos (disponibilidade, qualidade, localização), toggle para exibir finalizados/desabilitados, totalizadores de metros e R$ (`tabular-nums`) e checkboxes para seleção em lote.

**Acceptance criteria:**
- [ ] `/estoque` carrega os rolos do banco, exibe empty state amigável quando vazio e respeita permissões de sessão.
- [ ] Filtros por Disponibilidade, Qualidade, Localização e busca textual atualizam a lista e recalculam os totalizadores (metros e R$) instantaneamente.
- [ ] Tokens semânticos de `DESIGN.md` aplicados corretamente nos temas claro e noturno, sem `style={{}}` inline.

**Verification:**
- [ ] Lint passes: `npm run lint`
- [ ] Build succeeds: `npm run build`
- [ ] Manual check: navegar em `/estoque` nos temas claro e noturno, testar filtros e teclado nas abas.

**Dependencies:** Task 3

**Files likely touched:**
- `src/app/(app)/estoque/page.tsx`
- `src/components/estoque/painel-estoque.tsx`
- `src/components/estoque/lista-rolos.tsx`

**Estimated scope:** Medium (3 files)

---

### Task 5: Construir fluxo de Entrada em Lote (`DialogoEntradaRolos`) com integração opcional a `/compras`

**Description:** Criar `DialogoEntradaRolos` permitindo iniciar a entrada selecionando um pedido já cadastrado em `/compras` (preenchendo automaticamente Fornecedor, Artigo, Composição, Cores, NF e Preço) ou modo avulso, adicionar N linhas de rolos (metragem fornecedor, largura padrão, lote, endereço) e revisar os CPFs sequenciais antes de salvar.

**Acceptance criteria:**
- [ ] Selecionar um pedido de `/compras` pré-preenche os campos do cabeçalho e lista as cores daquele pedido para escolha rápida.
- [ ] Usuário consegue adicionar/remover linhas de rolos facilmente e salvar o lote inteiro em uma única chamada.
- [ ] Erros de validação por campo são exibidos em português claro (sentence case) sem perder o que foi digitado.

**Verification:**
- [ ] Lint passes: `npm run lint`
- [ ] Build succeeds: `npm run build`
- [ ] Manual check: dar entrada de 3 rolos puxando de um pedido de `/compras` e 1 rolo avulso, conferindo os CPFs gerados na lista.

**Dependencies:** Task 4

**Files likely touched:**
- `src/components/estoque/dialogo-entrada-rolos.tsx`
- `src/components/estoque/lista-rolos.tsx`
- `src/app/(app)/estoque/page.tsx`

**Estimated scope:** Medium (3 files)

---

### Task 6: Construir `VisorRolo` com Revisão de Qualidade, evidência fotográfica e penhora/localização

**Description:** Adicionar `revisarRolo` e `atualizarStatusRolo` em `estoque-db.ts` / `acoes-estoque.ts` (incluindo upload de foto via `salvarCroqui` com guarda fora de `try/catch`). Criar `VisorRolo` exibindo o cabeçalho completo do rolo, formulário de Revisão (largura real, metragem real, diferença automática, código de avaria `01..06`, descrição, foto, status de qualidade) e controles de Disponibilidade/Penhora, Localização e Endereço físico, com alvos >= 44px para uso em tablet.

**Acceptance criteria:**
- [ ] Registrar revisão atualiza metragem base do saldo, exibe diferença (`fornecedor - revisão`) e salva foto no cofre `/croqui/[arquivo]`.
- [ ] Alterar Disponibilidade (ex.: `Penhorado completo`), Localização (ex.: `Almoxarifado`, `Corte`) e Endereço (`G33`) persiste e reflete imediatamente na lista.
- [ ] Testes em `scripts/checks/estoque.ts` cobrem revisão, cálculo de diferença e atualização dos 3 eixos.

**Verification:**
- [ ] Tests pass: `npx tsx --env-file-if-exists=.env scripts/checks/estoque.ts`
- [ ] Build succeeds: `npm run build`
- [ ] Manual check: abrir um rolo no `VisorRolo`, registrar revisão com avaria e foto e confirmar exibição.

**Dependencies:** Task 5

**Files likely touched:**
- `src/components/estoque/visor-rolo.tsx`
- `src/lib/estoque-db.ts`
- `src/lib/acoes-estoque.ts`
- `scripts/checks/estoque.ts`

**Estimated scope:** Medium (4 files)

---

### Checkpoint 2: Entrada & Revisão
- [ ] `npm run check`, `npm run lint` e `npm run build` verdes
- [ ] Fluxo completo Entrada em Lote (com `/compras`) → Revisão de Qualidade → Foto validado end-to-end

---

## Phase 3: Movimentações & Desmembramento

### Task 7: Implementar Ledger de Baixas ilimitadas (`DialogoBaixa`) com vínculo opcional a `/ordens`

**Description:** Adicionar `registrarBaixa` em `estoque-db.ts` / `acoes-estoque.ts` validando saldo disponível (recusando baixa acima do saldo, exceto tipo `ajuste`) e transicionando automaticamente `disponibilidade` e `localizacao` para `finalizado` quando o saldo chegar a `0`. Criar `DialogoBaixa` e a seção de histórico imutável de movimentações no `VisorRolo`, com opção de vincular a uma `OrdemProducao` existente ou informar OC livre.

**Acceptance criteria:**
- [ ] Um mesmo rolo aceita mais de 7 movimentações sem limite fixo, mantendo o histórico completo com autor, data, tipo e OP/OC.
- [ ] Baixa maior que o saldo atual é rejeitada no servidor com mensagem clara.
- [ ] Ao zerar o saldo, o rolo muda automaticamente para `finalizado` (disponibilidade e localização) na mesma transação.

**Verification:**
- [ ] Tests pass: `npx tsx --env-file-if-exists=.env scripts/checks/estoque.ts` (teste com 8 baixas + auto-finalização)
- [ ] Build succeeds: `npm run build`
- [ ] Manual check: registrar baixas de produção e piloto até zerar o rolo e confirmar status `Finalizado`.

**Dependencies:** Task 6

**Files likely touched:**
- `src/components/estoque/dialogo-baixa.tsx`
- `src/components/estoque/visor-rolo.tsx`
- `src/lib/estoque-db.ts`
- `src/lib/acoes-estoque.ts`
- `scripts/checks/estoque.ts`

**Estimated scope:** Medium (5 files)

---

### Task 8: Implementar Desmembramento de Rolo (`DialogoDesmembrar` → `CPF-R` transacional)

**Description:** Adicionar `desmembrarRolo` em `estoque-db.ts` / `acoes-estoque.ts` criando um rolo filho (`<numeroBase>-R`, `<numeroBase>-R2`, ...) vinculado por `roloPaiId`, herdando os metadados do pai, registrando uma movimentação `desmembramento` no pai na mesma transação e permitindo definir qualidade/endereço do filho (ex.: `Aprovado com Restrição`). Criar `DialogoDesmembrar` acionável pelo `VisorRolo`.

**Acceptance criteria:**
- [ ] Desmembrar `10,00 m` de um rolo `6851` com `40,00 m` resulta em `6851` com saldo `30,00 m` e novo rolo `6851-R` com `10,00 m` e `roloPaiId` apontando para `6851`.
- [ ] Segundo desmembramento do mesmo pai gera `6851-R2` sem colisão de chave única.
- [ ] Operação é atômica (transação Prisma): falha parcial não deixa saldo inconsistente.

**Verification:**
- [ ] Tests pass: `npx tsx --env-file-if-exists=.env scripts/checks/estoque.ts`
- [ ] Build succeeds: `npm run build`
- [ ] Manual check: desmembrar um rolo pela UI e verificar pai e filho na lista e no visor.

**Dependencies:** Task 7

**Files likely touched:**
- `src/components/estoque/dialogo-desmembrar.tsx`
- `src/components/estoque/visor-rolo.tsx`
- `src/lib/estoque-db.ts`
- `src/lib/acoes-estoque.ts`
- `scripts/checks/estoque.ts`

**Estimated scope:** Medium (5 files)

---

### Checkpoint 3: Movimentações & Desmembramento
- [ ] `scripts/checks/estoque.ts` comprova >7 baixas, recusa de saldo negativo, auto-finalização e desmembramento `CPF-R`
- [ ] `npm run check`, `npm run lint` e `npm run build` verdes

---

## Phase 4: Operação de Almoxarifado & Polish

### Task 9: Implementar impressão 1-clique de Etiquetas (lote) e Romaneio de Revisão (por NF)

**Description:** Criar `ImpressaoEtiquetas` (para os rolos selecionados na lista ou rolo aberto no visor) e `ImpressaoRomaneio` (filtrando todos os rolos de uma NF), com layout limpo para impressão A4 via `@media print` reutilizando `.nao-imprime` e padrões tipográficos de `DESIGN.md`.

**Acceptance criteria:**
- [ ] Etiqueta exibe em destaque: CPF, Fornecedor, Artigo, Descrição, Cor, NF, Lote, Composição, Metragem e Data.
- [ ] Romaneio exibe cabeçalho da NF (Fornecedor, Artigo, Descrição, Composição, NF, Revisor, Data) e tabela de CPFs com espaço para anotações de revisão.
- [ ] Interface de tela (topbar, filtros, botões) é ocultada na impressão via `.nao-imprime`.

**Verification:**
- [ ] Lint passes: `npm run lint`
- [ ] Build succeeds: `npm run build`
- [ ] Manual check: testar visualização de impressão (Ctrl+P) de 4 etiquetas em lote e 1 romaneio de NF em A4.

**Dependencies:** Task 4

**Files likely touched:**
- `src/components/estoque/impressao-etiquetas.tsx`
- `src/components/estoque/impressao-romaneio.tsx`
- `src/components/estoque/lista-rolos.tsx`
- `src/app/globals.css`

**Estimated scope:** Medium (4 files)

---

### Task 10: Implementar aba Balanço (`PainelBalanco`) com contagem dupla e ajuste auditado

**Description:** Adicionar `registrarContagemBalanco` e `aplicarAjusteBalanco` em `estoque-db.ts` / `acoes-estoque.ts`. Criar `PainelBalanco` permitindo filtrar rolos por endereço/status, lançar 1ª e 2ª contagem do ano corrente, sinalizar automaticamente `"OK"` (bate com o saldo), `"Verificar"` (1ª ≠ 2ª) ou `"Ajustar"` (1ª = 2ª ≠ saldo) e aplicar o ajuste formal gerando uma `MovimentacaoRolo` do tipo `ajuste` (auditada com `usuarioId` e data).

**Acceptance criteria:**
- [ ] Comparação entre 1ª contagem, 2ª contagem e saldo atual classifica corretamente os 3 estados (`OK`, `Verificar`, `Ajustar`).
- [ ] Aplicar ajuste cria movimentação do tipo `ajuste` com a diferença exata, igualando o saldo do rolo à contagem confirmada e marcando `ajustadoEm`.
- [ ] Testes em `scripts/checks/estoque.ts` validam o ciclo completo de contagem dupla e ajuste.

**Verification:**
- [ ] Tests pass: `npx tsx --env-file-if-exists=.env scripts/checks/estoque.ts`
- [ ] Build succeeds: `npm run build`
- [ ] Manual check: simular contagem divergente na aba Balanço, aplicar ajuste e confirmar o lançamento no histórico do rolo.

**Dependencies:** Task 7

**Files likely touched:**
- `src/components/estoque/painel-balanco.tsx`
- `src/components/estoque/painel-estoque.tsx`
- `src/lib/estoque-db.ts`
- `src/lib/acoes-estoque.ts`
- `scripts/checks/estoque.ts`

**Estimated scope:** Medium (5 files)

---

### Task 11: Revisão de permissões, acessibilidade tablet e atualização de `PRODUCT.md`

**Description:** Verificar o comportamento da interface para todos os perfis (`admin`, `user`, acesso por ferramenta sem `/estoque`), conferir alvos de toque >= 44px e contraste em modo claro/noturno, e atualizar `PRODUCT.md` registrando o módulo `/estoque` (P12) e suas decisões.

**Acceptance criteria:**
- [ ] Usuário sem permissão em `/estoque` é redirecionado; usuário `user` não vê botões de exclusão e tem `excluirRolo` bloqueado no servidor.
- [ ] Todos os controles de revisão e baixa têm alvo >= 44px (`min-h-touch`) e rótulos acessíveis (`aria-label` / `<label>`).
- [ ] `PRODUCT.md` atualizado refletindo o estado real do módulo `/estoque`.

**Verification:**
- [ ] Full checks pass: `npm run check`
- [ ] Lint passes: `npm run lint`
- [ ] Build succeeds: `npm run build`

**Dependencies:** Task 9, Task 10

**Files likely touched:**
- `PRODUCT.md`
- `scripts/checks/estoque.ts`
- `src/components/estoque/visor-rolo.tsx`

**Estimated scope:** Small (3 files)

---

### Checkpoint 4: Complete (Pronto para Revisão com o Marcos)
- [ ] Todos os 8 critérios de sucesso de `SPEC-estoque-p12.md` validados
- [ ] `npm run check`, `npm run lint` e `npm run build` 100% verdes
- [ ] Pronto para revisão de arquitetura/PR com o Marcos
