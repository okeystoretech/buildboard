# Build.Board — o que foi pedido, o que foi feito, o que falta

Resumo do projeto em 13/12/2026. Escrito para quem abre o repositório sem ter
acompanhado as conversas — e para retomar o trabalho depois de um intervalo.

**Estado numa linha:** sistema de gestão de produção para confecção, com a ficha
técnica completa (8 abas), fichas organizadas em pastas, o catálogo da casa dentro
da ficha, banco Postgres, impressão em A4, **login com permissão por ferramenta e
por aba**, o **quadro Kanban de ordens de produção** e 25 portões de verificação.
Tudo publicado em
`okeystoretech/buildboard` (privado).

**Um pedido está no meio do caminho, e de propósito:** o Kanban, entregue em fatias —
duas das cinco combinadas estão de pé, mais as colunas editáveis e as 16 etapas do
fluxo da casa, que vieram depois. Fora dele, o que resta são verificações que pedem
mãos humanas (papel e telefone), a leitura da imagem de referência e duas decisões
suas — estão na seção 3, em primeiro lugar.

---

## 0. Onde as coisas estão

|                    |                                                                                   |
| ------------------ | --------------------------------------------------------------------------------- |
| Branch de trabalho | `feat/shell-atelierflow` (todo o trabalho está nela)                              |
| Branch `master`    | parada no "Initial commit from Create Next App", só local                         |
| Remoto             | `https://github.com/okeystoretech/buildboard.git`, privado                        |
| Banco              | Postgres 18 em Docker, porta 5433 (`docker compose up -d`)                        |
| Rodar              | `npm run dev` → http://localhost:3000                                             |
| Verificar          | `npm run check` (25 portões), `npx tsc --noEmit`, `npm run lint`, `npm run build` |
| Entrar             | `/login`. **Com a tabela de usuários vazia, a própria porta cria o primeiro Admin** |
| Ficha de exemplo   | `/ficha-tecnica/2922026` — Vestido Flacon, dado real da planilha                  |
| Pastas             | a página inicial lista pastas por marca; ficha só nasce dentro de uma             |
| Banco de Dados     | gaveta na ficha com as 7 tabelas da planilha em 8 vistas, editáveis               |
| Carga de teste     | `npm run db:carga` põe 23 fichas numa pasta de 2027; `-- limpar` desfaz           |
| Ordens de produção | `/ordens` — o quadro Kanban; a numeração das OPs começa na OP-2055               |

### Para retomar numa sessão nova

```bash
docker compose up -d                      # Postgres 18 na porta 5433
npm install                               # se for um clone novo
npx prisma generate && npx prisma migrate deploy
npm run db:seed                           # ficha de exemplo + catálogo da casa
npm run dev                               # http://localhost:3000
```

Sem o `.env` (que não vai para o git) nada sobe: ele guarda o `DATABASE_URL`.

Na primeira vez, `/login` mostra **"Criar primeiro acesso"** porque não há ninguém
cadastrado — o acesso nasce Admin, e a senha é sorteada e mostrada uma vez só.
Se já houver gente e ninguém souber a senha, hoje só se resolve pelo banco
(`prisma studio`) ou apagando a tabela `Usuario` para a porta voltar a oferecer o
primeiro acesso.

Antes de mexer em qualquer coisa: `npm run check`. Ele é a rede.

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
3. A marca: renomear de _AtelierFlow_ para **Build.Board**, com `Board` sempre em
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
11. Na ordem de implementação combinada: Medidas + Medidas do Molde juntas, Ficha
    Operacional, Imagens e, por último, a Ficha Técnica — a maior. (A ordem em que
    elas **aparecem** foi definida depois, no item 23.)
12. A Ficha Técnica tinha de **caber numa página só**.

### Infra

13. Guardar o trabalho fora desta máquina (o repositório remoto).
14. Rodar as verificações sozinhas a cada push (a CI).
15. Deixar o servidor de desenvolvimento no ar ao fim de cada entrega, para conferir.

### Pastas, catálogo e acabamento — 12/12

16. **A foto no card** da referência: mostrar o croqui da peça, **sem as anotações**.
17. **Botão de configurações no card**, para alterar a marca da referência ou excluí-la.
18. **Pastas na página inicial**: trocar "nova ficha" por "+ Nova pasta"; cards de
    ficha só dentro de pastas; na criação, escolher marca, ano e nome. E separador
    por marca na lista.
19. **Referência gerada pela pasta**: sequencial de 001 a 500 concatenado ao ano
    (ex.: `0012027`).
20. O **"Voltar"** da ficha deve voltar para a pasta de origem, não para a lista.
21. Um **lápis** para editar as informações da pasta.
22. **Aba "Banco de Dados"** na ficha, com coloração distinta, guardando medidas,
    instruções e preços: processar a planilha `BANCO DE DADOS - CRIAÇÃO.xlsx`,
    disponibilizar todas as abas dela dentro, com os botões de troca sempre
    acessíveis — e apresentar alternativa de navegação, se houver melhor.
23. **Ordem das abas**: Ficha de Protótipo, Pré Custo, Ficha Técnica, Ficha
    Operacional, Descritivo do Molde, Imagens, Medidas, Medidas do Molde.
24. **Ajustar os valores do banco**: o que for porcentagem com `%`, o que for
    dinheiro convertido para dinheiro.
25. Renomear a aba para **"Ficha de Protótipo"**.

### Ajustes nas abas — 12/12 (tarde)

26. **Pré Custo:** converter o valor para real.
27. **Ficha Operacional:** ao digitar a operação, sugerir operações já existentes no
    banco, no máximo 3, e ao escolher uma preencher todos os campos.
28. **Descritivo do Molde:** mover os botões de baixo para cima, como na edição de
    imagem do croqui.
29. **Medidas e Medidas do Molde:** converter os valores para centímetros.

### Usuários, permissão e acesso — 12/12 (tarde)

30. **Página de cadastro de usuários** em "Configurações e equipe", com "+ Novo
    usuário", campos básicos (nome, sobrenome, usuário, senha) e **checkboxes das
    ferramentas** para gerenciar o acesso, com dois perfis: **Admin** (tudo, podendo
    editar e excluir) e **User** (acesso a tudo, sem editar nem excluir); sem nenhum
    dos dois marcados, a pessoa edita e exclui dentro das ferramentas liberadas.
31. **Usuário gerado automaticamente** do nome com o sufixo `#BB`
    ("Marcos Lucas" → `MarcosLucas#BB`).
32. **Senha aleatória** e, no primeiro acesso, a pergunta: trocar a senha ou
    continuar com a mesma.
33. **Permissão por aba** na Ficha Técnica: liberar a ficha exige escolher quais abas
    (fora o Banco de Dados).
34. **Modal ao concluir o cadastro** com botão de copiar usuário e senha.
35. **Login e sessão** (pedido depois, ao ver que a permissão não protegia nada sem
    porta), e em seguida **redefinir senha** no cadastro, para quem esquece a sua.
36. **O perfil "User" passa a editar dados, mas não excluir** — antes ele era
    somente leitura.

### Croqui, aviamentos e pastas — 12/12 (noite)

37. **O quadro do croqui toma a proporção da imagem** (decisão 1, respondida).
38. **A unidade some ao focar o campo** (R$ e cm), para digitar por cima.
39. **Ficha Técnica, impressão:** o "Nada anexado" não sai no papel; a coluna
    **Código** vem antes de **Aviamento**, com sugestão do catálogo e preenchimento
    automático nos dois sentidos; só os Calçadores/Gabaritos marcados imprimem.
40. **Linha/Fio/Zíper mais largo**, aproveitando o espaço à esquerda.
41. **Croqui maior:** largura inteira quando não há Combinação.
42. **Pastas maiores**, com o ícone de pasta e as informações abaixo dele.
43. **Separação por marca em Kanban:** uma coluna por marca.
44. **Excluir pasta na edição**, apagando as fichas dentro, com a senha conferida
    antes.
