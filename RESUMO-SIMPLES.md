# O que foi pedido, o que foi feito e o que falta

Escrito sem nenhum termo técnico, para quem nunca mexeu no sistema. Cobre a
última parte do trabalho do dia **14/12/2026** — da noite até a virada do dia.
São **5 entregas** fechadas.

Se você quiser só a conclusão: **tudo o que foi pedido nessa parte está
pronto e funcionando**. O que sobrou são cinco coisas que dependem de uma
decisão sua, e uma verificação que não consegui terminar (explico no fim).

---

## Antes de tudo: o que é esse sistema

O **Build.Board** é o sistema da sua confecção. Ele tem duas partes grandes:

- A **ficha técnica**: o "manual" de cada peça de roupa. Diz o tecido, as
  medidas, os aviamentos, o desenho da peça, a ordem em que ela é costurada.
  É o que vai impresso para a facção.
- O **quadro de ordens** (o "kanban"): um painel com colunas, onde cada
  cartãozinho é um lote de produção andando pela fábrica. O lote começa numa
  coluna e vai sendo arrastado até a última, que é onde ele se encerra.

---

## Parte 1 — Três dúvidas que ficaram do dia anterior

O dia começou com você pedindo para eu olhar três coisas que pareciam erros.
**Duas não eram erro, e a terceira não é do sistema, é de uma ficha só.**

### 1. "O Pré Custo mostra três casas depois da vírgula"

**Não é erro, é de propósito.** No pré-custo existe linha de R$ 0,009 — trinta
centímetros de elástico a três centavos o metro. Se o sistema arredondasse
para centavos, o total da tela deixaria de bater com o total da sua planilha.
Está escrito no código o porquê. **Só muda se você mandar.**

### 2. "O Descritivo do Molde lista 6 peças, mas a tabela está vazia"

**Não é erro.** Fui olhar no banco de dados: as 24 fichas que existem têm
**25 peças de molde cada uma, todas com nome**, e nenhuma com marcação no
desenho. O que estava com 6 peças em branco era um **rascunho não salvo** da
ficha 2922026 — sobra de teste, não dado de verdade.

### 3. "O passo 1 da ficha 2922026 está estranho"

**Esse é real, mas é de uma ficha só.** Perguntei ao banco qual é o primeiro
passo de costura de cada ficha:

- **23 fichas** começam com *"Franzir tule do busto"*
- **1 ficha** (a 2922026) começa com *"pregar"*

Ou seja: a 2922026 é a fora da curva. Isso entra na lista de pendências lá
embaixo, porque mexer nela é decisão sua.

---

## Parte 2 — Os cinco pedidos que você mandou

Você mandou uma lista com imagens de referência. Fui um por um.

### Pedido 1 — "Quero anotar em todo o espaço do croqui, não só em cima da foto"

**O que acontecia:** o croqui (o desenho da peça) fica dentro de uma caixa
retangular. A foto raramente preenche a caixa inteira — sobra uma faixa branca
dos lados. Essa faixa **não aceitava anotação**: você clicava ali e nada
acontecia.

**Quanto espaço era?** Medi na tela, na ficha 0232027: a caixa tem 1535 pontos
de largura e a foto ocupava 982. **553 pontos, ou 36% da caixa, eram área
morta.**

**O que foi feito:** a camada de desenho passou a cobrir a caixa toda. Agora dá
para escrever uma observação na faixa branca ao lado da peça, que é exatamente
o que você pediu.

**Atenção para depois:** como a anotação agora pode ficar fora da foto, vale
imprimir uma folha de verdade para ver como ela sai no papel. Isso está na
lista de pendências.

---

### Pedido 2 — "Todas as etiquetas no alto do cartão"

**O que acontecia:** as etiquetas coloridas (Urgente, Okey, 1ª Pilota…) ficavam
no rodapé do cartão, embaixo de tudo.

**O que foi feito:** subiram para a primeira linha do cartão, numa linha só
delas. Numa linha própria, e não ao lado da dificuldade, porque a lista de
etiquetas não tem tamanho fixo — dividindo a linha, o relógio e o botão
"Mover" ficariam dançando de posição conforme o número de etiquetas.

---

### Pedido 3 — "Trocar 'OP' por 'Ref.' e a referência da peça"

**O que acontecia:** o cartão mostrava o número da ordem (OP-2055) como
destaque. Só que o que a casa procura no dia a dia é a **referência da peça**
(0012027).

