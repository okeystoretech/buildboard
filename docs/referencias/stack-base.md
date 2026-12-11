# Stack base — o que usar num projeto novo

Lista do que instalar e como configurar. Não depende de nenhum projeto
existente: tudo que você precisa copiar está escrito aqui dentro.

---

## 1. Versões

| O que | Versão |
|---|---|
| Node | 20 ou 24 (fixe uma e use a mesma na máquina, no CI e no Docker) |
| Next.js | 16.x — App Router |
| React | 19.x — o Next 16 exige React 19; 18.3 nao instala |
| TypeScript | 5.9 |
| PostgreSQL | 18 |
| Prisma | 5.x |
| Tailwind CSS | 3.4 |
| ESLint | 10 (flat config) |

---

## 2. Bibliotecas

**Produção**

| Pacote | Para quê |
|---|---|
| `next` `react` `react-dom` | base |
| `@prisma/client` | acesso ao banco |
| `zod` | validação de toda entrada |
| `jose` | JWT de sessão (assinar/verificar) |
| `bcryptjs` | hash de senha |
| `clsx` + `tailwind-merge` | combinar classes do Tailwind |
| `class-variance-authority` | variantes de componente |
| `lucide-react` | ícones |
| `sharp` | processar imagem (só se houver upload de imagem) |
| `web-push` | notificação push / PWA (opcional) |

**Desenvolvimento**

| Pacote | Para quê |
|---|---|
| `typescript` + `@types/node` `@types/react` `@types/react-dom` | tipos |
| `prisma` | CLI de migrations |
| `tsx` | rodar script `.ts` direto |
| `tailwindcss` `postcss` `autoprefixer` | CSS |
| `eslint` + `eslint-config-next` | lint |
| `@types/bcryptjs` | tipos |

Componentes de UI vêm do **shadcn/ui** pela CLI (`shadcn add`), que instala os
primitivos do **Radix** de que precisa. Não é dependência que você declara à
mão, e não instale outra biblioteca de componentes em paralelo.

**O que de propósito não entra:**

- **NextAuth / Auth.js** — a sessão é `jose` + cookie, escrita à mão. Menos
  mágica e menos superfície.
- **next-themes** — tema claro/escuro por `darkMode: ["class"]` e um provider de
  umas 30 linhas.
- **Jest / Vitest** — ver seção 8.
- **ts-node** — `tsx` resolve.
- Plugin de animação do Tailwind — CSS escrito à mão.

---

## 3. Criar o projeto

```bash
npx create-next-app@latest meuapp --ts --tailwind --eslint --app --src-dir --import-alias "@/*"
cd meuapp

npm i @prisma/client zod jose bcryptjs clsx tailwind-merge class-variance-authority lucide-react
npm i -D prisma tsx @types/bcryptjs

npx shadcn@latest init                          # style default, baseColor slate, CSS variables
npx prisma init --datasource-provider postgresql
```

`sharp` e `web-push` só se for mexer com imagem e push.

---

## 4. Configurações

### `tsconfig.json` — as opções que importam

O `create-next-app` já põe `strict: true`. Acrescente estas quatro:

```json
{
  "compilerOptions": {
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noImplicitReturns": true,
    "noFallthroughCasesInSwitch": true
  }
}
```

Elas pegam a classe de bug que passa por revisão humana sem ninguém notar:
variável esquecida, função que às vezes não devolve nada, `case` sem `break`.
Com elas, isso é erro de compilação. Ligue no dia um — ligar depois, num projeto
grande, dá centenas de erros de uma vez e você acaba desligando.

Confira também que o alias ficou `"@/*": ["./src/*"]`.

### `next.config.mjs`

```js
/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',        // é o que o Docker empacota
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    return [{
      source: '/:path*',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'X-DNS-Prefetch-Control', value: 'off' },
      ],
    }];
  },
};

export default nextConfig;
```

Acrescente conforme a necessidade aparecer:

- `serverExternalPackages: ['sharp']` — se usar `sharp`. É binário nativo e não
  deve ser empacotado; o Node resolve em runtime. (A chave saiu de
  `experimental` no Next 15.)