45. **Abaixo do nome, só o perfil** ("Admin", "Usuário" ou "Acesso por ferramenta"):
    sem `usuario#BB` e sem os detalhes de permissão.

### Sugestões dos campos e o Kanban — 13/12 (madrugada)

46. **Trocar as sugestões de todos os campos da ficha** por sugestões adequadas ao
    campo — o exemplo dado foi o "BUSTO CENTRAL 4X" do Descritivo do Molde.
47. **Desenvolver um Kanban e implementar no módulo de Produção**, com imagem de
    referência. Nos cards: abrir para adicionar descrição, histórico de movimentação
    e alterações, tempo decorrido no status, última atualização, criar tags e criar
    tags de dificuldade.
48. **Um plano de execução para avaliar antes de codar.**
49. **Detalhar em forma de pergunta** tudo o que eu precisava saber para executar os
    três pontos abertos.

### As colunas do quadro — 13/12 (manhã e tarde)

50. **Rodar os testes** com o dev server ligado.
51. **Apagar as duas ordens de teste.**
52. **Poder criar colunas novas e editar o nome das já criadas.**
53. **As colunas em pílula**, no mesmo formato e organização das cores, e clicar numa
    delas abre para editar.
54. **Trocar o botão "Colunas" por "+ Nova coluna".**
55. **As 16 colunas do fluxo da casa** nascendo com o sistema — Pesquisa,
    Planejamento, Compras, Croqui, 1° Triagem, Pré Custo, 2° Triagem, Desenho
    Digital, Tema, Lineup, Ficha de Pilotagem, Textura - Bordado, Passagem Ficha,
    Lineup OKEY, Lineup Lov, Apresentação — com a casa podendo editar ou excluir
    depois. **As cores sendo `#ff595e`, `#ffca3a`, `#8ac926`, `#1982c4`, `#6a4c93`**,
    com liberdade para criar outros tons, **se comportando mais ou menos como na
    imagem anexada**. E **uma análise dos filtros e ferramentas da imagem** para
    decidir o que entra no sistema.

### Onde cada pedido parou

| #   | Pedido                                            | Estado                                                 |
| --- | ------------------------------------------------- | ------------------------------------------------------ |
| 1   | Sistema a partir das planilhas                    | **feito**                                              |
| 2   | Tema claro/noturno, módulos, busca                | **feito**                                              |
| 3   | Marca Build.Board, ícone da agulha                | **feito**                                              |
| 4   | Cor da marca do cliente na ficha                  | **feito**                                              |
| 5   | A ficha numa folha A4 deitada                     | **feito**, medido em PDF — falta papel de verdade      |
| 6   | Croqui com notas e setas                          | **feito**                                              |
| 7   | Numeração do molde sobre o desenho                | **feito**                                              |
| 8   | Os ajustes de uso, um a um                        | **feito**                                              |
| 9   | Croqui inteiro, sem corte                         | **feito** — mas a proporção do quadro é decisão aberta |
| 10  | As 8 abas, com cor por preenchimento              | **feito**                                              |
| 11  | Ordem de implementação                            | **feito**                                              |
| 12  | Ficha Técnica numa página                         | **feito**, com 0,8 cm de sobra                         |
| 13  | Repositório remoto                                | **feito**                                              |
| 14  | CI a cada push                                    | **feita e vista verde** (10 execuções)                 |
| 15  | Servidor no ar ao fim                             | **feito**, toda entrega                                |
| 16  | Foto no card sem anotações                        | **já era assim** — virou assert                        |
| 17  | Engrenagem no card: marca e exclusão              | **feito**                                              |
| 18  | Pastas na página inicial, com separador por marca | **feito**                                              |
| 19  | Referência 001–500 + ano                          | **feito** (pool por ano)                               |
| 20  | "Voltar" para a pasta de origem                   | **feito**                                              |
| 21  | Lápis para editar a pasta                         | **feito**                                              |
| 22  | Aba Banco de Dados com a planilha                 | **feito**, como gaveta                                 |
| 23  | Nova ordem das abas                               | **feito**                                              |
| 24  | Dinheiro e porcentagem no banco                   | **feito**                                              |
| 25  | "Ficha de Protótipo"                              | **feito**                                              |
| 26  | Pré Custo em real                                 | **feito** (ao sair do campo)                           |
| 27  | Sugestão de operação, máximo 3                    | **feito** (`<datalist>`, catálogo da casa)             |
| 28  | Botões do Descritivo em cima                      | **feito**                                              |
| 29  | Medidas em centímetros                            | **feito** (ao sair do campo)                           |
| 30  | Cadastro de usuários com perfis                   | **feito** — Admin/User/por ferramenta são **radio**    |
| 36  | User edita, mas não exclui                        | **feito**, conferido no navegador                      |
| 31  | Usuário gerado com `#BB`                          | **feito** (sem acento; homônimo ganha número)          |
| 32  | Senha aleatória e pergunta no 1º acesso           | **feito**                                              |
| 33  | Permissão por aba da ficha                        | **feito**                                              |
| 34  | Modal com copiar usuário e senha                  | **feito** — o copiar não foi visto num navegador real  |
| 35  | Login, sessão e redefinir senha                   | **feito**, conferido no navegador                      |
| 37  | Quadro do croqui na proporção da imagem           | **feito** (duas caixas: a de fora reserva a folha)     |
| 38  | Unidade some ao focar                             | **feito**                                              |
| 39  | Código antes de Aviamento, com sugestão           | **feito**; placeholder e itens não marcados não saem   |
| 40  | Linha/Fio/Zíper mais largo                        | **feito** (três colunas no papel)                      |
| 41  | Croqui de largura inteira sem Combinação          | **feito**, com teto de 70 mm no papel                  |
| 42  | Pastas maiores, com o ícone                       | **feito**                                              |
| 43  | Kanban por marca                                  | **feito** (colunas auto-fit)                           |
| 44  | Excluir pasta, com senha                          | **feito** — nunca visto num navegador                  |
| 45  | Só nome e perfil abaixo do nome                   | **feito** — nunca visto num navegador                  |
| 46  | Sugestões adequadas em todos os campos            | **feito** — 27 dicas, e um portão exige o "Ex.:"       |
| 48  | Plano antes de codar                              | **feito** — `docs/plano-kanban-ordens.md`              |
| 49  | As perguntas detalhadas                           | **feito** — respondidas, menos as de impressão e preço |
| 47  | Kanban no módulo de Produção                      | **feito** — as 5 fatias do plano                                  |
| 50  | Rodar os testes                                   | **feito** — 20/20, e o quadro visto no navegador pela 1ª vez      |
| 51  | Apagar as duas ordens de teste                    | **feito**                                                         |
| 52  | Criar coluna e renomear coluna                    | **feito** (`4d87f7d`), com apagar movendo os lotes                |
| 53  | Colunas em pílula, clique abre para editar        | **feito** (`6ffbae2`)                                             |
| 54  | Botão "+ Nova coluna"                             | **feito** (`6ffbae2`)                                             |
| 55a | As 16 colunas nascendo com o sistema              | **feito** (`39ccc77`)                                             |
| 55b | As 5 cores pedidas, e outros tons                 | **feito** — paleta de 10, os 5 hex exatos no tema claro           |
| 55c | A cor se comportando como na imagem               | **feito** — tom claro na coluna, saturado só no pingo             |
| 55d | Análise dos filtros e ferramentas da imagem       | **feito por aproximação** — a imagem nunca voltou ao contexto     |
| 56  | Clicar no card e ele abrir, como na referência    | **feito** (`24fc427`) — duas colunas, abas, barra de propriedades |
| 57  | Histórico como aba, ao lado da descrição          | **feito** (`24fc427`)                                             |
| 58  | Descrição como espaço livre, com imagens          | **feito** (`24fc427`) — editor TipTap, conteúdo guardado em JSON  |
| 59  | As ferramentas de edição de texto da imagem       | **feito** (`24fc427`) — todas as 17 da barra que você mandou      |
| 60  | Tags: criar, aplicar e tirar                      | **feito** (`9ed6922`)                                             |
| 61  | Busca, filtro e ordenação do topo da imagem       | **feito** (`9ed6922`) — sem a imagem; ver a ressalva abaixo       |
| 62  | A aba que a pessoa não tem não pode ser editada   | **feito** (`36580e6`, `a1a838a`) — ver não é problema, gravar era |
| 63  | Os multiplicadores de preço                       | **feito** (`36580e6`) — fator na marca, preço sugerido derivado   |
| 64  | Revisão completa do projeto                       | **feito** — 3 passadas, 7 achados, 4 corrigidos no mesmo dia      |

