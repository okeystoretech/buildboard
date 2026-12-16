# Continuar daqui

Resumo curto das sessões de **13, 14 e 15/12/2026**, para abrir uma sessão
nova sem reler o histórico inteiro.

> **O registro completo é o `RESUMO.md`**, na mesma pasta: decisões, armadilhas,
> o que cada portão cobre e o estado do banco. Este arquivo é só a porta de
> entrada — se os dois discordarem, o `RESUMO.md` é quem manda.
>
> **Com uma exceção: o `RESUMO.md` parou em 13/12** e não sabe nada de 14 nem de
> 15/12 (não cita as datas uma vez sequer). Para esses dois dias, quem manda é
> este arquivo, o `SESSAO-14-12-2026.md` e o `SESSAO-15-12-2026.md`.

---

## 1. O que foi pedido

Em ordem, como veio:

1. Ler o `RESUMO.md` e listar o que estava pedido, feito e pendente.
2. **Fatia 3 do Kanban — "o card abre"**, com uma imagem de referência: duas
   colunas, conteúdo à esquerda, propriedades à direita.
3. **Histórico como aba**, ao lado da descrição.
4. **Descrição como espaço livre**, não campo — texto e imagens.
5. **As ferramentas de edição de texto** de uma segunda imagem (17 botões).
   Entre três caminhos propostos, foi escolhido o **TipTap**.
6. **Fatia 4**: as tags.
7. **Fatia 5**: busca, filtro e ordenação.
8. Propostas para as duas decisões que estavam paradas. Escolhido:
   - **multiplicadores de preço** → fatores na marca, preço sugerido derivado;
   - **permissão por aba** → *"as outras abas podem ser vistas por quem não tem
     permissão; o que elas não podem ser é editadas"*.
9. **Revisão completa** do projeto (auditoria do repo, revisão dos commits,
   cinco eixos) com testes no navegador, e depois o plano do próximo passo.
10. Executar o plano de conserto.
11. **`master` como branch padrão.**

## 2. O que foi entregue

**O Kanban saiu inteiro.** As cinco fatias do `docs/plano-kanban-ordens.md`
estão fechadas.

| Commit | O que entrou |
| --- | --- |
| `4d87f7d` `6ffbae2` `39ccc77` | As colunas viram dado: criar, renomear, apagar; 16 colunas do fluxo da casa; a cor vestindo a coluna |
| `24fc427` | O card abre em duas colunas, com abas Descrição \| Histórico, e a descrição vira editor TipTap com as 17 ferramentas. `descricao String` → `conteudo Json` |
| `9ed6922` | As tags (criar, aplicar, tirar, apagar) e a barra de filtro e ordem do quadro |
| `36580e6` | A aba que a pessoa não tem deixa de ser gravável; os multiplicadores de preço e o preço sugerido no Pré Custo |
| `b754ac3` | A pílula "Média" deixa de vestir a cor idêntica da "Atrasado" |
| `5ba7ab8` | A visão do quadro sai de `ordens.ts` para `src/lib/quadro.ts` |

**Três correções de segurança**, duas delas de bugs que já estavam no
repositório:

- `21a6cbe` — `enviarCroqui` chamava a guarda **dentro do `catch`**: todo upload
  bem-sucedido gravava no cofre sem permissão nenhuma.
- `9b01642` — duas brechas no portão `sessao`: ele não enxergava ação escrita
  como `export const x = async () => {}`, e lia a guarda no texto cru, onde um
  comentário passava por código.
- `a1a838a` — regressão do mesmo dia: a proteção por aba impedia quem não tem a
  aba 1 de **criar** ficha. No mesmo commit, os portões passaram a limpar o que
  criaram quando morrem no meio.

**Os portões foram de 20 para 24**: `conteudo`, `tags`, `quadro` e
`permissao-aba`. Toda regra nova foi vista falhando antes de passar. Com o
`readme` (item 8 de 3.2) são **25**, que é o número de hoje.

### 2.1 O que entrou em 15/12 — a fila nova, cumprida

Dezenove commits. **A fila combinada em 15/12 acabou**: os três itens que o
plano do Kanban excluía (Q1, Q2 e Q3) estão fechados, e com eles os 13, 14 e 15
de 3.2.

