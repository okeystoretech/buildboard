# Implementation Plan: Estoque de Tecidos (P12) — V1

Source spec: [SPEC-estoque-p12.md](../SPEC-estoque-p12.md)

## Overview

Implementar o módulo `/estoque` ("Tecidos e aviamentos") no Build.Board para substituir a planilha **P12 (`Controle de tecidos`)** e os dois Google Forms operacionais (`FORMS` e `STATUS DA REVISÃO`). O módulo segue integralmente a arquitetura já estabelecida no repositório (`estoque.ts` → `estoque-db.ts` → `acoes-estoque.ts` → `scripts/checks/estoque.ts`), integra-se de forma opcional com `/compras` e `/ordens` e deixa o modelo de dados pronto para os futuros módulos de `/qualidade` (FCA 5), Ordem de Corte e Aviamentos.

## Architecture Decisions

1. **Separação estrita em 3 camadas (padrão `/compras` e `/ordens`):**
   - `src/lib/estoque.ts`: regras puras, constantes fechadas (disponibilidade, qualidade, localização, códigos de avaria `01..06`, tipos de movimentação), schemas Zod e funções puras de cálculo (`saldoM`, `diferencaMetragemM`, `valorSaldo`, `valorCompra`). Zero import de Prisma ou Next.
   - `src/lib/estoque-db.ts`: validação via Zod, consultas e transações Prisma (entrada em lote, baixa com auto-finalização, desmembramento transacional e ajuste de balanço).
   - `src/lib/acoes-estoque.ts`: `"use server"` fino com guardas de permissão (`exigirFerramenta`, `exigirEdicao`, `exigirExclusao`) **sempre fora de `try/catch`** e `revalidatePath("/estoque")`.
2. **Saldo sempre derivado (Ledger imutável):**
   - `saldoM = (metragemRevisaoM ?? metragemFornecedorM) - SUM(movimentacoes.quantidadeM)`.
   - Elimina o teto de 5 baixas + 2 pilotos da P12, elimina a divergência entre `Saldo Balanço` e `SALDO`, e remove o texto `"ZERO"` de colunas numéricas.
   - Ao zerar o saldo dentro da transação de baixa, o servidor atualiza `disponibilidade = "finalizado"` e `localizacao = "finalizado"` automaticamente.
3. **Desmembramento explícito (`CPF-R`) em vez de `REGEXEXTRACT`:**
   - A relação `roloPaiId` em `RoloTecido` modela o desdobramento de rolos com restrição/retalho de forma explícita e auditável, gerando automaticamente uma movimentação `desmembramento` no rolo pai e criando o filho com `cpf = "<numeroBase>-R"` (ou `-R2`, `-R3` se houver mais de um).
4. **Vínculos opcionais com `/compras` e `/ordens` (sem acoplamento rígido):**
   - `compraId` e `ordemNumero` são chaves estrangeiras opcionais com `onDelete: SetNull`. Isso permite tanto o fluxo integrado (puxar dados do pedido de compra / baixar para uma OP real) quanto o uso avulso (estoque legado ou OC externa), além de preparar o terreno para `/qualidade` (FCA 5) consultar rolos por `notaFiscal` ou `compraId`.
5. **Reuso do cofre de mídia e padrão de impressão do projeto:**
   - Fotos de avaria usam `salvarCroqui` (`/croqui/[arquivo]`, mesmo cofre da Ficha Técnica, OP e amostras de Compras).
   - Etiquetas e Romaneio usam CSS `@media print` A4 seguindo `scripts/checks/impressao.ts` e `DESIGN.md`, sem adicionar dependências pesadas de PDF na V1.

## Dependency Graph

```text
Prisma Schema + Migration (Task 1)
    └── Domínio Puro + Busca + Checks Puros (Task 2)
            └── DB + Server Actions Base (Task 3)
                    ├── Página /estoque + ListaRolos (Task 4)
                    │       ├── Entrada em Lote /compras (Task 5)
                    │       ├── VisorRolo + Revisão + Foto (Task 6)
                    │       │       ├── Ledger de Baixas /ordens (Task 7)
                    │       │       └── Desmembramento CPF-R (Task 8)
                    │       ├── Impressão Etiquetas & Romaneio (Task 9)
                    │       └── Aba Balanço / Contagem Dupla (Task 10)
                    └── Polish, Permissões, Tablet & PRODUCT.md (Task 11)
```

## Task List

> Detalhamento completo (critérios de aceite, verificação, dependências e arquivos) em [tasks/todo.md](./todo.md).

### Phase 1: Foundation
- [x] Task 1: Adicionar models do P12 ao Prisma schema e gerar migration versionada
- [x] Task 2: Implementar regras puras de domínio (`src/lib/estoque.ts`), busca e checks puros
- [x] Task 3: Implementar camada de banco (`estoque-db.ts`) e Server Actions (`acoes-estoque.ts`) para listagem e entrada em lote

