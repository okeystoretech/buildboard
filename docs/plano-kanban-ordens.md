# Plano — Kanban de Ordens de Produção

**Entregue.** As cinco fatias saíram entre 12/12 e 13/12 de 2026; o que está
escrito abaixo é o plano como foi aprovado, mantido para quem quiser ler a decisão
e não só o código. O que mudou na execução:

- As **cinco colunas** propostas viraram **16**, as do fluxo real da casa, e as
  colunas deixaram de ser constante: hoje são dado, criadas e renomeadas pela tela.
- A `Tag` guarda a **chave de uma paleta fechada**, não um hex — a mesma das
  colunas, porque o Tailwind compila as classes no build.
- `descricao` virou **`conteudo Json`**: documento rico do editor, limpo no servidor
  por lista fechada (`src/lib/conteudo.ts`).
- O evento `tagueou` existe, como previsto, e apagar uma tag deixa um por lote.
- O que o plano exclui ("O que este plano não faz") continua fora.

## O que já existe e manda neste desenho

Três documentos da casa já descrevem este quadro, e eles **não concordam entre si**.
Resolver isso é a primeira decisão, porque é a coluna que o resto todo segue.

| Fonte | Etapas que descreve |
| --- | --- |
| `PRODUCT.md` linha 29 | Corte → Costura → Acabamento → Revisão → Concluído |
| `src/components/ui/status-pill.tsx` (`ETAPAS`, já em código, com cor própria) | Em corte · Em costura · Acabamento · Concluído · Atrasado |
| `docs/referencias/mockups/ordens_de_produ_o_ops.html` (mockup aprovado) | Modelagem & Risco → Em Corte → Oficinas de Costura → Revisão & Acabamento |

O mockup aprovado tem uma etapa que os outros dois não têm (**Modelagem & Risco**, antes
do corte) e junta Revisão com Acabamento. `ETAPAS` trata **Atrasado** como etapa, mas
atraso não é lugar no fluxo: é a data de entrega vencida em qualquer coluna.

**Proposta:** cinco colunas, a união das três fontes, com Atrasado virando marca no
card e não coluna:

```
Modelagem  →  Corte  →  Costura  →  Acabamento e revisão  →  Concluído
```

`ETAPAS` ganha `modelagem`, perde `atrasado` (que vira um cálculo sobre a data de
entrega) e os pares de cor novos entram no `globals.css` nos dois temas — o portão
`tokens` exige par claro/noturno para cada um.

## O que é um card

**Proposta: o card é uma Ordem de Produção (OP), não uma tarefa livre.** É o
vocabulário da casa (`PRODUCT.md`: "Ordem de Produção (OP)") e é o que o mockup
aprovado desenha: `OP-2053 · 160 pçs · Macacão Pantalona Linho`.

Cada OP aponta para uma **referência** da Ficha Técnica. Daí saem de graça: marca (e a
cor da faixa), descrição da peça, grade e o croqui como miniatura do card. A OP guarda
o que a ficha não tem: quantidade de peças, oficina/facção, data de entrega.

A alternativa — card de texto livre, como na imagem de referência — faz um quadro que
não conversa com nenhuma ficha. Dá para começar assim e ligar depois, mas aí a ligação
vira migração de dado.

## As seis ferramentas pedidas, uma a uma

| Pedido | Como | Custo |
| --- | --- | --- |
| Clicar no card e adicionar descrição | `<dialog>` nativo, o mesmo padrão de `dialogo-pasta.tsx`: Esc, prisão de foco e `inert` do fundo vêm do navegador | baixo |
| Histórico de movimentação e alterações | Tabela `EventoOrdem`, só insere, nunca atualiza: `quem`, `quando`, `o quê`, `de` → `para` | médio |
| Tempo decorrido no status/coluna | Campo `entrouNaEtapaEm` (data), gravado a cada movimentação. Os dias na tela são **calculados** na hora, nunca guardados — regra da casa "valor derivado não vira coluna" | baixo |
| Última atualização | `atualizadoEm` do Prisma (`@updatedAt`) | nenhum |
| Criar tags | Tabela `Tag` (nome + cor), ligada às OPs. Quem cria é quem edita; a cor sai de uma lista fechada, senão o quadro vira arco-íris e a cor de etapa perde a função (`PRODUCT.md` princípio 2) | médio |
| Criar tags de dificuldade | **Proposta: escala fechada, não tag livre** — Indefinida · Baixa · Média · Alta, exatamente a pílula colorida do topo do card na sua imagem. Escala fechada ordena e filtra; "dificuldade" em texto livre não | baixo |

### Por que dificuldade separada das tags