O Kanban saiu inteiro, nas cinco fatias combinadas. O que falta agora é
**verificação** (o papel e o celular) e **duas decisões suas**: o destino dos
multiplicadores de preço e a permissão por aba.

A ressalva do 55d/61: a imagem de referência do topo (busca, filtro, ordenação)
nunca voltou ao contexto depois da compactação, e a barra foi construída a partir
do que o domínio tem — ordenar por entrega, número, dificuldade e tempo na etapa;
filtrar por dificuldade, por tag e por atraso. Se a sua imagem tinha outros
controles, eles não estão lá.

Uma coisa foi feita diferente do pedido, de propósito: **Admin, User e "por
ferramenta" são radio, não checkbox**. Os três casos se excluem pela própria
descrição do pedido, e duas caixas deixariam marcar Admin e User ao mesmo tempo sem
nada na tela dizendo qual vale.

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

- **A ficha passou de quatro folhas para uma.** A causa era que _breakpoint_ do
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

| #   | Aba                 | Commit                          | O que tem de particular                                                                    |
| --- | ------------------- | ------------------------------- | ------------------------------------------------------------------------------------------ |
| 1   | Ficha de Protótipo  | `5bc2797`                       | croqui com notas e setas, Base de tecidos                                                  |
| 2   | Pré Custo           | `7d283f1`                       | total bate com a planilha (R$ 93,273); **o total não é coluna**                            |
| 3   | Ficha Técnica       | `7b614a4`                       | aviamentos, calçadores, gabaritos, tiras/viés, agulha por máquina, linha/fio/zíper por cor |
| 4   | Descritivo do Molde | `5bd9653`, `fe28ce9`, `dfe6fd2` | numeração sobre o desenho, num gesto só                                                    |
| 5   | Medidas             | `dbba4a2`                       | colunas saem da grade da ficha, não fixas em 36/38/40                                      |
| 6   | Medidas do Molde    | `dbba4a2`                       | Piloto e Diferença **derivados**, nunca gravados                                           |
| 7   | Ficha Operacional   | `4eb00d9`                       | 27 passos reordenáveis; o número é a posição na lista                                      |
| 8   | Imagens             | `3da0f6d`                       | reusa o componente do croqui inteiro                                                       |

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

`297b4da` → `0b0ffe3`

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

**Os cinco acertos pedidos antes das pastas.** A foto no card já saía sem as
anotações desde sempre — as marcações são camada SVG por cima da imagem, nunca
gravadas dentro do arquivo —, e isso virou assert em vez de mudança. O card ganhou
engrenagem com mover-de-pasta (que é como se troca a marca) e exclusão em dois
passos; o "Voltar" da ficha leva de volta à pasta de origem; e o lápis edita a pasta.

**A ordem das abas** (`97c53c7`) passou a ser Ficha de Protótipo, Pré Custo, Ficha
Técnica, Ficha Operacional, Descritivo do Molde, Imagens, Medidas, Medidas do Molde.
Os blocos do JSX foram na mesma sequência: o papel sai na ordem deles, enquanto a
quebra de página se decide pela posição na lista — soltas uma da outra, imprimir duas
folhas do meio daria uma página em branco na frente, e isso só apareceria quando o
papel saísse da impressora.

**O rótulo** (`0b0ffe3`) virou "Ficha de Protótipo", nos três lugares que a equipe vê:
a aba, o diálogo de impressão e o subtítulo da folha. O id continua `prototipo`, então
nenhum rascunho salvo em navegador se perdeu.

### A carga de teste e a Ficha Técnica medida — 12/12

`9db746b`, `2146cfc`

`npm run db:carga` enche uma pasta de 2027 com 23 fichas derivadas da peça da
planilha, uma a cada quatro mais cheia; `-- limpar` desfaz. Fica fora do
`prisma/seed.ts` de propósito: a CI e a base de quem usa não devem nascer com ficha
inventada dentro. O script se recusa a terminar se as fichas derem menos de duas
páginas de card — carga que não exercita a paginação não serve.

Com ela veio a medida que faltava: **a Ficha Técnica comportava 10 aviamentos, e a
peça da planilha tem 9.** Um aviamento a mais e a folha vazava para uma segunda
página **sem cabeçalho** — a folha que a facção recebe sem saber de que peça é.
Duas mudanças de layout, nenhuma de tamanho de letra: a Costura saiu para a coluna
da direita, e Linha, Fio e Zíper passaram a sair lado a lado. A folha passou a
comportar **14**; do 15º em diante os aviamentos vão para uma continuação com
cabeçalho próprio e página própria, como a Base já faz com o terceiro tecido.

### Os quatro ajustes das abas — 12/12

`e9c36f1`

Pré Custo escreve o valor em reais e Medidas (e Medidas do Molde) em centímetros,
**ao sair do campo** — durante a digitação não, que tiraria a vírgula da mão de quem
digita; campo em branco fica em branco. Para isso `interpretarDecimal` passou a ler
de volta o texto com unidade: sem isso a segunda edição de um campo já formatado
zerava o valor que estava certo.

A Ficha Operacional sugere até três operações do catálogo da casa enquanto se digita,
e escolher uma preenche máquina e instrução junto. A lista é um `<datalist>` do
navegador — teclado, leitor de tela e teclado de celular sem CSS nenhum, e nada no
papel. O portão que proibia catálogo dentro de folha ficou mais preciso em vez de
sair: gaveta, tabela e banco continuam proibidos; a leitura só passa na Ficha
Operacional, só dentro de `<datalist>` e só para ler.

No Descritivo do Molde as ações subiram para cima do desenho.

### A porta: usuários, login e permissão — 12/12

`584a2fe` → `312bdde`

Configurações deixou de ser casca. **Cadastro de usuários** com login gerado do
nome (`MarcosLucas#BB`, sem acento, com número se houver homônimo), senha
sorteada pelo gerador criptográfico e guardada só como scrypt com sal por
usuário — em claro ela aparece uma vez, na tela que a entrega, com botão de
copiar. Três regras de acesso: **Admin** (tudo, com editar e excluir), **User**
(tudo, edita mas **não exclui**) e **por ferramenta** (só as marcadas, e nelas
edita e exclui). Não existe `podeEditar` no código: os três editam, e uma
função que devolve sempre `true` só engana quem lê — o que existe é
`podeExcluir`. Administrar quem entra (cadastrar, redefinir, excluir usuário)
pede exclusão e não edição: quem cadastra gente cadastra um Admin e vira
Admin, o que desfaria o limite sozinho. Liberar a Ficha técnica exige escolher as abas; o Banco de Dados não
está entre elas, porque é gaveta da casa e não aba.

Quem perdeu a senha não fica de fora: **"Redefinir senha"** no cadastro sorteia
outra, mostra uma vez com o mesmo botão de copiar, **fecha as sessões abertas
daquela pessoa** — senha nova com a sessão velha ainda valendo não redefine
nada — e volta a pedir a pergunta do primeiro acesso.

**A porta**: `/login`, sessão em tabela (revogável: excluir alguém fecha o
acesso no mesmo instante, por cascade) com token de 32 bytes num cookie
`httpOnly`, 12 horas renovadas perto do fim. Com a casa vazia, a própria porta
cria o primeiro Admin — sem isso o sistema nasceria trancado por fora. No
primeiro acesso, a pergunta pedida: trocar a senha ou seguir com a sorteada,
as duas exigindo a senha atual.

A gaveta do catálogo segue a mesma regra: o lápis fica para todos, o balde de
lixo some para quem não exclui.

