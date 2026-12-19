# Spec: Estoque de Tecidos (P12) — V1

> **Branch:** `feat/estoque-p12`  
> **Rota no Build.Board:** `/estoque` ("Tecidos e aviamentos" em `src/lib/nav.ts`)  
> **Status:** Aprovada para planejamento na branch `feat/estoque-p12` (pendente revisão final com o Marcos antes da implementação)

---

## Assumptions (Premissas assumidas nesta especificação)

1. **P12 vira o módulo `/estoque`**, substituindo a planilha `P12 - Controle de tecidos.xlsx` e os dois Google Forms (`FORMS` de entrada e `STATUS DA REVISÃO`) sem replicar a complexidade de 60 colunas da planilha.
2. **Acompanha 100% a arquitetura do Build.Board** já construída pelo Marcos: separação `dominio.ts` → `dominio-db.ts` → `acoes-dominio.ts`, Prisma 7 com migrations versionadas, sessão em banco (`exigirFerramenta`, `exigirEdicao`, `exigirExclusao`), cofre de arquivos `/croqui/[arquivo]` e Design System Índigo & Sálvia (`DESIGN.md`).
3. **Unidade padrão em metros (`m`)** com suporte a `Decimal(12, 4)` para quantidades e preços (mesma regra de `Compra` e `MateriaPrima`), eliminando erros de ponto flutuante e o texto `"ZERO"` em colunas numéricas.
4. **Integração opcional (não bloqueante) com `/compras` e `/ordens`:** um rolo pode nascer puxando dados de um pedido de `/compras` (por NF/fornecedor/cor) **ou** de forma avulsa (para estoque legado ou entradas diretas); uma baixa pode apontar para uma `OrdemProducao` existente **ou** informar um código de OC livre em texto.
5. **FCA 5 (testes 5×10, 30×30, SLA 15 dias e crédito financeiro)** fica em `/qualidade` como módulo futuro — mas o modelo de dados desta V1 já nasce pronto para ser consumido por ele sem quebra de schema.

---

## Objective

Substituir a planilha **P12 (`Controle de tecidos`)** e seus formulários auxiliares por um fluxo simples, rápido e auditável de **gestão de rolos de tecido por CPF** dentro do `/estoque` do Build.Board, atendendo almoxarifado, revisores de qualidade e PCP/corte (desktop e tablet).

### Fluxo Principal (4 etapas simples)

1. **Entrada de Rolos em Lote:**
   - O almoxarifado seleciona opcionalmente um pedido já registrado em `/compras` (herdando Fornecedor, Artigo, Composição, Cor fornecedor, Cor Alpha, Pedido Alpha, NF e Preço Unitário) ou preenche manualmente.
   - Informa a lista de rolos recebidos (metragem do fornecedor, largura padrão, lote e endereço inicial opcional).
   - O sistema gera automaticamente o **CPF sequencial único** de cada rolo (`1`, `2`, ..., `6851` — nunca reutilizado após exclusão/devolução) e permite imprimir **Etiquetas** e **Romaneio de Revisão** em 1 clique.

2. **Revisão de Qualidade do Rolo:**
   - Na tela do rolo (ou modo rápido de revisão em tablet), o revisor busca pelo **CPF**, registra **largura revisada**, **metragem revisada**, seleciona o **código de avaria** (`01 - MANCHA` a `06 - APROVADO`), descreve a avaria se houver, anexa **foto** no cofre do sistema e define o **status de qualidade** (`Análise`, `Revisar`, `Aprovado`, `Aprovado com Restrição`, `Reprovado`).
   - O sistema calcula automaticamente a **diferença** (`metragemFornecedor - metragemRevisada`) — sem fórmula manual.
   - **Desmembramento explícito (`CPF R`):** quando um rolo precisa ser dividido (ex.: parte com restrição ou retalho separado), o usuário aciona **"Desmembrar rolo"**, criando um rolo filho vinculado (`roloPaiId`) com código derivado (ex.: `6851-R` ou `6851-R2`), herdando automaticamente os metadados do pai e debitando a metragem desmembrada do rolo original.

