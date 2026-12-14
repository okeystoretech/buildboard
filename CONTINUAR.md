# Continuar daqui

Resumo curto da sessão de **13–14/12/2026**, para abrir uma sessão nova sem
reler o histórico inteiro.

> **O registro completo é o `RESUMO.md`**, na mesma pasta: decisões, armadilhas,
> o que cada portão cobre e o estado do banco. Este arquivo é só a porta de
> entrada — se os dois discordarem, o `RESUMO.md` é quem manda.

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
`permissao-aba`. Toda regra nova foi vista falhando antes de passar.

## 3. O que ficou pendente

### Precisa das suas mãos

1. **Trocar a branch padrão no GitHub** para `master`, em Settings → Branches.
   A `master` já existe no remoto com o histórico inteiro; o `gh` não está
   autenticado nesta máquina, então a troca é na interface. Depois, aqui:
   `git remote set-head origin -a`.
2. **Imprimir em papel de verdade.** Tudo foi medido em PDF. Derruba quatro
   "não verificados" de uma vez.
3. **Abrir no telefone.** O Chrome sem janela não serve: desenha a página a
   ~800px e só recorta a imagem.
4. **Ver a permissão por aba na tela**, com um perfil de abas limitadas. Ela
   está provada contra o banco, não contra o olho — testar pede entrar com a
   senha de outro usuário.

### Espera um gatilho

5. **O quadro baixa o documento rico de toda OP** para usar, no máximo, a
   primeira linha. Incomoda na casa das **centenas** de OPs.
6. **O login não conta tentativas erradas.** Importa no dia em que o sistema
   **sair da rede da casa**.
7. **A busca do quadro normaliza todo campo a cada tecla.** Hoje não dá para
   medir.

### Pontas pequenas

8. Trocar a cor de uma coluna que já existe.
9. Renomear tag — registrada como `shortcut:` no código.

## 4. Para a sessão nova saber

- **Migração aplicada pede servidor reiniciado.** O `next dev` carrega o Prisma
  Client de quando subiu; isso custou dois diagnósticos falsos em dois dias.
- **Toda regra nova é vista falhando antes de passar.** É a regra da casa.
- O `next dev` registra argumentos de Server Action em claro — não cole esse
  terminal em lugar nenhum.
- O banco é um Postgres em Docker (`docker compose up -d`, porta 5433). Com o
  Docker Desktop parado, 18 dos 24 portões não rodam.
- O banco tem dois usuários (ambos Admin), 23 fichas de carga, 16 colunas, uma
  OP (a 2055) e uma tag ("Urgente"). O histórico da OP-2055 guarda eventos dos
  testes da sessão.
