# Build.Board - imagem de producao (Easypanel / Docker)
#
# Estagio unico, como o Build.Connect e ao contrario do Build.Flow: o mesmo
# node_modules que compila tambem roda `prisma migrate deploy` e o catalogo da
# casa (`npm run db:seed`, que precisa do tsx) pelo console do Easypanel. Uma
# imagem multi-stage enxuta economizaria MB e tiraria o console junto — e o
# catalogo entra por la, uma vez, na primeira subida.
#
# Debian slim e nao Alpine: sharp e os engines do Prisma tem binario pronto
# para glibc. Em musl os dois pedem compilacao ou variante extra — troca MB de
# imagem por uma classe inteira de erro no deploy.
#
# Node 24 e nao o 20 dos outros dois projetos: o 20 saiu do suporte em abril
# de 2026, e e no 24 que o `npm run build` deste projeto esta provado.
FROM node:24-bookworm-slim

# openssl e requisito do engine do Prisma.
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

ENV NEXT_TELEMETRY_DISABLED=1

# Fuso de Brasilia para o processo. A imagem nasce em UTC, e qualquer data
# montada com new Date(ano, mes, dia) sairia tres horas adiantada. O
# src/lib/format.ts ja fixa America/Sao_Paulo onde formata — esta linha e a
# segunda camada, para o resto.
ENV TZ=America/Sao_Paulo

# Dependencias primeiro: enquanto o package-lock.json nao mudar, o Docker
# reaproveita esta camada e o build fica em segundos.
COPY package.json package-lock.json ./
# `npm cache clean` na mesma camada do `npm ci`: o cache sao 272 MB que nao
# servem a nada em runtime, e removido numa camada seguinte ele continuaria
# ocupando lugar na de baixo.
RUN npm ci && npm cache clean --force

COPY . .

# `npm run build` ja e `prisma generate && next build`.
#
# O DATABASE_URL de mentira existe porque src/lib/db.ts lanca "DATABASE_URL
# ausente" no primeiro import, e o `next build` importa a rota /ordens/eventos
# para coletar os dados da pagina. Sem ele o build morre em
# "Failed to collect page data" — erro que nao fala em variavel nenhuma.
#
# O banco NAO precisa estar alcancavel: conferido com a URL apontando para
# porta morta. So o formato importa. Por isso o Postgres nao precisa existir
# na hora de montar a imagem.
#
# Na linha do RUN e nao em ENV, de proposito: assim o valor falso vive so
# durante este comando e nao sobra na imagem, onde poderia esconder um
# DATABASE_URL de verdade que faltasse no painel.
RUN DATABASE_URL="postgresql://build:build@127.0.0.1:5432/build" npm run build

# NODE_ENV so agora, depois do build: declarado antes do `npm ci`, ele faria o
# npm pular as devDependencies — e typescript, tailwindcss e postcss sao
# devDependencies que o `next build` usa.
ENV NODE_ENV=production
ENV PORT=3000

# Ponto de montagem do volume persistente. TEM de ser volume no Easypanel: o
# que ficar dentro da imagem some no proximo deploy, e aqui moram o croqui da
# ficha e a nota fiscal do pedido.
RUN mkdir -p /app/uploads
ENV UPLOAD_DIR=/app/uploads

EXPOSE 3000

COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh

# Runtime sem root: a imagem base ja traz o usuario "node" (uid 1000). npm ci
# e o build rodam como root acima; so o processo servido cai de privilegio.
#
# Mudam de dono apenas as tres pastas que o processo precisa escrever: os dois
# caches do `next start` e o cofre. O resto de /app continua root e somente
# leitura para a aplicacao — um app comprometido nao reescreve o proprio
# codigo compilado.
#
# Sao DOIS caches porque o Next 16 partiu o que o 15 guardava num lugar so: o
# fetch-cache segue em .next-build/cache, mas o cache de rota foi para
# .next-build/server/route-cache (nome fixo em
# node_modules/next/dist/server/lib/route-cache-key.js). Faltando o segundo, a
# aplicacao SOBE e serve, e so o log de producao denuncia: "Failed to update
# prerender cache ... EACCES ... mkdir '/app/.next-build/server/route-cache'"
# a cada requisicao, sem cache nenhum atras. Numa proxima subida de major do
# Next, conferir se o caminho continua este.
#
# ATENCAO NO DEPLOY: o volume montado em /app/uploads precisa pertencer ao uid
# 1000. O entrypoint confere e recusa subir com mensagem clara se nao estiver.
RUN mkdir -p /app/.next-build/cache /app/.next-build/server/route-cache \
  && chown -R node:node /app/.next-build/cache /app/.next-build/server/route-cache /app/uploads
USER node

ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["npm", "run", "start"]