| Commit | O que entrou |
| --- | --- |
| `deed843` | As quatro ações do quadro numa fileira só, e o quadro vazio também desenha |
| `a07d80c` | O lote atravessa quadro pelo card, com seletor **quadro + coluna** dentro dele; a seta sai do cartão e o evento grava os dois quadros |
| `ba1297d` | A marca "Ficha nova entra aqui" na coluna (uma só em todo o sistema), e a ficha nova abrindo o lote ali com `pecas: 0`, na mesma transação |
| `72269a3` | Engrenagem no quadro: renomear e apagar pela senha, com as três recusas (quadro com lote, último quadro, quadro da coluna de entrada) |
| `a32583c` | O código sugere e traz o nome da medida junto — só na tabela "Medidas da peça pronta" |
| `30e3c6c` | A Ficha Técnica abre com o cabeçalho da identificação: 9 campos da Protótipo só de leitura e a **"Data de liberação", campo novo e manual** |
| `216f3cd` | A anotação do croqui sai inteira no papel: letra e traço em `cqw` (% do quadro), rótulo em `foreignObject` |
| `1528c6e` `3f7f72d` `9b8ee73` | A Combinação vira texto com formatação, em caixa de tamanho fixo ao lado do croqui (`MAXIMO_COMBINACAO = 450`), e o cabeçalho da Técnica em cinco colunas |
| `4c23e27` `a14d19e` `62ff81b` `210d2a5` | Papel: aviso de lista vazia e máscara de data fora da folha; folha sem nada preenchido não gasta papel; quadro vazio **dentro** da folha também some; e o croqui toma a folha de prova (285 × 140 mm). A 0242027 foi de **10 para 7 páginas**, conferido em PDF |
| `38f1e21` `3674a86` | **Q1** — recados e anexos de imagem no lote |
| `75b47c0` `d14cb02` `8c2fb26` | **Q3** — o quadro se atualiza sozinho, por conexão aberta, e o aviso diz qual quadro mudou |

**Q1 — as duas metades são coisas diferentes, de propósito.** O recado é a
palavra de alguém: tabela `ComentarioOrdem` própria (não outro tipo de
`EventoOrdem`, que diz o que *mudou*), teto de 600 caracteres, autor e hora na
tela, e **não se apaga nem se edita** — só pelo cascade do lote. O anexo é
documento: `AnexoOrdem`, **só imagem** (sua escolha), gravada pelo mesmo
`salvarCroqui` do croqui (EXIF, lado máximo, formato, bomba de descompressão) e
com o endereço conferido contra `CAMINHO_CROQUI` antes de virar linha. Teto de
20 por lote, a mesma foto não entra duas vezes no mesmo lote
(`@@unique([numero, url])`, e o nome do arquivo é o sha256 do conteúdo), e
**anexo se tira**: sai a linha, o arquivo fica no cofre porque outro lote pode
apontar para ele. No card, só os contadores 💬 e 📎 — o quadro desce com todas
as ordens, então o conteúdo vem quando o card abre, como o histórico.

**Q3 — a recarga por tempo durou meio dia.** Primeiro veio o relógio de 15s
(`75b47c0`), porque sem HTTPS a casa está em HTTP/1.1 e cada aba com conexão
presa gastaria uma das seis por endereço. **Você mandou fazer o SSE mesmo
assim** (`d14cb02`): `/ordens/eventos` segura uma conexão por aba, atrás da
sessão, com batimento de 20s e desligando ouvinte e relógio no `abort`;
`src/lib/avisos-ordens.ts` guarda os ouvintes na memória do processo (no
`globalThis`, como o `prisma`); e toda gravação passa por `quadroMudou` em
`acoes-ordens.ts` — revalidar e avisar num lugar só, senão uma ação nova
esquece o aviso. Aviso que chega com o card aberto ou no arraste fica
**pendente** e é solto pela janela de 2s; conexão caída de vez
(`EventSource.CLOSED`) cai para a recarga de 15s. Depois, a seu pedido
(`8c2fb26`), o aviso passou a levar **o id do quadro** (`*` para todos) e a
peneira ficou **na aba** (`avisoEhMeu`) — a rota teria de saber que quadro cada
conexão está vendo, e a aba troca de quadro sem reabrir conexão. Mover avisa os
**dois** quadros na travessia.
`shortcut:` em `avisos-ordens.ts`: **só funciona com um processo** — trocar por
Postgres `LISTEN/NOTIFY` se houver mais de uma instância.

**Visto na tela, com abas de verdade:** recado escrito numa apareceu na outra em
~2s sem recarregar a página; com o card aberto a observadora ficou 8s parada e
acertou 3s depois de fechar; depois de 48s parada (dois batimentos) a conexão
continuava entregando; e, **contando `fetch`**, a aba em "01 - Criação" fez
**0** requisições quando o recado foi escrito na Produção, enquanto a da
Produção fez **1**. A travessia entre quadros foi conferida com um lote de
teste (OP-2056, criado e apagado): as abas de **origem** e de **destino**
recarregaram as duas, sem F5 em nenhuma.

