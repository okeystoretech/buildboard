# A fofoca do dia 14/12/2026

Senta que lá vem a história. Essa é a sessão inteira contada sem termo técnico,
do jeito que você contaria para alguém no cafezinho. Os números são de verdade,
a fofoca é só o jeito de contar.

---

## O começo: "me explica o que ficou pendente"

Você abriu o dia pedindo um retrato do que tinha sobrado da sessão anterior.
Tinha uma fila de tarefas com nomes de código — C5, C6, D1, D2, D3, D4 — e uma
lista de "dívidas": lugares do código onde alguém (eu, em sessões passadas)
tinha feito o mais simples de propósito e deixado um bilhete colado dizendo
"isto aqui está pela metade, conserte quando doer". Eram **5 bilhetes**.

No fim do dia sobrou **1** — e esse você mesmo dispensou faz tempo.

---

## C5: a busca do quadro estava suando à toa

**O que tinha:** cada letra que você digitava na busca do quadro de ordens
fazia o programa reprocessar o texto de todas as ordens, do zero. Com 7.900
ordens isso dava quase 40 mil processamentos **por tecla**.

**O que fiz:** ensinei o programa a lembrar do que já tinha processado.

**Quanto melhorou:** medi antes e depois com 7.900 ordens — de **4,18
milissegundos por tecla para 1,10**. Quatro vezes mais rápido, com resultado
idêntico (197.500 ocorrências nas duas versões, conferido).

---

## C6: o manual da casa não existia

**O que tinha:** o arquivo que explica o projeto ainda era o texto genérico que
vem de fábrica. Quem clonasse o projeto numa máquina nova não conseguiria rodar.

**O que fiz:** reescrevi contando as três coisas que faltam num clone, e criei
um **portão** — um teste automático que reprova se o manual ficar desatualizado.
Ele não guarda uma lista escrita à mão: lê o próprio código e cobra o que achar lá.

**A fofoca boa:** na primeira vez que tentei "ver o portão falhar" (regra da
casa: toda regra nova tem que ser vista reprovando antes de aprovar), **ele não
falhou** — eu tinha quebrado o manual pela metade e o portão continuou
passando. Refiz direito e aí sim reprovou. Portão que você *acha* que viu
falhar é pior que portão nenhum.

---

## D3 e D4: o preço era texto, e isso dava medo

**O que tinha:** os valores do catálogo eram guardados como texto, do jeito que
vinham da planilha — `R$ 9,99`, `0.056`, `20%`, `X`. Tudo na mesma coluna.

**Antes de mexer, fui olhar os dados de verdade.** Descobri que o comentário no
código mentia: aquele famoso `5,OO` (com letra O no lugar do zero) **não existe
em lugar nenhum**. E o único valor não-numérico é o `X`, em 13 linhas.

**Duas decisões suas:** o `X` e o vazio viram a mesma coisa — ausência — e a
tela mostra um tracinho. E a porcentagem fica guardada como está escrita.
Essa segunda decisão **matou a tarefa D4 inteira** antes de ela começar.

**O cuidado:** antes de converter, fiz uma simulação comparando a conta nova
com a antiga em **1.070 células** — zero divergências. Depois, cópia de
segurança do banco, conversão, e conferência contra uma foto de antes: 662
linhas, 13 diferentes, e **as 13 eram exatamente as linhas do `X`**.

**A fofoca boa:** a simulação pegou dois casos em que as duas contas
discordavam. Num deles **quem estava errado era o código antigo** — ele lia
`R$ 13,505` como treze mil e quinhentos reais. Se alguém abrisse e salvasse
aquela linha sem mexer, o preço seria multiplicado por mil, em silêncio.

---

## D1: no papel, o que não cabia sumia

**O que tinha:** na ficha impressa, os valores saíam dentro de caixinhas de
digitar. Caixinha de digitar **não quebra linha**: o que não cabe na largura
simplesmente desaparece para fora da borda. Sem reticência, sem aviso.

Composição de tecido cortada é defeito de contrato com a facção.

**O que fiz:** no papel o valor passa a sair como texto comum, que quebra linha.
Na tela nada muda.

**A medição que me corrigiu:** o comentário antigo dizia que o limite era ~34
caracteres. Medi: era ~42. O número velho era de antes de outra melhoria.

