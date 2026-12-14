# Build.Board

Gestao de confeccao: a ficha tecnica da peca, o catalogo de precos da casa e o
quadro de Ordens de Producao. Next.js (App Router) com Postgres por Prisma.

## Subir um clone

Um clone recem-baixado **nao sobe com `npm run dev`**. Faltam tres coisas que o
git nao carrega: o `.env`, o banco e o cliente do Prisma.

```bash
npm install
# escreva o .env (o bloco da secao seguinte)
docker compose up -d        # Postgres na 5433
npx prisma migrate deploy
npx prisma generate         # src/generated/ esta no .gitignore
npm run dev
```

Por que cada passo existe:

- **O `.env`.** `src/lib/db.ts` lanca `DATABASE_URL ausente` no primeiro
  import, e o `docker compose` recusa subir sem `POSTGRES_PASSWORD`. Nenhuma
  das duas tem valor padrao, de proposito: um padrao silencioso faria o app
  conversar com o banco errado sem ninguem notar.
- **A porta e a 5433**, nao a 5432: a 5432 costuma ser do Postgres instalado
  na maquina, e duas instancias disputando a porta dao erro de conexao que
  parece defeito do app.
- **O `prisma generate` e passo separado.** O cliente e gerado em
  `src/generated/`, que esta no `.gitignore` — codigo gerado versionado
  envelhece em relacao ao schema sem avisar. O `npm run build` gera sozinho;
  o `npm run dev` nao.

Nao ha `.env.example`: o `.gitignore` ignora `.env*`, e um exemplo versionado
seria uma segunda lista de variaveis para discordar desta aqui.

## O `.env`

```env
POSTGRES_PASSWORD=escolha-uma
DATABASE_URL="postgresql://buildboard:escolha-uma@localhost:5433/buildboard"
```

| Variavel | Quem le | Sem ela |
| --- | --- | --- |
| `POSTGRES_PASSWORD` | `docker-compose.yml` | o compose recusa subir, dizendo o nome dela |
| `DATABASE_URL` | `src/lib/db.ts` | o app lanca `DATABASE_URL ausente` no primeiro import |
| `UPLOAD_DIR` | `src/lib/croqui-arquivo.ts` | opcional: sem ela, os croquis vao para `uploads/` no projeto. Em producao aponta para o volume persistente |
| `NODE_ENV` | `src/lib/sessao.ts`, `src/lib/db.ts` | o Next escreve esta sozinho. Em `production` o cookie de sessao ganha `secure` |

A senha do `DATABASE_URL` tem de ser a mesma do `POSTGRES_PASSWORD`: sao os
dois lados da mesma conexao.

## Dia a dia

| Comando | O que faz |
| --- | --- |
| `npm run dev` | o servidor de desenvolvimento, na 3000 |
| `npm run check` | os portoes: as regras da casa conferidas uma a uma |
| `npm run lint` | ESLint |
| `npx tsc --noEmit` | so a conferencia de tipos |
| `npm run prisma:migrate` | cria e aplica migracao em desenvolvimento |
| `npm run db:seed` | o catalogo da casa |
| `npm run db:carga` | fichas de teste, para ver a tela com dado dentro |

**Migracao aplicada pede servidor reiniciado.** O `next dev` carrega o cliente
do Prisma de quando subiu; sem reiniciar, a tabela nova "nao existe".

## Os portoes

`npm run check` roda tudo que esta em `scripts/checks/`, um processo por
arquivo. Eles nao sao testes de unidade: cada um guarda uma regra que se quebra
em silencio — filtro que esconde card, permissao que deixa de valer, preco que
muda de casa decimal. **Regra nova e vista falhando antes de passar.**

Os que conferem contra o banco precisam do Postgres no ar: com o Docker
parado, a maioria nao roda.