Os portões `ordens` e `quadro` ganharam 46 regras novas nessas três frentes,
todas vistas falhando. Uma regra que escrevi foi **retirada** por não ser
provável: `CAMINHO_CROQUI` já recusa o endereço que não é texto, então nenhum
defeito a faria disparar sozinha.

## 3. O que ficou pendente

> Atualizado em **14/12/2026**, depois de você percorrer o checklist.
> O que você já conferiu saiu desta lista; o que virou trabalho entrou nela.

### 3.1 Conferido por você em 14/12 — fechado

| Item | Veredito |
| --- | --- |
| B2 — abrir no telefone | **aprovado** |
| B4 — perfis User e "por ferramenta" | **aprovado** |
| B5 — clipboard, duas sessões, `Ctrl+Z`, seta no mouse | **aprovado** |
| B1 — impressão em papel | **reprovado só na tipografia** → virou 3.2 |
| B3 — permissão por aba na tela | **reprovado: as abas não aparecem** → virou 3.2 |

### 3.2 Fila de trabalho aberta em 14/12

Na ordem combinada.

1. **B3 — as abas somem em vez de bloquear.** **Escrito em 14/12, falta o
   olho.** A aba deixou de ser filtrada (`const abas = ABAS_FICHA`) e a folha
   da aba que a pessoa não tem entra num `<fieldset disabled>` com
   `pointer-events-none` (o croqui se marca clicando no desenho, e isso não é
   campo de formulário), com um aviso "Somente leitura" em cima. Três portões
   mexidos: `permissao-aba` ganhou a regra nova (visto falhando), e `sessao` e
   `abas` guardavam a decisão antiga por escrito. **Visto na tela em 14/12
   com a `Wedilene#BB`** (5 das 8 abas): as 8 aparecem na barra; Pré Custo,
   Descritivo do Molde e Medidas do Molde abrem com o aviso e **105 de 105
   campos desligados**, enquanto as 5 dela seguem livres; digitar num campo
   bloqueado não muda o valor; os botões do desenho e o `input[type=file]` do
   Descritivo ficam desligados e sem receber clique.
2. **B1 — padronizar a tipografia da impressão.** **Escrito em 14/12, falta o
   papel.** O papel ganhou escala própria em `globals.css`, num bloco só: os
   **sete tamanhos de tela viram três** (título de folha 11pt, título de seção
   8,5pt, texto 7,5pt) e os quatro degraus de respiro viram quatro medidas em
   mm, metade do que eram. Em pt e mm, que são as unidades do papel.
   **Medido no navegador, na largura da folha: 10 páginas → 9**, com a Ficha
   Técnica saindo de 2 para 1; toda folha encolheu de 5% a 27% e nenhuma passa
   de 88% da altura — a folga que faltava para caber campo novo. A Operacional
   segue em 2 páginas: são os 27 passos, não a tipografia.
   O portão `impressao` passou a conferir a **cobertura**: toda classe de texto
   e de respiro que as folhas usam tem de estar remapeada no `@media print`
   (visto falhando em 21 classes), e `font-size` ali só em pt.
   **Falta imprimir em papel de verdade** — a medida é de navegador.
3. ~~**C2 — rate limit no login.**~~ **Feito e visto na tela em 14/12.**
   Tabela `TentativaLogin`, com a chave sendo o que foi **digitado** em caixa
   baixa — contar só para quem existe faria do bloqueio um detector de nomes.
   O bloqueio **cresce**: 3 erros fecham por 1 minuto e cada erro depois dobra,
   com teto de 15 (fechar 15 min no terceiro erro puniria quem errou a tecla;
   não fechar nunca deixa a porta aberta). Enquanto fechada, nem a senha certa
   entra. Entrar zera o contador. Incremento atômico do banco, não
   ler-somar-gravar, senão tentativas em paralelo nunca chegariam a três.
   Portão `sessao` ganhou a escada (visto falhando) e a prova contra o banco.
   **Visto na tela** com um login inventado: 3 recusas normais e, na quarta,
   *"Muitas tentativas. Tente de novo em 1 minuto."*
4. **C3 — renomear tag.** **Escrito em 14/12, falta o olho.** `renomearTag`
   pelo caminho de `renomearEtapa`: a OP guarda o id, então arrumar o rótulo
   não descola etiqueta de lote nenhum, e não grava evento (o lote não mudou).
   Arrumar a própria caixa ("URGENTE" → "Urgente") passa; o nome de outra tag
   não. É edição, não exclusão. A pílula aberta no diálogo de tags ganhou o
   campo de nome. O `shortcut:` de `botao-tags.tsx` saiu — a dívida caiu de 6
   para 5. Portão `tags` ganhou a regra (visto falhando). **Visto na tela em
   14/12** com uma tag de teste criada e apagada na mesma sessão: o painel da
   pílula traz o nome preenchido e o Salvar travado enquanto nada muda;
   renomear atualiza a pílula e a barra de filtros do quadro; "  urgente  "
   foi recusado com *"Já existe uma tag chamada"*; trocar a própria caixa
   passou. As 6 tags da casa ficaram intactas, com cor e lotes.
