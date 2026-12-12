# Build.Board — o que foi pedido, o que foi feito, o que falta

Resumo do projeto em 11/12/2026. Escrito para quem abre o repositório sem ter
acompanhado as conversas — e para retomar o trabalho depois de um intervalo.

**Estado numa linha:** sistema de gestão de produção para confecção, com a ficha
técnica completa (8 abas), banco Postgres, impressão em A4 e 17 portões de
verificação. 53 commits, publicados em `okeystoretech/buildboard` (privado).

---

## 0. Onde as coisas estão

| | |
|---|---|
| Branch de trabalho | `feat/shell-atelierflow` (todo o trabalho está nela) |
| Branch `master` | parada no "Initial commit from Create Next App", só local |
| Remoto | `https://github.com/okeystoretech/buildboard.git`, privado |
| Banco | Postgres 18 em Docker, porta 5433 (`docker compose up -d`) |
| Rodar | `npm run dev` → http://localhost:3000 |
| Verificar | `npm run check` (17 portões), `npx tsc --noEmit`, `npm run lint`, `npm run build` |
| Ficha de exemplo | `/ficha-tecnica/2922026` — Vestido Flacon, dado real da planilha |
| Pastas | a página inicial lista pastas por marca; ficha só nasce dentro de uma |
| Banco de Dados | gaveta na ficha com as 7 tabelas da planilha em 8 vistas, editáveis |

Documentos irmãos: `PRODUCT.md` (o que o produto é), `DESIGN.md` (sistema visual,
normativo), `AGENTS.md` (regras para quem programa aqui), `docs/handoff/` (o detalhe
sessão a sessão, com as armadilhas que já custaram tempo).

---

## 1. O que foi pedido

Na ordem em que apareceu.

### A base do sistema

1. Um sistema de gestão para a confecção, a partir das planilhas que a equipe já
   usava — a fonte de verdade é `Board - Ficha Completa.xlsx`, com 8 abas da mesma peça.
2. Tema claro e noturno, navegação por módulos, busca por referência ou nome.
3. A marca: renomear de *AtelierFlow* para **Build.Board**, com `Board` sempre em
   destaque, e a agulha com linha como ícone.
4. Cada ficha com a cor da marca do cliente (Okey, Lov Club), escrita como o cliente
   escreve — "Okey", não "OKEY".

### A ficha e o papel

5. A ficha tem de **sair numa folha A4 deitada**, igual à planilha impressa — não em
   quatro, como saía.
6. Croqui anexado à ficha, com anotações sobre ele: nota com texto, cor e tamanho, e
   seta apontando o ponto da peça.
7. No Descritivo do Molde, numerar as partes **sobre o desenho**: círculo numerado,
   nome ao lado, seta ligando ao recorte. `Delete` apaga, `Ctrl+Z` desfaz.
8. Ajustes pedidos um a um, já durante o uso: coluna do número mais estreita, sem
   bloco cinza quando o número de tecidos é par, menu do módulo que parava de sumir
   quando o mouse descia, botões de ação da imagem acima do croqui, o botão
   "Quadrado" virando **"Adicionar nota"**, e o painel de texto abrindo só no clique
   sobre a nota — não ao criá-la.
9. O croqui **inteiro dentro do quadro, sem corte**, mantendo o quadro do tamanho que
   já tinha.

### As 8 abas da planilha

10. Implementar as 8 abas, com um gerenciador para alternar entre elas e **cor por
    estado de preenchimento** (vermelho / amarelo / verde, discreto).
11. Na ordem combinada: Medidas + Medidas do Molde juntas, Ficha Operacional,
    Imagens e, por último, a Ficha Técnica — a maior.
12. A Ficha Técnica tinha de **caber numa página só**.

### Infra

13. Guardar o trabalho fora desta máquina (o repositório remoto).
14. Rodar as verificações sozinhas a cada push (a CI).
15. Deixar o servidor de desenvolvimento no ar ao fim de cada entrega, para conferir.

---

## 2. O que foi feito

### Fundação — 09/12