### Checkpoint 1: Foundation
- [x] `npm run check`, `npm run lint` e `npm run build` verdes
- [x] Migration aplicada limpa em banco local sem alterar dados existentes

### Phase 2: Core Vertical Slices
- [x] Task 4: Construir página `/estoque`, `PainelEstoque` com abas e `ListaRolos` (filtros + totalizadores)
- [x] Task 5: Construir fluxo de Entrada em Lote (`DialogoEntradaRolos`) com integração opcional a `/compras`
- [x] Task 6: Construir `VisorRolo` com Revisão de Qualidade, upload de evidência e gestão de penhora/localização

### Checkpoint 2: Entrada & Revisão
- [x] `npm run check`, `npm run lint` e `npm run build` verdes
- [ ] Fluxo completo Entrada em Lote → Revisão de Qualidade → Foto validado manualmente

### Phase 3: Movimentações & Desmembramento
- [x] Task 7: Implementar Ledger de Baixas ilimitadas (`DialogoBaixa`) com vínculo opcional a `/ordens` e auto-finalização
- [x] Task 8: Implementar Desmembramento de Rolo (`DialogoDesmembrar` → `CPF-R` transacional)

### Checkpoint 3: Movimentações & Desmembramento
- [x] `scripts/checks/estoque.ts` prova >7 baixas no mesmo rolo, auto-finalização e desmembramento sem perda de saldo
- [x] `npm run check` e `npm run build` verdes

### Phase 4: Operação de Almoxarifado & Polish
- [x] Task 9: Implementar impressão 1-clique de Etiquetas (lote) e Romaneio de Revisão (por NF) em A4
- [x] Task 10: Implementar aba Balanço (`PainelBalanco`) com 1ª/2ª contagem e geração de ajuste auditado
- [x] Task 11: Revisar permissões por perfil, acessibilidade tablet (44px/teclado) e aderência aos tokens de `DESIGN.md`

### Checkpoint 4: Complete (Pronto para Revisão com o Marcos)
- [x] Todos os critérios de sucesso da `SPEC-estoque-p12.md` atendidos
- [x] `npm run lint`, `npm run build` e todos os checks (incluindo `tokens`, `sessao`, `estoque`) verdes na branch `feat/estoque-p12`

## Parallelization Opportunities

- **Sequencial obrigatório:** Tasks 1 → 2 → 3 (schema, domínio e camada de banco base).
- **Seguro paralelizar após Task 4:** Task 5 (Entrada), Task 9 (Impressão) e Task 10 (Balanço) tocam componentes independentes. Tasks 7 e 8 podem rodar em paralelo após Task 6.

## Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Concorrência na geração de CPF sequencial em entradas simultâneas | High | Gerar sequência dentro de transação Prisma com constraint `@unique` em `cpf` e tratamento claro de conflito (mesmo padrão de `Compra.numero`). |
| Divergência de nomes/convenções com o código do Marcos | Med | Seguir exatamente a estrutura de `compras.ts` / `compras-db.ts` / `acoes-compras.ts` e revisar `SPEC-estoque-p12.md` + `tasks/plan.md` com o Marcos antes de iniciar a implementação. |
| Quebra de layout na impressão A4 de Etiquetas e Romaneio | Med | Isolar estilos de impressão com classes `.nao-imprime` e dimensões fixas em `cm`/`mm`, seguindo o padrão já validado em `scripts/checks/impressao.ts`. |
| Estoque crescer para milhares de rolos (>7.000) e pesar na renderização inicial | Med | Filtrar por padrão rolos ativos (ocultando `finalizado`/`desabilitado` com toggle explícito para exibir histórico) e manter índices em `notaFiscal`, `numeroBase`, `endereco` e `(disponibilidade, qualidade, localizacao)`. |

## Open Questions (Para alinhar na revisão com o Marcos)

1. **CPF inicial editável:** Permitir sobrescrever o número do primeiro CPF na entrada em lote (como `Compra.numero`) para continuar a numeração real da fábrica (~`6851`)?
2. **Entrada em kg vs. metros:** Incluir campo opcional de `peso (kg) × rendimento` já na V1 ou manter 100% em metros na V1 e deixar conversão para delta spec?
3. **Exclusão física vs. desabilitação:** Bloquear exclusão física de rolos que já possuem movimentações (oferecendo apenas "Desabilitar"), mantendo exclusão apenas para erros recém-lançados sem histórico?
4. **Relações inversas no `schema.prisma`:** Confirmar com o Marcos a adição dos campos de relação inversa `rolos RoloTecido[]` em `Compra`/`Fornecedor` e `movimentacoes MovimentacaoRolo[]` em `OrdemProducao`/`Usuario`.