5. ~~**C4 — trocar a cor de uma coluna existente.**~~ **Feito e visto na tela
   em 14/12.** `renomearEtapa` virou `editarEtapa(id, {rotulo, cor})`, pelo
   mesmo `EtapaSchema` com que a coluna nasce — duas portas com regras
   separadas acabam discordando sobre o que é rótulo válido. Um Salvar para os
   dois campos, travado enquanto nada muda. A paleta virou o componente
   `Paleta`, usado pela coluna nova e pela existente, com o `name` dos radios
   vindo de fora: as duas aparecem juntas na tela, e com um `name` só elas
   virariam um grupo único. Cor não grava evento: o lote não mudou de lugar.
   **Visto na tela** com a coluna Pesquisa: `roxo` → `verde` mudou a coluna do
   quadro atrás do diálogo; a paleta de baixo seguiu em `coral` enquanto a de
   cima virava `verde` (os dois grupos são mesmo independentes); salvar com o
   nome de outra coluna foi recusado com *"Já existe uma coluna chamada
   'Compras'"* sem mexer em nada; restaurada ao original. As 16 colunas e os
   16 eventos da OP-2055 ficaram intactos.
   O portão achou um buraco antigo: **`"ameixa"` nunca existiu na paleta**, e a
   checagem de "nome repetido não entra" passava porque o servidor recusava a
   **cor**, não o nome — nunca testou o que dizia testar. Corrigido.
6. ~~**C1 — o quadro baixa o documento rico de toda OP.**~~ **Feito em 14/12:**
   o quadro desce `primeiraLinha`, e o documento vem de `conteudoDaOrdem`
   quando o card abre, como o histórico. Portão novo (`ordens`, bloco 8c) visto
   pegando a regressão. **Visto na tela em 14/12** com uma OP de teste sem
   referência (criada e apagada na mesma sessão): o card mostra só a primeira
   linha escrita, pula parágrafo vazio na frente, mostra "Sem peça" quando a
   descrição está vazia, o Salvar nasce travado até a descrição chegar, e o
   documento volta inteiro ao reabrir, com evento de Descrição no histórico.
7. ~~**C5 — a busca do quadro normaliza todo campo a cada tecla.**~~ **Feito e
   visto na tela em 14/12.** O texto buscavel do lote passou a ser guardado
   num `WeakMap` com o proprio objeto da OP como chave — dado novo do servidor
   e objeto novo, entao o texto nunca envelhece. Os campos entram separados
   por quebra de linha: juntos, a oficina "Mesa 01" e a referencia "0012027"
   casariam com "010012027", que nao esta escrito em campo nenhum. **Medido
   com 7900 lotes e 7 teclas: 4,18 ms -> 1,10 ms por tecla**, com os mesmos
   197500 resultados. O portao `quadro` ganhou tres regras, as tres vistas
   falhando (o texto guardado concorda com olhar campo por campo; termo que
   atravessa dois campos nao casa; o arquivo guarda o texto — voltar a
   normalizar a cada tecla da o mesmo resultado, so que lento, e nenhum teste
   de comportamento ve isso). **Visto na tela** com a OP-2055: "laco" acha
   "Laço", "OKEY" acha pela marca, "mesa 01" pela oficina, "010012027" nao
   acha nada, e limpar volta a "1 ordem".
8. ~~**C6 — o `README.md` não diz que um clone não sobe sem `.env`.**~~ **Feito
   e provado num clone em 14/12.** O README era o de fábrica do
   `create-next-app` — não falava do projeto em lugar nenhum. Reescrito: o que
   o projeto é, os três passos que faltam num clone (`.env`, `docker compose`,
   `prisma generate`), a tabela das 4 variáveis com quem lê cada uma, os
   comandos do dia a dia e o que são os portões. **Eram três buracos, não um:**
   além do `.env`, um clone não tem `src/generated/` (o cliente do Prisma está
   no `.gitignore`, e só o `build` o gera — o `dev` não), e o `docker compose`
   recusa subir sem `POSTGRES_PASSWORD`. **Provado clonando o repo:** o clone
   não tem `.env` nem `src/generated/`, enquanto `src/lib/db.ts` importa de
   `@/generated`, e o `docker compose config` recusou com *"required variable
   POSTGRES_PASSWORD is missing a value"*. Portão novo `readme` (o 25º), com
   quatro regras vistas falhando: toda variável que o código lê tem de estar
   escrita, a que o compose exige também, o passo do `prisma generate` fica
   enquanto `src/generated` estiver no `.gitignore`, e o README de fábrica não
   volta. A regra sai do próprio código, não de uma lista à mão: documentação
   envelhece calada, porque variável nova não quebra teste nenhum.