**Onde a permissão vale**: no servidor. Cada página confere a ferramenta
(inclusive para quem digita a URL), cada Server Action começa exigindo sessão,
ferramenta ou edição, e a rota do croqui deixou de servir quem não entrou —
era dívida registrada. Esconder o botão no navegador é cortesia, não controle:
um portão lê todos os arquivos de ação e derruba o build se uma função nova
esquecer a guarda.

A leitura do cookie não bloqueia o segmento: ela desce como promessa e é
desembrulhada atrás de `Suspense`, que é o que o guia de autenticação do
próprio Next manda fazer com `cacheComponents` — sem isso o build para.

### Infra — 11/12

- **Remoto criado e enviado**: `okeystoretech/buildboard`, privado. Era o maior risco
  do projeto — 52 commits existiam num disco só.
- **CI** (`035177b`): `.github/workflows/ci.yml` com Postgres 18 como serviço, rodando
  `prisma generate` → `migrate deploy` → semente → `tsc` → `lint` → os portões →
  `build`. A sequência foi ensaiada contra um banco criado zerado e passa inteira.
- **A CI foi vista verde em 12/12**, pela página de Actions: **10 execuções, todas
  passando**, da estreia em 11/12 até `fcdd3a6`. Cada uma leva de 1m23s a 1m50s. Ou
  seja, todo o trabalho de 12/12 — pastas, catálogo, carga de teste, os quatro
  ajustes das abas, usuários, login, sessão e permissão — passa também no Linux, com
  banco criado do zero. Some com ela o medo da estreia vermelha: ela nunca foi
  vermelha.
- **GitHub CLI instalado** (2.106.1), **ainda sem login** — o `gh auth login` é
  interativo e o código de autenticação não chegou ao telefone do usuário. O
  `git push` funciona porque usa o gerenciador de credenciais do Windows, que é
  outro cofre. Para ler a CI daqui pelo `gh`, falta esse login; pela página do
  GitHub, já dá.
- **O push ficou travado algumas horas em 12/12**, depois que a conta do git mudou:
  o gerenciador de credenciais esperava um login. Resolvido — tudo publicado.

### Como o projeto se verifica

**25 portões** (`npm run check`), cada um em processo próprio, cobrindo: paridade de
tokens nos dois temas, contraste WCAG, formatação pt-BR, navegação, impressão em A4,
travessia de caminho no upload do croqui, ida e volta da ficha pelo banco (grava pelo
próprio mapeador e lê de volta — campo novo sem conferência **derruba o portão**),
estados de preenchimento das 8 abas, busca e paginação, marca e fontes, a pasta
com a numeração de 001 a 500 por ano, e o catálogo — as oito vistas gravam e leem de
volta pelo banco de verdade, o campo que a vista não mostra não passa, uma linha da
Lov Club não aparece na lista da Okey, e dinheiro e porcentagem saem escritos do
jeito da casa — inclusive ao reformatar o que já estava gravado. Um assert amarra a
ordem das abas à ordem das folhas no papel. O portão das ordens fecha o quadro: as
colunas vêm de `ETAPAS` e "atrasado" não é uma delas, a numeração começa na 2055 e
reaproveita buraco, mover grava etapa, data e evento na mesma transação, e nada no
código apaga evento.

Os dois portões novos são os do acesso. **`usuarios`**: o login sai do nome sem
acento, homônimo ganha número, as três regras de acesso valem, a fronteira recusa
ferramenta e aba que não existem, a senha é sorteada de verdade, tem sal por usuário,
não aparece em claro na linha gravada, e redefinir derruba a anterior e fecha a
sessão. **`sessao`**: toda página atrás de porta, o croqui só para quem entrou, as
marcas do cookie, o relógio da sessão, a sessão caindo junto com o usuário — e,
o mais importante, **ele lê todos os arquivos de ação e exige guarda em cada função
exportada**. Server Action nova sem guarda derruba o build, que é a única coisa que
impede o esquecimento.

Duas regras entraram no `sessao` depois que o perfil User passou a editar: ação cujo
nome começa com apagar, remover ou excluir tem de usar `exigirExclusao`, e **toda a
pasta `src/components` é varrida** — tela que oferece excluir tem de perguntar
`podeExcluir`. A segunda nasceu de um defeito real: a gaveta do catálogo oferecia o
balde de lixo ao perfil User, e a varredura é o que faz a próxima cair sozinha.

A regra de trabalho: **todo assert novo foi visto falhando antes de passar.**

### As sugestões dos campos — 13/12

As 27 dicas cinza dos campos da ficha eram valores literais de um vestido de
exemplo: "BUSTO CENTRAL 4X" no Descritivo do Molde, "DECOTE COSTAS" nas Medidas,
"PERLON" no Pré Custo, "OFF CETIM" na Ficha Técnica. Numa calça, nenhuma delas quer
dizer nada, e dica cinza que parece valor se lê como campo já preenchido.

Perguntei qual forma você queria — descrever o campo, exemplo marcado, ou exemplo
neutro — e você escolheu **marcado**. Toda dica agora começa em `Ex.:`, nos dez
arquivos da ficha mais o nome da pasta. Um portão novo em `scripts/checks/ficha.ts`
reprova dica que não comece assim; foi visto falhando.

Conferido na tela: `Ex.: 01 / Ex.: largura do ombro / Ex.: 0,5 cm` nas Medidas e
`Ex.: 0484 / Ex.: zíper 25 cm destacável / Ex.: 25 cm / Ex.: 2 und` na Ficha
Técnica, sem corte nas colunas estreitas.

### O Kanban de Ordens de Produção — 13/12

Antes de codar, o plano: `docs/plano-kanban-ordens.md`. Ele achou um conflito que
estava parado no repositório — **três documentos da casa descrevem este quadro e
discordam nas etapas**: o `PRODUCT.md` (Corte→Costura→Acabamento→Revisão→Concluído),
o `ETAPAS` do código (Em corte/Em costura/Acabamento/Concluído/Atrasado) e o mockup
aprovado em `docs/referencias/mockups/ordens_de_produ_o_ops.html` (Modelagem &
Risco→Em Corte→Oficinas de Costura→Revisão & Acabamento).

Quatro decisões suas fecharam o desenho:

| | Escolhido |
| --- | --- |
| Colunas | Modelagem · Corte · Costura · Acabamento e revisão · Concluído |
| O card | Uma OP ligada a uma referência da ficha, não tarefa livre |
| Dificuldade | Escala fechada: Indefinida · Baixa · Média · Alta |
| Numeração | Pelo sistema, começando na **OP-2055** (o caderno da casa parou na 2054) |

E uma quinta: **não precisa** de perfil que vê o quadro mas não move.

**Fatia 1 — o quadro lê** (`ccca70e`). As cinco colunas saem de `ETAPAS`, não de uma
lista própria: duas listas de etapa divergem no primeiro nome novo, e a cor da
coluna deixaria de ser a cor da etapa. "Atrasado" ficou **fora** das colunas —
atraso é entrega vencida e acontece em qualquer etapa; como coluna, esconderia onde
o lote parou. Virou pílula no card. **Modelagem** é token de cor novo, com par
claro/noturno em `DESIGN.md`, no sidecar, no `globals.css` e no Tailwind; os quatro
pares passam em AA (7,1 · 12,5 · 7,8 · 8,7). Os rótulos de `em-corte`, `em-costura`
e `acabamento` viraram "Corte", "Costura" e "Acabamento e revisão", que são os nomes
das colunas: um nome por etapa, não dois.

Tabela `OrdemProducao`: aponta para a referência e de lá vêm marca, peça e grade,
sem copiar dado nenhum para dentro da ordem. O número sai no servidor, não na tela —
duas pessoas criando ao mesmo tempo veriam a mesma sugestão e a chave primária
recusaria a segunda. "Nova ordem" entrou junto, fora do que a fatia previa: um
quadro em que não dá para pôr nada não dá para ver nem testar.