---

## Os passos da Operacional: você mandou consertar, e mandou bem

Enquanto mexia no D1, achei **3 passos da Ficha Operacional cortados no papel**
(48, 55 e 63 caracteres). Eu não tinha consertado por medo: o remédio podia
fazer cada um virar duas linhas e empurrar a folha para uma terceira página.

Você respondeu "conserte também", aceitando o risco. Consertei.

**E o risco não existia** — mas isso só se descobriu horas depois, no PDF.

---

## D2: o nome estrangeiro saía torto

**O que tinha:** as fontes do sistema só trazem as letras do português. Um nome
polonês ou turco — `Łódź`, `Şişli` — perdia o desenho: o navegador pegava
aquela letra emprestada da fonte do sistema, e a palavra saía com **duas
tipografias dentro**.

**Duas mentiras no comentário antigo**, as duas desmascaradas:
1. Dizia que a ferramenta do projeto "não permite" resolver isso. Permite.
2. Dizia que saía "letra errada". Não: saía a letra **certa**, com o desenho
   errado. Que é pior, porque ninguém percebe que é defeito.

**O que fiz:** baixei as fatias que faltavam e declarei de um jeito que o
navegador escolhe a fonte **letra por letra**. Provei: antes, `Ł ş ğ č` tinham
exatamente a largura de "nenhuma fonte"; depois, os 8 caracteres testados vêm
da fonte certa.

**Custo zero:** numa página só em português o arquivo extra **nem é baixado**.
Confirmei vendo a rede: ele só foi buscado no instante em que digitei `Łódź`.

**O dado que esvazia tudo isso:** varri **todas as colunas de texto das 27
tabelas** do banco. Nenhum valor tem uma letra dessas. É prevenção pura.

---

## D5: faltavam 18 campos, não 16

O conserto do papel cobria só duas das oito folhas. Faltavam as outras.

**Minha conta estava errada:** eu tinha escrito "16 campos" nos documentos.
São **18** (9 + 4 + 3 + 1 + 1). Corrigi.

**A fofoca ruim:** meu primeiro script de conversão **quebrou os cinco
arquivos**. Ele contava os sinais de abre-e-fecha de um jeito ingênuo e se
perdia num trecho mais complicado. Desfiz tudo, refiz com um contador decente.
O verificador de tipos pegou na hora — nada disso chegou perto de um commit.

**A medição que mandou o medo embora:** com os dados reais, **nenhum dos 18
campos quebra linha**. Nenhuma folha cresceu.

---

## B1: a prova que só o papel dava — e a surpresa

Esse era o único item que **eu não conseguia fazer**. Imprimir exige apertar o
botão de uma impressora. Tentei dois contornos e os dois estavam fechados.
Então parei e te pedi.

Você salvou em PDF. E aí a coisa ficou boa.

**Primeiro, as boas notícias:** nada saiu cortado. Os três passos longos saíram
**inteiros, numa linha só**. As faixas e a grade imprimiram. O croqui saiu
inteiro. Nenhum botão de tela na folha.

**Segundo, a vergonha:** minha previsão de crescimento estava errada. Eu tinha
calculado a célula com 206 pontos; no papel ela tem 353. **Errei por 1,7 vez**,
porque medi na tela um espaço que a impressão remove. Todos os "limites de
caracteres" que eu tinha anotado estavam pessimistas na mesma proporção.

**Terceiro, o achado:** a Ficha Operacional **desperdiçava uma folha inteira**.
A página 4 saía com **87% em branco** e a sequência só começava na 5.

A culpa era de uma regra que diz "não parta um bloco no meio de duas páginas".
Escrita para blocos pequenos, ela estava valendo também para a sequência de 29
passos — que é mais alta que uma folha. Quando o bloco não cabe, o navegador
**não consegue obedecer**: empurra o bloco inteiro para a página seguinte e
parte assim mesmo. Resultado: uma folha quase vazia, de graça.

**O conserto:** uma dispensa explícita para essa seção. Quem usa a dispensa
tem que proteger as próprias linhas — e duas regras novas no portão cobram
exatamente isso.

