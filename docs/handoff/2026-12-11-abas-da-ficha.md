# Build.Board — as abas da ficha (11/12/2026, sessão da tarde)

Segunda sessão do dia. Continua o `2026-12-11-estado.md`, que segue valendo para tudo
que é anterior (impressão em uma folha, banco, croqui em disco, estrutura dos portões).
Escrito para quem abre o repositório sem ter acompanhado as conversas.

---

## 0. Atenção antes de qualquer coisa

- **29 commits sobre `bcd09f4`**, na branch `feat/shell-atelierflow`. **Continua sem
  remoto** (`git remote -v` vazio): tudo existe só nesta máquina. Árvore limpa,
  **15 portões**, `build`, `tsc` e `eslint` passando.
- **`next build` agora escreve em `.next-build`**, não em `.next`. Os dois disputavam a
  mesma pasta e um build com o `next dev` ligado deixava o dev servindo um erro de
  prerender que não existe no código — custou meia hora depurando código certo.
  `next start` lê do `.next-build`.
- **O `Ctrl+P` de verdade continua sem ser feito.** Toda medida de impressão desta
  sessão saiu de emular a mídia no navegador (seção 5). É fiel ao CSS, não ao paginador.
- **A ficha 2922026 do banco local tem dado de teste**: o desenho do molde anexado, a
  parte 26 "VISTA DO DECOTE 2X" com círculo e seta, e um croqui. Apagar pela tela.

---

## 1. O que foi pedido, na ordem

A sessão começou com a planilha real do usuário: `Board - Ficha Completa.xlsx`
(em `~/Downloads`). **Oito abas**, todas da mesma peça. Pedido: implementar as abas no
sistema, com um gerenciador para alternar entre elas e cor por status de preenchimento
(vermelho/amarelo/verde, sutil).

Depois, intercalados, estes ajustes:

1. Isolar o `distDir` do build.
2. Bloco cinza na impressão quando a quantidade de tecidos é "par".
3. Edição de imagem no Descritivo do Molde: círculo numerado, campo de texto à direita
   do número, seta ligando ao recorte.
4. Reduzir a largura da coluna de número em "Partes".
5. Seta automática no segundo clique; remover o botão de adicionar seta; `Delete` apaga
   a seta; `Ctrl+Z` desfaz; seta apagada pode ser refeita pelo círculo.
6. Remover o botão "Parte" da lista do Descritivo.
7. Replicar a seta no quadrado da Ficha Protótipo, saindo da ponta mais coerente.
8. Menu dos módulos na topbar sumindo ao descer o mouse.
9. Remover o botão "Seta" da Ficha Protótipo; texto e redimensionamento no quadrado,
   com cor e tamanho logo abaixo dele; bloco do croqui se ajustando à imagem.
10. Correção do anterior: a altura do bloco do croqui não pode crescer; a imagem tem de
    caber inteira e a ficha tem de caber na folha, como o bloco da planilha.

---

## 2. O que foi feito

Treze commits, de `e1845c6` a `b798921`. Em ordem:

| commit | o que entrega |
|---|---|
| `e1845c6` | croqui vai para disco; o banco guarda só o caminho |
| `5bd9653` | a ficha ganha abas; Descritivo do Molde é a primeira nova |
| `263b5ac` `7453fa9` | `next build` escreve em `.next-build`, fora do `.next` do dev |
| `0c4b9a3` | o aviso de pendência sai da folha e sobe para a ficha |
| `7d283f1` | aba Pré Custo, com o total batendo com a planilha |
| `20238d6` | a Base não pinta célula vazia; coluna do número encolhe |
| `fe28ce9` | o Descritivo numera as partes sobre o desenho, com círculo e seta |
| `dfe6fd2` | a chamada vira um gesto só, com `Delete` e `Ctrl+Z` |
| `b26b509` | o menu do módulo para de sumir quando o mouse desce |
| `5927b1a` | o quadrado do croqui ganha seta, saindo da borda mais perto |
| `a844e01` | ferramentas da marcação colam no quadrado; botão "Seta" sai |
| `b798921` | o quadro do croqui volta a ter altura fechada |

### Abas

`ABAS_FICHA` em `src/lib/ficha.ts` é a única lista: aba nova entra ali e o seletor
(`src/components/ficha/abas.tsx`), o diálogo de impressão e os portões a enxergam.
Três das oito estão prontas: **Ficha Protótipo**, **Pré Custo**, **Descritivo do Molde**.

Cada folha é um arquivo (`folha-prototipo.tsx`, `folha-pre-custo.tsx`,
`folha-descritivo.tsx`) e `ficha-prototipo.tsx` virou o shell que cuida do que é comum.

**Um registro cobre todas as abas** — são seções da mesma peça, não fichas separadas.
Mas **cada aba fecha por conta própria**: lista vazia é válida no schema, senão a
Protótipo deixaria de poder ser salva até alguém digitar o molde. Quem julga se a aba
está pronta é `completudeDaAba`.