**Fatia 2 — o quadro move** (`a19101b`). Arrastar o card entre colunas, e um botão
"Mover" em cada card com as cinco etapas. O botão não é conveniência: o
drag-and-drop do HTML não tem equivalente de teclado nenhum, e quadro que só anda no
arraste exclui quem navega por Tab.

Tabela `EventoOrdem`, que **só insere**. Etapa, `entrouNaEtapaEm` e o evento mudam
na mesma transação: gravados em passos separados, uma falha no meio deixaria o card
numa coluna e o histórico dizendo outra. Cada OP já nasce com o evento "criou",
senão o histórico começaria no segundo movimento. Soltar o card onde ele já estava
não grava nada. O evento sobrevive ao usuário (SetNull) e morre com a ordem.

Sem estado otimista, de propósito: o card só anda depois que o servidor gravou.
Mover na tela antes e desfazer quando a ação recusa é pior que esperar os
milissegundos.

Portão novo (`ordens`, 20 no total). Vistos falhando: classe de cor montada em tempo
de execução (``bg-${etapa}`` compila, passa no build e sai sem cor), "atrasado" como
coluna, numeração que não reaproveita buraco, início fora da 2055, mover sem gravar
evento, card arrastável sem caminho por teclado, e qualquer `delete`/`update` de
evento no código.

### O que foi conferido no navegador — 12/12 (noite), conta Admin

- **Kanban por marca** com uma coluna por marca, inclusive marca fora de MARCAS
  (aparece sem cor, no fim) e coluna que some quando a última pasta dela é apagada.
- **Pastas grandes**, ícone de pasta com o miolo na cor da marca, nome e `ano · fichas`
  abaixo.
- **Abaixo do nome, só "Admin"** — sem `usuario#BB` e sem permissões.
- **Croqui de largura inteira** sem Combinação, e a Combinação pela metade na linha
  de baixo.
- **Código antes de Aviamento**, com sugestão do catálogo: digitar `1464` preencheu
  "CORDA N°8 12MM". *Ressalva:* o catálogo carrega ao focar o campo, então digitar o
  código em menos de ~300 ms depois do clique não preenche — só da segunda tecla em
  diante.
- **Linha/Fio/Zíper** ocupando a largura inteira.
- **Excluir pasta:** senha errada recusa ("A senha não confere.") e a pasta fica;
  senha certa apaga a pasta e a ficha dentro, e volta para a lista de pastas.
- **Dois defeitos achados e corrigidos na hora:** o Chrome preenchia a senha salva no
  campo de confirmação (e o usuário na caixa de busca) assim que o campo de senha
  aparecia — foi assim que uma pasta de teste chamada "x" foi apagada sem querer; e o
  título do diálogo continuava "Editar pasta" no passo de apagar.

### O que foi conferido no navegador, perfil a perfil — 12/12

Entrando de verdade pela tela de login, com cada um:

|                            | Admin | User | Por ferramenta |
| -------------------------- | ----- | ---- | -------------- |
| Alcança                    | tudo  | tudo | só o marcado   |
| Criar pasta, lápis, Salvar | sim   | sim  | sim            |
| Mover ficha de pasta       | sim   | sim  | sim            |
| Excluir ficha              | sim   | não  | sim            |
| Excluir linha do catálogo  | sim   | não  | sim            |
| Cadastrar e excluir gente  | sim   | não  | só com a ferramenta |

As edições do perfil User foram reais, não botão visível: ela criou uma pasta,
renomeou pelo lápis e gravou a ficha de exemplo, tudo pelo caminho normal.

O perfil por ferramenta foi testado em três recortes. Só a Ficha técnica com três
abas: cai nela ao entrar, cinco rotas negadas mandam de volta, a ficha mostra as três
e o diálogo de impressão também. Só Configurações: administra quem entra, inclusive
criando um Admin. Duas ferramentas e **uma aba só**: a barra mostra as duas, a ficha
abre com a única aba selecionada, a seta do teclado não sai dela, e no papel sai só
a folha dela — sem página em branco na frente, que era o risco da aba única.

### As colunas viram dado, e o quadro ganha cor — 13/12

**As colunas deixaram de ser constante no código** (`4d87f7d`). Tabela
`EtapaProducao`: rótulo, cor e posição. A OP guarda o **id** da coluna, nunca o
rótulo — renomear uma coluna não toca em lote nenhum e não reescreve o histórico.
Não há relação declarada entre as duas tabelas, de propósito: apagar coluna move os
lotes na transação dela, e um `onDelete` aqui levaria as OPs junto (Cascade) ou
travaria a tela com erro de banco (Restrict).

Três regras que o portão guarda: **coluna nova entra sempre antes da última**, para
o fim do fluxo continuar sendo o fim; **a última não se apaga**, só se renomeia, por
ser ela quem encerra o lote; e **apagar move os lotes para a coluna escolhida**,
gravando um evento por lote com os rótulos do dia.

A cor não vira dado: o Tailwind compila as classes no build, então a coluna guarda a
**chave de uma paleta fechada**, nunca um hex — cor inventada na tela não existiria
no CSS e a coluna sairia sem cor.

**As colunas em pílula** (`6ffbae2`). A lista de colunas passou a ser uma grade de
pílulas igual à das cores, clicar numa abre o painel de edição logo abaixo, e o
botão do topo virou "+ Nova coluna".

**As 16 colunas da casa e a paleta viva** (`39ccc77`). O quadro nascia com 5 colunas
de exemplo; passa a nascer com as 16 etapas do fluxo real. A paleta tem 10 tons: os
5 pedidos, exatos no tema claro, mais laranja, verde, turquesa, índigo e rosa
espalhados pela roda, para que nenhuma coluna fique ao lado de outra da mesma cor.

A cor mudou de papel. Era um tracinho no cabeçalho sobre coluna cinza; agora **o tom
claro veste a coluna inteira e o saturado fica só no pingo**, com o cartão branco por
cima — como na imagem de referência. Os 40 pares novos passaram em AA antes de entrar
no arquivo; o portão de contraste confere os 110.

`LIMITE_ETAPAS` subiu de 8 para 24. O 8 vinha da ideia de que quadro não devia rolar
na horizontal; o fluxo da casa tem 16 etapas, então a ideia caiu e está escrito no
código que caiu.

A migração **só apaga as 5 colunas antigas que não estiverem segurando lote**: coluna
apagada com OP dentro deixaria o cartão apontando para o vazio.

O portão `ordens` deixou de fixar `"modelagem"`/`"em-costura"` e passou a usar as
colunas que o quadro tem hoje — rename ou reseed não o quebram mais. Cinco asserts
novos foram **vistos falhando** antes de passar: coluna nova caindo depois da última,
renomear mexendo na etapa do lote, apagar movendo lote sem gravar evento, a última
coluna sendo apagada, e nome repetido só com a caixa alta trocada.

### O card abre, o conteúdo rico e as tags — 13/12 (tarde)

As três fatias que faltavam do plano, uma atrás da outra.

**O card abre** (`24fc427`). Clicar em qualquer canto do cartão abre a OP em duas
colunas, como a referência que você mandou: o conteúdo à esquerda em abas
**Descrição** e **Histórico**, e à direita a barra de propriedades — etapa, tempo na
coluna, última atualização, dificuldade, peças, oficina, entrega e tags. Dificuldade,
peças, oficina, entrega e descrição se editam ali; **cada campo mudado deixa um
evento próprio** no histórico, e salvar sem mudar nada não grava nada nem mexe na
"última atualização". A etapa fica de fora de propósito: mover é o arraste ou o botão
"Mover", que reiniciam o relógio da coluna junto.

**A descrição virou espaço livre.** Deixou de ser campo de texto e passou a ser um
editor TipTap com as 17 ferramentas da sua imagem: desfazer/refazer, título 1–3,
negrito, itálico, sublinhado, tachado, cor, realce, link, listas (marcador, numerada
e de tarefas), alinhamento, citação, código e imagem — por botão, colando ou
arrastando. A coluna `descricao String` virou `conteudo Json`, com migração que
converte o que havia.