- `images: { unoptimized: true }` — se as imagens forem servidas por rota
  própria em vez do otimizador do Next.
- `experimental.proxyClientMaxBodySize: '52mb'` — **se houver middleware e
  upload grande.** Ver armadilha abaixo.
- `experimental.serverActions.bodySizeLimit: '12mb'` — se subir arquivo por
  Server Action. O padrão é 1 MB.
- `outputFileTracingExcludes: { '**/*': ['./uploads/**'] }` — se a pasta de
  uploads ficar dentro do projeto. Sem isso, o rastreador do `standalone` copia
  o conteúdo dela para dentro da imagem do container.

### `eslint.config.mjs`

O ESLint 9 e o 10 só entendem flat config, e o `eslint-config-next` 16 já é
publicado nesse formato. É o que o `create-next-app` gera:

```js
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  // Depois dos spreads de propósito: aqui o globalIgnores substitui a lista do
  // eslint-config-next. Antes deles, a dele venceria e esta seria ignorada.
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", "public/**", "prisma/migrations/**"]),
]);
```

No `package.json`, `"lint": "eslint ."`.

Não use o `FlatCompat` do `@eslint/eslintrc`: além de desnecessário, ele estoura
tentando serializar uma config que tem referência circular.

### `components.json` (shadcn)

A CLI gera. Confira que ficou assim:

```json
{
  "style": "default",
  "rsc": true,
  "tsx": true,
  "tailwind": { "baseColor": "slate", "cssVariables": true },
  "aliases": { "components": "@/components", "utils": "@/lib/utils" }
}
```

`cssVariables: true` é o que deixa tema claro/escuro possível sem reescrever
componente.

### `tailwind.config.ts`

```ts
import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: ["./src/app/**/*.{ts,tsx}", "./src/components/**/*.{ts,tsx}", "./src/lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      // Token de cor novo aqui exige a variável CSS correspondente declarada
      // em globals.css NOS DOIS TEMAS. Senão a classe existe, compila, e sai
      // sem cor na tela.
      colors: {
        marca: { DEFAULT: "#2079b4", soft: "#e8f3fb", fg: "#ffffff" },
      },
    },
  },
  plugins: [],
};

export default config;
```

Ao escolher a cor da marca, confira o contraste com o texto que vai por cima:
14px pede 4,5:1 em WCAG AA. Cor bonita no Figma reprova com frequência, e
descobrir isso depois significa repintar todos os usos.

### `package.json` — scripts

```json
{
  "scripts": {
    "dev": "next dev",
    "build": "prisma generate && next build",
    "start": "next start",
    "lint": "eslint .",
    "check": "tsx scripts/check.ts",
    "prisma:migrate": "prisma migrate dev",
    "prisma:deploy": "prisma migrate deploy",
    "prisma:studio": "prisma studio",
    "db:seed": "tsx prisma/seed.ts"
  },
  "prisma": { "seed": "tsx prisma/seed.ts" }
}
```

O `prisma generate` dentro do `build` não é opcional: sem ele, o build no
servidor compila contra um client desatualizado.

---

## 5. Banco

- Toda mudança de schema nasce como **migration versionada** em
  `prisma/migrations`. Nunca `prisma db push` — ele não deixa rastro e o deploy
  não tem como aplicar.
- **Arquivo e imagem nunca viram blob no banco.** Grave só o caminho
  (`String`); o arquivo mora em disco.

---

## 6. Sessão

`jose` para assinar e verificar o JWT, guardado em cookie; `bcryptjs` para a
senha. O segredo vem de uma variável de ambiente **sem valor padrão de
fallback**: se faltar em runtime, a verificação deve falhar, nunca aceitar.

**ARMADILHA** — no Next 16 o arquivo de middleware é `src/proxy.ts`, não
`middleware.ts`. O antigo só emite aviso de depreciação.