Na sua imagem, o chip de cima (High/Medium/Low/Undefined) é uma escala — todo card tem
um, e só um. Tag é outra coisa: um card tem nenhuma ou várias ("urgente", "cliente VIP",
"refazer"). Misturar os dois num mecanismo só faz a escala deixar de ordenar.

## O card, campo a campo

Juntando a sua imagem com o mockup aprovado:

```
┌──────────────────────────────────────┐
│ ● Alta            ⏱ 7 dias em Corte  │   dificuldade + tempo na coluna
│ OP-2053 · 160 pçs                    │
│ Macacão Pantalona Linho              │   da ficha
│ Linho Natural • Grade P–GG           │   da ficha
│ Mesa 01 • Interno          18/12     │   oficina + entrega (vermelho se vencida)
│ [urgente] [2ª tentativa]             │   tags
│ 🕑 há 2 h          👤 Camila          │   última atualização + responsável
└──────────────────────────────────────┘
```

## Arrastar o card

HTML5 drag-and-drop nativo, sem dependência nova.

**Obrigatório junto:** um caminho por teclado. Cada card leva um menu "Mover para…" com
as colunas. Arrastar sem alternativa por teclado reprova em acessibilidade, que é das
coisas que a casa não corta.

## Permissão

`/ordens` já é uma ferramenta com chave própria, então a permissão existente serve sem
mudança: quem não tem a ferramenta não vê o link nem passa pela porta da página. Dentro
dela:

- **Admin e User:** criam, editam e movem card.
- **Só Admin:** apaga OP. O portão `sessao` já exige `exigirExclusao` em toda ação cujo
  nome começa em apagar/remover/excluir, e exige que a tela consulte `podeExcluir`.
- O histórico **ninguém apaga**, nem Admin. Log que se apaga não é log.

## O que o banco ganha

```
OrdemProducao   numero (OP-2053), referencia? → Ficha, etapa, dificuldade,
                pecas, oficina, entregaEm, descricao, entrouNaEtapaEm,
                criadoEm, atualizadoEm
EventoOrdem     ordemId, usuarioId, quando, tipo (criou|moveu|editou|tagueou),
                campo, de, para              ← só insere
Tag             nome, cor
TagNaOrdem      tagId, ordemId
```

## Entrega em fatias

Cada fatia sobe com portão próprio, `npm run check` verde e build limpo. A regra da casa
vale: **todo assert novo é visto falhando antes de passar.**

1. **O quadro lê.** Tabelas, as cinco colunas, cards vindos do banco, sem mover nada.
   Portão: as colunas do código batem com as do banco; card em etapa inexistente é
   recusado. *Entrega visível: a tela de Ordens deixa de ser "Em construção".*
2. **O quadro move.** Arrastar + menu por teclado, `entrouNaEtapaEm` e o evento gravados
   na mesma transação. Portão: uma movimentação escreve exatamente um evento, e o tempo
   na coluna sai da data gravada.
3. **O card abre.** Diálogo com descrição, dificuldade, oficina, entrega, e o histórico
   em ordem. Portão: o histórico não tem ação de apagar em lugar nenhum.
4. **Tags.** Criar, aplicar, tirar. Portão: nome vazio e repetido recusados; apagar tag
   exige exclusão e não apaga a OP.
5. **Busca, filtro e ordenação** do topo da sua imagem, sobre os cards que já existem.

Fatias 1 a 3 entregam os seis pedidos. 4 e 5 são as duas últimas linhas da sua lista e
o topo da imagem.

## O que este plano não faz

- **Anexos e comentários no card** (os ícones 📎 e 💬 da sua imagem). Não estavam na sua
  lista. Anexo reabre o cofre de arquivo em disco que o croqui já usa; comentário é
  outra tabela e outra tela. Falam-se à parte, se você quiser.
- **Vários quadros** ("New Board" da imagem). Um quadro, o da produção.
- **Imprimir o quadro.** Quadro é ferramenta de tela; a folha A4 é da ficha.
- **Atualização ao vivo entre duas pessoas.** Duas pessoas movendo o mesmo card ao
  mesmo tempo: vale a última, e as duas movimentações ficam no histórico. Resolver de
  verdade pede conexão aberta com o servidor, que é projeto próprio.

## As quatro decisões que travam o começo

1. As cinco colunas acima, ou outro conjunto?
2. Card é OP ligada a uma referência da ficha, ou card de texto livre?
3. Dificuldade em escala fechada (Indefinida/Baixa/Média/Alta), ou tag livre como as
   outras?
4. O número da OP é digitado por quem cria, ou o sistema numera sozinho como faz com a
   referência (001–500 por ano)?