A decisão que faz o resto ser seguro: **o conteúdo é guardado como JSON do editor,
nunca como HTML**. HTML guardado precisaria de um limpador na saída, e limpador de
HTML escrito à mão é onde moram os buracos de XSS. `src/lib/conteudo.ts` reconstrói o
documento nó por nó a partir de lista fechada — nós e marcas conhecidos, link só
`http(s)`, imagem só do cofre do sistema, cor só das paletas, e tetos de 2000 nós, 10
níveis e 20 000 caracteres. A limpeza é do servidor; a tela não tem voto.

A verificação dessa fatia achou **um buraco de segurança que já estava no
repositório** (`21a6cbe`): `enviarCroqui` chamava `exigirEdicao` **dentro do
`catch`**, então todo envio bem-sucedido gravava no cofre sem permissão nenhuma — só
o arquivo corrompido era barrado. A guarda virou a primeira linha, e o portão
`sessao` ganhou o assert que impede a volta: em toda Server Action, a guarda tem de
ser o primeiro `await`.

E achou duas armadilhas próprias, as duas invisíveis sem olhar a tela:

- **`getJSON()` devolve os `attrs` vivos do ProseMirror, e a Server Action os perde
  no caminho.** Link, cor, realce, alinhamento e nível de título chegavam ao servidor
  sem atributo nenhum e morriam na limpeza, em silêncio. O editor passa a entregar
  cópia rasa; o portão `conteudo` guarda isso.
- **A lista de tarefas nascia quebrada**, caixa numa linha e texto noutra: o CSS
  apontava para `li[data-type=taskItem]`, e o TipTap marca o `li` com `data-checked`.

**As tags** (`9ed6922`). Tabela `Tag` (nome único, cor de paleta fechada) e
`TagNaOrdem`, com Cascade dos dois lados da ligação e de nenhum lado da OP: apagar a
tag descola a etiqueta de todos os lotes e **nunca apaga lote** — cada um deixa a
linha no seu histórico, como já fazia apagar coluna. Criar e aplicar são edição;
apagar é exclusão. A cor sai da mesma paleta das colunas, porque cada tom já tem par
claro/noturno e já passou em AA no portão de contraste.

Um detalhe que vale lembrar: `tags` entra no schema de edição como **opcional**, e
não com `.default([])`. Omitido quer dizer "não mexe nas etiquetas", e não "tira
todas" — quem chamar a ação sem o campo não pode descolar em silêncio o que alguém
etiquetou na tela.

**A barra de filtro e ordem** (`9ed6922`). Em cima do quadro: ordenar por entrega,
número, dificuldade ou tempo na etapa; filtrar por dificuldade, por tag e por atraso;
a contagem ("3 de 12 ordens") e o "Limpar filtros". Tudo sobre os cards que a página
já baixou — filtrar no servidor seria uma ida ao banco para esconder o que já está na
tela. A regra saiu do componente e virou função pura em `ordens.ts`, que é onde o
portão alcança. Três escolhas que o portão fixa: **tags filtram em OU** (marcar a
segunda amplia), **toda ordenação desempata pelo número** (senão o quadro parece
mexer sozinho a cada recarga) e **lote sem data de entrega vai para o fim**.

De quebra, a busca do quadro passou a usar o `normalizar` das fichas e das pastas em
vez da cópia que tinha: agora "macacao" acha "Macacão" aqui também.

Três portões novos — `conteudo`, `tags` e `quadro`, 23 no total — com todas as
quebras deliberadas vistas falhando antes de passar. Uma delas achou um portão fraco:
ele quebrava com "erro inesperado" em vez de nomear o assert, porque a limpeza usava
`delete` estrito sobre uma ordem que a regressão já tinha levado.

### A permissão por aba vira escrita, e o preço sugerido — 13/12 (noite)

Duas decisões suas, respondidas e construídas.

**A aba deixou de ser só o que se vê.** Você definiu o recorte: ver a aba que
não se tem é aceitável — a ficha inteira desce para o navegador e fica assim —,
**gravá-la não é**. A tela manda a ficha inteira de volta a cada Salvar, inclusive
as abas que nem desenhou, e a Server Action é endpoint público: quem só tinha a
Ficha Operacional reescrevia o Pré Custo de qualquer peça com uma chamada
forjada, sem nada na tela dizendo que aconteceu.

A regra é uma só: **o que vem de uma aba que a pessoa não alcança é descartado, e
o que está gravado fica.** Descartar e não recusar, porque a gravação legítima
manda a ficha inteira — recusar faria toda ela falhar. `CAMPOS_POR_ABA` diz o dono
de cada um dos 34 campos, e o portão exige que todos estejam lá: campo novo sem
aba reprova.

Dois campos têm mais de uma dona, e isso veio da leitura do código, não de
palpite: **o croqui** se troca na aba 1 e na Ficha Técnica (é a mesma imagem, e
duas discordariam), e **`medidas`** é lista única das abas Medidas e Medidas do
Molde. Essa se divide por campo — quem tem Medidas do Molde acerta o `moldeCm`
das linhas que existem, e nada mais. O pareamento é por posição, que é a chave da
linha no banco, e lista de tamanho diferente é descartada inteira: casada assim,
uma lista encurtada poria o molde da Cintura na linha do Busto, e **número errado
não parece errado**.

**Os multiplicadores ganharam casa** em `MARCAS`, ao lado da cor da faixa — mesma
natureza, propriedade da marca. Número e não texto: o catálogo guarda preço como
texto de propósito, mas isto multiplica. O Pré Custo mostra atacado e varejo
sugeridos embaixo do total, derivados na hora e nunca gravados.

**A pílula "Média" vestia a mesma cor da pílula "Atrasado"** (`atrasado-container`,
`#F5E8DD` nas duas) e as duas aparecem no mesmo card: um lote de dificuldade Média
com a entrega vencida mostrava duas pílulas iguais dizendo coisas diferentes.
"Baixa" tinha o mesmo defeito com `concluido`. A escala passou a ser cinza → verde
→ âmbar → vermelho.

### A revisão do repositório inteiro — 13/12 (noite)

Três passadas: auditoria do repo, revisão dos commits e os cinco eixos. Sete
achados, quatro corrigidos na hora.

- **Regressão do mesmo dia**: a proteção por aba, aplicada também na criação,
  impedia quem não tem a aba 1 de criar ficha — doze erros sobre campos que a
  tela nunca lhe mostrou. A regra é contra **sobrescrever** o trabalho de outra
  aba; numa criação não há trabalho de ninguém para destruir. Ficha nova passa
  inteira.
- **Os portões sujavam o banco de trabalho.** Eles escrevem no banco em que a
  casa trabalha, e quando um morria no meio a limpeza não rodava — duas tags de
  teste sobraram e fizeram a execução seguinte falhar pelo motivo errado. Agora
  `ordens`, `sessao`, `tags` e `usuarios` limpam também no caminho da falha,
  **por id do que eles mesmos criaram, nunca por padrão de nome**: "tudo que
  começa com Portao" também descreve um usuário de verdade chamado Portão.
- **Duas brechas no portão `sessao`**, as duas deixando passar ação sem guarda:
  ele só enxergava `export async function` (uma ação em `export const x = async
  () => {}` era invisível para todos os asserts) e procurava a guarda no texto
  cru, onde um comentário com `await exigirEdicao(` passava por código.
- Uma função morta a menos e um comentário que mentia, corrigido.
- **O único achado estrutural**: `ordens.ts` tinha 392 linhas e sete assuntos.
  A busca, o filtro e a ordenação do quadro saíram para `src/lib/quadro.ts` —
  não é o que um lote é, é o que a tela escolhe mostrar dele. Movimento puro,
  com os 15 asserts do portão `quadro` valendo sem um caractere de diferença.
  `ordens.ts` caiu para 274 linhas. Um assert novo mantém a seta num sentido
  só: o quadro sabe o que é um lote, o lote não sabe que existe um quadro.

O que a revisão achou e **não** foi mexido está na seção 3.

### O que foi conferido no navegador — 13/12, conta Admin