E se houver middleware no caminho de um upload grande: o Next corta todo corpo
acima de 10 MB **em silêncio** — a rota recebe os primeiros 10 MB como se
fossem o arquivo inteiro e responde 200, com o aviso só no log do servidor. A
chave que levanta o teto é `experimental.proxyClientMaxBodySize`, e **fora de
`experimental` ela é ignorada sem erro**. Ela não é a trava de tamanho: a trava
é o contador de bytes da própria rota, que recusa com 413.

---

## 7. Arquivos e fontes

- Upload vai para uma pasta em disco (em produção, um **volume persistente**),
  servido por **rota autenticada** — nunca de `public/`. O que está em `public/`
  é público para a internet inteira.
- Importe `sharp` só de código de servidor (Server Action ou Route Handler com
  runtime `nodejs`). Nenhum componente de cliente ou de edge pode alcançá-lo.
- **Fontes auto-hospedadas** com `next/font/local`, a partir de `public/fonts`.
  Não use `next/font/google` nem `@import` de CSS: os dois fazem a página
  depender de um servidor de terceiros para renderizar texto.

---

## 8. Testes

Em vez de Jest/Vitest: uma pasta `scripts/checks/`, onde cada arquivo é um `.ts`
solto que importa a função de verdade, roda asserts e termina com
`process.exit(0 ou 1)`. Um portão único roda todos.

`scripts/check.ts`:

```ts
import { readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";

const DIR = "scripts/checks";
const arquivos = readdirSync(DIR).filter((f) => f.endsWith(".ts")).sort();

if (arquivos.length === 0) {
  console.error(`${DIR}: nenhuma checagem — o portão estaria passando vazio.`);
  process.exit(1);
}

for (const arquivo of arquivos) {
  // Um processo por checagem: cada script chama process.exit, e num processo
  // único o primeiro exit mataria os outros — inclusive um exit(0) de sucesso.
  const r = spawnSync("npx", ["tsx", `${DIR}/${arquivo}`], { stdio: "inherit", shell: true });
  if (r.status !== 0) {
    console.error(`\nFALHOU: ${arquivo}`);
    process.exit(1);  // aborta na primeira falha
  }
}
console.log(`\n${arquivos.length} checagens passaram.`);
```

(`shell: true` porque no Windows o executável é `npx.cmd`, que o `spawn` sem
shell não encontra. `npx` e não `tsx` direto para funcionar também fora do
`npm run`, onde `node_modules/.bin` não está no PATH.)

**Lógica nova e não-trivial deixa uma checagem nessa pasta** — regra de negócio,
cálculo de dinheiro ou prazo, parser, máquina de estados. Mudança trivial não
precisa.

Quando o risco está num serviço externo (uma consulta SQL, por exemplo), escreva
a checagem contra o serviço de verdade. Um teste que passa contra o caminho de
fallback não testa o que você quer testar.

Isso vale se o projeto for pequeno a médio e o que você quer é um portão rápido.
Projeto com muito teste de componente ou que precise de mock pesado justifica
Vitest.

---

## 9. Os portões, antes de abrir PR

Nesta ordem, abortando no primeiro que falhar:

```bash
npx tsc --noEmit        # tipos
npm run prisma:deploy   # as migrations aplicam numa base limpa
npm run check           # as checagens
npm run build           # compila
```

O quinto não cabe em CI: **abrir o navegador e ver a tela que você mexeu.**

`.github/workflows/ci.yml`:

```yaml
name: CI
on:
  push:
    branches: [main]
  pull_request:

jobs:
  portoes:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:18
        env: { POSTGRES_USER: ci, POSTGRES_PASSWORD: ci, POSTGRES_DB: ci }
        ports: ["5432:5432"]
        options: >-
          --health-cmd pg_isready --health-interval 10s
          --health-timeout 5s --health-retries 5
    env:
      # Aponta para o contêiner acima. Morre com o job e não existe fora dele —
      # um DATABASE_URL real em CI seria credencial de produção em log público.
      DATABASE_URL: postgresql://ci:ci@localhost:5432/ci
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20, cache: npm }
      - run: npm ci
      - run: npx tsc --noEmit
      - run: npm run prisma:deploy   # de brinde, prova que as migrations aplicam do zero
      - run: npm run check
      - run: npm run build
```