3. **Movimentações / Baixas Ilimitadas (Ledger) e Penhora:**
   - Acaba o limite de 5 baixas de produção + 2 de piloto. Cada retirada é um registro imutável em `MovimentacaoRolo` com `tipo` (`producao`, `piloto`, `devolucao`, `ajuste`), `quantidadeM`, `ordemNumero?` (link para `/ordens`), `referenciaOc` (texto livre quando não houver OP), `observacao`, `usuarioId` e `criadaEm`.
   - **Saldo sempre derivado:** `saldoM = metragemBase - SUM(movimentacoes)` (onde `metragemBase = metragemRevisada ?? metragemFornecedor`). Nunca armazenado como coluna redundante e nunca divergente.
   - **Transição automática ao zerar:** quando `saldoM <= 0`, o rolo é marcado automaticamente como `finalizado` (disponibilidade e localização), eliminando a atualização manual de 3 dropdowns.
   - **Penhora / Localização:** controles claros para `disponibilidade` (`disponivel`, `penhorado_completo`, `penhorado_sobra`, `pilotos`, `devolvido`, `finalizado`, `desabilitado`) e `localizacao` (`area_espera`, `laboratorio`, `almoxarifado`, `penhora_almoxarifado`, `corte`, `finalizado`) + `endereco` físico (ex.: `G33`, `I11`).

4. **Operação de Almoxarifado (Impressão e Balanço):**
   - **Etiquetas:** seleção de 1 ou vários rolos → visualização/impressão limpa (CSS print A4) com CPF em destaque, Fornecedor, Artigo, Cor, NF, Lote, Composição e Metragem.
   - **Romaneio de Revisão:** filtro por NF → folha pronta para impressão listando os CPFs da nota para conferência na máquina revisadeira.
   - **Balanço (Inventário):** aba dedicada para criar uma conferência por endereço/filtro, registrar **1ª contagem** e **2ª contagem**, sinalizar automaticamente `"OK"` vs `"Divergente"` contra o saldo derivado e, mediante confirmação, gerar uma movimentação formal do tipo `ajuste` (auditada com usuário e data).

---

## Tech Stack

Mesma stack do Build.Board (`package.json`):
- **Runtime / Framework:** Node 20, Next.js `16.5.1` (App Router, `cacheComponents`), React `19.3.1`, TypeScript `5` (strict)
- **Banco / ORM:** PostgreSQL 18, Prisma `7.10.1` (`@prisma/adapter-pg`, cliente em `src/generated/prisma`)
- **Validação & Mídia:** Zod `4.6.7`, Sharp `0.35.6` (cofre de imagens existente em `src/lib/croqui-arquivo.ts`)
- **UI:** Tailwind CSS `3.4.19`, `lucide-react`, tokens semânticos de `DESIGN.md` (Índigo & Sálvia)

---

## Commands

```bash
# Desenvolvimento
npm run dev

# Migrations (prisma db push é PROIBIDO)
npm run prisma:migrate -- --name <nome_da_migration>
npm run prisma:deploy

# Verificações (portões em scripts/checks/)
npm run check
npx tsx --env-file-if-exists=.env scripts/checks/estoque.ts

# Lint e Build
npm run lint
npm run build
```

---

## Project Structure

Seguindo exatamente a convenção dos módulos `/compras` e `/ordens`:

```text
prisma/
  schema.prisma                         # Novos models: RoloTecido, MovimentacaoRolo, ContagemBalanco
  migrations/<timestamp>_estoque_p12/   # Migration versionada

src/lib/
  estoque.ts                            # Regras puras, enums fechados, schemas Zod, cálculos derivados (saldo, diferença, valor, CPF)
  estoque-db.ts                         # Acesso Prisma, transações (entrada em lote, baixa, desmembramento, balanço)
  acoes-estoque.ts                      # Server Actions ("use server") com guardas de sessão fora de try/catch
  busca.ts                              # Extensão com filtrarRolos (busca normalizada sem acento)

src/components/estoque/
  painel-estoque.tsx                    # Shell com abas: Rolos | Balanço (padrão PainelCompras)
  lista-rolos.tsx                       # Tabela/lista com busca, filtros pelos 3 eixos, totalizadores (metros e R$) e seleção em lote
  dialogo-entrada-rolos.tsx             # Entrada em lote (puxando de /compras ou avulsa)
  visor-rolo.tsx                        # Detalhe do rolo: revisão, avarias/foto, ledger de baixas, penhora e desmembramento
  dialogo-baixa.tsx                     # Registrar baixa (produção/piloto/devolução/ajuste) com autocomplete de OP
  dialogo-desmembrar.tsx                # Desmembrar rolo (gera CPF-R vinculado ao pai)
  impressao-etiquetas.tsx               # Layout de impressão A4 para etiquetas de rolos selecionados
  impressao-romaneio.tsx                # Layout de impressão A4 para romaneio de revisão por NF
  painel-balanco.tsx                    # Fluxo de inventário: 1ª contagem, 2ª contagem e geração de ajuste auditado

src/app/(app)/estoque/
  page.tsx                              # Server Component com <Suspense> + exigirFerramentaNaPagina("/estoque")

scripts/checks/
  estoque.ts                            # Portão automatizado (regras puras + integração Postgres com limpeza)
```