- **O quadro, pela primeira vez.** Login, as colunas na ordem, "Atrasado" como
  pílula de card e não como coluna, numeração começando em OP-2055, o botão "Mover"
  listando as colunas com a atual desabilitada.
- **Arrastar funciona.** OP movida de Costura para Acabamento, contadores seguindo,
  histórico conferido no Postgres (`criou` + `moveu` com de/para, `entrouNaEtapaEm`
  batendo com o evento). Soltar na mesma coluna **não gravou nada**.
- **Criar, renomear e apagar coluna**, com os lotes indo para o destino escolhido e
  o histórico registrando o pulo; "Concluído" com lápis e sem lixeira.
- **As 16 colunas e a paleta**, nos dois temas, com 4 lotes de teste depois apagados.
  Console limpo.
- **O card aberto** (tarde): abas trocando por clique e por seta, edição de dois
  campos gravando exatamente dois eventos, Esc/X/Cancelar sem gravar nada.
- **O editor inteiro**: título, negrito, listas, lista de tarefas com a caixa
  marcável, cor, realce, citação, alinhamento, link (inclusive endereço sem `https://`,
  que ganha o esquema) e imagem pelo botão. Salvo, reaberto e conferido contra o
  banco: `heading level 2`, `taskItem checked`, `textStyle`, `highlight`, `link` e a
  imagem apontando para o cofre.
- **As tags**: criada "urgente", recusada "URGENTE" como repetida, aplicada pelo
  card, pílula no cartão, `Tag aplicada: urgente` no histórico com autor, filtro por
  tag escondendo e trazendo de volta, e excluir a tag tirando a etiqueta **sem levar
  a OP**.
- **A barra de filtro e ordem**: trocar a ordenação, "Só atrasadas" escondendo o
  lote que ainda não venceu, duas tags marcadas ampliando o resultado, a contagem e
  o "Limpar filtros". Nos dois temas, console limpo. As tags de teste foram
  apagadas depois.

---

## 3. O que está pendente

### O Kanban saiu inteiro — o que ficou de fora dele

As cinco fatias do plano (`docs/plano-kanban-ordens.md`) estão entregues. O que
sobrou são pontas pequenas, nenhuma bloqueando nada:

1. **A barra de filtro foi construída sem a sua imagem.** Ela saiu do contexto na
   compactação e nunca voltou. O que está lá veio do que o domínio tem: ordenar por
   entrega, número, dificuldade e tempo na etapa; filtrar por dificuldade, por tag e
   por atraso. Reanexe a imagem se faltar algum controle.
2. **Trocar a cor de uma coluna que já existe.** Dá para escolher a cor ao criar, e
   renomear depois; trocar a cor de uma existente não foi construído, porque o
   pedido 52 falava só do nome.
3. **Renomear tag.** Está marcado como `shortcut:` no código: tag escrita errada se
   apaga e se cria de novo, o que custa recolar a etiqueta nos lotes. O caminho de
   upgrade é o mesmo de `renomearEtapa`, sem tocar em lote nenhum.
4. **O que o plano exclui de propósito** continua fora: anexos e comentários no
   card, vários quadros, imprimir o quadro e atualização ao vivo entre duas pessoas.

### O que a revisão deixou em aberto — 13/12

Nenhum é trabalho parado: cada um tem o gatilho que o torna urgente, e nenhum
chegou nele.

1. **O quadro baixa o documento rico de toda OP** para usar, no máximo, a
   primeira linha dele. Hoje é invisível — há uma OP. Fica pesado na casa das
   **centenas**, e o sistema comporta ~7 900. O conserto é carregar a primeira
   linha no lugar do documento, e o card aberto buscar o documento como já busca
   o histórico.
2. **O login não conta tentativas erradas.** As senhas que o sistema sorteia têm
   12 caracteres aleatórios; as que a pessoa escolhe no primeiro acesso só
   precisam de 8. São ~15 linhas. **Só importa no dia em que o sistema sair da
   rede da casa** — não há Dockerfile nem host configurado.
3. **A busca do quadro normaliza todo campo a cada tecla.** Com o tamanho de
   hoje não dá para medir. Otimização sem problema a resolver — fica registrada
   para não ser "descoberta" de novo.

As duas decisões que esperavam você (os multiplicadores de preço e a permissão
por aba) foram respondidas em 13/12 e estão na seção 2.

### Imediato, quando houver mãos

1. **Imprimir em papel de verdade** (`Ctrl+P`). Tudo foi medido em PDF pelo Chrome
   sem janela; nenhuma folha saiu de uma impressora. Derruba quatro "não
   verificados" de uma vez.
2. **Abrir no telefone.** O Chrome sem janela **não serve** para isso — ele desenha
   a página a ~800px e só recorta a imagem em 390, o que já me enganou uma vez.
   Precisa de emulação de verdade ou de um aparelho.
3. **Trocar a branch padrão no GitHub** para `master`, em Settings → Branches.
   A `master` já existe no remoto com o histórico inteiro (as duas branches
   apontam para o mesmo commit); o que falta é a troca, que é na interface do
   GitHub — o `gh` não está autenticado nesta máquina. Depois, aqui,
   `git remote set-head origin -a` acerta o ponteiro local, e a
   `feat/shell-atelierflow` pode ser apagada: não tem nada que a `master` não
   tenha.

### Do plano original de 13 itens

| Item                         | Estado                                                                    |
| ---------------------------- | ------------------------------------------------------------------------- |
| 1 — remoto do git            | **feito**                                                                 |
| 13 — CI                      | **feita e verde**: 10 execuções, todas passando — vista em 12/12           |
| 10 — `Ctrl+P` de verdade     | pendente — ver "Imediato, quando houver mãos"                             |
| 11 — paginação com dado real | **feito**: `npm run db:carga` põe 23 fichas numa pasta, 2 páginas         |
| 12 — largura no celular      | pendente — ver "Imediato, quando houver mãos"                             |

### Dívida registrada no código

| arquivo                                    | atalho                                                       |
| ------------------------------------------ | ------------------------------------------------------------ |
| `src/components/ficha/folha-prototipo.tsx` | composição acima de ~34 caracteres ainda corta no papel      |
| `src/lib/fonts.ts`                         | só a fatia latin das fontes                                  |
| `folha-descritivo.tsx`                     | o número da parte não é editável na tela                     |
| `folha-descritivo.tsx`                     | a chamada se posiciona por clique, não por arraste           |
| `prisma/schema.prisma`                     | o catálogo guarda preço como texto, não como `Decimal`       |
| `src/lib/pasta-db.ts`                      | duas abas abertas na mesma hora pedem a mesma referência     |

### Não verificado

- **O quadro foi visto na tela em 13/12** — inclusive o arrastar. O que continua sem
  olho é o quadro **no celular** e nos perfis **User** e **"por ferramenta"**: tudo o
  que foi conferido saiu da conta Admin, num monitor.
- **A impressão dos itens 39 a 41 não foi vista.** O resto de 12/12 à noite foi
  conferido no navegador com a conta Admin (kanban, pastas grandes, perfil na topbar,
  croqui de largura inteira, código antes do aviamento com preenchimento automático,
  Linha/Fio/Zíper largo, excluir pasta com senha apagando a ficha junto). O que falta
  é o `Ctrl+P`: o diálogo de impressão do Chrome trava a aba para a automação, e criar
  uma sessão de teste para o Chrome sem janela foi recusado pela política do agente.

- **Impressão em papel de verdade.** Tudo foi medido em PDF (Chrome headless): a
  ficha inteira sai em **10 páginas para 8 folhas**, e só a Ficha Operacional passa de
  uma (3 páginas, por causa dos 27 passos).
- **A Ficha Técnica cabe até 14 aviamentos**, medido no layout de impressão.
  Eram 10 antes de 12/12: a Costura passou para a coluna da direita e Linha, Fio
  e Zíper saem lado a lado no papel. Do 15º em diante os aviamentos vão para uma
  continuação com cabeçalho próprio, em página própria. O que ainda não tem essa
  proteção é o resto da coluna da direita: um quarto tecido, uma terceira máquina
  ou mais cores de linha empurram a folha para a segunda página sem aviso.