**Entrou em 14/12, vindo da dívida `shortcut:`** (você mandou fazer o
recomendado):

9. ~~**D1 — composição de tecido cortada no papel.**~~ **Feito e medido em
   14/12.** O `CampoTexto` passou a desenhar, além do input, um **gêmeo só
   para o papel**: o mesmo valor como texto, que quebra linha. O input se
   esconde na impressão e o gêmeo aparece. Ele entrou na mesma regra de
   compactação que já valia para label/input/textarea — fora dela cada célula
   de texto ganharia meio centímetro e desfaria o B1.
   **Medido na largura da folha**, com uma composição de 46 caracteres: como
   era, 1 linha de 22px com o texto pedindo 221px numa célula de 194px (27px
   sumiam pela borda); como ficou, 2 linhas de 42px, nada se perde.
   **O "~34 caracteres" do comentário era de antes do B1:** a 7,5pt a célula
   tem 206px úteis, ou **~42 caracteres por linha**. A composição de 35 que o
   catálogo da casa já tem cabe numa linha.
   Portão `impressao` com quatro regras novas, as quatro vistas falhando.
   **A dívida `shortcut:` caiu de 3 para 2.**

   **Os 3 passos da Operacional, achados no caminho:** feitos em 14/12, a
   seu pedido. Os passos 13, 14 e 17 da ficha 2922026 (48, 55 e 63
   caracteres) cortavam no papel. O gêmeo virou um componente só,
   `ValorImpresso` em `folha.tsx`, e os campos Operação e Máquina passaram a
   usá-lo. **Medido:** na célula de 206px a 7,5pt, cada um dos 3 passa a
   ocupar 2 linhas — a tabela cresce **10,3 mm**. Se isso empurra a folha
   para uma 3ª página, só a impressão em papel de verdade (o item B1, ainda
   aberto) diz; a tentativa de medir em iframe não serviu, porque ali as
   colunas saem com a largura da tela, não a do papel.

   **A dívida `shortcut:` subiu de 2 para 3** e foi paga no mesmo dia pelo D5,
   abaixo.
9-bis. **B1 — a ficha impressa, conferida em PDF (14/12).** Você salvou as 8
   abas em A4 paisagem com margens padrão, e o PDF respondeu o que faltava.

   **Nada sai cortado.** Os passos 13, 14 e 17 da Operacional (48, 55 e 63
   caracteres) saem inteiros, **numa linha só** — o conserto do D1/D5 vale, e
   a minha previsão de crescimento não aconteceu.

   **Minha medição estava errada por ~1,7×.** Calculei a célula da Operação
   em 206px; no papel ela tem ~353px. Derivei a escala da largura do `.ficha`
   na tela, que inclui o respiro que a impressão remove (`main { padding: 0 }`).
   **Todos os limites de caractere que anotei no D5 são pessimistas na mesma
   proporção** — a coluna Operação aguenta ao menos 63 caracteres numa linha.

   **O defeito que o papel revelou, corrigido e confirmado:** a Operacional
   gastava uma página inteira. A página 4 saía com 87% em branco e a sequência
   só começava na 5. Causa: `.ficha section { break-inside: avoid }` aplicado
   a uma seção mais alta que a folha — o navegador não consegue obedecer,
   então empurra a seção inteira e quebra assim mesmo. A seção da sequência
   passou a ter `.flui-no-papel`, dispensada dessa regra, e quem guarda a
   leitura é o `print:break-inside-avoid` de cada `<tr>`.

   **Confirmado no 2º PDF:** o documento foi de **10 para 9 páginas**. A
   sequência agora começa logo abaixo do bloco "Margem de costura", os passos
   1 a 19 ficam na página 4 e 20 a 29 na 5, **nenhuma linha partida na
   quebra**, e as outras sete folhas continuam com 1 página cada. **A ficha
   inteira sai em 9 folhas.**

   **O que ainda depende de papel de verdade:** se a impressora obedece ao
   `print-color-adjust` (no PDF as faixas e a grade saem) e como o croqui fica
   impresso. Só isso — o resto do B1 está fechado.

   **Ainda em aberto, achado no PDF:**
   - O rascunho do navegador (`localStorage`, `rascunho.ts`) da ficha 2922026
     tem **29 passos contra 27 no banco** e quatro valores de uma letra
     (`alteracoes[0..2].texto = "d"` e `passos[0].operacao = "g"`). O PDF
     imprimiu o rascunho, não o banco. **Não limpe o rascunho:** junto com o
     lixo há trabalho não salvo.
   - Pré Custo imprime dinheiro com 3 casas (`R$ 0,009`, `R$ 93,273`).
   - Descritivo do Molde: 6 partes numeradas no desenho, tabela vazia.
