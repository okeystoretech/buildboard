# Handoff — Quadro de Ordens: card, tela cheia e escala de fonte

Sessao de 16–17/12/2026. Ultimo commit desta sessao: `8e13e82`.
Documento escrito para a proxima sessao (quem for continuar o trabalho), nao
para o usuario.

A sessao anterior (Registro de Compras, ultimo commit `47301f9`) esta descrita
na versao anterior deste arquivo — `git show 47301f9:HANDOFF.md`. Os pendentes
dela que continuam abertos foram trazidos para a lista de baixo.

---

## O que foi pedido e o que foi feito

### 1. Tags juntas no topo do card, independente do tipo
Dificuldade e tags passaram a sair na mesma fila, no topo do cartao.
**Feito** — `677f384`.

### 2. Miniatura do croqui no card
Cada cartao mostra a foto do croqui da referencia. Depois, a pedido: foi para a
direita e a coluna alargou (`84a1b89`), parou de acender no tema escuro
(`ce49c2b`), e por fim foi para a **esquerda**, maior, com a referencia em
destaque e em negrito (`fc01bb7`).
**Feito.** Sem caixa de proporcao fixa de proposito: numa caixa 3:4 uma foto
deitada virava um fiapo entre duas faixas brancas.

### 3. Botao "+" circular em cada coluna
Cria um lote ja naquela etapa. **Feito** — `3c04375`.

### 4. Barra de rolagem vestindo o tema
A barra do quadro perdeu o trilho branco. **Feito** — `c2370a1`.

### 5. Popular o sistema com as imagens do usuario
17 imagens de `Downloads/drive-download-20261216T235515Z-1-001` viraram fichas,
**cada foto uma referencia diferente**, como pedido. O croqui da ficha passou a
entrar sozinho na descricao do lote (`7f719c0`).
**Feito.**

### 6. Tags para a esquerda, acima do relogio
A fila de etiquetas entrou na coluna de texto do card, alinhada com a
referencia e acima da data. **Feito** — `c05602c`.

### 7. Tela cheia nas Ordens de Producao + rolagem por coluna
Botao "Tela cheia" na barra de acoes, com `requestFullscreen`/`exitFullscreen`
e escuta de `fullscreenchange` (o botao volta a "Tela cheia" se o usuario sair
pelo Esc). A rolagem ficou **por coluna**, nao na pagina. **Feito** —
`f546274`, afinado em `2dc66ad`, `920617d` e `df4d4b3`:
- folga entre o card e a barra de rolagem, e fim do espaco vazio nas colunas;
- a **pagina nao rola mais** — so a lista de cards de cada coluna;
- a coluna desce para dentro da folga do pe da pagina.

O teto deixou de ser "5 cards" em pixels: a lista mostra **o que couber** na
altura da tela. Ver a armadilha do `flex-1` embaixo.

### 8. Modal da ordem maior, e titulo no lugar do dropdown
O dialogo passou a `h-[92vh] w-[94vw]` (enche a tela, era ~73% da altura), e o
"+" da coluna agora pede um **campo de titulo** em vez de um dropdown de
referencias. O titulo vira a primeira linha da descricao e e o nome do card e
do cabecalho do dialogo. **Feito** — `ea10762`.
O titulo **nao** virou coluna no banco: o card ja nomeia um lote sem ficha pela
primeira linha do conteudo, e uma coluna exigiria tambem um campo de edicao.
`referenciasParaOrdem()` ficou morta e foi apagada.

### 9. Card da ficha menor, sem faixa em cima e embaixo da imagem
A caixa da imagem passou de `aspect-[3/4]` para `aspect-[209/135]` — a
proporcao do `.croqui-caixa` do `globals.css`. Card de ~515px para 304px, faixa
de 0px. Junto, a pedido: a **referencia trocou de lugar com o nome da peca** e
ganhou destaque. **Feito** — `9c86df1`.