- `Ctrl+Z` foi testado um nível só, e existe apenas no Descritivo — as marcações do
  croqui não têm desfazer.
- Selecionar a seta **com o mouse** nunca foi visto de ponta a ponta.
- O `README.md` não diz que, sem o `.env` (que não vai para o git), um clone não sobe.
- **O botão "Copiar usuário e senha"** nunca foi visto funcionando: o Chrome sem
  janela nega a área de transferência (`NotAllowedError`). O código não mente — só
  diz "Copiado" quando copiou —, mas num navegador de verdade isso é desconhecido.
- **Duas sessões ao mesmo tempo.** Trocar ou redefinir a senha fecha as outras
  sessões da pessoa, e o portão confere a regra no código e no banco; com dois
  navegadores abertos de verdade, não.
- **Nada roda em HTTPS ainda.** O cookie só ganha `secure` em produção
  (`NODE_ENV === "production"`), o que nunca foi exercitado.
- **A recusa do servidor nunca foi vista na tela.** Que o perfil User é recusado ao
  apagar está garantido pelo portão (a ação exige `exigirExclusao`) e pelo código,
  mas o clique de verdade num botão de excluir, como ele, foi **bloqueado pelo
  classificador de permissões** — e não se insistiu por outro caminho.
- **Perfil por ferramenta com três ou mais ferramentas**, e o caso de um grupo da
  navegação com dois itens liberados (aí ele vira menu, não link direto): não
  testados. Com um item por grupo, que foi o testado, cada um sai como link direto.
- **A permissão por aba esconde, e agora também protege a escrita — 13/12.** A
  página continua mandando a ficha inteira para o navegador, e os oito painéis
  existem no DOM: quem abrir o inspetor lê o Pré Custo mesmo tendo só a Ficha
  Operacional. **Isso foi decidido como aceitável.** O que mudou é que o Salvar
  de quem não tem a aba não a grava mais: o servidor descarta o que veio dela e
  mantém o que está gravado. Conferido contra o banco, não na tela — testar com
  um perfil limitado pediria entrar com a senha dele.
- **O cache do roteador do Next** pode mostrar por um instante a casca de uma
  ferramenta negada numa navegação dentro da mesma aba. O dado não vem — as páginas
  leem atrás da porta —, mas a casca sim. Carregar a URL do zero sempre redireciona.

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
- **A marca mora na pasta, não na ficha.** Trocar a marca de uma referência é movê-la
  de pasta. Era coluna da ficha e deixou de ser: duas fontes para a mesma informação
  acabariam discordando.
- **A ordem das abas é uma lista só**, e vale para a tela e para o papel. Mexer nela
  sem mexer nos blocos de `ficha-prototipo.tsx` derruba o portão `abas`.
- **O catálogo não é a nona aba.** É consulta da casa, não conteúdo da peça: mora numa
  gaveta sobre a ficha, fora do papel e fora do cálculo de preenchimento.
- **Liberar "Configurações e equipe" é entregar a chave.** Quem administra quem
  entra cadastra um Admin e entra como ele — não há como liberar o cadastro de
  gente "só um pouco". Vale para o perfil por ferramenta: marcar Configurações
  para alguém é torná-lo administrador, com outro nome. Conferido no navegador
  em 12/12: uma pessoa só com Configurações cadastra, redefine senha, exclui e
  pode criar um Admin.
- **A sessão é tabela, não cookie assinado.** Assim ela se revoga de verdade:
  excluir alguém fecha o acesso dele no mesmo instante (cascade), e não no dia em que
  o cookie vencer. Em troca, cada visita faz uma leitura a mais — barata perto de uma
  ficha inteira. E não há segredo em `.env` para alguém perder.
- **A permissão vale no servidor, nunca na tela.** Esconder o botão é cortesia:
  Server Action é endpoint próprio e quem sabe o nome dela chama direto. Toda ação
  começa exigindo sessão, ferramenta ou edição, e o portão `sessao` derruba o build
  se uma ação nova esquecer. Nunca troque a guarda do servidor por um `if` na tela.
- **A sessão desce como promessa, desembrulhada atrás de `<Suspense>`.** Com
  `cacheComponents`, esperar o cookie no corpo do layout prende `{children}` inteiro
  atrás do pedido e **o build para**. É o padrão do guia de autenticação do Next
  instalado (`node_modules/next/dist/docs/app/guides/authentication-with-cache-components.md`),
  e `export const dynamic` não é alternativa: o Next o recusa com `cacheComponents`.
- **Senha só como hash, com sal por usuário** (scrypt do `node:crypto`, sem
  dependência nova). A senha em claro existe na tela que a entrega e em nenhum outro
  lugar; perdida, só redefinindo.
- **Usuário inexistente e senha errada dão a mesma resposta.** Dizer qual dos dois
  falhou entrega a lista de quem trabalha na casa a quem estiver tentando.
- **No catálogo, o que não é número fica como está.** `X`, na costura, quer dizer "a
  combinar" — virar `R$ X` seria mentira.

---

## 5. Onde a sessão de 13/12 parou

Último commit: `5ba7ab8`, com o `origin` em dia nas duas branches. O banco
local tem **dois usuários** (`AdminMarcos#BB` e `MarcosLucas#BB`, os dois Admin),
as pastas de trabalho mais a "Carga de teste" com 23 fichas — se ela atrapalhar,
`npm run db:carga -- limpar` a remove inteira —, o quadro de Ordens com as **16
colunas**, **uma OP** (a 2055) e **uma tag** ("Urgente", aplicada nela).

Duas ressalvas honestas sobre essa OP: o histórico dela guarda os eventos dos
testes desta sessão, inclusive descrições escritas e desfeitas e um `Tag
aplicada`/`Tag tirada` de etiqueta que não existe mais; e a ficha `0232027`, da
Carga de teste, teve a margem de costura mexida e devolvida num teste de
gravação.

O servidor de desenvolvimento foi deixado no ar, como manda o combinado, mas uma
sessão nova começa pela receita da seção 0.

Quatro armadilhas, para não custarem o mesmo tempo de novo:

- **O `next dev` carrega o Prisma Client de quando subiu.** Depois de
  `migrate deploy` + `generate`, o servidor em execução continua com o cliente
  antigo e quebra com "a coluna X não existe" ou "não consigo ler `findMany` de
  undefined". Custou dois diagnósticos falsos em dois dias seguidos: **migração
  aplicada pede servidor reiniciado**, sempre.
- **O `next dev` serve build velho depois de refatoração grande.** Ele me deu dois
  diagnósticos falsos seguidos — uma tela quebrada que já estava consertada, e um
  componente que parecia não hidratar. `rm -rf .next/dev` e reiniciar resolve. Antes
  de investigar qualquer coisa estranha na tela, reinicie.
- **Teste abre a página que você mudou, não a vizinha.** Um `useSessao()` dentro de
  um componente de servidor derrubou a página da pasta inteira e passou por três
  rodadas de teste sem ser visto, porque nenhuma delas abriu aquela página.
- **O Chrome preenche a senha salva em qualquer campo de senha que apareça.** Ao
  abrir a confirmação de excluir pasta, ele encheu o campo — e a caixa de busca da
  topbar com o usuário — e foi assim que uma pasta de teste foi apagada sem querer.
  Fechado com `autoComplete="new-password"` no campo e `autoComplete="off"` na
  busca, mas a lição vale para todo campo de senha novo.
- **O `next dev` registra os argumentos das Server Actions em claro.** A senha
  digitada aparece no log do terminal (`entrar(...)`, `excluirPasta(...)`). É só em
  desenvolvimento, mas o log não é lugar para ela: não cole esse terminal em lugar
  nenhum.
- **O diálogo de impressão do Chrome trava a aba para a automação.** `Ctrl+P` por
  script congela o `screenshot` até alguém fechar a janela nativa. Medir impressão
  continua pedindo o Chrome sem janela, e isso pede uma sessão de teste no banco.