**A confirmação, no segundo PDF:** a ficha foi de **10 para 9 folhas**. A
Operacional voltou a 2 páginas, a sequência começa logo abaixo do bloco de
cima, e **nenhuma linha partiu** na quebra.

---

## A faxina final

No meio da conferência do PDF, achei lixo que **não estava no banco**: um `g`
solto na operação do passo 1 e um `d` em cada uma das três caixas de Alteração.

Isso morava no rascunho do navegador. E aí veio a parte importante: o rascunho
tinha **29 passos contra 27 no banco**. Ou seja, lá dentro tinha **trabalho de
verdade não salvo**, misturado com o lixo. Apagar o rascunho teria levado os
dois junto.

Você mandou limpar os quatro campos. Limpei **pela tela**, um a um, para o
programa registrar a mudança do jeito dele. Os 29 passos continuam lá. O banco
não foi tocado — **não salvei, porque salvar é decisão sua**.

Aproveitei e varri o rascunho inteiro atrás de mais lixo. Achei 21 valores de
uma letra, e **todos são legítimos** — os `X` são a marca de "a combinar", e os
dígitos são quantidades e tolerâncias de verdade.

---

## O placar

| Tarefa | Como terminou |
| --- | --- |
| C5 — busca do quadro | feita, 4x mais rápida |
| C6 — manual do projeto | feito, com portão novo |
| D1 — valor cortado no papel | feito e medido |
| Passos da Operacional | feitos a seu pedido |
| D2 — nome estrangeiro | feito (prevenção) |
| D3 — preço vira número | feito, com simulação e cópia de segurança |
| D4 — fração e porcento | **morreu** com a sua decisão |
| D5 — os outros 18 campos | feito, sem crescer nenhuma folha |
| B1 — a ficha impressa | fechado no PDF |
| Limpeza dos 4 campos | feita |

**Dívidas: de 5 para 1** — e a que restou você já tinha dispensado.
**Portões: 25**, todos passando. **Commits publicados: 6.**

---

## O que ficou pendente

### Depende de você

1. **Salvar a ficha 2922026.** Falta escrever o nome da operação do passo 1 (o
   `g` sumiu e não dava para adivinhar o que era). Ao salvar, vão junto a
   limpeza e os **2 passos que hoje só existem no seu navegador**.
2. **A imagem da barra de filtros (A2).** É o que trava **três** tarefas do
   quadro: vários quadros, anexos e comentários no card, e atualização ao vivo
   entre duas pessoas. Nada disso anda sem ela.
3. **Imprimir uma folha de verdade.** Falta só saber se a *sua* impressora
   obedece ao pedido de imprimir os fundos coloridos e como o croqui fica. O
   PDF já provou que o programa está certo. Se quiser gastar uma folha só,
   imprima a **Ficha de Protótipo** sozinha.
4. **A conta do `TesteUser#BB`** — decidir o que fazer com ela.

### Achados que eu não consertei (fora do que você pediu)

5. **Pré Custo imprime dinheiro com 3 casas:** `R$ 0,009`, `R$ 93,273`. Fica
   ambíguo e não é assim que se escreve dinheiro.
6. **Descritivo do Molde:** as 6 partes estão numeradas no desenho, mas a
   tabela ao lado está vazia.
7. **Uma dúvida sobre os seus dados:** no rascunho o passo 1 fala de franzido,
   enquanto no banco o primeiro passo é `pregar`, com outro texto. Pode ser só
   a ordem embaralhada por uma edição antiga — mas é a sequência de costura que
   vai para a facção, então prefiro apontar a adivinhar.

### Parado por decisão sua

8. **HTTPS** — "ainda não está pronto para produção".

---

## A moral da história

Três vezes neste dia um comentário no código afirmava uma coisa e **os dados
diziam outra**: o `5,OO` que não existia, a ferramenta que "não permitia", a
letra que saía "errada". E duas vezes **eu mesmo errei uma medição** e só
descobri porque fui conferir no mundo real — no benchmark e no PDF.

A regra da casa de nunca aceitar um portão sem vê-lo reprovando antes pagou o
dia inteiro. E a sua regra de "sempre teste, ou pare e me peça" foi o que
transformou o B1 de um item travado num achado de uma folha de papel
desperdiçada por ficha.