**O que foi feito:** agora o destaque é **"Ref. 0012027"**, com o número da OP
discreto no canto direito da mesma linha. A grade de tamanhos continua logo
abaixo, como você pediu.

**Um detalhe que precisei resolver:** nem toda ordem tem ficha. Quando não tem,
não existe referência. Nesse caso o cartão volta a mostrar o número da OP — se
não fizesse isso, a linha de destaque ficaria em branco.

---

### Pedido 4 — "Ao clicar no cartão, ele abre grande, como no Run.it"

**O que acontecia:** o cartão abria numa janela de tamanho médio.

**O que foi feito:** a janela passou a ocupar **92% da largura da tela** (antes
eram 73%). O campo de digitação da descrição também cresceu junto, para a
pessoa ver o que escreveu sem rolar.

---

### Pedido 5 — "O cursor do mouse vira mãozinha em cima do campo de texto"

**Esse era um erro de verdade, e a causa não era óbvia.**

O quadro inteiro tem a "mãozinha de arrastar" como cursor, porque cartão se
arrasta. Acontece que a janela que abre **nasce de dentro do cartão** — e por
isso herdava a mãozinha, inclusive por cima da área de escrever.

**O que foi feito:** a janela passou a cortar essa herança. Confirmei na tela:
tirando o conserto, o cursor volta a ser mãozinha; com ele, é o cursor de
texto, como tem de ser.

---

### Pedido 6 — A ferramenta "Imagens" da ficha

Você pediu que essa aba funcionasse diferente das outras: **sem a seta**, e
**com dois tipos de linha** — a reta e o rabisco à mão livre.

**O que foi feito:**

- A seta saiu da aba Imagens. Saiu de verdade, não só o botão: antes, clicar
  num quadrado já selecionado criava uma seta, e esse caminho também foi
  fechado.
- Entrou a **linha reta**.
- Entrou o **rabisco**: você segura o botão e desenha à mão livre.
- A seta continua existindo normalmente no croqui. São duas listas de
  ferramentas separadas, uma por folha.
- A paleta de cores de marcação ganhou o **amarelo**.

**Cuidados que o rabisco pediu:** um rabisco é uma lista de pontos. Se cada
movimento do mouse virasse um ponto, um traço longo viraria milhares de pontos
e o arquivo da ficha incharia. Então o sistema só guarda um ponto novo quando o
mouse andou o suficiente, e para de guardar em 400 pontos.

**O que eu não consegui testar com o olho:** desenhar um rabisco *curvo* no
navegador. Testei a linha reta e o rabisco, mas a simulação do traço curvo não
pegou. As regras de verificação cobrem o caso; a conferência visual, não.

---

## Parte 3 — A barra de filtros do quadro

Você mandou a imagem de um quadro de referência e pediu para aproximar.

**O que acontecia:** a barra em cima do quadro tinha quatro coisas lado a lado:
"Ordenar por", "Dificuldade", "Só atrasadas" e **todas as etiquetas, uma
bolinha cada**. Com as 6 etiquetas de hoje a barra já ia de ponta a ponta. E
essa lista **não tem limite**: quem criar a vigésima etiqueta quebra a barra em
três linhas.

**O que foi feito:** tudo o que **esconde cartão** foi para um painel atrás de
um botão só, o **"Filtrar"**. O botão mostra um número dizendo quantos filtros
estão ligados — senão, com o painel fechado, você não teria como saber que tem
filtro ligado.

**O que ficou de fora do painel, de propósito:**

- A **ordenação**, porque ela não esconde cartão nenhum. Trocar a ordem do
  quadro passaria a custar dois cliques sem motivo.
- A contagem **"1 de 5 ordens"**, porque ela é justamente o aviso de que tem
  filtro ligado. Dentro do painel, só apareceria depois de abrir — ou seja,
  quando já não serve de aviso.

**Uma coisa do quadro de referência que eu não copiei:** ele tem uma caixa de
busca na própria barra. O sistema já tem a busca lá em cima, na barra preta,
igual em todas as telas. Duas caixas de busca na mesma página só fariam
perguntar qual das duas vale. **Isso é decisão sua** — se quiser a segunda
caixa, é só falar.

---

## Parte 4 — Vários quadros (o pedido do Run.it)

Esse foi o maior.

**O que acontecia:** existia **um quadro só**. As colunas (Pesquisa,
Planejamento, Compras, Croqui, 1ª Triagem, Pré Custo… 16 ao todo) eram as
colunas do sistema, ponto.