`8787706` → `5142ddd`

Projeto Next 16.5.1 (App Router, Turbopack, `cacheComponents`), React 19.3.1,
Tailwind 3.4.19, zod 4, TypeScript. Tokens de cor semânticos nos dois temas com
conferência de paridade, formatação pt-BR com fuso fixo, primitivos de UI tirados do
sistema de design, shell com tema claro/noturno e navegação, fontes auto-hospedadas e
contraste WCAG verificado.

### A ficha, o papel e a marca — 10/12 e 11/12

`ac1e52d` → `f0c06b6`

- **A ficha passou de quatro folhas para uma.** A causa era que *breakpoint* do
  Tailwind mede o viewport, e a caixa do A4 deitado é mais estreita que `lg`: sem
  variante `print:`, a folha inteira caía no layout de celular. Hoje toda grade
  responsiva da ficha tem contrapartida `print:grid-cols-*`, guardada por portão.
- **Dois tecidos por folha**; do terceiro em diante a Base ganha uma segunda seção,
  em vez de encolher a ficha inteira para caber.
- **Cores do sistema no papel**, sempre no tema claro — imprimir do noturno sairia
  com fundo chapado.
- **Um bug sério corrigido:** o quadro das Alterações era `print:flex`, então qualquer
  texto digitado ali **saía cortado da folha, sem aviso**.
- Busca por referência ou nome, cards menores, blocos na cor da marca, o nome do
  cliente como ele escreve.

### O banco — 11/12

`2164546` → `e1845c6`

Postgres 18 em Docker com Prisma 7.10.1. A lista e a ficha passaram a ler do banco, a
ficha grava por Server Action e o rascunho virou buffer no navegador. **O croqui vai
para disco** (`uploads/<sha256>.webp`, servido por `/croqui/[arquivo]`) e o banco
guarda só o caminho — nunca o arquivo.

### As 8 abas — 11/12

`5bd9653` → `e47b0a8`

| # | Aba | Commit | O que tem de particular |
|---|---|---|---|
| 1 | Ficha de Protótipo | `5bc2797` | croqui com notas e setas, Base de tecidos |
| 2 | Pré Custo | `7d283f1` | total bate com a planilha (R$ 93,273); **o total não é coluna** |
| 3 | Ficha Técnica | `7b614a4` | aviamentos, calçadores, gabaritos, tiras/viés, agulha por máquina, linha/fio/zíper por cor |
| 4 | Descritivo do Molde | `5bd9653`, `fe28ce9`, `dfe6fd2` | numeração sobre o desenho, num gesto só |
| 5 | Medidas | `dbba4a2` | colunas saem da grade da ficha, não fixas em 36/38/40 |
| 6 | Medidas do Molde | `dbba4a2` | Piloto e Diferença **derivados**, nunca gravados |
| 7 | Ficha Operacional | `4eb00d9` | 27 passos reordenáveis; o número é a posição na lista |
| 8 | Imagens | `3da0f6d` | reusa o componente do croqui inteiro |

Um princípio atravessa todas: **valor derivado não vira coluna**. O total do Pré
Custo, o Piloto e a Diferença do molde, o número do passo, a numeração da imagem e os
tecidos repetidos na Ficha Técnica são calculados na hora — guardados, seriam um
segundo número livre para discordar do primeiro.

A Ficha Técnica estourava para duas páginas e **foi ajustada para caber numa**
(`e47b0a8`): o bloco de tecidos virou uma linha por tecido em vez de quatro (8,6 cm →
3,3 cm), Tiras/Rolotê e Viés ficaram lado a lado (7,6 → 3,8 cm) e as listas de sete
calçadores e sete gabaritos saem em duas colunas no papel (5,0 → 3,2 cm). **Nenhum
tamanho de letra foi reduzido.** A folha mede 19,0 cm dos 19,8 cm disponíveis.

### Pastas e Banco de Dados — 12/12