---

## Code Style

Segue o padrão exato de `src/lib/compras.ts`, `src/lib/compras-db.ts` e `src/lib/acoes-compras.ts`:
- **Nomenclatura em português** nos identificadores de domínio, rotas, tabelas e mensagens de UI (sentence case, vocabulário da fábrica: *Rolo*, *CPF*, *Penhora*, *Baixa*, *Romaneio*, *Balanço*).
- **Domínio puro sem dependência de Prisma/Next** em `src/lib/estoque.ts`.
- **Valores derivados nunca persistidos:** saldo em metros, diferença fornecedor×revisão e valor financeiro do saldo são funções puras.
- **Guardas de permissão sempre fora de `try/catch`** nas Server Actions.

```ts
// Exemplo de padrão seguido em src/lib/acoes-estoque.ts
"use server";

import { revalidatePath } from "next/cache";
import { registrarBaixa as gravarBaixa } from "@/lib/estoque-db";
import { exigirEdicao } from "@/lib/sessao";

const ROTA = "/estoque";

export async function registrarBaixa(roloId: unknown, entrada: unknown) {
  await exigirEdicao(ROTA);
  const r = await gravarBaixa(roloId, entrada);
  if (r.ok) revalidatePath(ROTA);
  return r;
}
```

---

## Data Model (Resumo para Harmonia e Extensibilidade)

```prisma
model RoloTecido {
  id                  String   @id @default(uuid())
  // CPF sequencial unico da fabrica ("6851", ou "6851-R" quando desmembrado).
  cpf                 String   @unique
  // Parte numerica base para sequencia e rastreio de desmembramentos.
  numeroBase          Int
  // Vinculo opcional com o rolo pai em caso de desmembramento ("R").
  roloPaiId           String?
  roloPai             RoloTecido?  @relation("Desmembramento", fields: [roloPaiId], references: [id], onDelete: SetNull)
  filhos              RoloTecido[] @relation("Desmembramento")

  // Vinculo opcional com /compras (herda dados sem redigitacao, mas aceita entrada avulsa).
  compraId            String?
  compra              Compra?      @relation(fields: [compraId], references: [id], onDelete: SetNull)
  fornecedorId        String?
  fornecedor          Fornecedor?  @relation(fields: [fornecedorId], references: [id], onDelete: SetNull)

  dataEntrada         DateTime @default(now())
  notaFiscal          String   @default("")
  notaFiscalUrl       String   @default("")
  artigo              String
  descricao           String   @default("")
  composicao          String   @default("")
  lote                String   @default("")
  numeroRoloFornecedor String  @default("")
  corFornecedor       String   @default("")
  corAlpha            String   @default("")
  codigoTecidoAlpha   String   @default("")

  larguraPadraoM      Decimal? @db.Decimal(8, 3)
  larguraRevisaoM     Decimal? @db.Decimal(8, 3)
  metragemFornecedorM Decimal  @db.Decimal(12, 4)
  metragemRevisaoM    Decimal? @db.Decimal(12, 4)
  precoUnitario       Decimal? @db.Decimal(12, 4)

  // Tres eixos independentes (chaves fechadas validadas em estoque.ts)
  disponibilidade     String   @default("disponivel")
  qualidade           String   @default("analise")
  localizacao         String   @default("area_espera")
  endereco            String   @default("")

  // Revisao de qualidade
  revisor             String   @default("")
  codigoAvaria        String   @default("")   // 01..06
  descricaoAvaria     String   @default("")
  evidenciaUrl        String   @default("")   // /croqui/<sha256>.webp
  revisadoEm          DateTime?

  criadoEm            DateTime @default(now())
  atualizadoEm        DateTime @updatedAt

  movimentacoes       MovimentacaoRolo[]
  contagens           ContagemBalanco[]

  @@index([notaFiscal])
  @@index([numeroBase])
  @@index([disponibilidade, qualidade, localizacao])
  @@index([endereco])
}

model MovimentacaoRolo {
  id           String         @id @default(uuid())
  roloId       String
  rolo         RoloTecido     @relation(fields: [roloId], references: [id], onDelete: Cascade)
  // producao | piloto | devolucao | ajuste | desmembramento
  tipo         String
  // Positivo = saida/baixa; negativo = estorno/acrescimo de ajuste.
  quantidadeM  Decimal        @db.Decimal(12, 4)
  ordemNumero  String?
  ordem        OrdemProducao? @relation(fields: [ordemNumero], references: [numero], onDelete: SetNull)
  referenciaOc String         @default("")
  observacao   String         @default("")
  usuarioId    String?
  usuario      Usuario?       @relation(fields: [usuarioId], references: [id], onDelete: SetNull)
  criadaEm     DateTime       @default(now())

  @@index([roloId, criadaEm])
  @@index([ordemNumero])
}

model ContagemBalanco {
  id            String     @id @default(uuid())
  roloId        String
  rolo          RoloTecido @relation(fields: [roloId], references: [id], onDelete: Cascade)
  referenciaAno Int
  contagem1M    Decimal?   @db.Decimal(12, 4)
  responsavel1  String     @default("")
  contagem2M    Decimal?   @db.Decimal(12, 4)
  responsavel2  String     @default("")
  ajustadoEm    DateTime?
  atualizadaEm  DateTime   @updatedAt

  @@unique([roloId, referenciaAno])
}
```