### A cor das abas

Ponto pequeno, não aba pintada. **Vazia fica oca** (`border-outline-variant`),
**parcial é `atrasado`** (terracota), **completa é `concluido`** (verde). Zero token novo.

Vermelho ficou **de fora de propósito**: em Build.Board vermelho já significa
"preenchido" — é a cor dos valores escritos, que sai assim no papel — e numa ficha nova
as oito abas apareceriam vermelhas de uma vez, o oposto de sutil. O usuário aprovou essa
troca explicitamente.

A cor nunca anda sozinha: o estado vai em texto para leitor de tela.

### Pré Custo

Dez matérias-primas, total por linha e soma no pé. **O total não é coluna** em lugar
nenhum: guardado, viraria um terceiro número livre para discordar dos outros dois.

**`Decimal` e não `Float`** nas colunas, porque é dinheiro. O domínio lê como `number`.
**Três casas no formatador**: há linha de R$ 0,009 e o total da planilha fecha em
R$ 93,273 — arredondar por linha daria 93,27, número diferente do que o usuário confere.
O portão compara contra esse 93,273 de ponta a ponta.

Âmbar aqui significa **"listado sem preço"**, que é o meio do caminho real do trabalho.

### Descritivo do Molde

Legenda numerada à esquerda, desenho à direita, como na planilha.

**O número do círculo É o número da Parte**, não uma numeração paralela — no desenho do
usuário o círculo 4 aponta para a peça e a Parte 4 é "ALÇA 2X". Posição do círculo e
ponta da seta são campos da parte. O `numero` não é ordem de exibição: é a chamada
escrita sobre o recorte, então não se renumera ao remover uma linha.

Gesto: "Adicionar descrição" → clique na peça cria círculo + linha na lista → próximo
clique no vazio vira a seta. `Delete` apaga só a seta e deixa o círculo selecionado, que
é o estado de onde ela se refaz. `Ctrl+Z` desfaz (30 passos). Não há botão de adicionar
seta nem de adicionar parte avulsa.

A decisão do clique é `cliqueNoDesenho`, função **pura** em `ficha.ts` — são quatro
regras que se contradizem com facilidade e nenhuma tem botão próprio.

### Quadrado da Ficha Protótipo

Mesma seta anexada, saindo da **borda mais perto do alvo** (`saidaDaSeta`): alvo abaixo
sai pela base na vertical dele, à esquerda pela lateral esquerda, na diagonal pelo canto.
Do centro o traço cruzaria a própria anotação.

Cor, tamanho e o campo de texto ficam **logo abaixo do quadrado**, não no rodapé do
componente — no rodapé, com croqui alto, escolher uma cor exigia rolar e voltar.

---

## 3. O que está pendente

### Abas da planilha (8 de 8) — fechadas

Todas entregues, cada uma com portão e verificada em PDF. A ficha inteira imprime
em **10 páginas para 8 folhas**: só a Ficha Operacional passa de uma (são 3, por
causa dos 27 passos). A ordem das abas segue a da planilha.

### Do plano original de 13 itens

- **Item 1 — remoto do git: FEITO.** `okeystoretech/buildboard`, privado, 52 commits
  em `feat/shell-atelierflow`. A branch `master` ficou local, parada no "Initial
  commit from Create Next App" — decidir depois se vira `main` ou se funde.
- **Item 13 — CI: FEITA, mas nunca vista verde.** `.github/workflows/ci.yml` com
  Postgres 18. A sequência foi ensaiada aqui contra um banco criado zerado e passou
  inteira; **a rodada no runner do GitHub ninguém olhou ainda**. É a primeira coisa
  a fazer numa próxima sessão.
  - O `gh` **está instalado** (2.106.1, `C:\Program Files\GitHub CLI\gh.exe`) mas
    **sem login**: não existe `hosts.yml`. O `gh auth login` precisa ser feito pelo
    usuário, e o navegador da máquina está logado em **outra conta**
    (`CodeMarlluxia`), não na dona do repositório — foi o que fez a primeira
    tentativa não gravar credencial nenhuma.
  - O PATH **da máquina** já tem o GitHub CLI; terminais abertos antes da instalação
    não enxergam. `$env:Path += ";C:\Program Files\GitHub CLI"` resolve na janela.
  - Já descartada a causa nº 1 de CI vermelha na estreia: varri os 76 arquivos
    comparando a caixa de cada import com o nome real no disco, e não há divergência
    (Linux diferencia maiúsculas, Windows não, e nenhum dos 15 portões pega isso).
- **Item 10 — `Ctrl+P` de verdade.** Precisa das mãos do usuário. As medidas em PDF
  saíram do Chrome headless, não de uma impressão real.
- **Item 11 — paginação com dado real.** Semear ~23 fichas.
- **Item 12 — largura no celular.** Pendência nunca verificada.

### Decisão aberta com o usuário