### 10. `mono-md` na escala
O token nao existia: `text-mono-md` estava em 4 lugares **sem gerar CSS
nenhum** (classe inerte — o texto herdava o tamanho em volta e `build`, `tsc` e
`lint` passavam). Entrou na escala do `tailwind.config.ts` e em
`TAMANHOS_DE_FONTE`. O portao `tokens` so conferia **cores**; agora cobra a
escala inteira, e com isso apareceram mais 3 classes inertes
(`text-label-md`, dois `text-title-sm`), todas corrigidas. **Feito** —
`8e13e82`.

---

## Commits desta sessao

```
677f384 feat(ordens): dificuldade e tags juntas no topo do card, e a miniatura do croqui
3c04375 feat(ordens): o + de cada coluna cria o lote nela mesma
84a1b89 feat(ordens): a miniatura do croqui a direita, e a coluna mais larga
ce49c2b fix(ordens): a miniatura do croqui deixa de acender no tema escuro
c2370a1 fix(ui): a barra de rolagem veste o tema, sem o trilho branco
7f719c0 feat(ordens): o lote nasce com o croqui da ficha na descricao
fc01bb7 feat(ordens): a miniatura a esquerda, maior, e a referencia em destaque
c05602c fix(ordens): a fila de etiquetas entra na coluna de texto do card
f546274 feat(ordens): tela cheia no quadro e teto de cinco cards por coluna
2dc66ad fix(ordens): folga para a barra de rolagem e fim do vazio nas colunas
920617d fix(ordens): a pagina nao rola mais, so a coluna
df4d4b3 fix(ordens): a coluna desce para dentro da folga do pe da pagina
ea10762 feat(ordens): o + cria lote com titulo digitado, e o dialogo enche a tela
9c86df1 feat(ficha): o card encolhe para o croqui, e a referencia manda nele
8e13e82 fix(tokens): mono-md entra na escala, e o portao passa a cobrar a escala
```

## Arquivos que importam

| Arquivo | O que mudou |
| --- | --- |
| `src/components/ordens/cartao-ordem.tsx` | miniatura a esquerda, tags na coluna de texto, referencia em `text-title-md` negrito |
| `src/components/ordens/quadro-ordens.tsx` | tela cheia (`involucro`, `cheia`), os dois `return` fundidos em um `corpo`, altura e rolagem por coluna |
| `src/components/ordens/barra-filtros.tsx` | botao de tela cheia (5a acao), props `cheia` / `aoAlternarCheia` |
| `src/components/ordens/botao-nova-ordem.tsx` | campo de titulo no lugar do `<Select>` de referencia |
| `src/components/ordens/dialogo-ordem.tsx` | `h-[92vh] w-[94vw]`, cabecalho caindo para a primeira linha |
| `src/lib/conteudo.ts` | `conteudoComTitulo()` |
| `src/lib/ordens-db.ts` | `referenciasParaOrdem()` apagada |
| `src/app/(app)/ordens/page.tsx` | prop `referencias` removida |
| `src/components/ficha/cartoes-ficha.tsx` | caixa `aspect-[209/135]`, referencia acima do nome |
| `tailwind.config.ts` / `src/lib/utils.ts` | token `mono-md` |
| `scripts/checks/quadro.ts` | regras de tela cheia, altura, rolagem e do "+" com titulo |
| `scripts/checks/conteudo.ts` | secao 8e, comportamento do `conteudoComTitulo` |
| `scripts/checks/croqui.ts` | ordem/destaque da referencia e proporcao da caixa lida do CSS |
| `scripts/checks/tokens.ts` | regra nova: toda classe `text-*` existe na escala ou nas cores |

## Como foi testado

- `npx tsc --noEmit`, `npx eslint .` e `npm run check` (**26 checagens**) limpos
  a cada commit.