> **Por que este schema facilita as próximas planilhas:**
> - **FCA 5 (`/qualidade`):** agrupa rolos por `notaFiscal` ou `compraId`, sabe imediatamente quantos rolos da NF já têm `revisadoEm != null` e lista os `qualidade = "reprovado"` para gerar devolução/crédito.
> - **Ordem de Corte:** vincula-se diretamente via `ordemNumero` em `MovimentacaoRolo` e usa `disponibilidade = "penhorado_completo" | "penhorado_sobra"`.
> - **Aviamentos (futuro):** entra como nova aba em `PainelEstoque` sem alterar `RoloTecido`.

---

## Testing Strategy

Seguindo a convenção do repositório (sem Jest/Vitest; portões em `scripts/checks/`):
- **Arquivo:** `scripts/checks/estoque.ts` (executado automaticamente por `npm run check`).
- **Nível 1 — Regras puras (`src/lib/estoque.ts`):**
  - Validação Zod de entrada em lote, revisão, baixa, desmembramento e balanço.
  - Cálculo de `saldoM`, `diferencaMetragemM`, `valorSaldo`, `valorCompra`, formatação de CPF e códigos de avaria `01..06`.
  - Regra de saldo zero → transição automática para finalizado; recusa de baixa acima do saldo disponível (salvo ajuste explícito).
  - Filtro de busca normalizada (`filtrarRolos`).
- **Nível 2 — Integração real com PostgreSQL (`src/lib/estoque-db.ts`):**
  - Entrada em lote vinculada a `Compra` e avulsa, conferindo unicidade e sequência do `CPF`.
  - Revisão de qualidade + upload/caminho de evidência.
  - Múltiplas baixas (> 7, provando fim do teto da planilha) + transição automática ao zerar.
  - Desmembramento (`CPF-R`) mantendo integridade do saldo do pai + filho.
  - Balanço com 1ª e 2ª contagem gerando movimentação `ajuste`.
  - Limpeza completa de todos os registros criados no teste ao final.
- **Nível 3 — Verificação de Build e Portões Existentes:**
  - `npm run check`, `npm run lint` e `npm run build` verdes sem quebrar nenhum módulo existente do Marcos.

---

## Boundaries

- **Always:**
  - Usar migrations versionadas (`npm run prisma:migrate`).
  - Validar toda entrada no servidor com Zod (`src/lib/estoque.ts`) antes de gravar.
  - Manter guardas de sessão (`exigirFerramenta`, `exigirEdicao`, `exigirExclusao`) **fora** de blocos `try/catch`.
  - Usar tokens semânticos de `DESIGN.md` (contraste WCAG AA, alvos >= 44px para tablet, `tabular-nums`, formatação pt-BR).
  - Rodar `npm run check`, `npm run lint` e `npm run build` antes de considerar qualquer slice concluído.