A proporção do quadro do croqui é **209/135 (1,548)**, que cabe na folha mas foi escolhida
para a largura da coluna, não para o formato dos croquis dele. Com croqui quadrado a
figura ocupa 508 de 786 px e sobra faixa branca grande dos lados. As saídas são apertar a
proporção (a planilha dele usa ~1,70) ou dar mais altura ao bloco e aceitar a Base na
segunda folha. **Perguntado, ainda não respondido.**

### Dívida registrada no código

| arquivo | atalho |
|---|---|
| `src/app/croqui/[arquivo]/route.ts` | rota **sem autenticação** — quem souber o hash baixa a imagem |
| `src/components/ficha/folha-prototipo.tsx` | composição acima de ~34 caracteres ainda corta no papel |
| `src/lib/fonts.ts` | só a fatia latin das fontes |
| `folha-descritivo.tsx` | o número da parte não é editável na tela |
| `folha-descritivo.tsx` | chamada se posiciona por clique, não por arraste: mover exige refazer |

### Não verificado

- Selecionar a seta **com o mouse** nunca foi visto de ponta a ponta: cliques sintéticos
  erram alvos finos, e a prova veio de disparar o evento no elemento. A geometria e o
  `Delete` estão provados; a área de acerto na prática, não.
- `Ctrl+Z` foi testado um nível só, não em sequência longa nem no teto de 30 passos.
- O `Ctrl+Z` existe **só no Descritivo**; as marcações do croqui não têm desfazer.
- A aba Pré Custo em papel: agora medida em PDF junto com as outras — cabe numa folha.
  O que segue sem olho humano é a impressão de verdade, em papel.

---

## 4. Decisões que não vale reabrir sem motivo

- **O croqui nunca vira blob no banco.** Caminho na coluna, arquivo em disco
  (`uploads/<sha256>.webp`), servido por `/croqui/[arquivo]`. O nome é o sha256 do
  conteúdo **já processado**, então a mesma imagem anexada duas vezes é um arquivo só.
- **`CAMINHO_CROQUI` é controle de segurança**, não formatação: o url vai para o `src`
  de uma `<img>`, e restringi-lo ao formato da rota própria é o que impede `data:`,
  `javascript:` e endereço de terceiro de chegar lá.
- **O quadro do croqui manda no tamanho, a imagem se ajusta.** Já foi invertido uma vez
  nesta sessão e teve de voltar: solto, um croqui quadrado de 740×740 virava quadro de
  1535 de altura e a ficha deixava de caber na folha.
- **O reviver de rascunho completa pela ficha do servidor**, topo e itens das listas.
  Rascunho gravado antes de um campo existir chega sem ele e derruba a tela no primeiro
  `.length`. Aconteceu **duas vezes** nesta sessão, a segunda um nível abaixo da primeira
  correção. Campo novo no schema não exige lembrar do reviver; item novo numa lista, sim
  — o molde vazio está em `PARTE_MOLDE_VAZIA` / `MATERIA_PRIMA_VAZIA` / `tecidoVazio()`.

---

## 5. Como verificar

```bash
npm run check          # 15 portões, um processo cada
npx tsc --noEmit
npm run lint
npm run build          # escreve em .next-build
npx next start -p 3100 # serve o build, sem atropelar o next dev
```

Banco: `docker compose up -d` (Postgres 18 na 5433), `npm run db:seed`.

**Para ver a folha como ela sai no papel**, sem o diálogo nativo, rode no console da
página:

```js
for (const f of document.styleSheets) {
  let rs; try { rs = f.cssRules; } catch { continue; }
  for (const r of rs) if (r instanceof CSSMediaRule && r.media.mediaText.includes('print'))
    r.media.mediaText = 'all';
}
document.documentElement.style.width = '285mm'; // A4 deitado menos as margens
```

A última medida assim: a ficha ocupa **714px de 748px** de altura útil.

---

## 6. Armadilhas que já custaram tempo

- **Portão que passa verificando nada.** Aconteceu três vezes: o portão do banco
  comparava `null` com `null` nas colunas de imagem, a conferência da ida e volta lia a
  ficha semeada em vez da que ela mesma grava, e a assert de "não-imagem" passava porque
  o sharp recusa texto sozinho, sem exercitar a lista de formatos. **Toda assert nova foi
  vista vermelha antes de ser aceita** — e três delas só foram úteis depois de refeitas.
- **`prettier` não é convenção deste projeto.** Rodei uma vez e ele quebrou tudo em 80
  colunas, fora do estilo da casa. Não há configuração dele no repositório.
- **Ramo de código morto por `pointer-events`.** A camada do croqui só recebia clique
  sobre as formas, então o ramo de "clique no vazio" compilava, passava no portão e não
  fazia nada. E traço `transparent` não é alvo de ponteiro no SVG: precisa de
  `pointerEvents="stroke"`.
- **Ler `ref` durante o render** é erro de lint com razão — o botão "Desfazer" precisa
  saber no render se há o que desfazer, então o histórico é estado.