- **Toda regra nova de portao foi vista falhando** antes de passar: mutacao no
  codigo, portao acusa a coisa certa, codigo restaurado. Foram ~30 mutacoes
  (tela cheia, altura, coluna, "+" com titulo, dialogo, card da ficha, escala).
- Medidas no navegador (1920x873): pagina nao rola (`873`), so o `UL` da
  coluna; dialogo `1760x803` = 92% x 92%; card da ficha `358x304` com
  `faixaCimaEBaixo=0px`; `text-mono-md => 14px/20px/500`.
- Arrastei a ordem 0012026 entre colunas **dentro da tela cheia** e de volta, e
  para a coluna vazia e de volta — o quadro voltou a 6/0 nas duas vezes.
- Criei a ordem "Amostra avulsa de teste" pelo "+" (o titulo virou o nome do
  card e o cabecalho do dialogo) e apaguei depois (`apagados: 1`).
- Tema alternado para o escuro nas conferencias e **devolvido ao claro**.

### Duas regras que foram escritas e apagadas
- "o titulo tem os espacos aparados": intestavel — `textoDoConteudo` ja
  normaliza espaco em branco, a mutacao nunca falhava.
- Qualquer regra de portao medida por **distancia em caracteres** quebra quando
  um comentario cresce. A regra de "a tela cheia envolve a barra" virou
  "entre `ref={involucro}` e `{barra}` nao existe tag aberta", com os
  comentarios retirados antes de olhar.

---

## Pendente / a conferir numa proxima sessao

### Travado (precisa do usuario)
1. **Os commits locais nunca foram enviados.** Sao **35 commits** so neste
   disco. `git push` e `git fetch` travam no Git Credential Manager e o `gh`
   esta sem autenticacao. **O usuario precisa rodar `git push origin master`
   no terminal dele.**
2. **CI verde depende do push.** O workflow e `on: push` e nunca viu nada
   disso. As quatro migracoes de 16/12 nunca rodaram contra um banco vazio, e o
   `npm run db:seed` nunca rodou depois do `RENAME COLUMN contato TO telefone1`.
3. **Pasta "Okey - 2027" gravada com `ano = 2026`**, e as seis fichas dela
   sairam numeradas `00X2026`. Perguntado tres vezes, sem resposta: precisa da
   decisao de renumerar ou deixar.

### Aberto no codigo
4. ~~Tres regras de "varios quadros" nunca foram vistas falhando.~~ **Feito em
   17/12** (`e63ef25`): 13 mutacoes, 12 acusaram a regra certa. Sobrou um
   buraco que **nao da para fechar**: a recusa do **ultimo quadro**
   (`count() <= 1` no `apagarQuadro`) so dispara com um quadro no banco, e o
   portao roda contra o banco da casa, que tem 19 — cobri-la exigiria o portao
   tentar apagar o quadro da casa. O resumo parou de prometer essa conferencia
   e o comentario no lugar diz por que. **Se um dia houver portao contra banco
   proprio, essa e a primeira regra a escrever.**
5. **Ficha 2922026 "salvar por cima"** — exige backup antes: o rascunho apaga
   25 pecas de molde nomeadas. Mais tres ordens antigas da fila de 15/12.
6. **Largura de celular nunca foi verificada.** O `resize_window` reporta
   sucesso mas a janela nao encolhe abaixo de ~868px aqui. Tudo foi visto so em
   desktop — inclusive a tela cheia e a rolagem por coluna novas.
7. **A tela cheia nao foi testada em outro navegador.** So neste Chrome.
   Clicar o botao por `ref` de elemento **nao** conta como gesto do usuario e o
   navegador recusa o `requestFullscreen` — para testar, clique por coordenada.
   `Escape` sintetico tambem nao chega na camada de tela cheia do navegador; a
   escuta foi provada chamando `document.exitFullscreen()` pelo JS.