- **Ask first:**
  - Alterar colunas existentes de `Compra`, `Fornecedor` ou `OrdemProducao` além de adicionar relações inversas (`rolos RoloTecido[]`, `movimentacoes MovimentacaoRolo[]`).
  - Adicionar novas dependências ao `package.json`.
  - Alterar a navegação global (`src/lib/nav.ts`) ou permissões de usuários existentes.
- **Never:**
  - Rodar `prisma db push` ou editar migrations já aplicadas.
  - Salvar imagem/PDF como blob no banco ou dentro de `public/`.
  - Armazenar `saldoM` ou `valorTotal` como coluna mutável no banco (sempre derivado).
  - Usar `style={{}}` inline arbitrário para contornar tokens do Design System (exceto regras de impressão A4).

---

## Success Criteria

1. Um usuário com permissão em `/estoque` consegue registrar a **entrada em lote** de rolos puxando dados de um pedido existente em `/compras` (ou avulso), gerando `CPF` sequencial automático sem redigitar Fornecedor, Artigo, Cor, Composição ou NF.
2. O revisor consegue abrir um rolo pelo CPF, registrar **revisão de qualidade** (largura, metragem real, código de avaria `01..06`, observação, foto) e ver a diferença fornecedor×revisão calculada automaticamente.
3. É possível registrar **mais de 7 baixas** em um mesmo rolo (vinculadas ou não a uma OP de `/ordens`), com o saldo sempre exato e transição automática para `finalizado` ao atingir `0,00 m`.
4. É possível **desmembrar** um rolo gerando um filho `CPF-R` vinculado ao pai, debitando automaticamente a metragem do pai e preservando o histórico.
5. É possível imprimir **Etiquetas** (seleção em lote) e **Romaneio de Revisão** (por NF) em layout A4 limpo, com 1 clique.
6. A aba **Balanço** permite 1ª e 2ª contagem, destaca divergências contra o saldo atual e aplica ajuste formal via movimentação auditada.
7. Usuários sem acesso a `/estoque` são redirecionados; usuários `user` podem criar/editar mas não excluir; usuários `admin` têm acesso completo.
8. `npm run check`, `npm run lint` e `npm run build` passam 100% verdes na branch `feat/estoque-p12`.

---

## Out of Scope (Deferred — V2+)

- **FCA 5 completa (`/qualidade`):** workflow de testes 5×10 e 30×30 (Criação × Almoxarifado), SLA de 15 dias por NF, DAE e gestão de Saldo de Crédito financeiro — *adiado para o próximo módulo dedicado `/qualidade`, que consumirá `RoloTecido` já pronto*.
- **Estoque de Aviamentos:** controle unitário de botões, zíperes, linhas e etiquetas — *adiado até receber a planilha/processo de aviamentos; entrará como nova aba em `/estoque`*.
- **Importador assistido da P12 histórica (`.xlsx`):** carga dos ~6.600 rolos antigos da planilha — *adiado para delta spec própria após validação do modelo em produção*.
- **Conversão automática `kg × rendimento → metros`:** *adiado caso não seja necessária na V1 (ver Open Questions)*.
- **PDF server-side (Playwright/React-PDF) e leitor de código de barras/QR por câmera:** *adiado para V2; V1 usa impressão CSS A4 (padrão da Ficha Técnica) e busca por digitação/leitor USB que emula teclado*.
- **Integração por API com o ERP Alpha:** *fora de escopo; mantém-se referência cruzada em texto (`codigoTecidoAlpha`, `corAlpha`)*.

---

## Open Questions

1. **Sequência inicial do CPF:** Na P12 atual o último CPF é ~`6850`. O sistema deve permitir configurar o número inicial (ou começar do maior existente + 1, aceitando digitação na entrada caso precisem continuar a partir do `6851`)?
2. **Entrada em kg vs. metros:** Precisamos incluir já na V1 um campo opcional de `peso (kg)` + `rendimento (m/kg)` para calcular a metragem na entrada de malhas, ou na V1 tudo entra direto em metros?
3. **Permissão de exclusão vs. desabilitação:** Como um rolo que já teve baixa ou etiqueta impressa não deve sumir do histórico, faz sentido restringir exclusão física apenas a rolos sem movimentações (e oferecer "Desabilitar" para os demais)?