10. ~~**D2 — a fatia latin-ext das fontes.**~~ **Feito e medido em 14/12.**
    As três fatias `latin-ext` entraram em `public/fonts/` (26,8 KB + 11,1 KB
    + 17,3 KB), declaradas no `globals.css` com o **mesmo nome de família**
    das fatias `latin` e um `unicode-range`.

    **Duas premissas do comentário antigo estavam erradas.** A primeira: o
    `next/font/local` **expõe sim** `unicode-range`, pelo campo
    `declarations`. A segunda: não saía "letra errada" — saía a letra certa
    com o desenho do sistema, duas tipografias dentro da mesma palavra.
    Medido antes: `Ł`, `ş`, `ğ`, `č` tinham exatamente a largura de "sem
    fonte nenhuma". Depois: os 8 caracteres testados vêm da webfont, nas três
    famílias.

    **Por que no `globals.css` e não no `fonts.ts`:** o `next/font` monta a
    pilha como `"fonteCorpo", "fonteCorpo Fallback", system-ui`, e esse
    `Fallback` é um `local(Arial)` de métrica ajustada que desenha esses
    caracteres. Qualquer fatia pendurada no `fallback:` entraria **depois**
    dele e nunca seria usada. Declarando com o mesmo nome de família, as duas
    fatias viram a mesma fonte e o `unicode-range` escolhe por caractere.

    **Custo zero quando não se usa:** na página de ordens só as 3 fatias
    `latin` são baixadas; a `latin-ext` foi buscada no instante em que
    "Łódź Şişli Čurda" foi digitado na busca, e só a do corpo.

    **Dado que mudou a conversa:** nenhum valor do banco tem caractere fora da
    fatia `latin` hoje — varredura de toda coluna de texto das 27 tabelas, 786
    valores com acento pt-BR, todos dentro. O D2 é prevenção, não conserto.

    **A dívida `shortcut:` caiu de 3 para 2.** O portão `fontes.ts` ganhou 4
    regras que amarram o nome da família, o `unicode-range`, o arquivo e o
    peso — renomear a constante no `fonts.ts` desligaria a fatia em silêncio.
11. ~~**D3 — o preço do catálogo vira `Decimal`.**~~ ~~**D4 — fração e
    porcento na mesma coluna.**~~ **Feitos juntos e vistos na tela em
    14/12**, como previsto. Onze colunas (dez de dinheiro e a do imposto)
    viraram `Decimal?`. A dívida `shortcut:` caiu de 5 para 3.
    **O dado contradisse o comentário que criou a dívida:** `"5,OO"` não
    existe no banco e nenhuma coluna de dinheiro tem valor fora do padrão;
    o `"X"` está em 13 linhas de `PrecoCostura`. Por sua decisão, o `"X"` e a
    coluna em branco viraram a mesma ausência, e a célula numérica vazia
    mostra `"—"` (o `SEM_VALOR` que o resto do sistema já usa).
    O imposto guarda **20 para 20%**, como a planilha escreve — é isso que
    mata o D4: a adivinhação pela escala (`> 1` é porcento) não existe mais.
    **Correção de raiz achada no caminho:** a regra de milhar do
    `numeroDoTexto` valia também para a vírgula, e em pt-BR vírgula nunca
    separa milhar — `"13,505"` era lido como treze mil, então abrir a linha e
    salvar sem mexer **multiplicava o preço por mil em silêncio**.
    **Provas:** a função SQL da migração foi comparada com o parser da tela em
    **368 valores distintos (1 070 células): zero divergências**, antes de
    rodar; depois, as **662 linhas das 8 vistas** contra o retrato de antes:
    13 diferentes, e as 13 são as do `"X"`. Portão `catalogo` bloco 9, com
    quatro regras vistas falhando.

**Entrou em 14/12, vindo do que o plano excluía** — ver 3.4 para a ordem.
**Os três estão fechados**, na ordem recomendada; o detalhe está em 2.1.

13. ~~**Q2 — vários quadros** ("+ Novo quadro").~~ **Feito**: o banco mudou em
    14/12 (`616774f`) e o resto da tela em 15/12 (`deed843`, `a07d80c`,
    `ba1297d`, `72269a3`). Hoje o banco tem **19 quadros e 70 colunas**.