8. **A altura do quadro e um numero medido, nao calculado.**
   `h-[calc(100vh-12rem)]`. O `flex-1` nao encolhia porque o shell e
   `min-h-screen` com altura automatica — sem espaco livre para distribuir e sem
   overflow para encolher, o quadro crescia e a pagina rolava. Trocar o shell
   para `h-screen` foi **recusado**: mudaria a rolagem de todas as paginas e
   quebraria as folhas de impressao da ficha. Se o cabecalho mudar de altura,
   esse `12rem` precisa ser remedido.
9. **Importacao de 2000 linhas nao foi medida** (uma busca por nome por linha
   dentro da transacao). Se ficar lento: carregar os nomes num `Map` antes do
   laco.
10. **Sem XLSX.** So CSV, como combinado — seria dependencia nova.
11. **As 17 amostras e os 9 pedidos de exemplo ficam** (decidido em 16/12).
    Eles ocuparam 0001–0009, entao **o proximo pedido real nasce 0010**.
12. **Navegar entre muitas paginas continua em aberto**: so anterior e proxima,
    sem primeira/ultima nem numeros. Desenhar antes de codar.

---

## Armadilhas do ambiente (para nao tropecar de novo)

- **Prisma 7**: todo comando precisa de `--config prisma7.config.ts`.
- `prisma migrate dev` e interativo e falha aqui. As migracoes sao escritas a
  mao a partir de
  `npx prisma migrate diff --config prisma7.config.ts --from-config-datasource --to-schema prisma/schema.prisma --script`
  (atencao: a flag e `--to-schema`, nao `--to-schema-datamodel`), aplicadas com
  `migrate deploy` e seguidas de `prisma generate`.
- **Depois de todo `prisma generate`, reinicie o `next dev`.** O servidor segura
  o client velho e as gravacoes falham com mensagem generica.
- Scripts avulsos: `npx tsx --env-file-if-exists=.env <arquivo>`, sem
  top-level `await` (embrulhe em `async function main()`), e **de dentro da
  pasta do projeto** — do scratchpad o `@/` e o `sharp` nao resolvem. O modulo
  do Prisma e `@/lib/db`, nao `@/lib/prisma`.
- O model das cores e `prisma.corDaCompra`, com chave composta
  `compraId_posicao` (nao tem `id`).
- Dinheiro e quantidade entram no schema **como texto em pt-BR** (`"18,90"`,
  `""` para nulo), nao como number.
- **Uma classe `text-X` fora da escala nao gera CSS nenhum** e passa em
  `build`, `tsc` e `lint` calados. O portao `tokens` agora pega isso.
- **Nunca restaure uma mutacao com `git checkout <arquivo>`** — ele volta ao
  ultimo commit e leva junto o trabalho ainda nao commitado da propria sessao.
  Isso aconteceu uma vez. Guarde um `.bak` no scratchpad.
- Se o `next dev` morrer com `ENOENT` do Tailwind num arquivo que voce estava
  trocando: `recarregar` e `touch` nao resolvem. Ache o PID com
  `netstat -ano | grep ":3000.*LISTENING"`, pare, `rm -rf .next`, suba de novo.
- O `next dev` registra argumentos de Server Action em claro — nao cole esse
  terminal em lugar nenhum.
- A sessao do app dura 12h.

## Regras da casa que valem para a proxima sessao

- **Toda regra nova de portao e vista falhando antes de passar** (mutacao no
  codigo, portao roda, regra acusa, codigo restaurado).
- Uma regra de portao que le fonte tem de conferir **a chamada**, nao so o
  nome — senao a linha de `import` faz a regra passar sozinha.
- Uma regra que nao consegue falhar nao fica: apague.
- Nunca entregar sem teste; faltando ferramenta, pedir liberacao.
- Entregar com o `next dev` no ar.
- Mensagens de commit em portugues; comentarios no codigo sem acento,
  explicando o **porque**.
- Limite deliberado ganha comentario `shortcut: <o limite>, <quando subir>`.