**As pastas.** A página inicial deixou de listar fichas soltas e passou a listar
pastas, agrupadas por marca com separador. Uma pasta tem nome, marca e ano, e a ficha
só nasce dentro de uma: `+ Nova referência 0012027` mostra de antemão o número que
ela vai receber. A numeração é **pool por ano** — de 001 a 500, partilhado por todas
as pastas daquele ano, sempre o menor livre, porque a referência é a chave global da
ficha e dois `001` do mesmo ano colidiriam. A marca saiu da ficha e vive na pasta:
trocar a marca de uma ficha é **movê-la de pasta**, pela engrenagem do card, que
também exclui em dois passos. O lápis edita a pasta; mudar a marca da pasta muda a de
todas as suas fichas, e mudar o ano **não renumera** nada.

**O Banco de Dados.** A planilha "BANCO DE DADOS — CRIAÇÃO" virou 7 tabelas no
Postgres (662 linhas: 81 operações, 181 códigos de medida, 115 aviamentos, 118
tecidos, 71 preços de costura, 93 preços de venda, 3 linhas de medidas base),
apresentadas em 8 vistas — Preço Okey e Preço Lov Club são a mesma tabela com a marca
presa. Elas abrem numa **gaveta sobre a ficha**, não numa nona aba: o catálogo é
consulta da casa, não conteúdo da peça, e como gaveta ele não entra no papel nem no
cálculo de preenchimento das abas. Os oito botões ficam sempre na mesma linha, dentro
da gaveta, então trocar de tabela é um clique de onde quer que se esteja. Toda linha
é editável, e dá para acrescentar e excluir.

Toda coluna do catálogo é **texto**, preço inclusive: a planilha escreve `0.056`,
`2,71`, `1,079,90`, `5,OO` (letra O no lugar do zero) e `X` na mesma coluna, e guardar
como número perderia em silêncio o que está escrito. Vira `Decimal` no dia em que o
catálogo alimentar uma conta.

O que **entra** na coluna, porém, é escrito do jeito da casa: dinheiro em reais
(`R$ 1.079,90`) e imposto em porcento (`20%`), venha do seed ou de quem digitou `12`
na tela. Dinheiro guarda até quatro casas porque o aviamento tem preço unitário de
fração de centavo (`R$ 0,056` o grafite) e arredondar perderia dinheiro de verdade.
O que não é número continua como está — `X`, na costura, quer dizer "a combinar".

Três defeitos da própria planilha foram corrigidos na importação: o varejo do Jumpsuit
Longo P3 estava `1,079,90`, dois aviamentos tinham `5,OO` e `6,OO` com a letra O, e um
bloco de **multiplicadores** (Okey atacado 3,3 / varejo 7,2; Lov 2,84 / 5,5), que fica
embaixo da tabela nas mesmas colunas, entrava como se fossem duas linhas de preço.
Esses multiplicadores **não foram para lugar nenhum** — se forem usados para precificar,
precisam de um canto próprio.

### Infra — 11/12

- **Remoto criado e enviado**: `okeystoretech/buildboard`, privado. Era o maior risco
  do projeto — 52 commits existiam num disco só.
- **CI** (`035177b`): `.github/workflows/ci.yml` com Postgres 18 como serviço, rodando
  `prisma generate` → `migrate deploy` → semente → `tsc` → `lint` → os 17 portões →
  `build`. A sequência foi ensaiada contra um banco criado zerado e passa inteira.
- **GitHub CLI instalado** (2.106.1), ainda sem login.

### Como o projeto se verifica

**17 portões** (`npm run check`), cada um em processo próprio, cobrindo: paridade de
tokens nos dois temas, contraste WCAG, formatação pt-BR, navegação, impressão em A4,
travessia de caminho no upload do croqui, ida e volta da ficha pelo banco (grava pelo
próprio mapeador e lê de volta — campo novo sem conferência **derruba o portão**),
estados de preenchimento das 8 abas, busca e paginação, marca e fontes, a pasta
com a numeração de 001 a 500 por ano, e o catálogo — as oito vistas gravam e leem de
volta pelo banco de verdade, o campo que a vista não mostra não passa, e uma linha da
Lov Club não aparece na lista da Okey.