**O CI precisa de banco de verdade.** Sem ele, a primeira checagem que fala com
o Postgres sai com código 1, o portão aborta, e todas as seguintes nunca rodam —
verde na sua máquina, cego no CI.

**O verde do CI diz que compila e passa nos portões. Não diz que está em
produção.** Se o deploy for manual, escreva isso no topo do YAML: é o tipo de
coisa que se aprende perdendo dias com um conserto parado no `origin`.

---

## 10. Docker

Três estágios, `node:20-slim` (casa com o engine padrão do Prisma e roda `sharp`
bem). O essencial:

```dockerfile
FROM node:20-slim AS deps
RUN apt-get update && apt-get install -y openssl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci

FROM node:20-slim AS builder
RUN apt-get update && apt-get install -y openssl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# VARIÁVEL NEXT_PUBLIC_* É DE BUILD, NÃO DE RUNTIME: o Next inlina o valor no
# bundle do navegador durante o next build. Configurá-la só no painel de runtime
# deixa o cliente com undefined. Declare uma ARG+ENV aqui para cada uma.
ARG NEXT_PUBLIC_ALGUMA_COISA
ENV NEXT_PUBLIC_ALGUMA_COISA=$NEXT_PUBLIC_ALGUMA_COISA
RUN npx prisma generate && npm run build

FROM node:20-slim AS runner
RUN apt-get update && apt-get install -y openssl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
# FUSO DO NEGÓCIO. Sem isto o container roda em UTC e todo código que usa hora
# local (new Date(ano,mes,dia), setHours, toLocaleString sem timeZone) erra em
# três horas. Mesmo assim, fixe o fuso explicitamente no código que calcula
# janelas de data — esta linha é a segunda linha de defesa, não a primeira.
ENV TZ=America/Sao_Paulo

RUN groupadd -g 1001 nodejs && useradd -u 1001 -g nodejs -m nextjs

COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public
# Prisma: schema, migrations, client gerado e a CLI (para migrate no deploy)
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/node_modules/@prisma ./node_modules/@prisma
COPY --from=builder /app/node_modules/prisma ./node_modules/prisma

# Os COPY acima rodam como root e o servidor roda como nextjs: sem isto, todo
# revalidatePath cospe "EACCES: permission denied, mkdir /app/.next/cache" no
# log. Só o cache muda de dono — o resto de .next continua somente-leitura para
# a aplicação, que assim não reescreve o próprio código compilado.
RUN mkdir -p /app/.next/cache && chown -R nextjs:nodejs /app/.next/cache
RUN mkdir -p /app/uploads && chown -R nextjs:nodejs /app/uploads

USER nextjs
EXPOSE 3000

# Migrations antes do servidor aceitar a primeira requisição, com && de
# propósito: se a migration falhar, o servidor NÃO sobe. Melhor reiniciar com o
# erro no log do que servir um app cujo schema esperado não existe no banco.
# exec no fim: o node vira PID 1 e recebe o SIGTERM, permitindo parada limpa.
CMD ["sh", "-c", "node node_modules/prisma/build/index.js migrate deploy && exec node server.js"]
```

`.dockerignore`:

```
node_modules
.next
.git
.env
.env*.local
uploads
*.log
```

---

## 11. Variáveis de ambiente

| Variável | Para quê |
|---|---|
| `DATABASE_URL` | Postgres. Se a senha tiver `@ : / ? #`, use percent-encoding. |
| `AUTH_SECRET` | Assinatura do JWT de sessão. Trocar em produção derruba todas as sessões. |
| `APP_BASE_URL` | Raiz pública do app, sem caminho e sem barra no fim. |
| `UPLOAD_DIR` | Pasta física dos arquivos (se houver upload). Em produção, o volume. |

O `.env` entra no `.gitignore` **e** no `.dockerignore`. Nenhum valor dele vai
para o repositório nem para a imagem.