14. ~~**Q1 — anexos e comentários no card** (os ícones 📎 e 💬).~~ **Feito em
    15/12** (`38f1e21` recados, `3674a86` anexos).
15. ~~**Q3 — atualização ao vivo entre duas pessoas.**~~ **Feito em 15/12**
    (`75b47c0` → `d14cb02` → `8c2fb26`).

### 3.3 Ainda não analisado por você — trazer de volta

1. ~~**A1 — branch padrão no GitHub.**~~ **Feito em 14/12.** `master` é a
   padrão, o `origin/HEAD` local aponta para ela, a `feat/shell-atelierflow`
   saiu do remoto e do local (apontava para o mesmo commit, `70acd14`), e o
   trabalho desta sessão segue na `master`.
2. **A2 — a imagem da barra de filtro.** Você disse em 14/12 que manda
   depois. Ela saiu do contexto numa compactação e a barra foi construída sem
   ela. **Enquanto não chegar, mexer no quadro é risco de retrabalho.**
3. ~~**A dívida `shortcut:`**~~ **Lida e decidida em 14/12** — quatro entram na
   fila (3.2), uma foi dispensada, uma já estava lá:
   `pasta-db.ts:110` (duas abas pedem a mesma referência) **dispensado: só uma
   pessoa cria ficha** · `botao-tags.tsx:27` já é o C3 ·
   os outros quatro viraram D1 a D4 na fila.
   Divergência que fica: o `RESUMO.md` não lista o `catalogo.ts:392` e lista
   dois itens de `folha-descritivo.tsx` que não têm marca no código.
4. **HTTPS nunca foi exercitado.** O cookie só ganha `secure` em produção
   (`NODE_ENV === "production"`), e produção nunca rodou. **Parado por decisão
   de 14/12: o sistema ainda não está pronto para produção.** Volta à mesa
   junto com o Dockerfile e o host.

### 3.4 O que era fora de escopo e você pediu em 14/12

O `docs/plano-kanban-ordens.md` excluía quatro coisas de propósito. Você leu os
quatro e pediu três. **Não são conserto: são fatias novas**, e o plano do
Kanban precisa de um capítulo novo para elas.

| Era excluído | Decisão de 14/12 |
| --- | --- |
| Anexos e comentários no card | **necessário** → Q1 |
| Vários quadros ("+ Novo quadro") | **necessário** → Q2 |
| Atualização ao vivo entre duas pessoas | **necessário** → Q3 |
| Imprimir o quadro | **dispensado** — segue fora |

**A ordem entre elas não é livre.** O Q2 muda o banco por baixo dos outros
dois: hoje coluna e OP não sabem a que quadro pertencem, e toda consulta do
quadro teria de passar a perguntar. Fazer Q1 ou Q3 antes é construir duas
vezes. A recomendação é **Q2 → Q1 → Q3**, e o Q3 pede conexão aberta com o
servidor, que é projeto com desenho próprio.

> **Cumprido em 14–15/12, nessa ordem** (ver 2.1). A ressalva do Q3 caiu junto:
> a conexão aberta foi construída e está no ar — `/ordens/eventos`, uma por
> aba. O que sobrou dela é a dívida de **um processo só**, anotada no código.

**O A2 (a imagem da barra de filtro) trava os três.** Q1, Q2 e Q3 mexem no
quadro; sem a imagem, o risco de retrabalho vale para eles também.
**Os três foram feitos sem ela**, a seu pedido: se a imagem chegar e pedir
outra barra, o retrabalho é na barra, não no que Q1/Q2/Q3 construíram.

### 3.5 Fora da fila — o estado em 16/12

**A fila combinada acabou**, e em 15/12 você percorreu esta lista e decidiu
item por item. O que sobrou é o quadro abaixo.