A regra de trabalho: **todo assert novo foi visto falhando antes de passar.**

---

## 3. O que está pendente

### Imediato

1. **Ver a primeira rodada da CI.** Ela nunca foi olhada. O `gh` está instalado mas
   sem login (`gh auth login` não gravou credencial), e o navegador da máquina está
   logado em **outra conta** (`CodeMarlluxia`), não na dona do repositório — foi isso
   que fez a primeira tentativa falhar. O PATH da máquina já tem o CLI; terminal
   aberto antes da instalação não enxerga (`$env:Path += ";C:\Program Files\GitHub CLI"`).
   Já descartada a causa nº 1 de CI vermelha na estreia: a caixa dos imports confere
   com o disco nos 76 arquivos (Linux diferencia maiúsculas, Windows não).
2. **Decidir a branch padrão**: `feat/shell-atelierflow` é a única no remoto;
   `master` está vazia.

### Do plano original de 13 itens

| Item | Estado |
|---|---|
| 1 — remoto do git | **feito** |
| 13 — CI | **feita**, nunca vista verde |
| 10 — `Ctrl+P` de verdade | pendente: as medidas vieram do Chrome headless, não de uma impressão real |
| 11 — paginação com dado real | pendente: semear ~23 fichas |
| 12 — largura no celular | pendente: nunca verificada |

### Decisão aberta com o usuário

**A proporção do quadro do croqui é 209/135 (1,548)**, escolhida pela largura da
coluna e não pelo formato dos croquis reais — o do Vestido Flacon é quase quadrado
(551×497), então sobram faixas brancas dos lados. Perguntado, ainda não respondido.

### Dívida registrada no código

| arquivo | atalho |
|---|---|
| `src/app/croqui/[arquivo]/route.ts` | rota **sem autenticação**: quem souber o hash baixa a imagem |
| `src/components/ficha/folha-prototipo.tsx` | composição acima de ~34 caracteres ainda corta no papel |
| `src/lib/fonts.ts` | só a fatia latin das fontes |
| `folha-descritivo.tsx` | o número da parte não é editável na tela |
| `folha-descritivo.tsx` | a chamada se posiciona por clique, não por arraste |
| `prisma/schema.prisma` | o catálogo guarda preço como texto, não como `Decimal` |
| `src/lib/pasta-db.ts` | duas abas abertas na mesma hora pedem a mesma referência |

### Não verificado

- **Impressão em papel de verdade.** Tudo foi medido em PDF (Chrome headless): a
  ficha inteira sai em **10 páginas para 8 folhas**, e só a Ficha Operacional passa de
  uma (3 páginas, por causa dos 27 passos).
- **A Ficha Técnica tem 0,8 cm de sobra.** Com um terceiro tecido ou muitos
  aviamentos, volta a estourar para duas páginas.
- `Ctrl+Z` foi testado um nível só, e existe apenas no Descritivo — as marcações do
  croqui não têm desfazer.
- Selecionar a seta **com o mouse** nunca foi visto de ponta a ponta.
- O `README.md` não diz que, sem o `.env` (que não vai para o git), um clone não sobe.

---

## 4. Decisões que não vale reabrir sem motivo

- **O croqui nunca vira blob no banco.** Caminho na coluna, arquivo em disco. O nome é
  o sha256 do conteúdo já processado, então a mesma imagem anexada duas vezes é um
  arquivo só.
- **`CAMINHO_CROQUI` é controle de segurança**, não formatação: o endereço vai para o
  `src` de uma `<img>`, e restringi-lo ao formato da rota própria é o que impede
  `data:`, `javascript:` e endereço de terceiro de chegar lá.
- **Valor derivado não vira coluna** (ver a seção das abas).
- **A ficha é contrato**: campo vazio é defeito, então o schema recusa texto em branco
  em vez de aceitar e deixar a facção adivinhar.
- **Calçador e gabarito são equipamento da fábrica**: a lista de nomes vive no código,
  e a ficha guarda só os marcados.