**O que foi feito:** agora dá para ter **quantos quadros você quiser**, cada um
com as suas próprias colunas, igual no Run.it.

### Como usar

1. No alto da tela de Ordens apareceu um botão com o nome do quadro atual —
   hoje, **"Produção"**.
2. Clicando nele abre a lista de quadros, com um campo **"Novo quadro"**
   embaixo.
3. Digita o nome, clica em **Criar**, e o sistema já te leva para o quadro
   novo.

### O que o quadro novo traz de fábrica

Ele **não nasce vazio**. Nasce com três colunas: **A fazer → Em produção →
Concluído**. O motivo é simples: um quadro sem coluna não aceita ordem
nenhuma, e o sistema inteiro assume que a última coluna é a que encerra o lote.
Um quadro vazio seria um quadro quebrado, sem tela para consertar depois.
Dali para a frente é só criar e renomear coluna pelo botão "Nova coluna",
como sempre.

### As regras que precisei garantir

- **Um lote não atravessa de um quadro para o outro.** Se atravessasse, o
  cartão sumiria do quadro de quem o arrastou e apareceria num quadro que
  ninguém estava olhando. Conferi na tela: abrindo o menu "Mover" de um cartão
  do quadro Produção, só aparecem as 16 colunas dele.
- **Cada quadro pode ter uma coluna com o mesmo nome.** Todo quadro pode ter o
  seu "Concluído".
- **O quadro escolhido fica no endereço da página** (`?quadro=...`). Assim,
  recarregar a página ou mandar o link para alguém abre o mesmo quadro. Se
  guardasse só na memória da tela, apertar F5 te jogaria em outro quadro.
- **As 16 colunas que já existiam viraram o quadro "Produção"**, e é ele que
  abre por padrão. Nada se perdeu.
- **Dois quadros não podem ter o mesmo nome** — seriam dois fluxos que ninguém
  distingue na lista.

### Como testei

Criei na tela um quadro chamado "Acabamento", conferi as três colunas dele,
voltei para o "Produção", vi as 16 colunas e a ordem de sempre no lugar, e
**apaguei o quadro de teste depois**. O banco está exatamente como estava: um
quadro, 16 colunas, 1 ordem.

### O que não foi feito aqui

**Apagar e renomear quadro não existem.** Você pediu para criar, e foi isso que
fiz. O banco já impede apagar um quadro que tenha coluna dentro — ou seja,
todos. Se você quiser essas duas telas, é só pedir.

---

## O que está pendente

### Cinco coisas que só você decide

| O quê | Por que está parado |
|---|---|
| **Salvar a ficha 2922026** | O rascunho dela tem 2 passos de costura não salvos, mas também tem 6 peças de molde em branco que são sobra de teste. **Salvar do jeito que está apagaria as 25 peças de molde com nome e deixaria 6 em branco no lugar.** Precisa da sua decisão. |
| **Imprimir uma folha de verdade** | Subiu de prioridade: agora a anotação pode ficar fora da foto, e ninguém viu ainda como isso sai no papel. |
| **O usuário `TesteUser#BB`** | Está no sistema. Manter ou apagar? |
| **As três casas decimais do Pré Custo** | É de propósito (explicado na Parte 1). Só muda se você mandar. |
| **HTTPS** | Você já disse que fica parado: ainda não é hora de produção. |

### Uma verificação que ficou incompleta

A casa tem uma regra: **toda trava de verificação nova precisa ser vista
falhando antes de valer.** Uma trava que você *acha* que viu falhar é pior do
que nenhuma, porque dá falsa segurança.

Das travas que escrevi, **17 de 21 eu vi falhando**, uma por uma. As outras
**4 são as do pedaço de "vários quadros" que mexe no banco de dados** —
separação entre quadros, lote que não atravessa, nome repetido, quadro sem
coluna. Para vê-las falhar eu precisaria quebrar o sistema de propósito por um
instante e rodar a verificação; **isso foi bloqueado três vezes pela trava de
segurança do meu próprio ambiente**, que leu a operação como arriscada (e não
está errada: aquela verificação escreve no banco de verdade).

**O que isso significa na prática:** a funcionalidade está funcionando — eu
conferi na tela, com os olhos, criando um quadro e tentando atravessar um lote.
O que não está provado é se a *trava automática* acusaria o problema caso
alguém quebre isso no futuro.

---

## Em uma frase

Os cinco pedidos foram entregues, mais a barra de filtros e os vários quadros;
sobraram cinco decisões suas e uma prova automática que não consegui terminar.