| O que | Em que pé está |
| --- | --- |
| **Salvar a ficha 2922026** | **Sua ordem: "salvar por cima".** Ainda não executada. O banco tem 27 passos, 25 peças de molde e 15 medidas; o rascunho do navegador tem 2 passos a mais e 6 peças em branco que apagariam as 25 com nome. **Fazer a cópia de segurança antes** |
| ~~**Provar os 3 portões do "vários quadros"**~~ | **Feito em 16/12** (`13453c5`). Quebrei cada trava de propósito: separação **barra**; nome repetido no renomear **barra** (pelo índice único do banco); nome repetido no criar estava **cega** — a casa tem 19 quadros e o teto é 20, então o portão era recusado pelo limite, não pelo nome. A regra passou a conferir o motivo. A de quadro sem coluna disparava mas morria num TypeError antes de imprimir. **Aviso: a 20 quadros o portão não consegue mais criar o quadro de teste** |
| ~~**Apagar o `TesteUser#BB`**~~ | **Feito em 16/12**, pela tela de Configurações. A conta não tinha sessão, evento, recado nem anexo, então nada ficou sem autor. Restam 2 usuários |
| **CI verde** (`.github/workflows/ci.yml`) | Você mandou manter como pendência. Nunca rodou neste trabalho; agora que houve push, a primeira execução vai dizer se o que foi testado no Windows passa no Linux |
| ~~**Descritivo do Molde: "tabela vazia"**~~ | **Respondido em 16/12: não é bug.** Legenda e desenho leem a mesma lista, então chamada sem linha é impossível. Eram 6 linhas com o nome em branco, do mesmo rascunho do item acima. **O banco mostra o inverso:** as 25 fichas têm 600 partes, todas com nome e **nenhuma com chamada**, e **nenhuma tem desenho de molde anexado** |
| **Quadro "Desenho do molde" vazio no papel** | Achado ao responder o item acima: sem imagem, a folha imprime a faixa sobre uma moldura vazia (o empty state é `nao-imprime`). É a mesma classe que o `62ff81b` varreu da ficha inteira, e **esta folha ficou de fora do commit**. Meia página de conserto, quando você quiser |
| **Pré Custo com 3 casas** | É de propósito (`R$ 93,273`, o elástico a nove décimos de centavo). Só muda se você mandar |
| **HTTPS** | Parado por decisão sua, volta com o Dockerfile e o host |
| **Um rascunho de teste meu** | Na "nova ficha" da pasta `9ffa53d6`. Limpá-lo foi barrado por política; é um clique seu |

**Fechados por você em 15/12, não voltam:** a impressão em papel (*"imprimi,
ficou bom"*), a imagem da barra de filtro (chegou e a barra foi feita), o passo
1 `"pregar"` da 2922026 (*"esqueça"*), a proporção do quadro do croqui (fica
como está) e o rabisco curvo do croqui.

## 4. Para a sessão nova saber

- **Migração aplicada pede servidor reiniciado.** O `next dev` carrega o Prisma
  Client de quando subiu; isso custou dois diagnósticos falsos em dois dias.
  E o `migrate dev` pede `--config prisma7.config.ts`: sem isso ele imprime a
  ajuda e não faz nada. Depois dele, `prisma generate --config …`, senão o
  `tsc` jura que a tabela nova não existe.
- **Derrubar o `next dev` pode precisar de `taskkill`.** Matar a tarefa mata o
  `npm`, não o `next`: a porta 3000 fica presa pelo servidor velho, com o
  cliente do Prisma velho dentro. `netstat -ano | grep ":3000 "` e
  `taskkill //PID <pid> //F` — só no processo que a própria sessão subiu.
- **`export const dynamic` não é aceito com `cacheComponents`.** A rota de SSE
  quebra com ele; ela já é dinâmica por ler o cookie da sessão.
- **Toda regra nova é vista falhando antes de passar.** É a regra da casa.
- O `next dev` registra argumentos de Server Action em claro — não cole esse
  terminal em lugar nenhum.
- O banco é um Postgres em Docker (`docker compose up -d`, porta 5433). Com o
  Docker Desktop parado, 18 dos 25 portões não rodam.
- O banco tem **2 usuários** (`AdminMarcos#BB` admin e `Wedilene#BB` com 5
  abas; o `TesteUser#BB` foi apagado em 16/12), **25 fichas** em 3 pastas, **19 quadros com 70
  colunas**, uma OP (a 2055, em Croqui, com `entrouNaEtapaEm` de **13/12
  14:24**, que é a criação dela) e **6 tags** (1º Piloto, 2º Piloto, Lov Club,
  Okey, Produção, Urgente). O histórico da OP-2055 guarda **14 eventos**, e ela
  está com **0 recados e 0 anexos** — o que os testes criaram foi apagado.
  A marca "Ficha nova entra aqui" está em **02 - Desenvolvimento de Produto ·
  A fazer** — você a mudou na tela em 16/12. Conferido contra o banco.
- **A paleta de cor é só bolinha** (`src/components/ordens/paleta.tsx`), usada
  pela coluna e pela tag. O nome da cor vive no `sr-only` e no `title`: cor
  sozinha não é rótulo.
- **Cada sessão tem o seu registro inteiro:** `SESSAO-14-12-2026.md` e
  `SESSAO-15-12-2026.md` — tudo o que foi pedido, entregue, errado e pendente,
  incluindo os meus erros. A seção 2.1 daqui é o resumo curto de 15/12, e o
  `FECHAMENTO-15-12-2026.md` é o fecho com as suas dez decisões.
